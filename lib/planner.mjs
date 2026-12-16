export const steps = [
 {key:'destination',question:'Where would you love to go?',options:['Bali','Japan & Korea','Malaysia & Singapore','Vietnam','Kashmir','Thailand'],kind:'text'},
 {key:'occasion',question:'What is the occasion for your holiday?',options:['Honeymoon','Family holiday','Friends','Anniversary','Solo','Vacation'],kind:'text'},
 {key:'travellers',question:'How many adults and children are travelling?',kind:'people'},
 {key:'trip_type',question:'Would you prefer a private holiday or a group tour?',options:['Group tour','Private / FIT','Flexible'],kind:'choice'},
 {key:'departure_city',question:'Which city will you depart from?',options:['Coimbatore','Chennai','Bengaluru','Kochi','Mumbai','Delhi'],kind:'text'},
 {key:'dates',question:'When would you like to travel?',kind:'dates'},
 {key:'budget',question:'What is your approximate travel budget per person?',kind:'money'},
 {key:'interests',question:'What experiences would you love?',options:['Beaches','Culture','Adventure','Nature','Food','Nightlife','Shopping','Relaxation','Photography','Let Mio suggest'],kind:'multi'},
 {key:'pace',question:'How would you like to pace your holiday?',options:['Relaxed','Balanced','Packed','Let Mio suggest'],kind:'choice'},
 {key:'stay',question:'What kind of accommodation do you prefer?',options:['Budget','Comfort','Premium','Luxury','Private villa','Let Mio suggest'],kind:'choice'},
 {key:'diet',question:'Any dietary preferences?',options:['Flexible','Vegetarian','Non-vegetarian','Vegan','Jain','Halal','Other','Let Mio suggest'],kind:'text'}
];
/** @returns {{destination:string,occasion:string,trip_type:string,adults:number,children:number,departure_city:string,start:string,end:string,budget_per_person:number,budget_flexible:boolean,currency:string,interests:string[],pace:string,stay:string,diet:string,route_notes:string,child_ages:number[],inclusions:string[],requested_days:number,travel_month_hint:number,travel_year_hint:number,travel_month_part:string,date_tentative:boolean,date_note:string,budget_pending_amount:number,budget_pending_basis:string,budget_total_declared:number,suggested_fields:string[],party_size_hint:number}} */
export const blankProfile=()=>({destination:'',occasion:'',trip_type:'',adults:0,children:0,departure_city:'',start:'',end:'',budget_per_person:0,budget_flexible:false,currency:'INR',interests:[],pace:'',stay:'',diet:'',route_notes:'',child_ages:[],inclusions:[],requested_days:0,travel_month_hint:0,travel_year_hint:0,travel_month_part:'',date_tentative:false,date_note:'',budget_pending_amount:0,budget_pending_basis:'',budget_total_declared:0,suggested_fields:[],party_size_hint:0});
export function localToday(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
const text=v=>typeof v==='string'&&v.trim().length>0&&v.length<=100;
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const iso=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function duration(p){return iso(p.start)&&iso(p.end)?(Date.parse(p.end)-Date.parse(p.start))/86400000+1:0;}
export function stepValid(key,p,today=localToday()){
 const s=steps.find(x=>x.key===key);if(!s)return false;
 if(key==='travellers')return integer(p.adults,1,50)&&integer(p.children,0,50)&&p.adults+p.children<=50&&(!p.party_size_hint||p.party_size_hint===p.adults+p.children);
 if(key==='dates')return iso(p.start)&&iso(p.end)&&p.start>=today&&duration(p)>=1&&duration(p)<=14;
 if(key==='budget')return !p.budget_pending_amount&&p.currency==='INR'&&(p.budget_flexible===true||(p.budget_flexible===false&&integer(p.budget_per_person,1,100000000)));
 if(s.kind==='multi')return Array.isArray(p[key])&&p[key].length>0&&p[key].length<=s.options.length&&p[key].every(v=>s.options.includes(v));
 return s.kind==='choice'?s.options.includes(p[key]):text(p[key]);
}
export function cleanProfile(raw){const p=blankProfile();if(!raw||typeof raw!=='object')return p;for(const k of Object.keys(p)){const v=raw[k];if(typeof v===typeof p[k]&&(Array.isArray(p[k])?Array.isArray(v):v!==null))p[k]=typeof v==='string'?v.trim():v;}p.child_ages=p.child_ages.filter(v=>integer(v,0,17)).slice(0,Math.max(0,Math.min(50,p.children)));p.inclusions=p.inclusions.filter(v=>typeof v==='string'&&v.length<=100).slice(0,10);p.suggested_fields=p.suggested_fields.filter(v=>['trip_type','interests','pace','stay','diet'].includes(v));if(!integer(p.budget_pending_amount,0,100000000))p.budget_pending_amount=0;if(!integer(p.budget_total_declared,0,100000000))p.budget_total_declared=0;if(!integer(p.requested_days,0,14))p.requested_days=0;if(!integer(p.party_size_hint,0,50))p.party_size_hint=0;return p;}
// Suggested values from Phase 6.2 are not customer-confirmed answers.
export function missing(p,today){const applicable=p.trip_type==='Group tour'&&!p.suggested_fields?.includes('trip_type')?steps.filter(s=>['destination','travellers','diet'].includes(s.key)):steps;const pending=applicable.filter(s=>!stepValid(s.key,p,today)||(s.key==='dates'&&p.date_tentative)||p.suggested_fields?.includes(s.key)).map(s=>s.key);if(pending.includes('trip_type')){pending.splice(pending.indexOf('trip_type'),1);pending.splice(pending.includes('destination')?1:0,0,'trip_type');}return pending;}
/** @param {string} key @param {ReturnType<typeof blankProfile>} p */
export function questionFor(key,p){
 const fallback=steps.find(s=>s.key===key)?.question||'';
 if(key!=='trip_type')return fallback;
 if(/\bfamily\b/i.test(p.occasion))return 'Would you prefer joining a group tour with other families through YouGoTrip, or a private holiday just for your family?';
 if(/honeymoon|anniversary/i.test(p.occasion)&&p.adults===2&&p.children===0)return 'Would you prefer a private holiday for the two of you, or joining a group tour?';
 if(/friends/i.test(p.occasion))return 'Would you prefer joining a group tour with other travellers, or a private trip just for your friends?';
 if(p.adults===1&&p.children===0)return 'Would you prefer joining a group tour with other travellers, or a private solo holiday?';
 return 'Would you prefer joining a group tour with other travellers, or travelling privately with just your party?';
}
/** @param {string} key @param {string} value @param {ReturnType<typeof blankProfile>} p */
export function optionLabel(key,value,p){
 if(key!=='trip_type')return value;
 if(value==='Group tour')return /\bfamily\b/i.test(p.occasion)?'Join a group tour with other families — YouGoTrip':'Join a YouGoTrip group tour';
 if(value==='Private / FIT')return /\bfamily\b/i.test(p.occasion)?'Private holiday — just our family':'Private holiday — just my party';
 return 'Open to either';
}
export function labelFor(key,p){if(key==='travellers')return `${p.adults} adult(s), ${p.children} child(ren)${p.child_ages?.length?` (age${p.child_ages.length>1?'s':''}: ${p.child_ages.join(', ')})`:''}`;if(key==='dates')return `${p.start} to ${p.end} · ${duration(p)} days / ${duration(p)-1} nights${p.date_tentative?' · suggested, confirm':''}`;if(key==='budget')return p.budget_flexible?'Flexible / not fixed':`₹${p.budget_per_person.toLocaleString('en-IN')} per person${p.budget_total_declared?` (from ₹${p.budget_total_declared.toLocaleString('en-IN')} party total; planning average)`:''}`;if(key==='interests')return p.interests.join(', ');return p[key];}
export function profileSummary(p){return [...steps.map(s=>`${s.key}: ${stepValid(s.key,p)&&!p.suggested_fields.includes(s.key)&&!(s.key==='dates'&&p.date_tentative)?labelFor(s.key,p):'Not specified or awaiting confirmation'}`), `route_notes: ${p.route_notes||'None'}`, `requested_inclusions: ${p.inclusions.join(', ')||'Not specified'}`, `requested_duration: ${p.requested_days||'Not specified'}`, `suggested_not_user_selected: ${p.suggested_fields.join(', ')||'None'}`, `pending_budget: ${p.budget_pending_amount||'None'} ${p.budget_pending_basis}`, `date_note: ${p.date_note||'None'}`].join('\n');}

// Null fields mean no change. Validate related fields as a group.
export function applyProfilePatch(raw, patch, today=localToday()) {
 const profile=cleanProfile(raw); const changed=[]; const rejected=[];
 if(!patch || typeof patch!=='object') return {profile,changed,rejected};
 const groups={destination:['destination'],occasion:['occasion'],trip_type:['trip_type'],travellers:['adults','children'],departure_city:['departure_city'],dates:['start','end'],budget:['budget_per_person','budget_flexible'],interests:['interests'],pace:['pace'],stay:['stay'],diet:['diet'],route_notes:['route_notes']};
 for(const [step,keys] of Object.entries(groups)){
  const updates=keys.filter(k=>patch[k]!==null&&patch[k]!==undefined);
  if(!updates.length)continue;
  const candidate={...profile};
  for(const k of updates)candidate[k]=typeof patch[k]==='string'?patch[k].trim():patch[k];
  if(step==='budget'){
   if(updates.includes('budget_per_person')&&candidate.budget_per_person>0&&!updates.includes('budget_flexible'))candidate.budget_flexible=false;
   if(candidate.budget_flexible===true)candidate.budget_per_person=0;
   candidate.budget_pending_amount=0;
  }
  const ok=step==='route_notes'?typeof candidate.route_notes==='string'&&candidate.route_notes.length<=500:stepValid(step,candidate,today);
  if(!ok){rejected.push(step);continue;}
  if(keys.some(k=>JSON.stringify(profile[k])!==JSON.stringify(candidate[k]))){for(const k of keys)profile[k]=candidate[k];if(step==='budget'){profile.budget_pending_amount=0;profile.budget_pending_basis='';profile.budget_total_declared=0;}if(step==='travellers'&&profile.child_ages.length!==profile.children)profile.child_ages=[];changed.push(step);}
 }
 return {profile,changed,rejected};
}

// Keep an unconfirmed budget draft outside the trip profile.
/** @param {string} amount @param {boolean} flexible */
export function confirmedBudget(amount, flexible){
 if(flexible)return {budget_per_person:0,budget_flexible:true};
 if(!/^\d+$/.test(amount.trim()))return null;
 const n=Number(amount);
 return integer(n,1,100000000)?{budget_per_person:n,budget_flexible:false}:null;
}
