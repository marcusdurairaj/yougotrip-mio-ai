import {createHash,timingSafeEqual} from 'node:crypto';
import {db} from './service.mjs';
import {isId} from './whatsapp-unlock.mjs';
import {bitrixConfig,bitrixClient,crmPreflight,syncVerified} from './bitrix-sync.mjs';
import {lookupIntent,syncIntent} from './intent-enquiries.mjs';
export const statuses=['new','contacted','quoted','booked','closed'];
const digest=s=>createHash('sha256').update(s).digest();
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function filters(body){const destination=body.destination??'',status=body.status??'',start=body.start??'',end=body.end??'',offset=body.offset??0;if(typeof destination!=='string'||destination.length>100||typeof status!=='string'||(status&&!statuses.includes(status))||(start!==''&&!date(start))||(end!==''&&!date(end))||(start&&end&&start>end)||!Number.isInteger(offset)||offset<0||offset>1000000)throw Error('Invalid filters.');return {p_destination:destination.trim(),p_status:status,p_start:start,p_end:end,p_offset:offset,p_limit:50};}
const rpc=(d,name,body)=>d('rpc/'+name,{method:'POST',body:JSON.stringify(body)});
const str=(v,n=300)=>typeof v==='string'?v.slice(0,n):'';
const num=v=>Number.isInteger(v)&&v>=0&&v<=100000000?v:null;
const strings=(v,n=20)=>Array.isArray(v)?v.slice(0,n).filter(x=>typeof x==='string').map(x=>str(x,300)):[];
export function detailProjection(payload){const p=payload?.profile??{},g=payload?.group;return {profile:{destination:str(p.destination),departure_city:str(p.departure_city),start:str(g?.departure||p.start),end:g?'':str(p.end),trip_type:g?'Group tour':'Private / FIT',occasion:str(p.occasion),adults:num(p.adults),children:num(p.children),budget_per_person:num(p.budget_per_person),budget_flexible:p.budget_flexible===true,budget_pending_amount:num(p.budget_pending_amount),currency:str(p.currency,10),stay:str(p.stay),diet:str(p.diet),pace:str(p.pace),interests:strings(p.interests),inclusions:strings(p.inclusions),date_tentative:!g&&p.date_tentative===true},itinerary:Array.isArray(payload?.itinerary)?payload.itinerary.slice(0,60).map(d=>({day:num(d?.day),title:str(d?.title),city:str(d?.city),description:str(d?.description,12000),activities:strings(d?.activities,50)})):[]};}
/** @param {{db:typeof db}} dependencies @param {any} env */
export function makeEnquiryHandler(dependencies={db},env=process.env){return async req=>{
 if(env.NODE_ENV!=='development')return json({error:'Development dashboard only.'},404);
 const secret=env.MIO_ENQUIRY_ADMIN_CODE,provided=req.headers.get('x-mio-enquiry-code')||'';
 if(typeof secret!=='string'||secret.length<24||provided.length>256||!timingSafeEqual(digest(provided),digest(secret)))return json({error:'Invalid or unconfigured enquiry admin access code.'},401);
 if(req.method!=='POST')return json({error:'Method not allowed.'},405);
 if(req.headers.get('origin')!==new URL(req.url).origin)return json({error:'Cross-origin request denied.'},403);
 let body;try{const text=await req.text();if(text.length>10000)return json({error:'Request too large.'},413);body=JSON.parse(text);if(!body||typeof body!=='object'||Array.isArray(body))throw Error();}catch{return json({error:'Invalid request.'},400);}
 const d=dependencies.db;
 try{
 if(body.action==='list'||body.action==='export'){
 let f;try{f=filters(body);}catch{return json({error:'Invalid filters.'},400);}
 if(body.action==='export'){if(body.confirm!==true)return json({error:'Confirm authorised customer data export.'},400);f.p_limit=500;f.p_offset=0;}
 const result=await rpc(d,'mio_enquiry_list',f);if(!Array.isArray(result?.rows)||!Number.isSafeInteger(result.total)||result.total<0||result.rows.length>f.p_limit)throw Error('Invalid result');
 if(body.action==='export'&&result.total>500)return json({error:'More than 500 matching records. Narrow the filters before export.'},409);
 const metrics=body.action==='list'?await rpc(d,'mio_enquiry_metrics',{}):null;
 return json({rows:result.rows,total:result.total,metrics});
 }
 if(body.action==='crm_check'){const cfg=bitrixConfig(env);if(!cfg)return json({error:'Bitrix sync is disabled.'},409);return json(await crmPreflight(cfg,bitrixClient(cfg)));}
 if(['crm_sync','crm_reconcile'].includes(body.action)){if(!isId(body.id)||body.confirm!==true)return json({error:'Confirm authorised CRM operation.'},400);const cfg=bitrixConfig(env);if(!cfg)return json({error:'Bitrix sync is disabled.'},409);const options={reconcile:body.action==='crm_reconcile'};if(env.MIO_BITRIX_INTENT_CAPTURE_ENABLED==='true'&&await lookupIntent(d,body.id))return json(await syncIntent(d,body.id,cfg,bitrixClient(cfg),options));return json(await syncVerified(d,body.id,cfg,bitrixClient(cfg),options));}
 if(!['detail','status'].includes(body.action)||!isId(body.id))return json({error:'Invalid action or identifier.'},400);
 if(body.action==='status'){
 if(!statuses.includes(body.status)||!statuses.includes(body.previous)||body.confirm!==true)return json({error:'Confirm a valid status change.'},400);
 const rows=await d(`mio_verified_enquiries?itinerary_id=eq.${body.id}&followup_status=eq.${body.previous}&select=itinerary_id,followup_status,followup_updated_at`,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({followup_status:body.status,followup_updated_at:new Date().toISOString()})});
 if(rows?.length!==1)return json({error:'Enquiry changed or no longer exists. Refresh.'},409);return json({record:rows[0]});
 }
 const rows=await d(`mio_verified_enquiries?itinerary_id=eq.${body.id}&select=itinerary_id,session_id,phone,verified_at,followup_status,crm_status,crm_deal_id,crm_updated_at&limit=1`);if(rows?.length!==1)return json({error:'Verified enquiry not found.'},404);
 const e=rows[0];if(!isId(e.session_id))throw Error('Invalid session');
 const plans=await d(`mio_itinerary_vault?id=eq.${body.id}&session_id=eq.${e.session_id}&select=payload&limit=1`);if(plans?.length!==1)return json({error:'Stored itinerary unavailable.'},404);
 return json({record:{itinerary_id:e.itinerary_id,phone:e.phone,verified_at:e.verified_at,followup_status:e.followup_status,crm_status:e.crm_status,crm_deal_id:e.crm_deal_id,crm_updated_at:e.crm_updated_at,...detailProjection(plans[0].payload)}});
 }catch{return json({error:'Enquiry dashboard unavailable. Check migration and server configuration.'},503);}
};}
