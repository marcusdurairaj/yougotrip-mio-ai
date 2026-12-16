import {cleanProfile,localToday} from './planner.mjs';
import {quoteScope,components} from './budget-feasibility.mjs';
import {db} from './service.mjs';
const norm=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const iso=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const fail=s=>{throw Error(s);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const tiers=['Budget','Comfort','Premium','Luxury'];
const unitNames=['air_adult','air_child','room_night','vehicle_day','meal_adult_day','meal_child_day','sight_adult_day','sight_child_day','visa_adult','visa_child','other_adult','other_child','service_party'];
export const rateUnits=unitNames;
function text(v,max=100){if(typeof v!=='string'||!v.trim()||v.length>max||/[\p{Cc}\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(v)||/@|https?:\/\/|\d{9,}/i.test(v))fail('Use non-confidential text without contact details or URLs.');return v.trim();}
function list(v,max=10){if(!Array.isArray(v)||v.length>max)fail('Invalid coverage list.');const a=v.map(x=>norm(text(x))).sort();if(new Set(a).size!==a.length)fail('Duplicate coverage item.');return a;}
export function validateRateSheet(r,today=localToday()){
 if(!r||r.currency!=='INR'||r.coverage_confirmed!==true)fail('Confirm INR rates and complete requested cost coverage.');
 const source=text(r.source,180),destination=norm(text(r.destination)),departure_city=norm(text(r.departure_city)),city=norm(text(r.city)),stay=tiers.find(t=>norm(t)===norm(r.stay)),diet=norm(text(r.diet)),pace=norm(text(r.pace)),occasion=norm(text(r.occasion));
 if(!['relaxed','balanced','packed','let mio suggest'].includes(pace))fail('Choose a supported travel pace.');
 if(!stay)fail('Choose a supported hotel tier.');
 if(![r.reviewed_on,r.valid_through,r.travel_from,r.travel_to].every(iso)||r.reviewed_on>today||r.valid_through<today||r.valid_through<r.reviewed_on||r.travel_to<r.travel_from||r.travel_to<today)fail('Invalid or expired pricing/season dates.');
 if(!int(r.room_capacity,1,6)||!int(r.vehicle_capacity,1,50)||!int(r.max_party,1,50)||!int(r.min_days,2,14)||!int(r.max_days,r.min_days,14)||!int(r.child_min_age,0,17)||!int(r.child_max_age,r.child_min_age,17))fail('Invalid occupancy, party, duration or child age limits.');
 const inclusions=list(r.inclusions),include=list(r.include,8),avoid=list(r.avoid,8),interests=list(r.interests);
 if(include.some(x=>avoid.includes(x)))fail('Conflicting activity coverage.');
 const units={};for(const k of unitNames){const v=r.units?.[k];if(!v||!int(v.low,0,10000000)||!int(v.high,v.low,10000000))fail(`Enter valid minimum and maximum for ${k}; zero only if included or not applicable.`);units[k]={low:v.low,high:v.high};}
 if(!Object.values(units).some(v=>v.low>0))fail('Rates must have a positive lower bound.');
 if(!int(r.markup_bps,0,10000)||!int(r.tax_bps,0,10000))fail('Markup and tax must be between 0 and 100%.');
 return {currency:'INR',coverage_confirmed:true,source,destination,departure_city,city,stay,diet,pace,occasion,reviewed_on:r.reviewed_on,valid_through:r.valid_through,travel_from:r.travel_from,travel_to:r.travel_to,room_capacity:r.room_capacity,vehicle_capacity:r.vehicle_capacity,max_party:r.max_party,min_days:r.min_days,max_days:r.max_days,child_min_age:r.child_min_age,child_max_age:r.child_max_age,inclusions,include,avoid,interests,units,markup_bps:r.markup_bps,tax_bps:r.tax_bps};
}
/** @param {any} raw @param {any[]} route @param {any} wishlist @param {any[]} sheets @param {string} today @param {boolean} early */
export function dynamicRecords(raw,route,wishlist,sheets,today,early=false){
 const p=cleanProfile(raw),scope=quoteScope(p,route,wishlist),days=(Date.parse(p.end)-Date.parse(p.start))/86400000+1,party=p.adults+p.children;
 if(p.trip_type!=='Private / FIT'||p.currency!=='INR'||p.date_tentative||!iso(p.start)||!iso(p.end)||p.start<today||!int(days,2,14)||!int(p.adults,1,50)||!int(p.children,0,49)||party>50||(p.party_size_hint&&p.party_size_hint!==party)||p.child_ages.length!==p.children||p.route_notes||!p.destination||!p.departure_city)return [];
 // Early comparison is explicitly a single-base reference; final requires a confirmed single-city route.
 if(!early&&(scope.route.length!==1||scope.route[0].nights!==days-1))return [];
 const out=[];
 for(const input of sheets){let r;try{r=validateRateSheet(input,today);}catch{continue;}
  if(r.destination!==scope.destination||r.departure_city!==scope.departure_city||p.start<r.travel_from||p.end>r.travel_to||party>r.max_party||days<r.min_days||days>r.max_days||p.child_ages.some(a=>a<r.child_min_age||a>r.child_max_age)||!same(r.inclusions,scope.inclusions))continue;
  if(p.stay&&p.stay!=='Let Mio suggest'&&!p.suggested_fields.includes('stay')&&norm(r.stay)!==scope.stay)continue;
  if(p.diet&&p.diet!=='Let Mio suggest'&&r.diet!==scope.diet)continue;
  if(p.pace&&p.pace!=='Let Mio suggest'&&r.pace!==scope.pace)continue;
  if(p.occasion&&r.occasion!==scope.occasion)continue;
  if(!early&&(r.city!==scope.route[0].city||r.diet!==scope.diet||r.pace!==scope.pace||r.occasion!==scope.occasion||!same(r.include,scope.include)||!same(r.avoid,scope.avoid)||!same(r.interests,scope.interests)))continue;
  const rooms=Math.ceil(party/r.room_capacity),vehicles=Math.ceil(party/r.vehicle_capacity);if(rooms>p.adults)continue; // no assumed unaccompanied children
  const cost=(key,n)=>({low:r.units[key].low*n,high:r.units[key].high*n});
  const add=(...xs)=>({low:xs.reduce((s,x)=>s+x.low,0),high:xs.reduce((s,x)=>s+x.high,0)});
  const pax=(a,c,n=1)=>add(cost(a,p.adults*n),cost(c,p.children*n));
  const basic=[pax('air_adult','air_child'),cost('room_night',rooms*(days-1)),cost('vehicle_day',vehicles*days),pax('meal_adult_day','meal_child_day',days),pax('sight_adult_day','sight_child_day',days),pax('visa_adult','visa_child'),pax('other_adult','other_child')];
  const subtotal=add(...basic),service=cost('service_party',1);
  // Markup on base cost; tax on base + markup + fixed service. Round each bound upwards.
  const fees={};for(const b of ['low','high']){const markup=Math.ceil(subtotal[b]*r.markup_bps/10000);fees[b]=markup+service[b]+Math.ceil((subtotal[b]+markup+service[b])*r.tax_bps/10000);}
  const values=[...basic.slice(0,6),fees,basic[6]];
  if(!values.every(v=>int(v.low,0,1000000000)&&int(v.high,v.low,1000000000))||!values.some(v=>v.low>0))continue;
  out.push({approved:true,currency:'INR',basis:'party_total',all_costs_covered:true,source:`Component rates: ${r.source}`.slice(0,180),reviewed_on:r.reviewed_on,valid_through:r.valid_through,scope:{...scope,stay:norm(r.stay)},components:components.map((label,i)=>({label,...values[i]})),dynamic:true});
 }
 return out;
}
/** @param {string} today @param {typeof db} [d] @param {any} [env] */
export async function loadRateSheets(today,d=db,env=process.env){
 if(env.MIO_DYNAMIC_COST_ENABLED!=='true')return [];
 try{const records=[],ids=new Set();for(let offset=0;offset<=1000;offset+=100){const rows=await d(`mio_budget_rate_sheets?status=eq.approved&select=id,record&order=id.asc&limit=100&offset=${offset}`);if(!Array.isArray(rows)||rows.length>100)throw Error();for(const row of rows){if(ids.has(row.id))throw Error();ids.add(row.id);if(row.record?.valid_through>=today&&row.record?.travel_to>=today)records.push(validateRateSheet(row.record,today));}if(ids.size>1000)throw Error();if(rows.length<100)break;}return records;}catch{return [];}
}
