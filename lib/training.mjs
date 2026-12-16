import { createHash, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {blankProfile,localToday,missing} from './planner.mjs';
import {processTravelChat} from './travel-response.mjs';
import {prepareClassification,normalizeClassification} from './knowledge-classification.mjs';
import { db, embed, retrieveTravel, answer, classifyKnowledge } from './service.mjs';
const hash = s => createHash('sha256').update(s).digest();
export function trainingAuthorized(code, env=process.env){
  const secret=env.MIO_TRAINING_ACCESS_CODE;
  return env.NODE_ENV==='development' && typeof secret==='string' && secret.length>=16 && secret!==env.MIO_DEV_ACCESS_CODE && typeof code==='string' && timingSafeEqual(hash(code),hash(secret));
}
const keyPattern=/^[a-z0-9][a-z0-9_-]{2,119}$/;
function bounded(v,min,max){return typeof v==='string'&&v.trim().length>=min&&v.length<=max;}
export function validateDraft(d,now=Date.now()){
  if(!d||!keyPattern.test(typeof d.source_key==='string'?d.source_key:''))throw Error('Use a unique source key (3–120 lowercase letters, numbers, hyphens or underscores).');
  if(!bounded(d.title,3,200)||!bounded(d.content,20,8000))throw Error('Title must be 3–200 characters and content 20–8000 characters.');
  if(!/^Source:\s*[^\n.].*?\b(?:pages?|sections?)\s+\d/i.test(d.content.trim()))throw Error('Begin content with a Source: document name, page or section number reference.');
  if(d.valid_until!==null && (typeof d.valid_until!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(d.valid_until)||!Number.isFinite(Date.parse(d.valid_until))||Date.parse(d.valid_until)<=now))throw Error('Expiry must be a future ISO timestamp with timezone, or null for non-expiring knowledge.');
  return {source_key:d.source_key,title:d.title.trim(),content:d.content.trim(),valid_until:d.valid_until===null?null:new Date(d.valid_until).toISOString()};
}
const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const columns='source_key,title,content,approved,valid_until,updated_at';
const listPath=`mio_knowledge?select=${columns}&order=updated_at.desc&limit=200`;
const deps={db,embed,classify:classifyKnowledge,retrieve:retrieveTravel,answer,loadDrafts:async()=>JSON.parse(await readFile(join(process.cwd(),'knowledge','japan-korea-2027.draft.json'),'utf8'))};
export function makeTrainingHandler(dependencies=deps,env=process.env){
 return async function handle(req){
  if(env.NODE_ENV!=='development')return response({error:'Training centre is disabled outside development.'},404);
  if(!trainingAuthorized(req.headers.get('x-mio-training-code'),env))return response({error:'Invalid or unconfigured training access code.'},401);
  const origin=req.headers.get('origin');
  if(origin&&origin!==new URL(req.url).origin)return response({error:'Cross-origin requests are not allowed.'},403);
  if(req.method!=='POST')return response({error:'Method not allowed.'},405);
  let body;
  try{const raw=await req.text();if(raw.length>20000)return response({error:'Request too large.'},413);body=JSON.parse(raw);}catch{return response({error:'Invalid JSON.'},400);}
  if(!body||typeof body!=='object')return response({error:'Invalid request.'},400);
  try{
   switch(body.action){
    case 'drafts': return response({drafts:(await dependencies.loadDrafts()).map(d=>({...d,approved:false}))});
    case 'classify': {
     if(body.confirm!==true)return response({error:'Confirm the selected draft is authorised for AI processing.'},400);
     let d,input;try{d=validateDraft(body.record);input=prepareClassification(d);}catch(e){return response({error:e.message},400);}
     const result=normalizeClassification(await dependencies.classify(input),d);
     return response(result);
    }
    case 'list': return response({records:await dependencies.db(listPath)});
    case 'publish': {
     if(body.confirm!==true)return response({error:'Review and explicitly approve this record before publishing.'},400);
     let d;try{d=validateDraft(body.record);}catch(e){return response({error:e.message},400);}
     const path=`mio_knowledge?source_key=eq.${encodeURIComponent(d.source_key)}`;
     const existing=await dependencies.db(`${path}&select=source_key,approved,updated_at`);
     if(existing.length && body.expected_updated_at!==existing[0].updated_at)return response({error:'Source key already exists. Refresh published records and explicitly review the replacement.'},409);
     if(!existing.length&&body.expected_updated_at)return response({error:'Existing record changed. Refresh and retry.'},409);
     const embedding=await dependencies.embed(`${d.title}\n${d.content}`);
     if(!Array.isArray(embedding)||embedding.length!==1536||!embedding.every(Number.isFinite))throw Error('Invalid embedding');
     const record={...d,approved:true,updated_at:new Date().toISOString(),embedding};
     const saved=existing.length?await dependencies.db(`${path}&updated_at=eq.${encodeURIComponent(existing[0].updated_at)}`,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(record)}):await dependencies.db('mio_knowledge',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(record)});
     if(!saved?.length)return response({error:'Record changed during publication. Refresh and retry.'},409);
     return response({record:{...d,approved:true,updated_at:saved[0].updated_at}});
    }
    case 'retire':{
     if(body.confirm!==true||!keyPattern.test(typeof body.source_key==='string'?body.source_key:'')||!bounded(body.expected_updated_at,10,80))return response({error:'Explicit confirmation and current record version required.'},400);
     const saved=await dependencies.db(`mio_knowledge?source_key=eq.${encodeURIComponent(body.source_key)}&updated_at=eq.${encodeURIComponent(body.expected_updated_at)}`,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({approved:false,updated_at:new Date().toISOString()})});
     return saved?.length?response({ok:true}):response({error:'Record changed. Refresh and retry.'},409);
    }
    case 'test':{
     if(!bounded(body.question,1,2000))return response({error:'Enter a question of up to 2000 characters.'},400);
     const docs=await dependencies.retrieve(body.question.trim());
     if(!docs.length&&body.knowledge_only===true)return response({reply:'No matching approved, unexpired knowledge was retrieved. Refer to a consultant for company-specific information.',matches:[],source_ids:[],escalation_required:true});
     const today=localToday(),profile=blankProfile();
     const result=await dependencies.answer([],body.question.trim(),docs,{mode:'chat',today,customer_profile:profile});
     const sync=processTravelChat(result,profile,body.question.trim(),today);
     return response({reply:result.reply,response_kind:result.response_kind,profile:sync.planning?sync.profile:null,missing:sync.planning?missing(sync.profile,today):[],matches:docs.map(({id,title,content,similarity})=>({id,title,content,similarity})),source_ids:result.source_ids,escalation_required:result.escalation_required});
    }
    default:return response({error:'Unknown training action.'},400);
   }
  }catch(e){console.error('Mio training request failed:',e instanceof Error?e.message:'Unknown');return response({error:'Training request failed. Check development server configuration and logs.'},503);}
 };
}
export const trainingHandler=makeTrainingHandler();
