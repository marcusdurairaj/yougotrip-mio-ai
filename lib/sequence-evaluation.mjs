import {batchCase} from '../public/issues/sequence.mjs';
import {safeText,validateRun} from '../public/issues/rules.mjs';
import {autoDependencies,evaluateCase} from './automated-evaluation.mjs';
import {cleanProfile,localToday,missing} from './planner.mjs';

export async function evaluateSequence(row,build,deps=autoDependencies){
 const {record,turns}=batchCase(row);
 if(turns.length===1)return evaluateCase(row,build,deps);
 const build_label=safeText(build,2,80,'build label');
 const today=localToday();let trip=cleanProfile({});const history=[],evidence=[];
 for(const message of turns){
  const turn=await deps.runConsultationTurn({history:[...history],message,trip,today,isPlan:false,planning:{mode:'chat',today,customer_profile:trip,selected_route:[]},route:[]});
  if(!turn?.result||!turn.sync?.profile)throw Error('No consultation result.');
  const response=safeText(turn.result.reply,1,6000,'generated response');
  const next=cleanProfile(turn.sync.profile);
  const state={profile:next,reply_language:turn.replyLanguage,missing_fields:missing(next,today),escalation_required:turn.result.escalation_required,source_count:turn.result.source_ids?.length||0};
  safeText(JSON.stringify(state),1,12000,'generated profile evidence');
  evidence.push({customer:message,response,...state});
  history.push({role:'user',content:message,metadata:{planner:next}},{role:'assistant',content:response,metadata:{reply_language:turn.replyLanguage,planner:next}});
  trip=next;
 }
 // Existing run table stores a maximum 6000 characters. Never silently truncate evidence or checks.
 const response=safeText(evidence.map((e,i)=>`Turn ${i+1} — Mio:\n${e.response}`).join('\n\n'),1,6000,'complete response transcript');
 let advisory={verdict:'inconclusive',reason:'Advisory evaluation unavailable; review manually.'};
 try{
  const candidate=await deps.judgeConsultation({scope:'multi_turn',prompt:record.prompt,expected:record.expected,response,evidence});
  if(!['pass','fail','inconclusive'].includes(candidate?.verdict))throw Error('Invalid advisory verdict');
  advisory={verdict:candidate.verdict,reason:safeText(candidate.reason,5,800,'advisory rationale')};
 }catch{/* Keep completed transcript even if judge fails. */}
 if(['package_accuracy','group_private'].includes(record.category)&&advisory.verdict==='pass')advisory={verdict:'inconclusive',reason:'Server chat cannot verify catalogue UI or external package facts. '+advisory.reason};
 const run=validateRun(record,{response,build_label,verdict:'inconclusive',review_note:`Automated multi-turn advisory: ${advisory.verdict.toUpperCase()}. ${advisory.reason} Human review pending.`});
 return {run,advisory,evidence};
}
