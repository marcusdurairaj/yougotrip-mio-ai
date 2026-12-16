import {test} from 'node:test';import assert from 'node:assert/strict';import {journeyStage,journeySteps,confirmJourney,mergeJourney} from '../lib/journey.mjs';
test('initial scene is packing',()=>assert.equal(journeyStage([],false,false),'packing'));
test('only explicit confirmations count and repeated confirmation is idempotent',()=>{assert.deepEqual(confirmJourney([], 'budget'),['budget']);assert.deepEqual(confirmJourney(['budget'],'budget'),['budget']);assert.deepEqual(confirmJourney([],'unknown'),[]);});
test('departure and dates progress from road to check-in',()=>{assert.equal(journeyStage(['departure_city'],false,false),'road');assert.equal(journeyStage(['departure_city','dates'],false,false),'checkin');});
test('complete profile unlocks boarding',()=>assert.equal(journeyStage(journeySteps,false,false),'boarding'));
test('generation flies; successful validation arrives; failure does not land',()=>{assert.equal(journeyStage(journeySteps,true,false),'flight');assert.equal(journeyStage(journeySteps,false,true),'arrival');assert.equal(journeyStage(journeySteps,false,false),'boarding');});
test('AI merge retains only valid confirmed keys',()=>assert.deepEqual(mergeJourney(['destination','budget'],['destination','dates']),['destination','dates']));
