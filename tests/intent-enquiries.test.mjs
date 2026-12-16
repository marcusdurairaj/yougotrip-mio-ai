import test from 'node:test';
import assert from 'node:assert/strict';
import {contactDetails,groupPlanId,captureIntent,syncIntent} from '../lib/intent-enquiries.mjs';
import {dealFields,bitrixConfig} from '../lib/bitrix-sync.mjs';
import {intentRequest} from '../public/itinerary-access/intent.mjs';
import {readFileSync} from 'node:fs';
const plan='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',session='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const contact={name:'Test Traveller',phone:'+919000000000',email:'test@example.invalid',location:'Coimbatore',contact_consent:true,marketing_consent:false};
const config=bitrixConfig({MIO_BITRIX_ENABLED:'true',MIO_BITRIX_WEBHOOK:'https://example.invalid/rest/1/fake/'});
const payload={profile:{destination:'Bali',adults:2,children:1,start:'2027-03-25',end:'2027-03-29',stay:'4 Star',departure_city:'Coimbatore',diet:'Vegetarian',pace:'Relaxed',budget_per_person:80000,currency:'INR'},itinerary:Array.from({length:5},(_,i)=>({day:i+1}))};
test('contact validation separates enquiry permission and optional marketing',()=>{
 assert.equal(contactDetails(contact).marketing_consent,false);
 assert.equal(contactDetails({...contact,phone:'+91 90000 00000'}).phone,contact.phone);
 assert.equal(contactDetails({...contact,location:'',email:''}).location,'');
 for(const override of [{contact_consent:false},{phone:'9000000000'},{phone:'+91900000000'},{name:''},{name:' '},{name:'<script>'},{email:'wrong'},{location:'<script>'},{marketing_consent:'yes'}])assert.throws(()=>contactDetails({...contact,...override}));
});
test('group snapshot ID deterministic within the same session and selection',()=>{
 const g={package_key:'bali',version:1,departure:'2027-03-25',profile:payload.profile};
 assert.equal(groupPlanId(session,g),groupPlanId(session,g));
 assert.notEqual(groupPlanId(session,g),groupPlanId(session,{...g,departure:'2027-03-26'}));
 assert.notEqual(groupPlanId(session,g),groupPlanId(plan,g));
});
test('capture uses intent RPC and never writes OTP verification',async()=>{
 const result=await captureIntent(async(path,opts)=>{assert.equal(path,'rpc/mio_capture_intent');const b=JSON.parse(opts.body);assert.equal(b.p_marketing,false);assert.equal(b.p_plan,plan);return 'captured';},plan,session,contactDetails(contact));
 assert.equal(result,'captured');
});
test('intent field mapping uses confirmed enum IDs, no guessed hotel, and no revenue',()=>{
 const e={itinerary_id:plan,phone:contact.phone,customer_name:contact.name,email:contact.email,customer_location:contact.location,marketing_consent:false,intent_capture:true};
 const f=dealFields(config,e,payload,10);
 assert.equal(f.STAGE_ID,'C3:NEW');assert.equal(f.UF_CRM_1780724856135,401);assert.equal(f.UF_CRM_68E73CE9BB2EA,305);assert.equal(f.UF_CRM_68E73CE9C9ABC,325);assert.equal(f.UF_CRM_68E73CE9AED15,287);assert.equal(f.UF_CRM_1780724601544,391);assert.equal(f.UF_CRM_1780724620035,'3');
 assert.equal(f.UF_CRM_1780724381449,9000000000);assert.equal(f.UF_CRM_1796190910822,'NO');assert.equal(f.UF_CRM_1780725194182,undefined);assert.equal(f.OPPORTUNITY,undefined);assert.match(f.SOURCE_DESCRIPTION,/pending/);assert.match(f.COMMENTS,/View Itinerary/);
 const other=dealFields(config,{...e,phone:'+12025550123',marketing_consent:true},{...payload,profile:{...payload.profile,stay:'Comfort',destination:'Unlisted destination'}},10);
 assert.equal(other.UF_CRM_68E73CE9AED15,undefined);assert.equal(other.UF_CRM_68E73CE9BB2EA,undefined);assert.equal(other.UF_CRM_1780724381449,undefined);assert.equal(other.UF_CRM_1796190910822,'YES');
});
test('capture client posts only intent action and does not call OTP',async()=>{
 const r=await intentRequest({code:'fake',itineraryId:plan,contact},async(url,init)=>{assert.equal(url,'/api/intent-enquiries');const b=JSON.parse(init.body);assert.equal(b.action,'capture');assert.equal(b.itinerary_id,plan);return Response.json({status:'captured',itinerary_id:plan});});
 assert.equal(r.itinerary_id,plan);
});
function fixture(){
 let e={itinerary_id:plan,session_id:session,phone:contact.phone,customer_name:contact.name,email:contact.email,customer_location:contact.location,marketing_consent:false,crm_status:'pending',crm_deal_id:null,crm_claim:null,crm_updated_at:'2020-01-01T00:00:00Z'};
 let v=null;const calls=[];
 const db=async(path,opts={})=>{
  if(path.startsWith('mio_itinerary_vault'))return [{payload}];
  if(path.startsWith('mio_verified_enquiries')){if(opts.method==='PATCH'){v={...v,...JSON.parse(opts.body)};return null;}return v?[v]:[];}
  assert.match(path,/mio_intent_enquiries/);
  if(opts.method==='PATCH'){
   const status=path.match(/crm_status=eq\.([^&]+)/)?.[1],claim=path.match(/crm_claim=eq\.([^&]+)/)?.[1];
   if(status!==e.crm_status||(claim&&claim!==e.crm_claim))return [];
   e={...e,...JSON.parse(opts.body)};return [e];
  }
  return [e];
 };
 const call=async(method,body)=>{
  calls.push([method,body]);
  if(method==='crm.deal.list')return [];
  if(method==='crm.duplicate.findbycomm')return [];
  if(method==='crm.contact.add'){assert.equal(body.fields.NAME,contact.name);return 10;}
  if(method==='crm.deal.add')return 20;
  if(method==='crm.deal.update')return true;
  assert.fail(method);
 };
 return {db,call,calls,verify:()=>{v={phone:contact.phone,crm_status:'pending'};},verified:()=>v};
}
test('pre-OTP capture creates one deal; verification updates same deal without stage change',async()=>{
 const f=fixture();let r=await syncIntent(f.db,plan,config,f.call,{session});
 assert.equal(r.deal_id,20);assert.equal(f.verified(),null);
 r=await syncIntent(f.db,plan,config,f.call,{session});assert.equal(r.deal_id,20);
 assert.equal(f.calls.filter(x=>x[0]==='crm.deal.add').length,1);
 assert.equal(f.calls.filter(x=>x[0]==='crm.deal.update').length,0);
 f.verify();r=await syncIntent(f.db,plan,config,f.call,{session});
 assert.equal(f.verified().crm_deal_id,20);
 assert.deepEqual(f.calls.find(x=>x[0]==='crm.deal.update')[1],{id:20,fields:{SOURCE_DESCRIPTION:'Mio AI Travel Planner | WhatsApp verified'}});
 await syncIntent(f.db,plan,config,f.call,{session});
 assert.equal(f.calls.filter(x=>x[0]==='crm.deal.update').length,1);
});
test('migration keeps unverified intent separate from OTP table',()=>{
 const sql=readFileSync('supabase/015_mio_intent_capture.sql','utf8');
 assert.match(sql,/mio_intent_enquiries enable row level security/);assert.doesNotMatch(sql,/insert into public\.mio_verified_enquiries/);
 const otp=readFileSync('lib/whatsapp-unlock.mjs','utf8');assert.match(otp,/mio_verified_enquiries/);assert.doesNotMatch(otp,/mio_intent_enquiries/);
});
