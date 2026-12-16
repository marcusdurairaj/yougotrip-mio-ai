import {cleanProfile,applyProfilePatch,stepValid,missing,duration,labelFor,localToday} from './planner.mjs';
const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const iso=d=>d.toISOString().slice(0,10);
const utc=(y,m,d)=>new Date(Date.UTC(y,m-1,d));
/** Resolve a month window into a suggested inclusive date range, not a booking. */
export function proposeDates(month,year,part,days,today=localToday()){
 if(!int(month,1,12)||!int(days,1,14)||!(year===0||year==null||int(year,1900,9999)))return null;
 let y=year||Number(today.slice(0,4));
 for(let i=0;i<(year?1:2);i++,y++){
  const last=utc(y,month+1,0).getUTCDate();
  const lower=part==='late'?Math.max(21,last-days+1):part==='mid'?11:1;
  const upper=part==='early'?10:part==='mid'?20:last;
  // For end-of-month, choose the last possible in-month range; no invented weekday constraint.
  const d=utc(y,month,lower),limit=utc(y,month,upper);
  if(iso(d)<today)d.setTime(Date.parse(today));
  if(d.getUTCMonth()!==month-1||d.getUTCFullYear()!==y)continue;
  const end=new Date(d.getTime()+(days-1)*86400000);
  if(d>limit)continue;
  return {start:iso(d),end:iso(end)};
 }
 return null;
}
const preferenceKeys=['trip_type','interests','pace','stay','diet'];
const allowedParts=['early','mid','late','any'];
// Guard common explicit English month windows and budget units against model over-inference.
// Other phrasing/languages still use the structured model extraction.
export function guardExtraction(message,patch){
 const x={...(patch||{})};const text=String(message||'');
 if(x.budget_mentioned!=null||x.budget_per_person!=null||x.budget_basis!=null){
  const pp=/\b(?:per\s+(?:person|travell?er|head|pax)|each(?:\s+(?:person|travell?er))?|person\s+wise)\b|ஒருவருக்கு|தலா/i.test(text);
  const total=/\b(?:total\s+budget|(?:for|across)\s+(?:all|everyone|the whole family|the entire family|the whole group)|combined\s+budget|family\s+total|party\s+total|in\s+total)\b|மொத்த/i.test(text);
  if(pp&&!total)x.budget_basis='per_person';else if(total&&!pp)x.budget_basis='total';
  // An unlabeled currency amount in an English budget request must never be treated as per person.
  else if(/\bbudget\b/i.test(text)&&/₹|\brs\.?\s*\d|\binr\s*\d/i.test(text))x.budget_basis='unknown';
 }
 if(x.planning_request===true||x.travel_month!=null||x.requested_days!=null||x.requested_nights!=null){
  const months='january|february|march|april|may|june|july|august|september|october|november|december';
  const names=months.split('|');
  const late=new RegExp(`\\b(?:(?:late|end of|last week of)\\s+(${months})|(${months})\\s+(?:end|last week))\\b(?:\\s+(20\\d{2}))?`,'i').exec(text);
  const exact=/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/i.test(text)||new RegExp(`\\b(?:${months})\\s+\\d{1,2}(?!\\d)|\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${months})\\b`,'i').test(text);
  if(late&&!exact){x.travel_month=names.indexOf((late[1]||late[2]).toLowerCase())+1;x.month_part='late';x.travel_year=late[3]?Number(late[3]):null;x.start=null;x.end=null;}
  const compact=/\b(\d{1,2})\s*n\s*[/,-]?\s*(\d{1,2})\s*d\b/i.exec(text);
  const n=/\b(\d{1,2})\s*(?:nights?|N)\b/i.exec(text),d=/\b(\d{1,2})\s*(?:days?|D)\b/i.exec(text);
  if(compact){x.requested_nights=Number(compact[1]);x.requested_days=Number(compact[2]);}
  if(n)x.requested_nights=Number(n[1]);if(d)x.requested_days=Number(d[1]);
 }
 return x;
}
/** @param {object} raw @param {any} patch @param {string} today */
export function mergeNaturalBrief(raw,patch,today=localToday()){
 const old=cleanProfile(raw),x=patch&&typeof patch==='object'?patch:{};
 const base={...x};for(const k of ['start','end','budget_per_person','budget_flexible'])delete base[k];
 const {profile:p,changed,rejected}=applyProfilePatch(old,base,today);
 const mark=k=>{if(!changed.includes(k))changed.push(k);};
 const reject=k=>{if(!rejected.includes(k))rejected.push(k);};
 // Explicit values replace suggested defaults, even when identical.
 for(const k of preferenceKeys)if(x[k]!=null&&!rejected.includes(k)&&p.suggested_fields.includes(k)){p.suggested_fields=p.suggested_fields.filter(v=>v!==k);mark(k);}
 if(x.child_ages!=null){if(Array.isArray(x.child_ages)&&x.child_ages.length===p.children&&x.child_ages.every(a=>int(a,0,17))){p.child_ages=[...x.child_ages];mark('travellers');}else reject('travellers');}
 if(x.inclusions!=null){if(Array.isArray(x.inclusions)&&x.inclusions.length<=10&&x.inclusions.every(v=>typeof v==='string'&&v.trim()&&v.length<=100)){p.inclusions=[...new Set(x.inclusions.map(v=>v.trim()))];mark('inclusions');}else reject('inclusions');}
 // Duration constraints are distinct from dates. Never resolve contradictory days/nights by guessing.
 const suppliedDuration=x.requested_days!=null||x.requested_nights!=null;
 let days=x.requested_days??(x.requested_nights!=null?x.requested_nights+1:p.requested_days);
 const conflict=suppliedDuration&&(!int(days,1,14)||(x.requested_nights!=null&&(!int(x.requested_nights,0,13)||x.requested_nights!==days-1)));
 if(conflict){p.date_tentative=true;p.date_note='The stated days and nights do not agree or exceed the 14-day limit. Please clarify the duration.';mark('dates');reject('dates');}
 else if(suppliedDuration){p.requested_days=days;mark('dates');}
 const monthChanged=x.travel_month!=null||x.travel_year!=null||x.month_part!=null;
 if(x.travel_month!=null){if(int(x.travel_month,1,12)){if(x.travel_month!==p.travel_month_hint&&x.travel_year==null)p.travel_year_hint=0;p.travel_month_hint=x.travel_month;}else reject('dates');}
 if(x.travel_year!=null){if(int(x.travel_year,1900,9999))p.travel_year_hint=x.travel_year;else reject('dates');}
 if(x.month_part!=null){if(allowedParts.includes(x.month_part))p.travel_month_part=x.month_part;else reject('dates');}
 if(!conflict&&(x.start!=null||x.end!=null)){
  const candidate={...p,start:x.start??p.start,end:x.end??p.end};
  // A confirmed exact start plus explicit duration determines the return date.
  // An exact end plus duration likewise determines the start.
  if(suppliedDuration&&int(days,1,14)){
   if(x.start!=null&&x.end==null&&/^\d{4}-\d{2}-\d{2}$/.test(x.start)&&Number.isFinite(Date.parse(x.start)))candidate.end=iso(new Date(Date.parse(x.start)+(days-1)*86400000));
   if(x.end!=null&&x.start==null&&/^\d{4}-\d{2}-\d{2}$/.test(x.end)&&Number.isFinite(Date.parse(x.end)))candidate.start=iso(new Date(Date.parse(x.end)-(days-1)*86400000));
  }
  if(stepValid('dates',candidate,today)&&(!suppliedDuration||duration(candidate)===days)){
   p.start=candidate.start;p.end=candidate.end;p.requested_days=duration(candidate);p.date_tentative=false;p.date_note='';p.travel_month_hint=0;p.travel_year_hint=0;p.travel_month_part='';mark('dates');
  }else{p.date_tentative=true;p.date_note='The dates and duration need review. Please select a valid date range.';mark('dates');reject('dates');}
 }else if(!conflict&&(monthChanged||suppliedDuration)&&p.travel_month_hint){
  const proposed=proposeDates(p.travel_month_hint,p.travel_year_hint,p.travel_month_part,p.requested_days,today);
  if(proposed){Object.assign(p,proposed);p.date_tentative=true;p.date_note='Suggested dates based on your preferred travel window. Please confirm or edit.';mark('dates');}
  else {p.start='';p.end='';p.date_tentative=true;p.date_note='Please confirm exact dates or clarify the duration and travel month.';mark('dates');}
 }else if(!conflict&&suppliedDuration&&p.start&&duration(p)!==days){
  const end=iso(new Date(Date.parse(p.start)+(days-1)*86400000));
  if(stepValid('dates',{...p,end},today)){p.end=end;p.date_tentative=true;p.date_note='Suggested return date adjusted to your requested duration. Please confirm or edit.';mark('dates');}
 }
 if(x.date_confirmed===true&&old.date_tentative&&old.date_note.startsWith('Suggested')&&!monthChanged&&!suppliedDuration&&x.start==null&&x.end==null&&stepValid('dates',p,today)){p.date_tentative=false;p.date_note='';p.travel_month_hint=0;p.travel_year_hint=0;p.travel_month_part='';mark('dates');}
 if((old.adults!==p.adults||old.children!==p.children)&&old.budget_total_declared){p.budget_pending_amount=old.budget_total_declared;p.budget_pending_basis='total';p.budget_total_declared=0;p.budget_per_person=0;p.budget_flexible=false;mark('budget');}
 // Only explicit per-person amounts (or an explicit UI conversion) become confirmed budget.
 const mentioned=x.budget_mentioned??x.budget_per_person??(x.budget_basis!=null?p.budget_pending_amount:null);
 if(x.budget_flexible===true){p.budget_flexible=true;p.budget_per_person=0;p.budget_pending_amount=0;p.budget_pending_basis='';p.budget_total_declared=0;mark('budget');}
 else if(mentioned!=null&&int(mentioned,1,100000000)){
  if(x.budget_basis==='per_person'){
   p.budget_per_person=mentioned;p.budget_flexible=false;p.budget_pending_amount=0;p.budget_pending_basis='';p.budget_total_declared=0;
  }else{p.budget_pending_amount=mentioned;p.budget_pending_basis=x.budget_basis==='total'?'total':'unknown';p.budget_per_person=0;p.budget_flexible=false;p.budget_total_declared=0;}
  mark('budget');
 }else if(mentioned!=null&&mentioned!==0)reject('budget');
 // Missing personalisation fields remain unanswered until explicitly supplied or delegated.
 return {profile:cleanProfile(p),changed,rejected};
}
/** Convert a declared party total only after explicit user choice. */
export function confirmBudgetBasis(amount,basis,adults,children){
 if(!int(amount,1,100000000))return null;
 if(basis==='per_person')return {budget_per_person:amount,budget_flexible:false,budget_total_declared:0,budget_pending_amount:0,budget_pending_basis:''};
 if(basis!=='total'||!int(adults,1,50)||!int(children,0,49)||adults+children>50)return null;
 const per=Math.floor(amount/(adults+children));if(!per)return null;
 return {budget_per_person:per,budget_flexible:false,budget_total_declared:amount,budget_pending_amount:0,budget_pending_basis:''};
}
export function briefReply(profile,changed,rejected,today=localToday()){
 const labels={destination:'Destination',occasion:'Occasion',trip_type:'Trip type',travellers:'Travellers',departure_city:'Departure city',dates:'Dates',budget:'Budget',interests:'Experiences',pace:'Travel pace',stay:'Accommodation',diet:'Diet'};
 const captured=changed.filter(k=>labels[k]&&!profile.suggested_fields.includes(k)&&stepValid(k,profile,today)).map(k=>`${labels[k]}: ${labelFor(k,profile)}`);
 const lines=['I’ve updated your trip brief.',...captured];
 if(profile.requested_days&&!stepValid('dates',profile,today))lines.push(`Requested duration: ${profile.requested_days} days / ${profile.requested_days-1} nights.`);
 if(profile.inclusions.length)lines.push(`Requested inclusions: ${profile.inclusions.join(', ')}.`);
 if(profile.date_note)lines.push(profile.date_note);
 if(profile.budget_pending_amount)lines.push(`₹${profile.budget_pending_amount.toLocaleString('en-IN')} — ${profile.budget_pending_basis==='total'?'confirm the per-person planning allowance from your family total':'please confirm whether this is per person or for everyone'}.`);
 if(profile.suggested_fields.length)lines.push(`Previously suggested preferences — please confirm: ${profile.suggested_fields.map(k=>`${labels[k]}: ${labelFor(k,profile)}`).join('; ')}.`);
 if(rejected.length)lines.push('Some details need clarification; please review the highlighted questions.');
 const pending=missing(profile,today);if(profile.inclusions.length||profile.budget_per_person||profile.budget_pending_amount)lines.push('Prices, fare rules and availability still need verification.');
 lines.push(pending.length?'I’ll ask only for the remaining details below.':'Your brief is ready. Review it or build your illustrative itinerary.');
 return lines.join('\n');
}
