// Read-only evaluation statistics. Never return prompts, responses, notes or customer data.
const activeStatuses=new Set(['approved','resolved']);
const verdicts=['pass','fail','inconclusive'];
const counts=()=>({pass:0,fail:0,inconclusive:0});
const rate=(p,f)=>p+f?Math.round(p/(p+f)*1000)/10:null;
// Phase 8.9.1 persisted advisory verdicts only as a review-note prefix.
// A matching legacy marker is not authenticated provenance. Never treat it as human judgement.
export function legacyAdvisory(r){
 if(r.verdict!=='inconclusive'||typeof r.review_note!=='string')return null;
 const m=r.review_note.match(/^Automated (?:first-turn|multi-turn) advisory: (PASS|FAIL|INCONCLUSIVE)\. [\s\S]+ Human review pending\.$/);
 return m?m[1].toLowerCase():null;
}
const latest=(a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id);
function summarise(cases,runs){
 const human=counts(),advisory=counts(),literal={pass:0,fail:0,not_configured:0},byCase=new Map(),tested=new Set();
 for(const r of runs){
  const a=legacyAdvisory(r);if(a)advisory[a]++;else if(verdicts.includes(r.verdict))human[r.verdict]++;
  if(Object.hasOwn(literal,r.literal_status))literal[r.literal_status]++;
  tested.add(r.case_id);
  const old=byCase.get(r.case_id);if(!old||latest(r,old)>0)byCase.set(r.case_id,r);
 }
 const outcomes={pass:0,fail:0,inconclusive:0,untested:0};
 for(const c of cases){const r=byCase.get(c.id);outcomes[r&&verdicts.includes(r.verdict)?r.verdict:'untested']++;}
 return {cases:cases.length,runs:runs.length,tested_cases:tested.size,coverage:cases.length?Math.round(tested.size/cases.length*1000)/10:null,human,advisory,literal,human_pass_rate:rate(human.pass,human.fail),latest:outcomes,latest_pass_rate:rate(outcomes.pass,outcomes.fail),latest_rows:cases.map(c=>{const r=byCase.get(c.id);return {id:c.id,category:c.category,severity:c.severity,status:c.status,verdict:r?.verdict??'untested',literal:r?.literal_status??null,build:r?.build_label??null,date:r?.created_at??null,legacy_advisory:r?legacyAdvisory(r):null};})};
}
export function performanceReport(cases,runs,filters={}){
 const scope=filters.scope??'active';
 const selected=cases.filter(c=>(scope==='all'||activeStatuses.has(c.status))&&(!filters.category||c.category===filters.category)&&(!filters.severity||c.severity===filters.severity));
 const ids=new Set(selected.map(c=>c.id));const relevant=runs.filter(r=>ids.has(r.case_id));
 const builds=[...new Set(relevant.map(r=>r.build_label))].sort();
 const filtered=relevant.filter(r=>!filters.build||r.build_label===filters.build);
 const totals=summarise(selected,filtered);
 const breakdown=key=>[...new Set(selected.map(c=>c[key]))].sort().map(label=>{const cs=selected.filter(c=>c[key]===label),ids=new Set(cs.map(c=>c.id));const {latest_rows,...summary}=summarise(cs,filtered.filter(r=>ids.has(r.case_id)));return {label,...summary};});
 const releases=builds.map(label=>{const {latest_rows,...summary}=summarise(selected,relevant.filter(r=>r.build_label===label));return {label,...summary};});
 return {totals,by_category:breakdown('category'),by_severity:breakdown('severity'),releases,builds,scope_counts:Object.fromEntries(['draft','approved','resolved','retired'].map(s=>[s,cases.filter(c=>c.status===s).length]))};
}
export function performanceFilters(body){
 const f=body.filters??{};
 if(!f||typeof f!=='object'||Array.isArray(f))throw Error('Invalid filters.');
 const allowed={scope:['active','all'],category:['','context','language','destination','budget','travellers','group_private','package_accuracy','itinerary','visuals','pdf','other'],severity:['','low','medium','high','critical']};
 const result={};for(const [k,values] of Object.entries(allowed)){if(f[k]!==undefined){if(!values.includes(f[k]))throw Error('Invalid '+k+' filter.');result[k]=f[k];}}
 if(f.build!==undefined){if(typeof f.build!=='string'||f.build.length>80)throw Error('Invalid build filter.');result.build=f.build;}
 return result;
}
// Bounded pagination. Refuse incomplete snapshots rather than publishing biased numbers.
export async function loadPerformance(db,filters={}, {pageSize=250,maxRows=5000}={}){
 async function scan(table,fields){
  const rows=[];let offset=0;const ids=new Set();
  while(true){const page=await db(`${table}?select=${fields}&order=created_at.asc,id.asc&limit=${pageSize}&offset=${offset}`);
   if(!Array.isArray(page)||page.length>pageSize)throw Error('Invalid data page.');
   for(const r of page){if(ids.has(r.id))throw Error('Records changed during scan.');ids.add(r.id);rows.push(r);}
   if(rows.length>maxRows)throw Error('Reporting limit exceeded.');
   if(page.length<pageSize)break;offset+=page.length;
  }return rows;
 }
 const cases=await scan('mio_issue_cases','id,category,severity,status,created_at');
 const runs=await scan('mio_issue_runs','id,case_id,build_label,verdict,literal_status,created_at,review_note');
 return performanceReport(cases,runs,filters);
}
