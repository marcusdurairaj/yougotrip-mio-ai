import test from 'node:test';
import assert from 'node:assert/strict';
import {blankProfile,confirmedBudget,stepValid} from '../lib/planner.mjs';
test('budget draft parsing does not mutate the saved profile',()=>{const p=blankProfile();for(const draft of ['1','18','180','1800','18000','180000']){assert.ok(confirmedBudget(draft,false));assert.equal(p.budget_per_person,0);assert.equal(stepValid('budget',p),false);}const next={...p,...confirmedBudget('180000',false)};assert.equal(next.budget_per_person,180000);assert.ok(stepValid('budget',next));});
test('budget draft rejects invalid amounts',()=>{for(const v of ['','0','-1','2.5','1e6','abc','100000001'])assert.equal(confirmedBudget(v,false),null);assert.equal(confirmedBudget('100000000',false).budget_per_person,100000000);});
test('flexible budget clears the old monetary amount',()=>{const p={...blankProfile(),budget_per_person:180000};const next={...p,...confirmedBudget('180000',true)};assert.equal(next.budget_per_person,0);assert.equal(next.budget_flexible,true);assert.ok(stepValid('budget',next));assert.equal(p.budget_per_person,180000);});
