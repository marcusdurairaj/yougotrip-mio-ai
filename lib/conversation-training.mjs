import {trainingAuthorized} from './training.mjs';
import {db} from './service.mjs';
import {validateExample} from '../public/conversations/lessons.mjs';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function makeConversationHandler(dependencies={db},env=process.env){return async req=>{
 if(env.NODE_ENV!=='development')return json({error:'Development portal only.'},404);
 if(!trainingAuthorized(req.headers.get('x-mio-training-code'),env))return json({error:'Invalid training access code.'},401);
 const origin=req.headers.get('origin');if(origin&&origin!==new URL(req.url).origin)return json({error:'Cross-origin request rejected.'},403);
 if(req.method!=='POST')return json({error:'Method not allowed.'},405);
 let body;try{const raw=await req.text();if(raw.length>12000)return json({error:'Request too large.'},413);body=JSON.parse(raw);}catch{return json({error:'Invalid JSON.'},400);}
 if(!body||typeof body!=='object')return json({error:'Invalid request.'},400);
 try{
  if(body.action==='list'){
   const offset=body.offset??0;if(!Number.isInteger(offset)||offset<0||offset>1000000)return json({error:'Invalid page.'},400);
   return json({records:await dependencies.db(`mio_conversation_examples?select=id,lesson_code,source_type,title,source_note,scenario,expected_reply,rationale,status,created_at,retired_at&order=created_at.desc,id.desc&limit=50&offset=${offset}`)});
  }
  if(body.action==='publish'){
   if(body.confirm!==true||body.anonymised!==true)return json({error:'Explicit privacy and review confirmation required.'},400);
   let row;try{row=validateExample(body.record);}catch(e){return json({error:e.message},400);}
   const saved=await dependencies.db('mio_conversation_examples',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({...row,status:'approved'})});
   if(!saved?.length)throw Error('Save failed');return json({record:saved[0]});
  }
  if(body.action==='retire'){
   if(body.confirm!==true||typeof body.id!=='string'||!uuid.test(body.id))return json({error:'Confirm the example to retire.'},400);
   const saved=await dependencies.db(`mio_conversation_examples?id=eq.${body.id}&status=eq.approved`,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({status:'retired',retired_at:new Date().toISOString()})});
   return saved?.length?json({ok:true}):json({error:'Example already retired or missing.'},409);
  }
  return json({error:'Unknown action.'},400);
 }catch{return json({error:'Conversation training request failed. Check migration and server configuration.'},503);}
};}
