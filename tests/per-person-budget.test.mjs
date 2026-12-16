import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blankProfile,cleanProfile,confirmedBudget,stepValid,labelFor,applyProfilePatch} from '../lib/planner.mjs';
import {schema,instructions} from '../lib/core.mjs';
test('legacy total is not reinterpreted as per-person',()=>{const p=cleanProfile({budget_amount:650000,budget_flexible:false});assert.equal(p.budget_per_person,0);assert.equal(stepValid('budget',p),false);});
test('confirmed per-person amount has explicit basis and does not depend on party size',()=>{const p={...blankProfile(),adults:2,...confirmedBudget('400000',false)};assert.equal(labelFor('budget',p),'₹4,00,000 per person');assert.equal(labelFor('budget',{...p,adults:4}),labelFor('budget',p));});
test('obsolete total patch does not overwrite per-person amount',()=>{const p={...blankProfile(),...confirmedBudget('400000',false)};assert.deepEqual(applyProfilePatch(p,{budget_amount:650000}).profile,p);});
test('model schema and instructions use explicit per-person semantics',()=>{assert.ok(schema.properties.profile_patch.properties.budget_per_person);assert.equal(schema.properties.profile_patch.properties.budget_amount,undefined);assert.match(instructions,/leave budget_per_person and budget_flexible null until confirmed/);});
