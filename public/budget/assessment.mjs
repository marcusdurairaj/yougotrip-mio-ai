// Pure, shared budget presentation. No provider calls or currency assumptions.
const positive=n=>Number.isSafeInteger(n)&&n>0&&n<=100000000;
const partySize=p=>Number.isInteger(p?.adults)&&p.adults>=1&&Number.isInteger(p?.children)&&p.children>=0&&p.adults+p.children<=50&&(!p.party_size_hint||p.party_size_hint===p.adults+p.children)?p.adults+p.children:0;
export const inr=n=>`₹${n.toLocaleString('en-IN')}`;
/** @param {any} p */
export function budgetBasis(p){
 const size=partySize(p);
 if(p?.currency!=='INR'||p.budget_pending_amount||p.budget_pending_basis||p.budget_flexible||!positive(p.budget_per_person))return {perPerson:null,total:null,size};
 if(p.budget_total_declared){if(!size||!positive(p.budget_total_declared)||Math.floor(p.budget_total_declared/size)!==p.budget_per_person)return {perPerson:null,total:null,size};return {perPerson:p.budget_per_person,total:p.budget_total_declared,size};}
 return {perPerson:p.budget_per_person,total:size?p.budget_per_person*size:null,size};
}
/** @param {any} p @param {any} q @param {string} today */
export function groupBudgetMessage(p,q,today){
 const b=budgetBasis(p);if(!b.perPerson)return 'Budget comparison unavailable until a fixed INR budget and its basis are confirmed.';
 if(!q?.valid_until||q.valid_until<today||!q.matching_departures?.length)return 'Budget comparison requires an applicable published departure and current price.';
 if(!positive(q.net_inr))return 'Net package price is unknown; budget fit cannot be verified.';
 if(!b.size||p.children>0||p.adults===1)return `Advertised net per person: ${inr(q.net_inr)}; your planning average: ${inr(b.perPerson)}. Party composition, occupancy and applicable fares require confirmation.`;
 const diff=b.perPerson-q.net_inr;
 return diff<0?`Advertised net rate exceeds your per-person budget by ${inr(-diff)}. Ask about alternatives; actual party cost and extras require verification.`:`Advertised net rate is ${diff===0?'equal to':inr(diff)+' below'} your per-person budget. This is a rate-only comparison, not a total-trip affordability verdict; occupancy, inclusions, extras and availability require confirmation.`;
}
/** @param {any} assessment */
export function assessmentText(assessment){
 const a=assessment,b=a.budget;const lines=[`Budget assessment — ${a.label}`,b?.total!=null?`Party budget: ${inr(b.total)} (${inr(b.perPerson)} per-person planning average).`:'No confirmed fixed party budget.'];
 if(a.low!=null&&a.high!=null){lines.push(`Documented party estimate: ${inr(a.low)} – ${inr(a.high)}.`,...a.components.map(c=>`${c.label}: ${inr(c.low)} – ${inr(c.high)}`),`Estimate source: ${a.source}; valid through ${a.validThrough}.`);if(a.shortfall>0)lines.push(`Estimated shortfall against lower bound: ${inr(a.shortfall)}.`);}
 lines.push(a.message,...a.options);return lines.join('\n');
}
/** @param {any} profile */
export function earlyBudgetKey(profile){return JSON.stringify([profile.destination,profile.trip_type,profile.departure_city,profile.start,profile.end,profile.date_tentative,profile.adults,profile.children,profile.child_ages,profile.budget_per_person,profile.budget_total_declared,profile.budget_pending_amount,profile.budget_pending_basis,profile.budget_flexible,profile.currency,profile.inclusions,profile.stay,profile.suggested_fields?.includes('stay')]);}
/** @param {any} p @param {any} assessment */
export function budgetLedStay(p,assessment){if(p.trip_type!=='Private / FIT'||!budgetBasis(p).perPerson||(p.stay&&!p.suggested_fields?.includes('stay')&&p.stay!=='Let Mio suggest'))return p;const stay=['Budget','Comfort','Premium','Luxury','Private villa','Let Mio suggest'].includes(assessment?.recommendedStay)?assessment.recommendedStay:'Let Mio suggest';return {...p,stay,suggested_fields:(p.suggested_fields||[]).filter(k=>k!=='stay')};}
/** @param {any} a */
export function preliminaryText(a){return [a.label,a.budget?.perPerson!=null?`Your budget: ${inr(a.budget.perPerson)} per person${a.budget.total!=null?` · ${inr(a.budget.total)} for the party`:''}.`:'',a.referenceLow!=null?`Comparable party estimates: ${inr(a.referenceLow)} – ${inr(a.referenceHigh)}.`:'',a.message,a.recommendedStay==='Let Mio suggest'?'Accommodation: let Mio prioritise cost-conscious options (not a price guarantee).':`Accommodation: ${a.recommendedStay}.`].filter(Boolean).join('\n');}
/** @param {any} profile @param {string} code @param {AbortSignal} [signal] @param {typeof fetch} [fetcher] */
export async function fetchEarlyBudget(profile,code,signal,fetcher=globalThis.fetch){const r=await fetcher('/api/chat',{method:'POST',headers:{'Content-Type':'application/json','x-mio-dev-code':code},body:JSON.stringify({mode:'budget_preview',profile}),signal});if(!r.ok)throw Error('Budget assessment unavailable. No affordability conclusion can be made.');return (await r.json()).assessment;}
/** @param {RequestInit} init @param {typeof fetch} fetcher @param {(assessment:any)=>boolean|Promise<boolean>} review */
export async function planWithBudgetReview(init,fetcher=globalThis.fetch,review=()=>false){
 let response=await fetcher('/api/chat',init);if(response.status!==409)return response;
 const data=await response.clone().json();if(data.code!=='BUDGET_REVIEW_REQUIRED'||!data.assessment||typeof data.review_key!=='string')return response;
 if(!await review(data.assessment))throw Error('Budget review cancelled. Edit your preferences or try again.');
 if(init.signal?.aborted)throw Error('Planning cancelled.');
 return fetcher('/api/chat',{...init,body:JSON.stringify({...JSON.parse(String(init.body)),budget_review_key:data.review_key})});
}
/** @param {any} p */
export function optimisationKey(p){return JSON.stringify([earlyBudgetKey(p),p.diet,p.pace,p.occasion,p.interests,p.route_notes,p.party_size_hint,p.suggested_fields]);}
/** @param {any} p @param {any} option */
export function applyBudgetOption(p,option){
 if(p.trip_type!=='Private / FIT'||p.suggested_fields?.includes('trip_type')||option?.baseKey!==optimisationKey(p)||!['stay','duration','dates'].includes(option.kind)||!['Budget','Comfort','Premium','Luxury'].includes(option.stay))return null;
 const days=(Date.parse(option.end)-Date.parse(option.start))/86400000+1,oldDays=(Date.parse(p.end)-Date.parse(p.start))/86400000+1;
 if(!Number.isInteger(days)||days<2||days>14)return null;
 if(option.kind==='stay'&&(option.start!==p.start||option.end!==p.end)||option.kind==='duration'&&(option.start!==p.start||days>=oldDays)||option.kind==='dates'&&(days!==oldDays||option.start===p.start))return null;
 if(option.kind!=='stay'&&p.stay&&p.stay!=='Let Mio suggest'&&!p.suggested_fields?.includes('stay')&&p.stay!==option.stay)return null;
 return {...p,stay:option.stay,...(option.kind==='stay'?{}:{start:option.start,end:option.end,requested_days:days,date_tentative:false,date_note:'',travel_month_hint:0,travel_year_hint:0,travel_month_part:''}),suggested_fields:(p.suggested_fields||[]).filter(k=>k!=='stay')};
}
/** @param {any} option */
export function optimisationText(option){return `${option.kind==='stay'?'Change accommodation':option.kind==='duration'?'Shorten the trip':'Shift travel dates'}: ${option.stay} · ${option.days} days · ${option.start} to ${option.end}\n${option.referenceCities?`Reference overnight locations: ${option.referenceCities}.\n`:``}Approved reference: ${inr(option.low)} – ${inr(option.high)} for the party.${option.saving!=null?` Upper estimate reduction: ${inr(option.saving)}.`:''}\nSource: ${option.source}; valid through ${option.validThrough}.\n${option.kind==='duration'?'City-night allocation must be reviewed; selected experiences remain requested. ':''}Indicative only; final route, activities and pricing require reassessment.`;}
