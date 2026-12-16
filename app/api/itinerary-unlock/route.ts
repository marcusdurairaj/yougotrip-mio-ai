import {authorizePlanner} from '../../../lib/pilot-access.mjs';
import {NextRequest,NextResponse} from 'next/server';
import {randomUUID} from 'node:crypto';
import {db} from '../../../lib/service.mjs';
import {findGroupPackages} from '../../../lib/group-packages.mjs';
import {cleanProfile} from '../../../lib/planner.mjs';
import {isId,validPhone,validOtp,senderConfig,findSession,createSession,ownedPlan,unlockedPlan,reserveAndSend,verifyChallenge} from '../../../lib/whatsapp-unlock.mjs';
import {bitrixConfig,bitrixClient,syncVerified} from '../../../lib/bitrix-sync.mjs';
import {lookupIntent,syncIntent} from '../../../lib/intent-enquiries.mjs';
export const runtime='nodejs';
export async function POST(req:NextRequest){
 let newToken:string|undefined;
 const respond=(body:object,status=200)=>{const r=NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});if(newToken)r.cookies.set('mio_session',newToken,{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',path:'/',maxAge:86400});return r;};
 try{
  if(process.env.MIO_WHATSAPP_UNLOCK_ENABLED!=='true')return respond({error:'WhatsApp unlock is not enabled.'},503);
  const gate=await authorizePlanner(req,'otp',db,process.env,true);if(gate)return respond({error:gate.error},gate.status);
  const config=senderConfig();const text=await req.text();if(text.length>20000)return respond({error:'Request too large.'},413);
  let body;try{body=JSON.parse(text);}catch{return respond({error:'Invalid request.'},400);}
  if(!body||!['send','verify','retrieve'].includes(body.action))return respond({error:'Invalid action.'},400);
  if(body.action==='send'&&(!validPhone(body.phone)||body.consent!==true))return respond({error:'Enter your WhatsApp number with country code and agree to receive the verification code.'},400);
  let session=await findSession(db,req.cookies.get('mio_session')?.value);let plan=body.itinerary_id;
  if(body.action==='send'&&!plan&&body.group){
   if(process.env.MIO_BITRIX_INTENT_CAPTURE_ENABLED==='true')return respond({error:'View the itinerary and submit your contact details first.'},400);
   const g=body.group;const profile=cleanProfile(g.profile);const packages=await findGroupPackages(profile);const selected=packages.find((p:any)=>p.package_key===g.package_key&&p.version===g.version&&p.complete&&p.departures.includes(g.departure));
   if(!selected)return respond({error:'Select a current published departure and complete package first.'},400);
   if(!session){const fresh=await createSession(db);session=fresh.session;newToken=fresh.token;}
   // Store a server-selected package snapshot, never client-submitted itinerary text.
   plan=randomUUID();await db('mio_itinerary_vault',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({id:plan,session_id:session.id,payload:{itinerary:selected.itinerary,profile,group:{package_key:selected.package_key,version:selected.version,departure:g.departure}}})});
  }
  if(!session||!isId(plan)||!await ownedPlan(db,plan,session.id))return respond({error:'Preview expired or unavailable. Generate a new preview.'},404);
  const existing=await unlockedPlan(db,plan,session.id);if(existing)return respond({status:'verified',itinerary_id:plan,itinerary:existing});
  if(body.action==='retrieve')return respond({error:'Verification required.'},403);
  if(body.action==='send'){
   const intent=await lookupIntent(db,plan,session.id);
   if(!intent&&process.env.MIO_BITRIX_INTENT_CAPTURE_ENABLED==='true')return respond({error:'View the itinerary and submit your contact details first.'},400);
   if(intent&&intent.phone!==body.phone)return respond({error:'Use the same WhatsApp number entered for this itinerary.'},400);
   const result=await reserveAndSend(db,config,plan,session.id,body.phone);
   if(result.status==='sent')return respond({...result,itinerary_id:plan,expires_in:300,resend_after:60});
   if(result.status==='limited')return respond({error:'Too many requests. Please wait before requesting another code.',itinerary_id:plan},429);
   return respond({error:'Unable to send the verification code. Please try again later.',itinerary_id:plan},503);
  }
  if(!isId(body.challenge_id)||!validOtp(body.otp))return respond({error:'Enter the six-digit verification code.'},400);
  const result=await verifyChallenge(db,config.secret,plan,session.id,body.challenge_id,body.otp);
  if(result?.status!=='verified'||!Array.isArray(result.itinerary))return respond({error:'Incorrect, expired or exhausted code. Try again or request a new code.'},400);
  // OTP verification is committed before the optional CRM attempt. CRM failures never revoke access.
  if(process.env.MIO_BITRIX_AUTO_SYNC==='true'){try{const crm=bitrixConfig();if(crm){const shortDb=(path:string,opts:any)=>db(path,opts,3000);const intent=await lookupIntent(shortDb,plan,session.id);if(intent)await syncIntent(shortDb,plan,crm,bitrixClient(crm),{session:session.id});else await syncVerified(shortDb,plan,crm,bitrixClient(crm),{session:session.id});}}catch{ /* Pending/review state remains available for the admin. */ }}
  return respond({status:'verified',itinerary_id:plan,itinerary:result.itinerary});
 }catch{return respond({error:'Verification unavailable. Check the server configuration.'},503);}
}
