import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sceneClip,mediaPath,progressPercent,scenes} from '../lib/cinema.mjs';
import {journeyStage,journeySteps} from '../lib/journey.mjs';
test('six journey chapters map to local cinematic assets',()=>{assert.equal(Object.keys(scenes).length,6);assert.deepEqual(Object.keys(scenes).map(s=>sceneClip(s)),['packing','road','checkin','boarding','takeoff','arrival']);});
test('flight transitions from takeoff to airborne clip',()=>{assert.equal(sceneClip('flight',false),'takeoff');assert.equal(sceneClip('flight',true),'flight');assert.equal(mediaPath('flight'),'/mio/cinema/flight.mp4');});
test('failed request returns to boarding not arrival',()=>{assert.equal(sceneClip(journeyStage(journeySteps,false,false)),'boarding');assert.equal(sceneClip(journeyStage(journeySteps,false,true)),'arrival');});
test('progress reaches 100 only after validated result',()=>{assert.equal(progressPercent(0,false,false),0);assert.equal(progressPercent(11,false,false),90);assert.equal(progressPercent(11,true,false),94);assert.equal(progressPercent(11,false,true),100);});
