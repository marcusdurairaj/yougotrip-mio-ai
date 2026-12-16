import {cleanProfile,duration,stepValid} from './planner.mjs';
import {quoteScope,validRecord} from './budget-feasibility.mjs';
import {dynamicRecords,validateRateSheet} from './dynamic-cost.mjs';
import {budgetBasis,optimisationKey} from '../public/budget/assessment.mjs';
const tiers=['Budget','Comfort','Premium','Luxury'];
const norm=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const shift=(s,n)=>new Date(Date.parse(s)+n*86400000).toISOString().slice(0,10);
const sum=r=>({low:r.components.reduce((s,c)=>s+c.low,0),high:r.components.reduce((s,c)=>s+c.high,0)});
// Reference scope must respect known requirements. No final quote is implied when route or activities are still undecided.
export function budgetReferences(p,records,sheets,today){
 const scope=quoteScope(p);
 const core=['destination','departure_city','start','end','adults','children','child_ages','stay','inclusions','route_notes'];
 const matches=r=>r?.scope&&Array.isArray(r.scope.route)&&validRecord(r,r.scope,today)&&core.every(k=>same(r.scope[k],scope[k]))&&['diet','pace','occasion'].every(k=>!scope[k]||scope[k]==='let mio suggest'||scope[k]===r.scope[k])&&(!scope.interests.length||scope.interests.includes('let mio suggest')||same(scope.interests,r.scope.interests));
 const exact=records.filter(matches);if(exact.length)return exact;
 const out=[];
 for(const raw of sheets){let s;try{s=validateRateSheet(raw,today);}catch{continue;}
  const ref=dynamicRecords(p,[],undefined,[s],today,true)[0];if(!ref)continue;
  ref.scope={...ref.scope,diet:s.diet,pace:s.pace,occasion:s.occasion,interests:s.interests,include:s.include,avoid:s.avoid,route:[{city:s.city,nights:duration(p)-1}]};
  if(matches(ref))out.push(ref);
 }
 return out;
}
function comparisonScope(r,kind){const s={...r.scope};delete s.start;delete s.end;if(kind==='stay')delete s.stay;if(kind==='duration'&&s.route.length===1)s.route=s.route.map(x=>({city:x.city}));return s;}
/** @param {any} raw @param {any[]} records @param {any[]} sheets @param {string} today @param {any} preliminary */
export function optimiseBudget(raw,records,sheets,today,preliminary){
 const p=cleanProfile(raw),b=budgetBasis(p);const out=[];
 if(records?.unavailable||!Array.isArray(records)||!Array.isArray(sheets)||p.trip_type!=='Private / FIT'||p.suggested_fields.includes('trip_type')||!preliminary?.ready||!['tight','insufficient','unknown'].includes(preliminary.status)||!b.total||!p.destination||!p.departure_city||p.date_tentative||!stepValid('dates',p,today)||!stepValid('travellers',p,today)||p.child_ages.length!==p.children||p.route_notes)return out;
 const explicit=tiers.includes(p.stay)&&!p.suggested_fields.includes('stay');
 if(p.stay==='Private villa'&&!p.suggested_fields.includes('stay'))return out;
 const allowed=explicit?[p.stay]:tiers;
 const baseline=new Map(tiers.map(stay=>[stay,budgetReferences({...p,stay,suggested_fields:p.suggested_fields.filter(k=>k!=='stay')},records,sheets,today)]));
 const candidates=[];
 if(explicit)for(const stay of tiers.slice(0,tiers.indexOf(p.stay)).reverse())candidates.push({kind:'stay',stay,start:p.start,end:p.end,base:p.stay});
 for(const stay of allowed){for(const n of [1,2])if(duration(p)-n>=2)candidates.push({kind:'duration',stay,start:p.start,end:shift(p.end,-n),base:stay});for(const n of [-7,7,-14,14])if(shift(p.start,n)>=today)candidates.push({kind:'dates',stay,start:shift(p.start,n),end:shift(p.end,n),base:stay});}
 for(const c of candidates){
  const next={...p,stay:c.stay,start:c.start,end:c.end,suggested_fields:p.suggested_fields.filter(k=>k!=='stay')};
  const refs=budgetReferences(next,records,sheets,today);if(refs.length!==1)continue;const ref=refs[0],{low,high}=sum(ref);if(low<=0||high>b.total)continue;
  if(c.kind==='duration'&&ref.scope.route.length!==1)continue;
  const orig=baseline.get(c.base);let saving=null;
  if(orig.length===1&&same(comparisonScope(orig[0],c.kind),comparisonScope(ref,c.kind))){const old=sum(orig[0]);if(old.high<=high)continue;saving=old.high-high;}
  // If no comparable baseline exists, offer an affordable reference but never claim savings.
  out.push({kind:c.kind,stay:c.stay,start:c.start,end:c.end,days:duration(next),low,high,saving,referenceCities:ref.scope.route.map(x=>x.city).join(', '),source:ref.source,validThrough:ref.valid_through,baseKey:optimisationKey(p)});
 }
 // Prefer the smallest requested change; show at most one alternative per dimension.
 const chosen=[];for(const kind of ['stay','duration','dates']){const best=out.filter(x=>x.kind===kind).sort((a,b)=>Math.abs(a.days-duration(p))-Math.abs(b.days-duration(p))||Math.abs(Date.parse(a.start)-Date.parse(p.start))-Math.abs(Date.parse(b.start)-Date.parse(p.start))||tiers.indexOf(b.stay)-tiers.indexOf(a.stay)||a.high-b.high)[0];if(best)chosen.push(best);}
 return chosen;
}
