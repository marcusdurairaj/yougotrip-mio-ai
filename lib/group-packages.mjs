import {cleanProfile,localToday,stepValid,duration} from './planner.mjs';
import {db} from './service.mjs';
export const catalogueMode=p=>p.trip_type==='Group tour'||p.trip_type==='Flexible';
const norm=s=>String(s??'').toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N} ]/gu,' ').replace(/\s+/g,' ').trim();
const aliases=s=>norm(s).replace(/\bsouth korea\b|\brepublic of korea\b/g,'korea').replace(/\bunited arab emirates\b/g,'uae');
const tokens=s=>aliases(s).split(' ').filter(x=>x&&!['and','the','to','with'].includes(x));
const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const stringList=a=>Array.isArray(a)&&a.every(x=>typeof x==='string')?a:[];
/** Match only current published catalogue versions. Price and schedule are advertised, never inventory. */
export function matchPackages(rows,raw,today=localToday()){
 const p=cleanProfile(raw), wanted=tokens(p.destination);if(!wanted.length)return [];
 const out=[];
 for(const r of rows??[]){const q=r?.package;if(r?.status!=='published'||!q||!['Group tour','Both'].includes(q.tour_type)||!date(q.valid_until)||q.valid_until<today||!Number.isInteger(q.days)||q.days<1||!Number.isInteger(q.nights)||q.nights<0||typeof q.name!=='string')continue;
  if(!Array.isArray(r.sources)||!r.sources.length||r.sources.some(s=>s.valid_until&&(!Number.isFinite(Date.parse(s.valid_until))||Date.parse(s.valid_until)<=Date.parse(today+'T00:00:00Z'))))continue;
  const offered=tokens(stringList(q.destinations).join(' '));if(!wanted.every(t=>offered.includes(t)))continue;
  const departures=stringList(q.departures).filter(d=>date(d)&&d>=today).sort();
  const year=p.travel_year_hint||Number(today.slice(0,4))+(p.travel_month_hint&&p.travel_month_hint<Number(today.slice(5,7))?1:0);
  const matches=departures.filter(d=>{if(p.travel_month_hint){if(Number(d.slice(0,4))!==year||Number(d.slice(5,7))!==p.travel_month_hint)return false;const day=Number(d.slice(8));return p.travel_month_part==='early'?day<=10:p.travel_month_part==='mid'?day>=11&&day<=20:p.travel_month_part==='late'?day>=21:true;}if(date(p.start)&&!p.date_tentative)return d===p.start;return true;});
  const notes=[];if(!departures.length)notes.push('No future departure dates are published.');else if(!matches.length)notes.push('No published departure matches your requested travel window.');
  const days=p.requested_days||(!p.date_tentative?duration(p):0);if(days&&days!==q.days)notes.push(`Published duration is ${q.days} days, not your requested ${days}.`);
  const net=typeof q.net_inr==='number'&&Number.isFinite(q.net_inr)&&q.net_inr>0?q.net_inr:null,base=typeof q.base_inr==='number'&&Number.isFinite(q.base_inr)&&q.base_inr>0?q.base_inr:null;
  if(p.budget_pending_amount)notes.push('Your budget basis is not confirmed.');else if(p.budget_per_person&&net!==null&&net>p.budget_per_person)notes.push('Advertised net adult rate exceeds your per-person planning budget; this is a rate-only comparison, not a party affordability verdict.');else if(p.budget_per_person&&net===null)notes.push('Net rate is unknown; budget fit cannot be verified.');
  const itinerary=Array.isArray(q.itinerary)?q.itinerary.filter(d=>Number.isInteger(d.day)&&d.day>0&&d.day<=q.days&&typeof d.description==='string'&&d.description.trim()).sort((a,b)=>a.day-b.day).map(d=>({day:d.day,description:d.description})):[];
  const complete=itinerary.length===q.days&&itinerary.every((d,i)=>d.day===i+1);if(!complete)notes.push('Published itinerary is incomplete; missing days will not be invented.');
  if(offered.some(t=>!wanted.includes(t)))notes.push('Package includes additional destinations. Review the full route.');
  out.push({package_key:r.package_key,version:r.version,name:q.name,destinations:q.destinations,days:q.days,nights:q.nights,net_inr:net,base_inr:base,pricing_notes:typeof q.pricing_notes==='string'?q.pricing_notes:'',valid_until:q.valid_until,departures,matching_departures:matches,itinerary,complete,notes,accommodation:stringList(q.accommodation),meals:stringList(q.meals),inclusions:stringList(q.inclusions),exclusions:stringList(q.exclusions),visa:stringList(q.visa),policies:stringList(q.policies),transport:stringList(q.transport),optional_activities:stringList(q.optional_activities)});
 }
 return out.sort((a,b)=>a.notes.length-b.notes.length||a.name.localeCompare(b.name)).slice(0,20);
}
export async function findGroupPackages(profile,dbFn=db,today=localToday()){
 const rows=[];for(let offset=0;offset<2000;offset+=100){const page=await dbFn(`mio_package_current?select=package_key,version,status,package,sources&status=eq.published&order=package_key.asc&limit=100&offset=${offset}`);if(!Array.isArray(page))throw Error('Catalogue unavailable');rows.push(...page);if(page.length<100)break;if(offset===1900)throw Error('Catalogue search limit reached');}return matchPackages(rows,profile,today);
}
