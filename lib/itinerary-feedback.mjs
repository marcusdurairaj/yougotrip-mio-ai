import {isId} from './whatsapp-unlock.mjs';
const topics=new Set(['itinerary','experiences','budget','ease','other']);
export function validateFeedback(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||!Number.isInteger(raw.rating)||raw.rating<1||raw.rating>5)throw Error('Choose a rating from 1 to 5.');
 if(raw.topic!==undefined&&raw.topic!==null&&raw.topic!==''&&!topics.has(raw.topic))throw Error('Choose a valid feedback topic.');
 if(raw.note!==undefined&&typeof raw.note!=='string')throw Error('Enter feedback as text.');
 const note=(raw.note??'').trim();
 if(note.length>600)throw Error('Keep feedback within 600 characters.');
 return {feedback_rating:raw.rating,feedback_topic:raw.topic||null,feedback_note:note};
}
const path=(plan,session)=>`mio_intent_enquiries?itinerary_id=eq.${plan}&session_id=eq.${session}`;
export async function feedbackStatus(db,plan,session){
 if(!isId(plan)||!isId(session))return {status:'missing'};
 const rows=await db(path(plan,session)+'&select=feedback_submitted_at&limit=1');
 if(rows?.length!==1)return {status:'missing'};
 return {status:rows[0].feedback_submitted_at?'submitted':'available'};
}
export async function submitFeedback(db,plan,session,raw){
 if(!isId(plan)||!isId(session))return {status:'missing'};
 const feedback=validateFeedback(raw);
 const changed=await db(path(plan,session)+'&feedback_submitted_at=is.null',{
  method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({...feedback,feedback_submitted_at:new Date().toISOString()})
 });
 if(changed?.length===1)return {status:'submitted'};
 // Concurrent submissions and retries must not overwrite the first response.
 return feedbackStatus(db,plan,session);
}
