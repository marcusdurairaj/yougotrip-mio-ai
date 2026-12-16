// Development-only admin API. Never exposes storage credentials or modifies serving cache.
import {randomUUID} from 'node:crypto';
import {trainingAuthorized} from './training.mjs';
import {imageSettings} from './itinerary-images.mjs';
import {reviewFlags} from '../public/training/documents.mjs';
const KEY=/^[a-f0-9]{64}$/;
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const MAX_BYTES=4*1024*1024, MAX_BODY=6*1024*1024;
const REVIEWS=['unreviewed','reviewed','needs_review'];
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(body,status=200)=>Response.json(body,{status,headers});
function textField(value,max,required=false){if(typeof value!=='string'||value.length>max||/[\u0000-\u001f]/.test(value)||reviewFlags(value).sensitive|| (required&&!value.trim()))throw Error('Invalid or potentially restricted label.');return value.trim();}
function enumField(v,allowed){if(!allowed.includes(v))throw Error('Invalid filter.');return v;}
function offset(v){if(!Number.isInteger(v)||v<0||v>1000000)throw Error('Invalid page.');return v;}
export function validateLibraryList(body){return {p_offset:offset(body.offset??0),p_limit:24,p_search:textField(body.search??'',160),p_status:enumField(body.status??'all',['all','ready','failed','generating']),p_kind:enumField(body.kind??'all',['all','cover','day']),p_review:enumField(body.review??'all',['all',...REVIEWS])};}
export function validateVisualNote(body){if(typeof body.key!=='string'||!KEY.test(body.key)||body.confirm!==true)throw Error('Select an image and confirm the review.');return {cache_key:body.key,location:textField(body.location??'',160),subject:textField(body.subject??'',200),notes:textField(body.notes??'',600),review_status:enumField(body.review_status,REVIEWS),updated_at:new Date().toISOString()};}
// Structural checks for static WebP. Browser re-encodes original photographs; this is not a full decoder.
export function validateWebp(image){
 if(!Buffer.isBuffer(image)||image.length<20||image.length>MAX_BYTES||image.toString('ascii',0,4)!=='RIFF'||image.toString('ascii',8,12)!=='WEBP'||image.readUInt32LE(4)+8!==image.length)throw Error('Invalid or oversized WebP.');
 let p=12,frames=0,width=0,height=0;
 while(p+8<=image.length){const type=image.toString('ascii',p,p+4),n=image.readUInt32LE(p+4),start=p+8,end=start+n;if(end>image.length||end+(n%2)>image.length)throw Error('Invalid WebP chunk.');
  if(['ANIM','ANMF','EXIF','XMP ','ICCP'].includes(type))throw Error('Animated or metadata-bearing images are not accepted.');
  if(type==='VP8X'){if(n!==10||(image[start]&0x2))throw Error('Invalid extended WebP.');width=image.readUIntLE(start+4,3)+1;height=image.readUIntLE(start+7,3)+1;}
  else if(type==='VP8 '){if(n<10||image[start]&1||image[start+3]!==0x9d||image[start+4]!==1||image[start+5]!==0x2a)throw Error('Invalid WebP frame.');frames++;const w=image.readUInt16LE(start+6)&0x3fff,h=image.readUInt16LE(start+8)&0x3fff;if(width&& (width!==w||height!==h))throw Error('Invalid frame dimensions.');width=w;height=h;}
  else if(type==='VP8L'){if(n<5||image[start]!==0x2f)throw Error('Invalid lossless WebP.');frames++;const bits=image.readUInt32LE(start+1),w=(bits&0x3fff)+1,h=((bits>>>14)&0x3fff)+1;if(width&&(width!==w||height!==h))throw Error('Invalid frame dimensions.');width=w;height=h;}
  else if(type!=='ALPH')throw Error('Unsupported WebP chunk.');
  p=end+(n%2);
 }
 if(p!==image.length||frames!==1||width<1||height<1||width>2048||height>2048)throw Error('Use a static WebP no larger than 2048 pixels per side.');return image;
}
export function validateOriginal(body){if(body.confirm!==true)throw Error('Confirm rights and review before upload.');const location=textField(body.location,160,true),subject=textField(body.subject,200,true),source_note=textField(body.source_note,600,true);if(typeof body.base64!=='string'||body.base64.length>Math.ceil(MAX_BYTES/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(body.base64)||body.base64.length%4!==0)throw Error('Invalid image encoding.');const image=validateWebp(Buffer.from(body.base64,'base64'));return {location,subject,source_note,image};}
async function readJson(req){const reader=req.body?.getReader();if(!reader)throw Error('Missing request.');let total=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>MAX_BODY){await reader.cancel();throw Error('Request too large.');}chunks.push(Buffer.from(value));}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}
export function createVisualLibraryStore({env=process.env,fetcher=fetch}={}){
 async function request(path,opts={}){const base=env.SUPABASE_URL,key=env.SUPABASE_SERVICE_ROLE_KEY;if(!base||!key)throw Error('Storage unavailable.');const r=await fetcher(`${base.replace(/\/$/,'')}${path}`,{...opts,headers:{apikey:key,Authorization:`Bearer ${key}`,...opts.headers},signal:AbortSignal.timeout(25000),cache:'no-store'});if(!r.ok)throw Error(`Storage operation failed (${r.status}).`);return r;}
 async function rpc(name,body){return (await request(`/rest/v1/rpc/${name}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json();}
 async function lookup(table,column,id){const rows=await (await request(`/rest/v1/${table}?${new URLSearchParams({select:'object_path', [column]:`eq.${id}`,...(table==='mio_visual_images'?{status:'eq.ready'}:{})})}`)).json();return rows[0]?.object_path??null;}
 return {stats:()=>rpc('mio_visual_admin_stats',{}),list:filters=>rpc('mio_visual_admin_list',filters),
  async originals(page){const r=await request(`/rest/v1/mio_visual_originals?select=id,location,subject,source_note,byte_size,created_at&order=created_at.desc,id&limit=24&offset=${page}`,{headers:{Prefer:'count=exact'}});return {records:await r.json(),total:Number(r.headers.get('content-range')?.split('/').pop())||0};},
  async note(note){await request('/rest/v1/mio_visual_admin_notes?on_conflict=cache_key',{method:'POST',headers:{'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(note)});},
  async preview(kind,id){const original=kind==='original';if(!(original?UUID:KEY).test(id))throw Error('Invalid image ID.');const path=await lookup(original?'mio_visual_originals':'mio_visual_images',original?'id':'cache_key',id);if(!path)return null;if(original?path!==`originals/${id}.webp`:!new RegExp(`^${id}/[a-f0-9-]{36}\\.webp$`).test(path))throw Error('Invalid stored path.');const r=await request(`/storage/v1/object/authenticated/mio-visuals/${path}`);const image=Buffer.from(await r.arrayBuffer());if(image.length>8388608||image.length<12||image.toString('ascii',0,4)!=='RIFF'||image.toString('ascii',8,12)!=='WEBP')throw Error('Invalid stored image.');return image;},
  async upload(record){const id=randomUUID(),path=`originals/${id}.webp`;await request(`/storage/v1/object/mio-visuals/${path}`,{method:'POST',headers:{'Content-Type':'image/webp','x-upsert':'false'},body:record.image});try{await request('/rest/v1/mio_visual_originals',{method:'POST',headers:{'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({id,object_path:path,byte_size:record.image.length,location:record.location,subject:record.subject,source_note:record.source_note})});}catch(e){/* Do not delete on an uncertain DB response: a committed row may exist. */throw e;}return id;}
 };
}
export function makeVisualLibraryHandler(store=createVisualLibraryStore(),env=process.env){return async req=>{
 if(env.NODE_ENV!=='development')return json({error:'Visual Library is development-only.'},404);
 if(!trainingAuthorized(req.headers.get('x-mio-training-code'),env))return json({error:'Invalid training access code.'},401);
 const origin=req.headers.get('origin');if(origin&&origin!==new URL(req.url).origin)return json({error:'Cross-origin requests denied.'},403);
 if(req.method!=='POST')return json({error:'Method not allowed.'},405);
 let body;try{body=await readJson(req);if(!body||typeof body!=='object')throw Error('Invalid request.');}catch(e){return json({error:e.message==='Request too large.'?'Request too large.':'Invalid request.'},e.message==='Request too large.'?413:400);}
 let input;try{switch(body.action){case 'list':input=validateLibraryList(body);break;case 'originals':input=offset(body.offset??0);break;case 'note':input=validateVisualNote(body);break;case 'upload':input=validateOriginal(body);break;case 'preview':if(!['generated','original'].includes(body.kind)||typeof body.id!=='string'||!(body.kind==='original'?UUID:KEY).test(body.id))throw Error('Invalid image ID.');break;case 'stats':break;default:throw Error('Unknown action.');}}catch(e){return json({error:e.message},400);}
 try{switch(body.action){case 'stats':return json({...await store.stats(),limit:imageSettings(env).limit});case 'list':return json(await store.list(input));case 'originals':return json(await store.originals(input));case 'note':await store.note(input);return json({ok:true});case 'upload':return json({id:await store.upload(input)},201);case 'preview':{const image=await store.preview(body.kind,body.id);return image?new Response(new Uint8Array(image),{headers:{...headers,'Content-Type':'image/webp'}}):json({error:'Image not found.'},404);}}}catch{console.error('Mio Visual Library storage operation failed.');return json({error:'Visual Library storage unavailable. Check migration and server configuration.'},503);}
};}
