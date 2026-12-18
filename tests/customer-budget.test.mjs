import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canContinueIllustrative,needsBudgetChoice,customerBudgetMessage,customerOptionText,customerDestinationText} from '../public/budget/customer-budget.mjs';
import {planWithBudgetReview} from '../public/budget/assessment.mjs';

test('missing comparable pricing does not trigger a customer prompt or assert a budget fit',()=>{
 const assessment={ready:true,status:'unknown',label:'Affordability not yet verified',message:'Internal diagnostics'};
 assert.equal(canContinueIllustrative(assessment),true);
 assert.equal(needsBudgetChoice(assessment),false);
 assert.equal(customerBudgetMessage(assessment),'');
});
test('feasible and comfortable plans continue without routine confirmation',()=>{
 for(const status of ['feasible','comfortable']){
  assert.equal(canContinueIllustrative({status}),true);
  assert.equal(needsBudgetChoice({status}),false);
  assert.equal(customerBudgetMessage({status}),'');
 }
});
test('real estimate concern retains meaningful advice and no internal source metadata',()=>{
 for(const status of ['tight','insufficient']){
  const assessment={status,budget:{total:350000},low:370000,high:410000,source:'internal supplier sheet',message:'internal diagnostics'};
  assert.equal(canContinueIllustrative(assessment),false);
  assert.equal(needsBudgetChoice(assessment),true);
  assert.match(customerBudgetMessage(assessment),/₹3,50,000.*₹3,70,000–₹4,10,000/);
  assert.doesNotMatch(customerBudgetMessage(assessment),/internal supplier|internal diagnostics/);
 }
});
test('unrecognised final status cannot silently continue',()=>{
 for(const assessment of [null,{}, {status:'error'}]) {
  assert.equal(canContinueIllustrative(assessment),false);
  assert.equal(needsBudgetChoice(assessment),false);
 }
});
test('normal generation still uses the exact server-issued review key and identical profile',async()=>{
 const profile={destination:'China',budget_per_person:70000,adults:5,stay:'Comfort'};
 for(const status of ['unknown','feasible','comfortable']){
  const calls=[];
  const result=await planWithBudgetReview({body:JSON.stringify({profile,mode:'plan'})},async(url,init)=>{
    calls.push(JSON.parse(init.body));
    return calls.length===1?Response.json({code:'BUDGET_REVIEW_REQUIRED',assessment:{status},review_key:'bound-key'},{status:409}):Response.json({ok:true});
  },a=>canContinueIllustrative(a));
  assert.equal(result.status,200);
  assert.equal(calls.length,2);
  assert.equal(calls[1].budget_review_key,'bound-key');
  assert.deepEqual(calls[1].profile,profile);
 }
});
test('a real concern requires customer agreement before the retry',async()=>{
 let calls=0;
 await assert.rejects(planWithBudgetReview({body:'{}'},async()=>{
  calls++;return Response.json({code:'BUDGET_REVIEW_REQUIRED',assessment:{status:'insufficient'},review_key:'key'},{status:409});
 },a=>canContinueIllustrative(a)),/cancelled/);
 assert.equal(calls,1);
});
test('optional alternatives describe actual choices without source or approval jargon',()=>{
 const trip={kind:'stay',stay:'Comfort',days:6,start:'2027-03-10',end:'2027-03-15',source:'internal'};
 assert.match(customerOptionText(trip),/Comfort · 6 days/);
 assert.doesNotMatch(customerOptionText(trip),/internal/);
 assert.match(customerDestinationText({destination:'Bali',status:'unpriced',shared:['Nature']}),/price not confirmed/);
});
test('both customer interfaces suppress routine budget review but retain meaningful warnings',()=>{
 const page=readFileSync('app/page.tsx','utf8');
 const cinema=readFileSync('public/cinematic/js/app.js','utf8');
 assert.doesNotMatch(page,/Affordability not yet verified|Continue with unpriced|mio-budget-inline|mio-budget-summary|assessmentText\(/);
 assert.match(page,/canContinueIllustrative\(assessment\)\?true:needsBudgetChoice\(assessment\)\?await inlineReview/);
 assert.match(page,/earlyConcern&&privateTrip\(profile\)&&<section className="mio-customer-budget-note"/);
 assert.match(page,/review:false,question:current\?\.key/);
 assert.match(cinema,/if\(!a.ready\|\|!needsBudgetChoice\(a\)\)/);
 assert.match(cinema,/if\(canContinueIllustrative\(result.assessment\)\)/);
 assert.doesNotMatch(cinema,/preliminaryText\(a\)|assessmentText\(result.assessment\)|Continue with unpriced/);
});
