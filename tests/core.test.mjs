import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateMessage,buildInput,normalizeResult,normalizeReply,planSummary} from '../lib/core.mjs';
test('message limits',()=>{assert.equal(validateMessage(''),false);assert.equal(validateMessage(' '.repeat(5)),false);assert.equal(validateMessage('x'.repeat(2001)),false);assert.equal(validateMessage('வணக்கம்'),true);});
test('retrieval context excludes unrelated metadata',()=>{const x=JSON.parse(buildInput([{role:'user',content:'Japan',secret:'hidden'}],'budget?',[{id:'a',title:'Demo',content:'Ask budget',embedding:[0]}]));assert.equal(x.conversation[0].secret,undefined);assert.equal(x.approved_knowledge[0].embedding,undefined);});
test('unknown source IDs removed',()=>{const r=normalizeResult({reply:'Hi',escalation_required:false,source_ids:['a','b','a'],lead:{}},[{id:'a'}]);assert.deepEqual(r.source_ids,['a']);});
test('missing knowledge flags human verification',()=>{assert.equal(normalizeResult({reply:'Unknown',escalation_required:false,source_ids:[],lead:{}},[]).escalation_required,true);});
test('malformed result rejected',()=>{assert.throws(()=>normalizeResult({reply:3},[]));});
test('itinerary validates consecutive days',()=>{const raw={reply:'Draft',escalation_required:false,source_ids:[],lead:{},itinerary:[{day:1,title:'Arrival',activities:['Check in']}]};assert.equal(normalizeResult(raw,[]).itinerary.length,1);assert.equal(normalizeResult({...raw,itinerary:[{day:2,title:'Wrong',activities:['Check in']}]},[]).itinerary.length,0);});

test('assistant escaped line breaks normalize without changing genuine newlines',()=>{assert.equal(normalizeReply('Day 1\\nDay 2\\r\\nDay 3\nDay 4'),'Day 1\nDay 2\nDay 3\nDay 4');assert.equal(normalizeResult({reply:'Hi\\nThere',escalation_required:false,source_ids:[],lead:{}},[]).reply,'Hi\nThere');});
test('plan summary stays short and identifies illustrative itinerary',()=>{const s=planSummary(7);assert.match(s,/illustrative 7-day/);assert.match(s,/Itinerary tab/);assert.ok(s.length<300);});
