import {blankProfile,cleanProfile,missing,steps,questionFor,optionLabel,labelFor,stepValid,duration,localToday,confirmedBudget} from './planner.mjs';
import {confirmBudgetBasis} from './natural-brief.mjs';
import {rankedCities,validateRoute,matchesRoute} from './route-plan.mjs';
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const ready=(p,k)=>!missing(p,localToday()).includes(k);
export function visualState(p,D){
 const norm=s=>String(s).toLowerCase().replace(/[^a-z]/g,''); const key=norm(p.destination);
 const alias={japankorea:'japan',japanandkorea:'japan',malaysiasingapore:'malaysia',malaysiaandsingapore:'malaysia'};
 const d=D.destinations.find(x=>norm(x.name)===(alias[key]||key));
 const occ={'Family holiday':'family',Honeymoon:'honeymoon',Friends:'friends','Friends trip':'friends',Solo:'solo','Solo travel':'solo',Vacation:'vacation',Anniversary:'honeymoon'};
 const exp={Beaches:'beach',Adventure:'adventure',Nature:'nature',Culture:'culture',Nightlife:'nightlife',Shopping:'shopping',Photography:'photography',Food:'culture',Relaxation:'beach'};
 return {dest:d?.id||null,occasion:occ[p.occasion]||'vacation',travellers:p.adults+p.children,exps:[...new Set(p.interests.map(x=>exp[x]).filter(Boolean))],diet:({'Vegetarian':'veg','Non-vegetarian':'nonveg',Vegan:'vegan',Jain:'jain',Flexible:'flex'})[p.diet]||'flex',stay:({Budget:'comfort',Comfort:'comfort',Premium:'premium',Luxury:'luxury','Private villa':'luxury'})[p.stay]||'comfort',pace:({Relaxed:'relaxed',Balanced:'balanced',Packed:'fast'})[p.pace]||'balanced',city:p.departure_city,from:p.start,to:p.end};
}
export function patchChoice(p,k,v){
 let q={...p,suggested_fields:p.suggested_fields.filter(x=>x!==k)};
 if(k==='travellers'){Object.assign(q,v);if(p.budget_total_declared&&(p.adults!==q.adults||p.children!==q.children))Object.assign(q,{budget_pending_amount:p.budget_total_declared,budget_pending_basis:'total',budget_total_declared:0,budget_per_person:0,budget_flexible:false});}
 else if(k==='dates')Object.assign(q,v,{date_tentative:false,date_note:'',travel_month_hint:0,travel_year_hint:0,travel_month_part:'',requested_days:duration(v)});
 else if(k==='budget')Object.assign(q,{budget_total_declared:0,budget_pending_amount:0,budget_pending_basis:''},v);
 else q[k]=v;
 if(!stepValid(k,q,localToday()))throw Error('Please enter a valid '+k.replaceAll('_',' ')+'.');
 return cleanProfile(q);
}
export function resultValid(r,p,route){return Array.isArray(r?.itinerary)&&r.itinerary.length===duration(p)&&r.itinerary.every((d,i)=>d.day===i+1&&typeof d.title==='string'&&typeof d.city==='string'&&Array.isArray(d.activities)&&d.activities.length>0&&d.activities.every(x=>typeof x==='string'))&&!validateRoute(route,p.destination,duration(p))&&matchesRoute(route,r.itinerary);}
export {blankProfile,cleanProfile,missing,steps,questionFor,optionLabel,labelFor,stepValid,duration,localToday,confirmedBudget,confirmBudgetBasis,rankedCities,validateRoute};
