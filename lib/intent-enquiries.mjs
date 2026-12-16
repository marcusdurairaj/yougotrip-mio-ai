import {createHash} from 'node:crypto';
import {isId,validPhone} from './whatsapp-unlock.mjs';
import {syncVerified} from './bitrix-sync.mjs';
import {validateContact} from '../public/itinerary-access/contact-validation.mjs';
export function contactDetails(raw){
 const result=validateContact(raw);
 if(result.error)throw Error(result.error);
 const {name,phone,email,location,marketing_consent}=result.contact;
 if(!validPhone(phone))throw Error('Enter a valid international mobile number.');
 return {name,phone,email,location,marketing_consent};
}
export function groupPlanId(session,group){
 if(!isId(session))throw Error('Invalid session');
 const hash=createHash('sha256').update(JSON.stringify([session,group.package_key,group.version,group.departure,group.profile])).digest('hex').slice(0,32);
 return [hash.slice(0,8),hash.slice(8,12),hash.slice(12,16),hash.slice(16,20),hash.slice(20)].join('-');
}
export async function lookupIntent(db,plan,session=''){
 if(!isId(plan)||(session&&!isId(session)))return null;
 const r=await db(`mio_intent_enquiries?itinerary_id=eq.${plan}${session?'&session_id=eq.'+session:''}&select=itinerary_id,session_id,phone,crm_status,crm_deal_id&limit=1`);
 return r?.[0]||null;
}
export async function captureIntent(db,plan,session,c){
 if(!isId(plan)||!isId(session))throw Error('Invalid plan');
 return db('rpc/mio_capture_intent',{method:'POST',body:JSON.stringify({p_plan:plan,p_session:session,p_phone:c.phone,p_name:c.name,p_email:c.email,p_location:c.location,p_marketing:c.marketing_consent})});
}
// Verified proof is read from the original OTP-only table. Never set verified based on capture.
export async function syncIntent(db,plan,config,call,options={}){
 const e=await lookupIntent(db,plan,options.session||'');
 if(!e)return {status:'missing'};
 const result=await syncVerified(db,plan,config,call,{...options,intent:true});
 if(result.status!=='synced')return result;
 const rows=await db(`mio_verified_enquiries?itinerary_id=eq.${plan}&session_id=eq.${e.session_id}&select=phone,crm_status,crm_deal_id&limit=1`);
 const v=rows?.[0];
 if(!v||v.phone!==e.phone)return result;
 if(v.crm_status==='synced'&&String(v.crm_deal_id)===String(result.deal_id))return result;
 try{
  // Do not change stage, sales assignment, consent or existing consultant comments.
  if(await call('crm.deal.update',{id:result.deal_id,fields:{SOURCE_DESCRIPTION:'Mio AI Travel Planner | WhatsApp verified'}})!==true)throw Error('Update not confirmed');
  await db(`mio_verified_enquiries?itinerary_id=eq.${plan}&session_id=eq.${e.session_id}`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({crm_status:'synced',crm_deal_id:result.deal_id,crm_updated_at:new Date().toISOString(),crm_claim:null})});
  return result;
 }catch{return {...result,verification_update:'pending'};}
}
