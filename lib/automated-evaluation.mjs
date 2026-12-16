import {runConsultationTurn} from './consultation-turn.mjs';
import {cleanProfile,localToday,missing} from './planner.mjs';
import {judgeConsultation} from './service.mjs';
import {safeText,validateIssue,validateRun} from '../public/issues/rules.mjs';
export const manualCategories=new Set(['visuals','pdf','itinerary','other']);
export const autoDependencies={runConsultationTurn,judgeConsultation};
export function autoEligible(row){
 if(row.source_type!=='synthetic')throw Error('Automated evaluation accepts fictional cases only. Use manual review for anonymised historical conversations.');
 if(manualCategories.has(row.category))throw Error('This category requires manual feature testing.');
 const record=validateIssue(row);
 if(/(?:^|\n)\s*(?:follow[- ]?up|turn\s*[2-9]|assistant\s*:)/i.test(record.prompt))throw Error('Multi-turn cases require manual testing.');
 return record;
}
export async function evaluateCase(row,build, deps=autoDependencies){
 const record=autoEligible(row);
 const build_label=safeText(build,2,80,'build label');
 const today=localToday(),trip=cleanProfile({});
 const turn=await deps.runConsultationTurn({history:[],message:record.prompt,trip,today,isPlan:false,planning:{mode:'chat',today,customer_profile:trip,selected_route:[]},route:[]});
 if(!turn?.result||!turn.sync)throw Error('No consultation result.');
 const response=safeText(turn.result.reply,1,6000,'generated response');
 const evidence={profile:turn.sync.profile,reply_language:turn.replyLanguage,missing_fields:missing(turn.sync.profile,today),escalation_required:turn.result.escalation_required,source_count:turn.result.source_ids?.length||0};
 // Never pass historical notes, identifiers or raw retrieved documents to the advisory judge.
 // Screen generated evidence before another model call and omit it from persistent history.
 safeText(JSON.stringify(evidence),1,12000,'generated profile evidence');
 let advisory={verdict:'inconclusive',reason:'Advisory evaluation unavailable; review manually.'};
 try{
  const candidate=await deps.judgeConsultation({prompt:record.prompt,expected:record.expected,response,evidence});
  if(!['pass','fail','inconclusive'].includes(candidate?.verdict))throw Error('Invalid advisory verdict');
  advisory={verdict:candidate.verdict,reason:safeText(candidate.reason,5,800,'advisory rationale')};
 }catch{/* Preserve generated response for human review even if judge fails. */}
 // Package accuracy and fixed catalogue selection cannot be established by the server chat reply alone.
 if(['package_accuracy','group_private'].includes(record.category)&&advisory.verdict==='pass')advisory={verdict:'inconclusive',reason:'First-turn evidence cannot verify catalogue UI or external package facts. '+advisory.reason};
 const run=validateRun(record,{response,build_label,verdict:'inconclusive',review_note:`Automated first-turn advisory: ${advisory.verdict.toUpperCase()}. ${advisory.reason} Human review pending.`});
 return {run,advisory,evidence};
}
