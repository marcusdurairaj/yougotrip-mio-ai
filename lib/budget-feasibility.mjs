import {createHash} from 'node:crypto';
import {cleanProfile,missing} from './planner.mjs';
import {budgetBasis} from '../public/budget/assessment.mjs';
import {emptyWishlist} from '../public/private-builder/wishlist.mjs';
export const components=['Airfare','Accommodation','Ground transport','Meals','Sightseeing','Visa and insurance','Taxes and service charges','Other expenses'];
const iso=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const norm=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const list=a=>Array.isArray(a)?a.map(norm).sort():[];
// Exact scope intentionally avoids stretching supplier estimates to new dates, party or activities.
export function quoteScope(p,route=[],wishlist=emptyWishlist(p.destination)){
 return {destination:norm(p.destination),departure_city:norm(p.departure_city),start:p.start,end:p.end,adults:p.adults,children:p.children,child_ages:[...p.child_ages].sort((a,b)=>a-b),stay:norm(p.stay),diet:norm(p.diet),pace:norm(p.pace),occasion:norm(p.occasion),interests:list(p.interests),inclusions:list(p.inclusions),route_notes:norm(p.route_notes),route:route.map(r=>({city:norm(r.city),nights:r.nights})),include:list(wishlist.include),avoid:list(wishlist.avoid)};
}
const stable=x=>Array.isArray(x)?'['+x.map(stable).join(',')+']':x&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}':JSON.stringify(x);
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000000;
export function validRecord(r,scope,today){
 return r?.approved===true&&r.currency==='INR'&&r.basis==='party_total'&&r.all_costs_covered===true&&typeof r.source==='string'&&r.source.trim().length>0&&r.source.length<=180&&iso(r.reviewed_on)&&iso(r.valid_through)&&r.reviewed_on<=today&&r.valid_through>=today&&r.reviewed_on<=r.valid_through&&stable(r.scope)===stable(scope)&&Array.isArray(r.components)&&r.components.length===components.length&&components.every(label=>r.components.filter(c=>c?.label===label&&money(c.low)&&money(c.high)&&c.high>=c.low).length===1)&&r.components.some(c=>c.high>0);
}
/** @param {any} raw @param {any[]} route @param {any} wishlist @param {any} records @param {string} today @param {any[]} [dynamic] */
export function assessPrivateBudget(raw,route,wishlist,records,today,dynamic=[]){
 const p=cleanProfile(raw),budget=budgetBasis(p),scope=quoteScope(p,route,wishlist||emptyWishlist(p.destination));
 const common={budget,low:null,high:null,components:[],source:null,validThrough:null,shortfall:0,options:[]};
 const unknown=(message)=>({...common,status:'unknown',label:'Pricing data insufficient',message,options:['Ask a consultant for a documented estimate, adjust preferences, or continue with an unpriced draft.']});
 if(p.trip_type!=='Private / FIT'||missing(p,today).length||p.child_ages.length!==p.children)return unknown('Complete the confirmed trip scope and child ages before comparing a private estimate.');
 const exact=Array.isArray(records)?records.filter(r=>validRecord(r,scope,today)):[];
 const matches=exact.length?exact:records?.unavailable?[]:dynamic.filter(r=>validRecord(r,scope,today));
 if(matches.length!==1)return unknown(matches.length?'Multiple approved estimates match; a consultant must resolve the conflict.':'No current, complete approved estimate matches this exact holiday. Mio cannot verify affordability.');
 const r=matches[0],items=r.components.map(c=>({label:c.label,low:c.low,high:c.high})),low=items.reduce((s,c)=>s+c.low,0),high=items.reduce((s,c)=>s+c.high,0);
 if(!low)return unknown('The approved estimate has no positive lower bound.');
 const priced={...common,low,high,components:items,source:r.source,validThrough:r.valid_through};
 if(budget.total===null)return {...priced,status:'unknown',label:'Budget not fixed',message:'An indicative estimate is available, but there is no confirmed fixed budget to compare.',options:['Confirm a budget or continue with an illustrative draft.']};
 const status=budget.total<low?'insufficient':budget.total<high?'tight':budget.total>=high*1.1?'comfortable':'feasible';
 const labels={insufficient:'Insufficient estimated budget',tight:'Tight estimated budget',comfortable:'Comfortably within estimated range',feasible:'Within estimated range'};
 return {...priced,status,label:labels[status],shortfall:Math.max(0,low-budget.total),message:(r.dynamic?'Calculated from approved component rates. ':'')+'Indicative documented estimate only. No live quote, availability or guarantee. Changes to your trip require a fresh assessment.',options:status==='insufficient'||status==='tight'?['Consider raising the budget, changing duration, accommodation, activities or dates, or reviewing a published group tour. Nothing is changed automatically.']:['Review the estimate and continue with your confirmed preferences.']};
}
export function budgetReviewKey(profile,route,wishlist,assessment){return createHash('sha256').update(stable({profile,route,wishlist,assessment})).digest('hex');}

