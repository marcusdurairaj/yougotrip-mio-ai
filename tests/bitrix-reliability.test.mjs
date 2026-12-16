import test from 'node:test';
import assert from 'node:assert/strict';
import {bitrixConfig,bitrixClient,syncVerified,dealFields} from '../lib/bitrix-sync.mjs';
const config=bitrixConfig({MIO_BITRIX_ENABLED:'true',MIO_BITRIX_WEBHOOK:'https://example.invalid/rest/1/fake/'});
const plan='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',session='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const payload={profile:{destination:'Bali',adults:2,children:0},itinerary:[{day:1}]};
function fixture(over={}){
 let row={itinerary_id:plan,session_id:session,phone:'+919000000000',customer_name:'Test',email:'',customer_location:'',marketing_consent:false,crm_status:'pending',crm_claim:null,crm_deal_id:null,crm_updated_at:'2020-01-01T00:00:00Z',...over};
 const db=async(path,opts={})=>{
  if(path.startsWith('mio_itinerary_vault'))return [{payload}];
  if(opts.method==='PATCH'){
   const state=path.match(/crm_status=eq\.([^&]+)/)?.[1],claim=path.match(/crm_claim=eq\.([^&]+)/)?.[1];
   if(state!==row.crm_status||(claim&&claim!==row.crm_claim)||(path.includes('crm_claim=is.null')&&row.crm_claim!==null))return [];
   row={...row,...JSON.parse(opts.body)};return [row];
  }
  return [row];
 };return {db,row:()=>row};
}
test('each Bitrix request gets an independent abort signal',async()=>{
 const signals=[];const call=bitrixClient(config,async(url,opts)=>{signals.push(opts.signal);return Response.json({result:[]});});
 await call('crm.deal.list',{});await call('crm.duplicate.findbycomm',{});
 assert.notEqual(signals[0],signals[1]);assert.equal(signals[0].aborted,false);assert.equal(signals[1].aborted,false);
});
test('API error retains method, safe code and field identifier only',async()=>{
 const f=fixture();const call=bitrixClient(config,async(url)=>{
  if(url.endsWith('crm.deal.list.json'))return Response.json({result:[]});
  if(url.endsWith('crm.duplicate.findbycomm.json'))return Response.json({result:{CONTACT:[25]}});
  return Response.json({error:'ERROR_REQUIRED_FIELD',error_description:'private@example.invalid secret-token UF_CRM_1780724381449'},{status:400});
 });
 const r=await syncVerified(f.db,plan,config,call,{intent:true});
 assert.equal(r.status,'review');assert.equal(r.diagnostic,'crm.deal.add:http_400:ERROR_REQUIRED_FIELD:UF_CRM_1780724381449');
 assert.equal(f.row().crm_error,r.diagnostic);assert.doesNotMatch(r.diagnostic,/private|secret/);
});
test('explicit stale review recovery checks origin and contacts, then writes one deal',async()=>{
 const f=fixture({crm_status:'review',crm_claim:session});const calls=[];
 const call=async(method,body)=>{calls.push(method);if(method==='crm.deal.list')return [];if(method==='crm.duplicate.findbycomm')return {CONTACT:[25]};if(method==='crm.deal.add'){assert.deepEqual(body.fields.CONTACT_IDS,[25]);return 44;}assert.fail(method);};
 const r=await syncVerified(f.db,plan,config,call,{intent:true,recover:true});
 assert.equal(r.deal_id,44);assert.equal(f.row().crm_claim,null);assert.deepEqual(calls,['crm.deal.list','crm.duplicate.findbycomm','crm.deal.add']);
 assert.equal((await syncVerified(f.db,plan,config,call,{intent:true})).deal_id,44);assert.equal(calls.length,3);
});
test('review recovery with matching origin never creates another deal',async()=>{
 const f=fixture({crm_status:'review',crm_claim:session});const r=await syncVerified(f.db,plan,config,async(method)=>{assert.equal(method,'crm.deal.list');return [{ID:78,ORIGINATOR_ID:'YOUGOTRIP_MIO_AI',ORIGIN_ID:plan}];},{intent:true,recover:true});
 assert.equal(r.deal_id,78);
});
test('review recovery cannot run during cooldown or from pending',async()=>{
 const f=fixture({crm_status:'review',crm_updated_at:new Date().toISOString()});
 assert.equal((await syncVerified(f.db,plan,config,()=>assert.fail(),{intent:true,recover:true})).status,'busy');
 assert.equal((await syncVerified(fixture().db,plan,config,()=>assert.fail(),{intent:true,recover:true})).status,'invalid');
});
test('recovery read error retains review lock and no write occurs',async()=>{
 const f=fixture({crm_status:'review',crm_claim:session});const r=await syncVerified(f.db,plan,config,async(method)=>{assert.equal(method,'crm.deal.list');throw Error('raw private error');},{intent:true,recover:true});
 assert.equal(r.status,'review');assert.equal(f.row().crm_status,'review');assert.equal(f.row().crm_error,'crm.deal.list:operation_not_confirmed');
});
test('ordinary pending record cannot bypass review lock',async()=>{
 const f=fixture();const db=async(path,opts={})=>{if(opts.method==='PATCH')throw Error('private database details');return f.db(path,opts);};
 const r=await syncVerified(db,plan,config,()=>assert.fail(),{intent:true});
 assert.equal(r.status,'busy');assert.match(r.diagnostic,/database_claim_failed/);assert.doesNotMatch(r.diagnostic,/private/);
});

