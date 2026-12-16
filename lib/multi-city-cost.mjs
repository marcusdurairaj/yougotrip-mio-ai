import {cleanProfile,localToday,duration,stepValid} from './planner.mjs';
import {quoteScope,components} from './budget-feasibility.mjs';
import {validateRateSheet} from './dynamic-cost.mjs';
import {citiesFor,validateRoute,dayAssignments} from './route-plan.mjs';
import {db} from './service.mjs';
const norm=v=>String(v??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=m=>{throw Error(m);};
export const tripUnits=['air_adult','air_child','visa_adult','visa_child','other_adult','other_child','service_party'];
export const cityUnits=['room_night','vehicle_day','meal_adult_day','meal_child_day','sight_adult_day','sight_child_day'];
function units(raw,keys){const out={};if(!raw||Object.keys(raw).length!==keys.length)fail('Enter every required rate, without extra rate keys.');for(const k of keys){const v=raw[k];if(!v||!int(v.low,0,10000000)||!int(v.high,v.low,10000000))fail(`Invalid INR range for ${k}.`);out[k]={low:v.low,high:v.high};}return out;}
/** A sheet covers one ordered route; every stop and leg must be documented together. */
export function validateMultiCityRateSheet(raw,today=localToday()){
 if(!raw||raw.route_coverage_confirmed!==true||!Array.isArray(raw.cities)||raw.cities.length<2||raw.cities.length>13||!Array.isArray(raw.legs)||raw.legs.length!==raw.cities.length-1)fail('Confirm complete ordered city and transfer coverage.');
 const available=citiesFor(raw.destination);const names=new Set();
 const cities=raw.cities.map(c=>{const city=available.find(x=>norm(x.city)===norm(c?.city));if(!city||names.has(city.city)||!int(c.room_capacity,1,6)||!int(c.vehicle_capacity,1,50)||!int(c.min_nights,1,13)||!int(c.max_nights,c.min_nights,13)||!int(c.reference_nights,c.min_nights,c.max_nights))fail('Use unique supported cities and valid capacities and night limits.');names.add(city.city);return {city:city.city,room_capacity:c.room_capacity,vehicle_capacity:c.vehicle_capacity,min_nights:c.min_nights,max_nights:c.max_nights,reference_nights:c.reference_nights,units:units(c.units,cityUnits)};});
 const legs=raw.legs.map((l,i)=>{if(norm(l?.from)!==norm(cities[i].city)||norm(l?.to)!==norm(cities[i+1].city)||!int(l.vehicle_capacity,1,50))fail('Enter one directed transfer per consecutive city pair.');return {from:cities[i].city,to:cities[i+1].city,vehicle_capacity:l.vehicle_capacity,...units({transfer:l.rate},['transfer']).transfer};}).map(({low,high,...l})=>({...l,rate:{low,high}}));
 const ref=cities.map(c=>({city:c.city,nights:c.reference_nights})),refDays=ref.reduce((n,c)=>n+c.nights,1);
 const trip=units(raw.units,tripUnits);
 // Reuse the existing validator for scope, validity, party, activity coverage, taxes and currency.
 const combined={...trip,...cities[0].units};
 // A later city or transfer may be the only positive cost; the full route must have a positive bound.
 const anyPositive=[...Object.values(trip),...cities.flatMap(c=>Object.values(c.units)),...legs.map(l=>l.rate)].some(v=>v.low>0);
 if(!anyPositive)fail('Route must have a positive lower cost.');
 const probe=Object.values(combined).some(v=>v.low>0)?combined:{...combined,room_night:{low:1,high:1}};
 const {city,room_capacity,vehicle_capacity,units:ignored,...base}=validateRateSheet({...raw,city:cities[0].city,room_capacity:cities[0].room_capacity,vehicle_capacity:cities[0].vehicle_capacity,units:probe},today);
 if(refDays<base.min_days||refDays>base.max_days||validateRoute(ref,base.destination,refDays))fail('Reference route must cover all destination countries, in valid order, within the trip duration range.');
 if(cities.reduce((n,c)=>n+c.min_nights,1)>base.max_days||cities.reduce((n,c)=>n+c.max_nights,1)<base.min_days)fail('City night limits and duration range conflict.');
 return {...base,route_coverage_confirmed:true,units:trip,cities,legs};
}
const add=(...xs)=>({low:xs.reduce((s,x)=>s+x.low,0),high:xs.reduce((s,x)=>s+x.high,0)});
const cost=(v,n)=>({low:v.low*n,high:v.high*n});
/** @param {any} raw @param {any[]} route @param {any} wishlist @param {any[]} sheets @param {string} today */
export function multiCityRecords(raw,route,wishlist,sheets,today){
 const p=cleanProfile(raw),days=duration(p),party=p.adults+p.children;
 if(p.trip_type!=='Private / FIT'||p.currency!=='INR'||p.date_tentative||!stepValid('dates',p,today)||!stepValid('travellers',p,today)||p.child_ages.length!==p.children||p.route_notes||!Array.isArray(route)||route.length<2||validateRoute(route,p.destination,days)||!p.departure_city)return [];
 const scope=quoteScope(p,route,wishlist),out=[];
 for(const input of sheets){let r;try{r=validateMultiCityRateSheet(input,today);}catch{continue;}
  if(r.destination!==scope.destination||r.departure_city!==scope.departure_city||p.start<r.travel_from||p.end>r.travel_to||days<r.min_days||days>r.max_days||party>r.max_party||p.child_ages.some(a=>a<r.child_min_age||a>r.child_max_age)||norm(r.stay)!==scope.stay||r.diet!==scope.diet||r.pace!==scope.pace||r.occasion!==scope.occasion||!['inclusions','include','avoid','interests'].every(k=>same(r[k],scope[k]))||r.cities.length!==route.length)continue;
  if(r.cities.some((c,i)=>c.city!==route[i].city||!int(route[i].nights,c.min_nights,c.max_nights)||Math.ceil(party/c.room_capacity)>p.adults))continue;
  const pax=(u,a,c,n=1)=>add(cost(u[a],p.adults*n),cost(u[c],p.children*n));
  const assignments=dayAssignments(route);
  const hotels=[],vehicles=[],meals=[],sights=[];
  for(const [i,c] of r.cities.entries()){
   const nights=route[i].nights,cityDays=assignments.filter(d=>d.city===c.city).length;
   hotels.push(cost(c.units.room_night,Math.ceil(party/c.room_capacity)*nights));
   vehicles.push(cost(c.units.vehicle_day,Math.ceil(party/c.vehicle_capacity)*cityDays));
   meals.push(pax(c.units,'meal_adult_day','meal_child_day',cityDays));
   sights.push(pax(c.units,'sight_adult_day','sight_child_day',cityDays));
  }
  const transfers=r.legs.map(l=>cost(l.rate,Math.ceil(party/l.vehicle_capacity)));
  const basic=[pax(r.units,'air_adult','air_child'),add(...hotels),add(...vehicles,...transfers),add(...meals),add(...sights),pax(r.units,'visa_adult','visa_child'),pax(r.units,'other_adult','other_child')];
  const subtotal=add(...basic),fees={};for(const b of ['low','high']){const markup=Math.ceil(subtotal[b]*r.markup_bps/10000),service=r.units.service_party[b];fees[b]=markup+service+Math.ceil((subtotal[b]+markup+service)*r.tax_bps/10000);}
  const values=[...basic.slice(0,6),fees,basic[6]];
  if(!values.every(v=>int(v.low,0,1000000000)&&int(v.high,v.low,1000000000))||!values.some(v=>v.low>0))continue;
  out.push({approved:true,currency:'INR',basis:'party_total',all_costs_covered:true,source:`Multi-city component rates: ${r.source}`.slice(0,180),reviewed_on:r.reviewed_on,valid_through:r.valid_through,scope,components:components.map((label,i)=>({label,...values[i]})),dynamic:true,multi_city:true});
 }
 return out;
}
/** Early references use the documented allocation only, never an invented city route. */
export function multiCityReferences(raw,sheets,today){
 const p=cleanProfile(raw),out=[];
 for(const input of sheets){let r;try{r=validateMultiCityRateSheet(input,today);}catch{continue;}
  if(p.stay&&p.stay!=='Let Mio suggest'&&!p.suggested_fields.includes('stay')&&norm(p.stay)!==norm(r.stay))continue;
  if(['diet','pace','occasion'].some(k=>p[k]&&p[k]!=='Let Mio suggest'&&norm(p[k])!==r[k])||(p.interests.length&&!p.interests.includes('Let Mio suggest')&&!same(p.interests.map(norm).sort(),r.interests)))continue;
  const route=r.cities.map(c=>({city:c.city,nights:c.reference_nights}));
  const candidate={...p,stay:r.stay,diet:r.diet,pace:r.pace,occasion:r.occasion,interests:r.interests};
  out.push(...multiCityRecords(candidate,route,{include:r.include,avoid:r.avoid},[r],today));
 }
 return out;
}
/** @param {string} today @param {typeof db} [d] @param {any} [env] */
export async function loadMultiCityRateSheets(today,d=db,env=process.env){
 if(env.MIO_MULTI_CITY_COST_ENABLED!=='true')return [];
 try{const out=[],ids=new Set();for(let offset=0;offset<=1000;offset+=100){const rows=await d(`mio_budget_multi_city_rates?status=eq.approved&select=id,record&order=id.asc&limit=100&offset=${offset}`);if(!Array.isArray(rows)||rows.length>100)throw Error();for(const row of rows){if(ids.has(row.id))throw Error();ids.add(row.id);if(row.record?.valid_through>=today&&row.record?.travel_to>=today)out.push(validateMultiCityRateSheet(row.record,today));}if(ids.size>1000)throw Error();if(rows.length<100)break;}return out;}catch{return Object.defineProperty([],'unavailable',{value:true});}
}
