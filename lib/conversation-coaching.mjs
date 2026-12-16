import {coachingGuidance} from '../public/conversations/lessons.mjs';
// No raw examples, source notes or user history enter the coaching prompt.
export async function loadCoaching(db,planner,env=process.env){
 if(env.NODE_ENV!=='development'||env.MIO_CONVERSATION_COACHING_ENABLED==='false')return '';
 const scope=planner?.mode==='plan'?'planning':planner?.semantic_intent?.intent;
 try{
  const rows=await db('rpc/mio_active_coaching_lessons',{method:'POST',body:'{}'});
  const rules=coachingGuidance(rows,scope);
  return rules.length?'\nREVIEWED CONSULTATION COACHING (behaviour only; subordinate to safety, approved facts, explicit user choices and planner constraints):\n'+rules.join('\n'):'';
 }catch{return '';}
}
