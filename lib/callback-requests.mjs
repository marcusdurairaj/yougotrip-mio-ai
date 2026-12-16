import {randomUUID} from 'node:crypto';
import {isId} from './whatsapp-unlock.mjs';
const positiveId=v=>/^\d+$/.test(String(v))&&Number.isSafeInteger(Number(v))&&Number(v)>0?Number(v):null;
const fields='itinerary_id,session_id,crm_status,crm_deal_id,callback_status,callback_requested_at,callback_activity_id,callback_claim';
const pathFor=(plan,session='')=>`mio_intent_enquiries?itinerary_id=eq.${plan}${session?'&session_id=eq.'+session:''}`;
const now=()=>new Date().toISOString();
const patch=(db,path,body)=>db(path,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(body)});
async function read(db,path){const rows=await db(path+'&select='+fields+'&limit=1');return rows?.length===1?rows[0]:null;}
/** Record one explicit customer request per itinerary. Does not create a deal. */
export async function requestCallback(db,plan,session){
 if(!isId(plan)||!isId(session))return {status:'missing'};
 const path=pathFor(plan,session),row=await read(db,path);
 if(!row)return {status:'missing'};
 if(row.callback_status)return {status:'requested'};
 const stamp=now();
 const changed=await patch(db,path+'&callback_status=is.null',{callback_status:'pending',callback_requested_at:stamp,callback_updated_at:stamp});
 if(changed?.length===1)return {status:'requested'};
 return (await read(db,path))?.callback_status?{status:'requested'}:{status:'missing'};
}
/** Claim an existing request, then add a To-do to its origin-matched CRM deal. Never repeat ambiguous writes. */
export async function syncCallback(db,plan,call,session=''){
 if(!isId(plan)||(session&&!isId(session)))return {status:'missing'};
 const path=pathFor(plan,session),row=await read(db,path);
 if(!row?.callback_status)return {status:'missing'};
 if(row.callback_status==='synced')return {status:'synced',activity_id:row.callback_activity_id};
 if(!['pending','failed'].includes(row.callback_status))return {status:row.callback_status};
 const deal=positiveId(row.crm_deal_id);
 if(row.crm_status!=='synced'||!deal)return {status:'pending',diagnostic:'waiting_for_deal'};
 if(!call)return {status:'pending',diagnostic:'crm_disabled'};
 const claim=randomUUID();
 const claimed=await patch(db,path+'&callback_status=eq.'+row.callback_status,{callback_status:'syncing',callback_claim:claim,callback_updated_at:now(),callback_error:null});
 if(claimed?.length!==1)return {status:'busy'};
 const finish=async(status,activity=null,diagnostic=null)=>{
  const result=await patch(db,path+'&callback_status=eq.syncing&callback_claim=eq.'+claim,{callback_status:status,callback_activity_id:activity,callback_error:diagnostic,callback_claim:null,callback_updated_at:now()});
  return result?.length===1?{status,activity_id:activity,...(diagnostic?{diagnostic}:{})}:{status:'review',diagnostic:'callback_database_finish_unconfirmed'};
 };
 let write=false;
 try{
  const existing=await call('crm.deal.get',{id:deal});
  if(positiveId(existing?.ID)!==deal||existing?.ORIGINATOR_ID!=='YOUGOTRIP_MIO_AI'||existing?.ORIGIN_ID!==plan)return await finish('failed',null,'callback_deal_origin_mismatch');
  const responsible=positiveId(existing.ASSIGNED_BY_ID);
  // The deadline is an internal follow-up target, not a customer-facing SLA.
  const deadline=new Date(Date.now()+2*60*60*1000).toISOString();
  write=true;
  const result=await call('crm.activity.todo.add',{ownerTypeId:2,ownerId:deal,deadline,title:'Mio AI: Customer requested a callback',description:'Customer explicitly requested a callback about this travel enquiry. Use the contact details on the deal; check the verification status before contacting. Mio enquiry ID: '+plan,...(responsible?{responsibleId:responsible}:{})});
  const activity=positiveId(result?.id);
  if(!activity)return await finish('review',null,'callback_activity_acceptance_unconfirmed');
  return await finish('synced',activity);
 }catch{
  try{return await finish(write?'review':'failed',null,write?'callback_activity_write_unconfirmed':'callback_deal_lookup_failed');}
  catch{return {status:'review',diagnostic:'callback_database_finish_unconfirmed'};}
 }
}
