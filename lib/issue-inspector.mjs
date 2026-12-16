import {batchCase,MAX_CASES,MAX_BATCH_TURNS} from '../public/issues/sequence.mjs';
import {evaluateSequence} from './sequence-evaluation.mjs';
import {loadPerformance,performanceFilters} from './issue-performance.mjs';
import {trainingAuthorized} from './training.mjs';
import {db} from './service.mjs';
import {autoEligible,evaluateCase} from './automated-evaluation.mjs';
import {validateIssue,validateRun,safeText} from '../public/issues/rules.mjs';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const validId=x=>typeof x==='string'&&uuid.test(x);
const post=x=>({method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(x)});
export function makeIssueHandler(dependencies={db},env=process.env){let active=false,lastStarted=0;return async req=>{
 if(env.NODE_ENV!=='development')return json({error:'Development portal only.'},404);
 if(!trainingAuthorized(req.headers.get('x-mio-training-code'),env))return json({error:'Invalid training access code.'},401);
 const origin=req.headers.get('origin');if(origin&&origin!==new URL(req.url).origin)return json({error:'Cross-origin request rejected.'},403);
 if(req.method!=='POST')return json({error:'Method not allowed.'},405);
 let body;try{const raw=await req.text();if(raw.length>24000)return json({error:'Request too large.'},413);body=JSON.parse(raw);}catch{return json({error:'Invalid JSON.'},400);}
 if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'Invalid request.'},400);
 const d=dependencies.db;
 try{
  if(body.action==='performance'){
   let filters;try{filters=performanceFilters(body);}catch(e){return json({error:e.message},400);}
   try{return json(await loadPerformance(d,filters));}catch{return json({error:'Performance report unavailable. Check database access, record limits (5,000 cases and 5,000 runs), or refresh after concurrent changes.'},503);}
  }
  if(body.action==='list'){
   const offset=body.offset??0;if(!Number.isInteger(offset)||offset<0||offset>1000000)return json({error:'Invalid page.'},400);
   return json({records:await d(`mio_issue_cases?select=*&order=created_at.desc,id.desc&limit=50&offset=${offset}`)});
  }
  if(body.action==='create'){
   if(body.anonymised!==true)return json({error:'Confirm anonymisation before saving.'},400);
   let row;try{row=validateIssue(body.record);}catch(e){return json({error:e.message},400);}
   const saved=await d('mio_issue_cases',post({...row,status:'draft'}));if(!saved?.length)throw Error('Save failed');return json({record:saved[0]});
  }
  if(body.action==='batch_run'){
   if(env.MIO_AUTO_EVALUATION_ENABLED!=='true')return json({error:'Automated evaluation is disabled.'},403);
   if(body.confirm!==true||body.anonymised!==true||body.accept_cost!==true)return json({error:'Confirm fictional input and text API usage.'},400);
   if(!Array.isArray(body.ids)||!body.ids.length||body.ids.length>MAX_CASES||!body.ids.every(validId)||new Set(body.ids).size!==body.ids.length)return json({error:'Choose 1–3 distinct case identifiers.'},400);
   let build;try{build=safeText(body.build_label,2,80,'build label');}catch(e){return json({error:e.message},400);}
   if(active||Date.now()-lastStarted<3000)return json({error:'An evaluation is running or was just started. Retry shortly.'},429);
   active=true;lastStarted=Date.now();
   try{
    // Preflight ALL cases before any billable request. No caller-supplied prompts or overrides.
    const planned=[];let turnCount=0;
    for(const id of body.ids){
     const rows=await d(`mio_issue_cases?id=eq.${id}&status=in.(approved,resolved)&select=*`);
     if(!rows?.length)return json({error:'All selected cases must be approved or resolved.'},409);
     let plan;try{plan=batchCase(rows[0]);}catch(e){return json({error:e.message},400);}
     turnCount+=plan.turns.length;planned.push({id,row:rows[0],turns:plan.turns.length});
    }
    if(turnCount>MAX_BATCH_TURNS)return json({error:'Limit each batch to six customer turns in total.'},400);
    const results=[];let stopped=false;
    for(const plan of planned){
     if(stopped){results.push({id:plan.id,status:'not_started'});continue;}
     try{
      const result=await (dependencies.evaluateSequence||evaluateSequence)(plan.row,build);
      const run=validateRun(plan.row,{...result.run,verdict:'inconclusive',build_label:build});
      const saved=await d('mio_issue_runs',post({...run,case_id:plan.id}));if(!saved?.length)throw Error('Save failed');
      results.push({id:plan.id,status:'saved',turns:plan.turns,run:saved[0],advisory:result.advisory,evidence:result.evidence});
     }catch{stopped=true;results.push({id:plan.id,status:'failed',error:'Evaluation or save did not complete. Review history before retrying; text charges may have occurred.'});}
    }
    return json({results,planned_turns:turnCount,completed:results.filter(x=>x.status==='saved').length,stopped});
   }finally{active=false;}
  }
  if(!['approve','retire','reopen','resolve','runs','record_run','auto_run'].includes(body.action))return json({error:'Unknown action.'},400);
  if(!validId(body.id))return json({error:'Invalid case identifier.'},400);
  const path=`mio_issue_cases?id=eq.${body.id}`;
  if(body.action==='runs')return json({runs:await d(`mio_issue_runs?case_id=eq.${body.id}&select=*&order=created_at.desc,id.desc&limit=50`)});
  if(body.confirm!==true)return json({error:'Explicit review confirmation required.'},400);
  if(body.action==='auto_run'){
   if(env.MIO_AUTO_EVALUATION_ENABLED!=='true')return json({error:'Automated evaluation is disabled. Enable MIO_AUTO_EVALUATION_ENABLED=true and restart.'},403);
   if(body.anonymised!==true||body.accept_cost!==true)return json({error:'Confirm fictional input and text API usage.'},400);
   let build;try{build=safeText(body.build_label,2,80,'build label');}catch(e){return json({error:e.message},400);}
   if(active||Date.now()-lastStarted<3000)return json({error:'An evaluation is running or was just started. Retry shortly.'},429);
   active=true;lastStarted=Date.now();
   try{
    const rows=await d(`${path}&status=in.(approved,resolved)&select=*`);if(!rows?.length)return json({error:'Approve the case before automated testing.'},409);
    try{autoEligible(rows[0]);}catch(e){return json({error:e.message},400);}
    const result=await (dependencies.evaluateCase||evaluateCase)(rows[0],build);
    // A run generated by a model is never a human pass, and no issue/coaching status changes.
    const run=validateRun(rows[0],{...result.run,verdict:'inconclusive',build_label:build});
    const saved=await d('mio_issue_runs',post({...run,case_id:body.id}));if(!saved?.length)throw Error('Save failed');
    return json({run:saved[0],advisory:result.advisory,evidence:result.evidence});
   }finally{active=false;}
  }
  if(body.action==='record_run'){
   if(body.anonymised!==true)return json({error:'Confirm response anonymisation.'},400);
   const rows=await d(`${path}&status=in.(approved,resolved)&select=*`);if(!rows?.length)return json({error:'Approve the case before recording a test.'},409);
   let run;try{run=validateRun(rows[0],body.run);}catch(e){return json({error:e.message},400);}
   const saved=await d('mio_issue_runs',post({...run,case_id:body.id}));if(!saved?.length)throw Error('Save failed');return json({run:saved[0]});
  }
  let from,to;
  if(body.action==='approve'){from='eq.draft';to='approved';}
  if(body.action==='retire'){from='in.(draft,approved,resolved)';to='retired';}
  if(body.action==='reopen'){from='eq.resolved';to='approved';}
  if(body.action==='resolve'){
   // Human judgement is mandatory; a literal pass alone is never sufficient.
   const runs=await d(`mio_issue_runs?case_id=eq.${body.id}&select=id,verdict,literal_status&order=created_at.desc,id.desc&limit=1`);
   if(!runs?.length||runs[0].verdict!=='pass'||runs[0].literal_status==='fail')return json({error:'Latest run must have a human pass and no failed literal checks.'},409);
   from='eq.approved';to='resolved';
  }
  const saved=await d(`${path}&status=${from}`,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({status:to,updated_at:new Date().toISOString()})});
  return saved?.length?json({record:saved[0]}):json({error:'Case status changed. Refresh and retry.'},409);
 }catch{return json({error:'Issue Inspector request failed. Check migration and server configuration.'},503);}
};}
