import {test} from 'node:test';
import assert from 'node:assert/strict';
import {citiesFor,rankedCities,validateRoute,dayAssignments,matchesRoute} from '../lib/route-plan.mjs';
const route=[{city:'Tokyo',nights:2},{city:'Kyoto',nights:1},{city:'Seoul',nights:2}];
test('destination alias resolves to catalogue',()=>assert.equal(citiesFor('Japan and Korea').length,5));
test('city recommendations rank matching interests',()=>assert.equal(rankedCities('Bali',['Culture'])[0].city,'Ubud'));
test('6 days = 5 nights; reject missing or excess nights',()=>{assert.equal(validateRoute(route,'Japan & Korea',6),null);assert.match(validateRoute(route,'Japan & Korea',7),/6 nights/);});
test('reject unknown cities and duplicate stays',()=>{assert.match(validateRoute([{city:'Paris',nights:5}],'Japan & Korea',6),/unique supported/);assert.match(validateRoute([route[0],route[0],route[2]],'Japan & Korea',7),/unique supported/);});
test('reject international backtracking',()=>assert.match(validateRoute([route[0],route[2],route[1]],'Japan & Korea',6),/backtracking/));
test('both countries required when selecting combined route',()=>assert.match(validateRoute([{city:'Tokyo',nights:5}],'Japan & Korea',6),/each destination country/));
test('last day is departure in last city',()=>assert.deepEqual(dayAssignments(route).map(x=>x.city),['Tokyo','Tokyo','Kyoto','Seoul','Seoul','Seoul']));
test('route output must match exact cities and day numbers',()=>{const days=dayAssignments(route);assert.equal(matchesRoute(route,days),true);assert.equal(matchesRoute(route,days.map((x,i)=>i===3?{...x,city:'Tokyo'}:x)),false);assert.equal(matchesRoute(route,days.slice(0,-1)),false);});
test('optional automatic route and invalid payloads',()=>{assert.equal(validateRoute([],'Other',1),null);assert.match(validateRoute(null,'Bali',5),/Invalid/);assert.match(validateRoute([{city:'Ubud',nights:1.5}],'Bali',3),/positive whole/);assert.match(validateRoute([{city:'Ubud',nights:1}],'Bali',1),/2–14/);});

test('Japan-only catalogue excludes Korea',()=>{assert.deepEqual(citiesFor('Japan').map(x=>x.city),['Tokyo','Kyoto','Osaka']);assert.equal(validateRoute([{city:'Tokyo',nights:3},{city:'Kyoto',nights:3}],'Japan',7),null);assert.match(validateRoute([{city:'Seoul',nights:6}],'Japan',7),/unique supported/);});
test('standalone country and combined aliases',()=>{assert.deepEqual(citiesFor('South Korea').map(x=>x.city),['Seoul','Busan']);assert.equal(citiesFor('Japan and South Korea').length,5);assert.equal(citiesFor('Korea / Japan').length,5);assert.equal(citiesFor('Malaysia').length,2);assert.equal(citiesFor('Singapore').length,1);assert.equal(citiesFor('Singapore & Malaysia').length,3);assert.equal(citiesFor('France').length,0);});
