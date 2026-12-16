import test from 'node:test';
import assert from 'node:assert/strict';
import {runConsultationTurn} from '../lib/consultation-turn.mjs';
import {cleanProfile} from '../lib/planner.mjs';
import {dayAssignments} from '../lib/route-plan.mjs';
const trip=cleanProfile({destination:'Bali',start:'2027-03-25',end:'2027-03-29',adults:2,budget_per_person:80000,departure_city:'Coimbatore',trip_type:'Private / FIT'});
const route=[{city:'Ubud',nights:2},{city:'Seminyak',nights:2}];
const input={history:[],message:'Generate itinerary',trip,today:'2026-12-11',isPlan:true,planning:{mode:'plan',days:5,day_assignments:dayAssignments(route)},route};
const valid=()=>({reply:'Draft',itinerary:dayAssignments(route).map(d=>({...d,title:'Day plan',activities:['Illustrative activity']}))});
function simulate(results){const contexts=[];return {contexts,deps:{retrieveTravel:async()=>[],answer:async(h,m,d,p)=>{contexts.push(p);return results.shift();},interpretTravel:async()=>null,localiseTravelReply:async(reply,questions)=>({reply,questions})}};}
test('complete plan passes without retry',async()=>{const s=simulate([valid()]);const r=await runConsultationTurn(input,s.deps);assert.equal(r.result.itinerary.length,5);assert.equal(s.contexts.length,1);});
test('empty normalized itinerary triggers one complete regeneration',async()=>{const s=simulate([{reply:'Draft',itinerary:[]},valid()]);const r=await runConsultationTurn(input,s.deps);assert.equal(r.result.itinerary.length,5);assert.equal(s.contexts.length,2);assert.equal(s.contexts[1].plan_retry.reason,'day_count');assert.deepEqual(s.contexts[1].day_assignments,input.planning.day_assignments);});
test('incorrect city route triggers retry without changing route',async()=>{const wrong=valid();wrong.itinerary[0].city='Other';const s=simulate([wrong,valid()]);const r=await runConsultationTurn(input,s.deps);assert.equal(r.result.itinerary[0].city,'Ubud');assert.equal(s.contexts[1].plan_retry.reason,'city_route');});
test('two incomplete plans are rejected, never shown as complete',async()=>{const s=simulate([{itinerary:[]},{itinerary:[]}]);const r=await runConsultationTurn(input,s.deps);assert.match(r.planError,/complete itinerary/);assert.equal(s.contexts.length,2);});
test('persistent route mismatch is rejected',async()=>{const wrong=valid();wrong.itinerary[0].city='Other';const s=simulate([wrong,wrong]);const r=await runConsultationTurn(input,s.deps);assert.match(r.planError,/selected city route/);assert.equal(s.contexts.length,2);});
