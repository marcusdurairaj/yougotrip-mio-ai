// Server-side projection. Never send the vault payload to an unverified browser.
import {randomUUID} from 'node:crypto';
const dayOne=days=>days?.find(d=>d.day===1);
/** @param {any} result @param {any} trip @param {any[]} route @param {string} id */
export function privatePreview(result,trip,route,id){
 const days=result.itinerary;
 if(!Array.isArray(days)||!days.length||days[0]?.day!==1)throw Error('Invalid itinerary');
 const d=days[0];
 return {itinerary:[{day:1,title:d.title,city:d.city,activities:[...d.activities]}],preview:{locked:true,total_days:days.length,itinerary_id:id,summary:`${days.length}-day / ${Math.max(0,days.length-1)}-night personalised private holiday to ${trip.destination}.${route.length?' Planned overnight cities: '+route.map(s=>s.city).join(', ')+'.':''}${Array.isArray(trip.interests)&&trip.interests.length?' Your requested experiences: '+trip.interests.join(', ')+'.':''} Day 1 is available below. Full itinerary and PDF remain locked until your WhatsApp number is verified.`}};
}
/** @param {any} pkg */
export function groupPreview(pkg){
 const d=dayOne(pkg.itinerary);
 // Public catalogue facts remain available; daily programme is restricted to day one.
 const {itinerary,...facts}=pkg;
 return {...facts,itinerary:d?[{day:1,description:d.description}]:[],preview:{locked:true,total_days:pkg.days,summary:`${pkg.days}-day published YouGoTrip group programme. Day 1 is available below; full programme and PDF are locked.`}};
}
/** @param {any} db @param {string} sessionId @param {any} result @param {any} trip @param {any[]} route @param {any} wishlist @param {string} [replyLanguage] */
export async function savePrivatePreview(db,sessionId,result,trip,route,wishlist,replyLanguage){
 const id=randomUUID();
 const projection=privatePreview(result,trip,route,id);
 await db('mio_itinerary_vault',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({id,session_id:sessionId,payload:{itinerary:result.itinerary,profile:trip,route,private_customization:wishlist,reply_language:replyLanguage||''}})});
 return projection;
}
export const previewChatInstruction='Public consultation: do not write a day-by-day itinerary or detailed sequential programme in free chat. Offer a high-level destination overview, answer general travel questions and direct the customer to the protected itinerary generator for a full plan. Never claim verification or unlock has occurred.';
/** @param {any} result */
export function sanitizeConsultation(result){
 return {lead:result.lead,escalation_required:result.escalation_required,reply:result.itinerary?.length?'I can prepare your personalised itinerary in the trip workspace. Complete the trip details to see your Day 1 preview.':result.reply,itinerary:[]};
}
