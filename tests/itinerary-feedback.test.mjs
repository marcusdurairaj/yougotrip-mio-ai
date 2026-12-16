import test from 'node:test';
import assert from 'node:assert/strict';
import {validateFeedback,feedbackStatus,submitFeedback} from '../lib/itinerary-feedback.mjs';
const plan='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',session='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const feedback={rating:4,topic:'ease',note:'Helpful planning'};
function fixture(){
 let row={itinerary_id:plan,session_id:session,feedback_submitted_at:null,crm_deal_id:55,callback_status:'synced',marketing_consent:false};
 let writes=0;
 const db=async(path,opts={})=>{
  if(!path.includes('itinerary_id=eq.'+row.itinerary_id)||!path.includes('session_id=eq.'+row.session_id))return [];
  if(opts.method==='PATCH'){
   if(path.includes('feedback_submitted_at=is.null')&&row.feedback_submitted_at)return [];
   writes++;row={...row,...JSON.parse(opts.body)};return [row];
  }
  return [{feedback_submitted_at:row.feedback_submitted_at}];
 };
 return {db,row:()=>row,writes:()=>writes};
}
test('valid feedback normalises optional values and trims notes',()=>{
 assert.deepEqual(validateFeedback({rating:5}),{feedback_rating:5,feedback_topic:null,feedback_note:''});
 assert.equal(validateFeedback({...feedback,note:'  good  '}).feedback_note,'good');
});
test('invalid scores, topics, notes and oversized input fail validation',()=>{
 for(const x of [null,[],{}, {rating:'5'},{rating:0},{rating:6},{rating:1.5},{rating:5,topic:'bad'},{rating:5,topic:{}},{rating:5,note:3},{rating:5,note:'x'.repeat(601)}])assert.throws(()=>validateFeedback(x));
});
test('invalid feedback cannot cause writes',async()=>{const f=fixture();await assert.rejects(submitFeedback(f.db,plan,session,{rating:0}));assert.equal(f.writes(),0);});
test('status and writes require correct itinerary and session',async()=>{
 const f=fixture();assert.equal((await feedbackStatus(f.db,plan,plan)).status,'missing');
 assert.equal((await submitFeedback(f.db,plan,plan,feedback)).status,'missing');
 assert.equal((await submitFeedback(f.db,'invalid',session,feedback)).status,'missing');
 assert.equal(f.writes(),0);
});
test('feedback capture does not change existing CRM, callback or consent fields',async()=>{
 const f=fixture();assert.equal((await feedbackStatus(f.db,plan,session)).status,'available');
 assert.equal((await submitFeedback(f.db,plan,session,feedback)).status,'submitted');
 assert.equal((await feedbackStatus(f.db,plan,session)).status,'submitted');
 assert.equal(f.row().feedback_rating,4);assert.equal(f.row().crm_deal_id,55);assert.equal(f.row().callback_status,'synced');assert.equal(f.row().marketing_consent,false);
});
test('duplicate and concurrent submissions retain first feedback',async()=>{
 const f=fixture();await Promise.all([submitFeedback(f.db,plan,session,feedback),submitFeedback(f.db,plan,session,{rating:1})]);assert.equal(f.writes(),1);assert.equal(f.row().feedback_rating,4);
 assert.equal((await submitFeedback(f.db,plan,session,{rating:2})).status,'submitted');assert.equal(f.row().feedback_rating,4);
});
test('an unconfirmed database update does not falsely report success',async()=>{
 const db=async(p,o)=>o?.method==='PATCH'?[]:[{feedback_submitted_at:null}];
 assert.equal((await submitFeedback(db,plan,session,feedback)).status,'available');
});
