import {authorizePlanner} from '../../../lib/pilot-access.mjs';
import {NextRequest,NextResponse} from 'next/server';
import {db} from '../../../lib/service.mjs';
import {findSession,createSession,ownedPlan,isId} from '../../../lib/whatsapp-unlock.mjs';
import {cleanProfile,stepValid,localToday} from '../../../lib/planner.mjs';
import {findGroupPackages} from '../../../lib/group-packages.mjs';
import {bitrixConfig,bitrixClient,crmPreflight} from '../../../lib/bitrix-sync.mjs';
import {contactDetails,groupPlanId,captureIntent,syncIntent} from '../../../lib/intent-enquiries.mjs';
import {requestCallback,syncCallback} from '../../../lib/callback-requests.mjs';
import {feedbackStatus,submitFeedback,validateFeedback} from '../../../lib/itinerary-feedback.mjs';
export const runtime='nodejs';
const shortDb=(path:string,opts:any={})=>db(path,opts,5000);
export async function POST(req:NextRequest){
 let token:string|undefined;
 const reply=(body:object,status=200)=>{const r=NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});if(token)r.cookies.set('mio_session',token,{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',path:'/',maxAge:86400});return r;};
 try{
  const text=await req.text();if(text.length>20000)return reply({error:'Request too large.'},413);
  let body;try{body=JSON.parse(text);}catch{return reply({error:'Invalid request.'},400);}
  if(!body||typeof body!=='object'||Array.isArray(body))return reply({error:'Invalid request.'},400);
  if(['list','check','retry','reconcile','recover','callback-retry'].includes(body.action)){
   const gate=await authorizePlanner(req,'admin',shortDb,process.env,true);if(gate)return reply({error:gate.error},gate.status);
   if(body.action==='list'){
    const rows=await shortDb('mio_intent_enquiries?select=itinerary_id,crm_status,crm_deal_id,created_at,crm_updated_at,crm_error,callback_status,callback_requested_at,callback_activity_id,callback_error,feedback_rating,feedback_topic,feedback_note,feedback_submitted_at&order=created_at.desc&limit=50');
    return reply({rows});
   }
   if(body.action==='check'){const cfg=bitrixConfig();if(!cfg)return reply({error:'Bitrix is disabled.'},409);return reply(await crmPreflight(cfg,bitrixClient(cfg)));}
   if(!isId(body.itinerary_id)||body.confirm!==true)return reply({error:'Confirm the CRM operation.'},400);
   if(body.action==='recover'&&body.confirm_no_deal!==true)return reply({error:'Confirm that CRM was inspected for a prior deal before recovery.'},400);
   const config=bitrixConfig();if(!config)return reply({error:'Bitrix is disabled.'},409);
   if(body.action==='callback-retry')return reply(await syncCallback(shortDb,body.itinerary_id,bitrixClient(config)));
   return reply(await syncIntent(shortDb,body.itinerary_id,config,bitrixClient(config),{reconcile:body.action==='reconcile',recover:body.action==='recover'}));
  }
  const gate=await authorizePlanner(req,'intent',shortDb,process.env,true);if(gate)return reply({error:gate.error},gate.status);
  if(body.action==='feedback'||body.action==='feedback-status'){
   const plan=body.itinerary_id;
   const session=await findSession(shortDb,req.cookies.get('mio_session')?.value);
   if(!session||!isId(plan)||!await ownedPlan(shortDb,plan,session.id))return reply({error:'Trip preview expired or unavailable.'},404);
   if(body.action==='feedback'){try{validateFeedback(body.feedback);}catch(e){return reply({error:e instanceof Error?e.message:'Invalid feedback.'},400);}}
   const result=body.action==='feedback'?await submitFeedback(shortDb,plan,session.id,body.feedback):await feedbackStatus(shortDb,plan,session.id);
   if(result.status==='missing')return reply({error:'Capture your enquiry first.'},409);
   if(body.action==='feedback'&&result.status!=='submitted')return reply({error:'Feedback not confirmed. Please retry.'},503);
   return reply(result);
  }
  if(body.action==='callback'){
   const plan=body.itinerary_id;
   const session=await findSession(shortDb,req.cookies.get('mio_session')?.value);
   if(body.confirm!==true||!session||!isId(plan)||!await ownedPlan(shortDb,plan,session.id))return reply({error:'Trip preview expired or unavailable.'},404);
   const saved=await requestCallback(shortDb,plan,session.id);
   if(saved.status!=='requested')return reply({error:'Capture your enquiry first.'},409);
   if(process.env.MIO_BITRIX_AUTO_SYNC==='true'){
    try{const cfg=bitrixConfig();if(cfg)await syncCallback(shortDb,plan,bitrixClient(cfg),session.id);}catch{console.warn('[Mio callback] Request saved; check restricted CRM diagnostics.');}
   }
   return reply({status:'requested'});
  }
  if(body.action!=='capture')return reply({error:'Invalid action.'},400);
  let c;try{c=contactDetails(body.contact);}catch(e){return reply({error:e instanceof Error?e.message:'Invalid contact details.'},400);}
  let session=await findSession(shortDb,req.cookies.get('mio_session')?.value);
  let plan=body.itinerary_id;
  if(!plan&&body.group){
   const g=body.group,profile=cleanProfile(g.profile);
   if(!stepValid('travellers',profile,localToday())||profile.child_ages.length!==profile.children||!profile.child_ages.every(a=>Number.isInteger(a)&&a>=0&&a<=17)||!profile.diet||profile.suggested_fields.includes('diet'))return reply({error:'Confirm traveller composition and dietary preference first.'},400);
   const packages=await findGroupPackages(profile);
   const selected=packages.find((p:any)=>p.package_key===g.package_key&&p.version===g.version&&p.complete&&p.departures.includes(g.departure));
   if(!selected)return reply({error:'Select a current published departure and complete package.'},400);
   if(!session){const fresh=await createSession(shortDb);session=fresh.session;token=fresh.token;}
   const group={package_key:selected.package_key,version:selected.version,departure:g.departure,profile};
   plan=groupPlanId(session.id,group);
   await shortDb('mio_itinerary_vault?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=minimal'},body:JSON.stringify({id:plan,session_id:session.id,payload:{itinerary:selected.itinerary,profile,group:{package_key:selected.package_key,version:selected.version,departure:g.departure}}})});
  }
  if(!session||!isId(plan)||!await ownedPlan(shortDb,plan,session.id))return reply({error:'Trip preview expired or unavailable. Build it again.'},404);
  const status=await captureIntent(shortDb,plan,session.id,c);
  if(status==='limited')return reply({error:'Too many enquiries. Please try later.'},429);
  if(status==='conflict')return reply({error:'This itinerary was already submitted with other contact details. Use the original details or start a new trip.'},409);
  if(status!=='captured')return reply({error:'Unable to capture this enquiry.'},503);
  // Persisted first. A CRM failure must not block the preview. No OTP call here.
  if(process.env.MIO_BITRIX_AUTO_SYNC==='true'){try{const config=bitrixConfig();if(config)await syncIntent(shortDb,plan,config,bitrixClient(config),{session:session.id});}catch{console.warn('[Mio CRM] Auto-sync interrupted; check restricted CRM diagnostics.');}}
  return reply({status:'captured',itinerary_id:plan});
 }catch{return reply({error:'Unable to save your enquiry. Please try again.'},503);}
}