test('multiple valid matches create one unlinked intent deal and persist contact-link warning',async()=>{
 const f=fixture({crm_status:'review',crm_claim:session,marketing_consent:false,email:'test@example.invalid'});
 const calls=[];
 const call=async(method,body)=>{
  calls.push(method);
  if(method==='crm.deal.list')return [];
  if(method==='crm.duplicate.findbycomm')return {CONTACT:[101,102,103,104,105,106]};
  if(method==='crm.deal.add'){
   const fields=body.fields;
   assert.equal('CONTACT_IDS' in fields,false);
   assert.equal('CONTACT_ID' in fields,false);
   assert.equal(fields.UF_CRM_1780724328460,'Test');
   assert.equal(fields.UF_CRM_1780724381449,9000000000);
   assert.equal(fields.UF_CRM_1780724503933,'test@example.invalid');
   assert.equal(fields.UF_CRM_1796190910822,'NO');
   assert.equal(fields.ORIGIN_ID,plan);
   assert.match(fields.COMMENTS,/CONTACT LINK REQUIRED/);
   assert.match(fields.COMMENTS,/\+919000000000/);
   return 99;
  }
  assert.fail(method);
 };
 const r=await syncVerified(f.db,plan,config,call,{intent:true,recover:true});
 assert.equal(r.status,'synced');assert.equal(r.deal_id,99);
 assert.equal(f.row().crm_error,'contact_link_pending:multiple_matching_contacts');
 assert.equal(f.row().crm_claim,null);
 assert.equal((await syncVerified(f.db,plan,config,call,{intent:true})).deal_id,99);
 assert.deepEqual(calls,['crm.deal.list','crm.duplicate.findbycomm','crm.deal.add']);
});
test('invalid contact ID still blocks intent deal creation',async()=>{
 const f=fixture();
 const r=await syncVerified(f.db,plan,config,async(method)=>{
  if(method==='crm.deal.list')return [];
  if(method==='crm.duplicate.findbycomm')return {CONTACT:[25,'bad']};
  assert.fail(method);
 },{intent:true});
 assert.equal(r.status,'review');assert.equal(f.row().crm_deal_id,null);
});
test('verified-only sync still requires unambiguous contact',async()=>{
 const f=fixture();
 const r=await syncVerified(f.db,plan,config,async(method)=>{
  if(method==='crm.deal.list')return [];
  if(method==='crm.duplicate.findbycomm')return {CONTACT:[25,26]};
  assert.fail(method);
 });
 assert.equal(r.status,'review');
});
test('empty duplicate result creates contact before linked deal',async()=>{
 const f=fixture();const calls=[];
 const r=await syncVerified(f.db,plan,config,async(method,body)=>{
  calls.push(method);
  if(method==='crm.deal.list'||method==='crm.duplicate.findbycomm')return [];
  if(method==='crm.contact.add')return 25;
  if(method==='crm.deal.add'){assert.deepEqual(body.fields.CONTACT_IDS,[25]);return 33;}
  assert.fail(method);
 },{intent:true});
 assert.equal(r.deal_id,33);assert.deepEqual(calls,['crm.deal.list','crm.duplicate.findbycomm','crm.contact.add','crm.deal.add']);
});
test('unlinked deal requires explicit intent flag and null contact',()=>{
 const e={itinerary_id:plan,phone:'+919000000000',customer_name:'Test'};
 assert.throws(()=>dealFields(config,e,payload,null,true));
 assert.throws(()=>dealFields(config,{...e,intent_capture:true},payload,null));
 assert.throws(()=>dealFields(config,{...e,intent_capture:true},payload,'bad',true));
 const f=dealFields(config,{...e,intent_capture:true,phone:'+12025550123'},payload,null,true);
 assert.match(f.COMMENTS,/\+12025550123/);assert.equal(f.UF_CRM_1780724381449,undefined);
});