// Preliminary references are comparable only for the same core trip and requested inclusions.
// They are not an exact quote for choices that have not yet been made.
const tiers=['Budget','Comfort','Premium','Luxury','Private villa'];
/** @param {any} raw @param {any} records @param {string} today @param {any[]} [dynamic] */
export function preliminaryBudget(raw,records,today,dynamic=[]){
 const p=cleanProfile(raw),budget=budgetBasis(p),scope=quoteScope(p),explicit=!!p.stay&&p.stay!=='Let Mio suggest'&&!p.suggested_fields.includes('stay');
 const base={budget,recommendedStay:explicit?p.stay:'Let Mio suggest',referenceLow:null,referenceHigh:null,source:null,ready:false,status:'unknown',label:'Budget assessment pending',message:''};
 if(!budget.perPerson)return {...base,message:'Confirm the budget amount and whether it is per traveller or for the party.'};
 if(p.trip_type!=='Private / FIT'||!p.destination||!budget.total||!p.departure_city||!p.start||!p.end||p.date_tentative||missing(p,today).includes('dates'))return {...base,message:'I have your budget. Confirm the departure airport, travel dates and traveller details so I can assess affordability before selecting hotels.'};
 if(p.child_ages.length!==p.children)return {...base,ready:true,label:'Affordability not yet verified',message:'Child ages are needed for a reliable cost comparison. I can prioritise budget-conscious choices, but the family cost must be confirmed by a consultant.'};
 const keys=['destination','departure_city','start','end','adults','children','child_ages','inclusions'];
 const comparable=r=>r?.scope&&validRecord(r,r.scope,today)&&keys.every(k=>stable(r.scope[k])===stable(scope[k]))&&tiers.some(t=>norm(t)===r.scope.stay)&&(!explicit||norm(p.stay)===r.scope.stay);
 const exact=(Array.isArray(records)?records:[]).filter(comparable);
 const rows=[...exact,...(records?.unavailable?[]:dynamic).filter(comparable).filter(r=>!exact.some(x=>x.scope.stay===r.scope.stay))];
 if(!rows.length)return {...base,ready:true,label:'Affordability not yet verified',message:'I do not have a current comparable approved estimate for this trip. I can plan cost-conscious accommodation and activities, but I cannot confirm that the trip fits your budget. You can revise your budget or continue with an unpriced draft.'};
 const refs=rows.map(r=>({stay:tiers.find(t=>norm(t)===r.scope.stay),low:r.components.reduce((s,c)=>s+c.low,0),high:r.components.reduce((s,c)=>s+c.high,0),source:r.source})).filter(r=>r.low>0);
 if(!refs.length)return {...base,ready:true,message:'No usable approved estimate is available.'};
 // A tier is recommended only if every comparable record for that tier fits the budget.
 const fitting=tiers.filter(t=>t!=='Private villa'&&refs.some(r=>r.stay===t)&&refs.filter(r=>r.stay===t).every(r=>r.high<=budget.total));
 const selected=explicit?p.stay:fitting.at(-1)||'Let Mio suggest';
 const chosen=refs.filter(r=>r.stay===selected);const relevant=chosen.length?chosen:refs;
 const low=Math.min(...relevant.map(r=>r.low)),high=Math.max(...relevant.map(r=>r.high));
 const status=budget.total<low?'insufficient':budget.total>=high?'feasible':'tight';
 return {...base,ready:true,recommendedStay:selected,referenceLow:low,referenceHigh:high,status,label:status==='insufficient'?'Comparable estimates exceed budget':status==='feasible'?'Comparable estimates within budget':'Budget may be tight',message:(rows.some(r=>r.multi_city)?'Preliminary comparison includes approved multi-city route references. ':rows.some(r=>r.dynamic)?'Preliminary single-base comparison includes approved component rates. ':'Preliminary comparison with approved reference trips for the same dates, origin and party. ')+'Activities, route, accommodation and other differences may change the cost. This is not a confirmed quotation or final affordability decision.'};
}
