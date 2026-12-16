// Fixed, reviewed behavioural vocabulary. Historical text never becomes instructions.
export const lessons=Object.freeze({
 clarify_location:{label:'Clarify ambiguous destinations',scope:'all',guidance:'When destination identity is genuinely ambiguous, ask one concise disambiguating question; do not silently select a location.'},
 preserve_details:{label:'Retain supplied preferences',scope:'planning',guidance:'Use confirmed trip fields and ask only missing details. When a customer changes one preference, preserve unrelated confirmed fields.'},
 group_private:{label:'Distinguish group and private trips',scope:'planning',guidance:'Use the selected group/private path. Do not request custom accommodation, pace or sightseeing choices for a fixed published group itinerary.'},
 budget_basis:{label:'Clarify budget basis',scope:'planning',guidance:'Distinguish per-person budget, party total and advertised package charges. Clarify uncertain basis without silently converting the total.'},
 traveller_composition:{label:'Clarify traveller composition',scope:'planning',guidance:'Do not infer adult or child counts or ages from family size; ask only missing composition details when relevant.'},
 language_mirroring:{label:'Mirror customer language',scope:'all',guidance:'Use the established customer language and script, including natural mixed-language phrasing; do not switch language on a neutral short reply.'},
 approved_facts:{label:'Verify company-specific facts',scope:'company_information',guidance:'Use only relevant approved current company records for package facts. State uncertainty when a quote, policy or availability cannot be verified.'},
 comparison:{label:'Compare without assuming commitment',scope:'general_information',guidance:'For destination comparisons, explain meaningful trade-offs without silently combining destinations or starting a booking workflow.'},
 transfer_pacing:{label:'Plan realistic transfers',scope:'planning',guidance:'Allow sufficient time for transfers and avoid overloading arrival or departure days; never imply that transport times are verified.'},
 missing_diet:{label:'Ask dietary preference when missing',scope:'planning',guidance:'Collect dietary requirements when relevant and not already supplied. Never infer them or guarantee that suppliers can accommodate them.'},
 no_booking_promise:{label:'Do not promise booking or availability',scope:'all',guidance:'Do not promise seats, fares, bookings, payment acceptance or actions that are not enabled; recommend human verification when necessary.'},
 empathy:{label:'Respond clearly and respectfully',scope:'all',guidance:'Acknowledge relevant concerns, communicate concise next steps and avoid pressuring customers into a purchase.'}
});
const allowed=new Set(Object.keys(lessons));
export const sourceTypes=['synthetic','anonymised_consultant','reviewed_correction'];
// Deliberately conservative screening. It cannot identify every name or private detail.
export function privacyIssue(value){
 const s=String(value).normalize('NFKC');
 if(/[\w.+-]+\s*@\s*[\w.-]+\.[a-z]{2,}/i.test(s)||/(?:https?:\/\/|www\.|wa\.me\/)/i.test(s)||/(?:\+?\d[\s().-]*){9,}/.test(s)||/\b\d{3}-\d{2}-\d{4}\b/.test(s)||/\b(?:sk-[a-z0-9_-]{8,}|bearer\s+[a-z0-9_.-]{8,}|[A-Z]{4}0[A-Z0-9]{6})\b/i.test(s)||/\b(?:passport|aadhaar|aadhar|pan|bank account|card number|booking reference|pnr|password|api key|address|phone|mobile|email)\s*(?:no\.?|number|id|is|[:=])\s*\S/i.test(s))return 'Potential contact, identifier, credential or link. Remove it before saving.';
 return '';
}
function field(value,min,max,label){if(typeof value!=='string'||value.trim().length<min||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))throw Error(`Invalid ${label} (${min}–${max} characters).`); const s=value.trim();if(privacyIssue(s))throw Error(`${label}: ${privacyIssue(s)}`);return s;}
export function validateExample(raw){
 if(!raw||!sourceTypes.includes(raw.source_type)||!allowed.has(raw.lesson_code))throw Error('Select a valid source type and coaching lesson.');
 return {source_type:raw.source_type,lesson_code:raw.lesson_code,title:field(raw.title,3,120,'title'),source_note:field(raw.source_note,3,200,'anonymous source reference'),scenario:field(raw.scenario,10,1500,'anonymised scenario'),expected_reply:field(raw.expected_reply,10,1500,'reviewed response'),rationale:field(raw.rationale,5,800,'review rationale')};
}
export function validateImport(raw){if(!Array.isArray(raw)||!raw.length||raw.length>50)throw Error('Import an array of 1–50 anonymised examples.');return raw.map(validateExample);}
export function coachingGuidance(rows,scope){
 const active=new Set((Array.isArray(rows)?rows:[]).map(r=>r?.lesson_code).filter(c=>allowed.has(c)));
 return Object.entries(lessons).filter(([key,v])=>active.has(key)&&(v.scope==='all'||v.scope===scope)).map(([,v])=>v.guidance);
}
