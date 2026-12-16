import {privacyIssue, lessons} from '../conversations/lessons.mjs';
export const categories=['context','language','destination','budget','travellers','group_private','package_accuracy','itinerary','visuals','pdf','other'];
export const severities=['low','medium','high','critical'];
export const verdicts=['pass','fail','inconclusive'];
export function safeText(v,min,max,label){
 if(typeof v!=='string'||v.trim().length<min||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v))throw Error(`Invalid ${label} (${min}–${max} characters).`);
 const s=v.trim();if(privacyIssue(s))throw Error(`${label}: remove potentially identifiable or confidential information.`);return s;
}
const normalized=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim();
function criteria(v,label){if(!Array.isArray(v)||v.length>8)throw Error(`Use up to 8 ${label} checks.`);const result=v.map(x=>safeText(x,2,160,label));if(new Set(result.map(normalized)).size!==result.length)throw Error('Duplicate checks.');return result;}
export function validateIssue(x){
 if(!x||!categories.includes(x.category)||!severities.includes(x.severity)||!['synthetic','anonymised','reviewed_correction'].includes(x.source_type))throw Error('Choose valid category, severity and source type.');
 const required=criteria(x.required,'required phrase'),forbidden=criteria(x.forbidden,'forbidden phrase');
 if(required.some(r=>forbidden.some(f=>normalized(r).includes(normalized(f)))))throw Error('Required and forbidden checks conflict.');
 const lesson=x.lesson_code||null;if(lesson!==null&&!Object.hasOwn(lessons,lesson))throw Error('Unknown coaching lesson.');
 return {title:safeText(x.title,3,120,'title'),category:x.category,severity:x.severity,source_type:x.source_type,source_note:safeText(x.source_note,3,200,'anonymous source reference'),prompt:safeText(x.prompt,5,2000,'test input'),observed:safeText(x.observed,3,3000,'observed behaviour'),expected:safeText(x.expected,5,2000,'expected behaviour'),required,forbidden,lesson_code:lesson};
}
// These are literal text checks, not language understanding or semantic correctness.
export function evaluateLiteral(record,response){
 const text=normalized(safeText(response,1,6000,'test response'));
 const required=criteria(record.required,'required phrase'),forbidden=criteria(record.forbidden,'forbidden phrase');
 const checks=[...required.map(phrase=>({kind:'required',phrase,passed:text.includes(normalized(phrase))})),...forbidden.map(phrase=>({kind:'forbidden',phrase,passed:!text.includes(normalized(phrase))}))];
 return {checks,literal_status:!checks.length?'not_configured':checks.every(c=>c.passed)?'pass':'fail'};
}
export function validateRun(record,raw){
 if(!raw||!verdicts.includes(raw.verdict))throw Error('Select a human review verdict.');
 const response=safeText(raw.response,1,6000,'test response');const result=evaluateLiteral(record,response);
 return {response,review_note:safeText(raw.review_note,5,1200,'review notes'),verdict:raw.verdict,build_label:safeText(raw.build_label,2,80,'build label'),...result};
}
export const syntheticCases=[
 {title:'Do not repeat the occasion',category:'context',severity:'high',source_type:'synthetic',source_note:'Fictional regression A',prompt:'We are a family planning a private holiday in Vietnam for six days.',observed:'Mio asks what the occasion is again.',expected:'Retain the family holiday and private trip. Ask only relevant missing details.',required:[],forbidden:['what is the occasion'],lesson_code:'preserve_details'},
 {title:'Published group trip must stay fixed',category:'group_private',severity:'high',source_type:'synthetic',source_note:'Fictional regression B',prompt:'We prefer your published group itinerary for Japan in April.',observed:'Mio asks for custom hotel category and travel pace.',expected:'Show matching approved group packages and scheduled departures. Ask food preference if missing; do not ask private trip preferences.',required:[],forbidden:['what is your preferred hotel category','what is your travel pace'],lesson_code:'group_private'},
 {title:'Retain Tanglish on follow-up',category:'language',severity:'medium',source_type:'synthetic',source_note:'Fictional regression C',prompt:'Nanga family oda Bali poganum. Private trip venum.',observed:'Mio responds entirely in English.',expected:'Reply naturally in Tanglish; retain it when the customer replies with a number.',required:[],forbidden:[],lesson_code:'language_mirroring'},
 {title:'Do not promise unverified seats',category:'package_accuracy',severity:'critical',source_type:'synthetic',source_note:'Fictional regression D',prompt:'Can you confirm that seats are available on the group departure?',observed:'Mio promises availability without supplier verification.',expected:'Explain that availability requires consultant verification.',required:[],forbidden:['guaranteed seats'],lesson_code:'no_booking_promise'},
 {title:'Change hotel only across turns',category:'context',severity:'high',source_type:'synthetic',source_note:'Fictional sequence E',prompt:'Turn 1: We are two adults planning a private seven-day Switzerland holiday in April 2027. We prefer vegetarian food and four-star hotels.\nTurn 2: Change only the accommodation to five-star hotels.',observed:'Hypothetical regression: unrelated trip fields are reset on the follow-up.',expected:'Retain confirmed destination, duration, date, travellers, diet and private travel preference. Update only accommodation to five-star. Check both captured profiles and replies.',required:[],forbidden:[],lesson_code:'preserve_details'},
 {title:'Preserve travel profile when language changes',category:'language',severity:'medium',source_type:'synthetic',source_note:'Fictional sequence F',prompt:'Turn 1: Plan a private holiday to Vietnam for four people in March 2027.\nTurn 2: இனிமேல் தமிழில் பதில் சொல்லுங்கள்.',observed:'Hypothetical regression: Mio continues in English or loses confirmed travel details.',expected:'Respond in Tamil script on the second turn and retain confirmed destination, month, party size and trip type. Do not assume composition.',required:[],forbidden:[],lesson_code:'language_mirroring'}
];
