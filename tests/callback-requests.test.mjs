import test from 'node:test';
import assert from 'node:assert/strict';
import {requestCallback,syncCallback} from '../lib/callback-requests.mjs';
import {bitrixClient} from '../lib/bitrix-sync.mjs';
const plan='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',session='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const deal={ID:'44',ORIGINATOR_ID:'YOUGOTRIP_MIO_AI',ORIGIN_ID:plan,ASSIGNED_BY_ID:'8'};
function fixture(over={}){
 let row={itinerary_id:plan,session_id:session,crm_status:'synced',crm_deal_id:44,callback_status:null,callback_claim:null,...over};
 const db=async(path,opts={})=>{
  if(!path.includes('itinerary_id=eq.'+plan))return [];
  const owner=path.match(/session_id=eq\.([^&]+)/)?.[1];
  if(owner&&owner!==row.session_id)return [];
  if(opts.method==='PATCH'){
   const status=path.match(/callback_status=eq\.([^&]+)/)?.[1],claim=path.match(/callback_claim=eq\.([^&]+)/)?.[1];
   if((path.includes('callback_status=is.null')&&row.callback_status!==null)||(status&&status!==row.callback_status)||(claim&&claim!==row.callback_claim))return [];
   row={...row,...JSON.parse(opts.body)};return [row];
  }
  return [row];
 };return {db,row:()=>row};
}
test('callback capture is session scoped and idempotent',async()=>{
 const f=fixture();
 assert.equal((await requestCallback(f.db,plan,plan)).status,'missing');
 assert.equal((await requestCallback(f.db,plan,session)).status,'requested');
 const stamp=f.row().callback_requested_at;
 assert.equal((await requestCallback(f.db,plan,session)).status,'requested');
 assert.equal(f.row().callback_requested_at,stamp);
});
test('callback creates one activity on existing deal and keeps CRM fields intact',async()=>{
 const f=fixture({callback_status:'pending'});const calls=[];
 const call=async(method,body)=>{calls.push(method);if(method==='crm.deal.get')return deal;assert.equal(method,'crm.activity.todo.add');assert.equal(body.ownerTypeId,2);assert.equal(body.ownerId,44);assert.equal(body.responsibleId,8);assert.match(body.description,new RegExp(plan));assert.ok(Date.parse(body.deadline)>Date.now());return {id:91};};
 const r=await syncCallback(f.db,plan,call,session);assert.equal(r.activity_id,91);assert.equal(f.row().crm_deal_id,44);assert.equal(f.row().callback_status,'synced');
 assert.equal((await syncCallback(f.db,plan,call,session)).activity_id,91);assert.deepEqual(calls,['crm.deal.get','crm.activity.todo.add']);
});
test('request waits for deal and disabled CRM',async()=>{
 const f=fixture({callback_status:'pending',crm_status:'pending',crm_deal_id:null});assert.equal((await syncCallback(f.db,plan,()=>assert.fail())).diagnostic,'waiting_for_deal');
 assert.equal((await syncCallback(fixture({callback_status:'pending'}).db,plan,null)).diagnostic,'crm_disabled');
});
test('origin mismatch never writes',async()=>{
 const f=fixture({callback_status:'pending'});const r=await syncCallback(f.db,plan,async(method)=>{assert.equal(method,'crm.deal.get');return {...deal,ORIGIN_ID:session};});assert.equal(r.status,'failed');
});
test('ambiguous write is held for review and never automatically retried',async()=>{
 const f=fixture({callback_status:'pending'});let writes=0;
 const call=async(method)=>{if(method==='crm.deal.get')return deal;writes++;throw Error('raw sensitive error');};
 const r=await syncCallback(f.db,plan,call);assert.equal(r.status,'review');assert.equal(r.diagnostic,'callback_activity_write_unconfirmed');assert.doesNotMatch(f.row().callback_error,/sensitive/);
 assert.equal((await syncCallback(f.db,plan,call)).status,'review');assert.equal(writes,1);
});
test('pre-write lookup failure allows retry',async()=>{
 const f=fixture({callback_status:'pending'});assert.equal((await syncCallback(f.db,plan,async()=>{throw Error('lookup failed');})).status,'failed');
 assert.equal((await syncCallback(f.db,plan,async(method)=>method==='crm.deal.get'?deal:{id:92})).status,'synced');
});
test('concurrent requests only create one activity',async()=>{
 const f=fixture({callback_status:'pending'});let writes=0;const call=async(method)=>{if(method==='crm.deal.get')return deal;writes++;return {id:93};};
 await Promise.all([syncCallback(f.db,plan,call),syncCallback(f.db,plan,call)]);assert.equal(writes,1);
});
test('Bitrix client supports only the two added callback methods',async()=>{
 const seen=[];const call=bitrixClient({base:'https://example.invalid/rest/1/fake/'},async(url)=>{seen.push(url);return Response.json({result:{id:1}});});
 await call('crm.deal.get',{});await call('crm.activity.todo.add',{});await assert.rejects(call('crm.deal.delete',{}));
 assert.equal(seen.length,2);
});
