import {cleanProfile,stepValid,duration,steps} from './planner.mjs';
import {validRecord} from './budget-feasibility.mjs';
import {validateRateSheet} from './dynamic-cost.mjs';
import {budgetReferences} from './budget-optimisation.mjs';
import {budgetBasis,optimisationKey} from '../public/budget/assessment.mjs';
import {destinationIdentity} from '../public/budget/destinations.mjs';
// Editorial experience tags, not pricing, seasonal or availability assertions.
const inspiration=[
 ['Switzerland',['Nature','Adventure','Photography','Relaxation']],['Austria',['Nature','Adventure','Photography','Culture']],['Georgia',['Nature','Adventure','Photography','Culture']],['Kashmir',['Nature','Adventure','Photography','Relaxation']],['Nepal',['Nature','Adventure','Photography','Culture']],['Bali',['Beaches','Relaxation','Nature','Culture','Food','Photography']],['Maldives',['Beaches','Relaxation','Nature','Photography']],['Thailand',['Beaches','Relaxation','Culture','Food','Shopping','Nature']],['Sri Lanka',['Beaches','Nature','Culture','Relaxation']],['Vietnam',['Culture','Food','Nature','Photography','Beaches']],['Japan',['Culture','Food','Shopping','Nature','Photography']],['South Korea',['Culture','Food','Shopping','Photography']],['Taiwan',['Culture','Food','Nature','Shopping']],['Malaysia',['Culture','Food','Nature','Shopping','Beaches']],['Singapore',['Culture','Food','Shopping','Nature']],['Japan & Korea',['Culture','Food','Shopping','Photography']],['Malaysia & Singapore',['Culture','Food','Shopping','Nature']]
];
const norm=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const interests=steps.find(x=>x.key==='interests').options.filter(x=>x!=='Let Mio suggest');
const allowedTags=xs=>Array.isArray(xs)?interests.filter(t=>xs.some(x=>norm(x)===norm(t))):[];
const tiers=['Budget','Comfort','Premium','Luxury','Private villa'];
const sum=r=>({low:r.components.reduce((s,c)=>s+c.low,0),high:r.components.reduce((s,c)=>s+c.high,0)});
const safeName=s=>typeof s==='string'&&s.trim().length>0&&s.length<=100&&!/[\p{Cc}\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(s)&&!/@|https?:\/\/|\d{9,}/i.test(s);
/** No external calls. Prices are preliminary reference trips only. @param {any} raw @param {any[]} records @param {any[]} sheets @param {string} today @param {any} assessment */
export function destinationAlternatives(raw,records,sheets,today,assessment){
 const p=cleanProfile(raw),b=budgetBasis(p),original=destinationIdentity(p.destination);
 if(!original||p.trip_type!=='Private / FIT'||p.suggested_fields.includes('trip_type')||!assessment?.ready||!['insufficient','tight','unknown'].includes(assessment.status)||!b.total||!p.departure_city||p.date_tentative||!stepValid('dates',p,today)||!stepValid('travellers',p,today)||p.child_ages.length!==p.children)return [];
 const candidates=new Map();
 function add(name,tags){if(!safeName(name))return;const k=destinationIdentity(name);if(!k)return;const entry=candidates.get(k)||{name:name.trim(),tags:new Set(),records:[],sheets:[],labels:new Set()};allowedTags(tags).forEach(t=>entry.tags.add(t));candidates.set(k,entry);return entry;}
 for(const [name,tags] of inspiration)add(name,tags);
 const available=Array.isArray(records)&&!records.unavailable&&Array.isArray(sheets)&&records.length<=2000&&sheets.length<=1000;
 if(available){
  for(const r of records){if(!r?.scope||!validRecord(r,r.scope,today))continue;const e=add(r.scope.destination,r.scope.interests);if(e){e.records.push(r);e.labels.add(r.scope.destination);}}
  for(const raw of sheets){let s;try{s=validateRateSheet(raw,today);}catch{continue;}const e=add(s.destination,s.interests);if(e){e.sheets.push(s);e.labels.add(s.destination);}}
 }
 const explicit=allowedTags(p.interests);const wanted=explicit.length?explicit:[...(candidates.get(original)?.tags||[])];
 if(!wanted.length)return [];
 const fixedStay=!!p.stay&&p.stay!=='Let Mio suggest'&&!p.suggested_fields.includes('stay');
 const options=[];
 for(const [id,e] of candidates){
  if(id===original)continue;
  const shared=wanted.filter(t=>e.tags.has(t));if(!shared.length)continue;
  const next={...p,destination:e.name,route_notes:''};
  let refs=[];
  if(available){
   // Preserve exact stored pricing labels. Do not merge conflicting alias variants into a single quote.
   for(const label of e.labels){for(const stay of fixedStay?[p.stay]:tiers){
    const test={...next,destination:label,stay,suggested_fields:p.suggested_fields.filter(k=>k!=='stay')};
    const matches=budgetReferences(test,e.records,e.sheets,today);
    if(matches.length===1){const r=matches[0],cost=sum(r);if(cost.low>0)refs.push({label,stay,...cost,source:r.source,validThrough:r.valid_through,referenceCities:r.scope.route.map(x=>x.city).join(', ')});}
    else if(matches.length>1)refs.push({conflict:true,stay});
   }}
  }
  const fitting=refs.filter(r=>!r.conflict&&r.high<=b.total&&!refs.some(x=>x.conflict&&x.stay===r.stay)&&refs.filter(x=>!x.conflict&&x.stay===r.stay).length===1).sort((a,b)=>tiers.indexOf(b.stay)-tiers.indexOf(a.stay)||a.high-b.high);
  const best=fitting[0];
  if(!best&&refs.some(r=>!r.conflict))continue; // no suggestion as a cheaper option when documented costs do not fit
  options.push({kind:'destination',destination:best?best.label:e.name,displayName:e.name,shared,similarityBasis:explicit.length?'customer interests':'editorial destination themes',status:best?'reference_fit':'unpriced',low:best?.low??null,high:best?.high??null,source:best?.source??null,validThrough:best?.validThrough??null,referenceCities:best?.referenceCities??'',referenceStay:best?.stay??'',days:duration(p),baseKey:optimisationKey(p)});
 }
 return options.sort((a,b)=>Number(b.status==='reference_fit')-Number(a.status==='reference_fit')||b.shared.length-a.shared.length||(a.high??Infinity)-(b.high??Infinity)||a.displayName.localeCompare(b.displayName)).slice(0,3);
}
