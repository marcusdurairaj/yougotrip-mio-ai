import {db} from './service.mjs';
import {trainingAuthorized} from './training.mjs';
import {localToday} from './planner.mjs';
import {components} from './budget-feasibility.mjs';
const table='mio_budget_estimates';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const norm=s=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const iso=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const fail=s=>{throw Error(s);};
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
function text(x,max,optional=false){if(typeof x!=='string'||x.length>max||(!optional&&!x.trim())||/[\p{Cc}\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(x)||/@|https?:\/\/|\d{9,}/i.test(x))fail('Use short, non-confidential text without contact details or URLs.');return x.trim();}
function list(x,max){if(!Array.isArray(x)||x.length>max)fail('Invalid scope list.');const out=x.map(v=>norm(text(v,100))).sort();if(new Set(out).size!==out.length)fail('Remove duplicate scope items.');return out;}
/** Validate a complete estimate; status is controlled separately by the server. */
export function validateBudgetEstimate(raw,today=localToday()){
 if(!object(raw)||!object(raw.scope)||raw.currency!=='INR'||raw.basis!=='party_total'||raw.all_costs_covered!==true)fail('Confirm INR whole-party pricing and coverage of all requested costs.');
 const source=text(raw.source,180);if(!iso(raw.reviewed_on)||!iso(raw.valid_through)||raw.reviewed_on>today||raw.valid_through<today||raw.valid_through<raw.reviewed_on)fail('Enter current review and validity dates (YYYY-MM-DD).');
 const s=raw.scope;const scope={};
 for(const k of ['destination','departure_city','stay','diet','pace','occasion'])scope[k]=norm(text(s[k],100));
 if(!['budget','comfort','premium','luxury','private villa','let mio suggest'].includes(scope.stay)||!['relaxed','balanced','packed','let mio suggest'].includes(scope.pace))fail('Select a supported hotel tier and travel pace.');
 if(!iso(s.start)||!iso(s.end)||s.start<today||s.end<s.start||(Date.parse(s.end)-Date.parse(s.start))/86400000>13)fail('Enter future travel dates for 1–14 days.');
 if(!int(s.adults,1,50)||!int(s.children,0,49)||s.adults+s.children>50||!Array.isArray(s.child_ages)||s.child_ages.length!==s.children||!s.child_ages.every(a=>int(a,0,17)))fail('Enter correct party composition and every child age.');
 Object.assign(scope,{start:s.start,end:s.end,adults:s.adults,children:s.children,child_ages:[...s.child_ages].sort((a,b)=>a-b),interests:list(s.interests,10),inclusions:list(s.inclusions,10),route_notes:norm(text(s.route_notes,500,true)),include:list(s.include,8),avoid:list(s.avoid,8)});
 if(!scope.interests.length||scope.include.some(x=>scope.avoid.includes(x)))fail('Specify interests and remove conflicting experiences.');
 if(!Array.isArray(s.route)||s.route.length>13)fail('Invalid route.');
 scope.route=s.route.map(r=>{if(!object(r)||!int(r.nights,1,13))fail('Invalid route nights.');return {city:norm(text(r.city,100)),nights:r.nights};});
 if(scope.route.length&&(new Set(scope.route.map(r=>r.city)).size!==scope.route.length||scope.route.reduce((n,r)=>n+r.nights,0)!==(Date.parse(s.end)-Date.parse(s.start))/86400000))fail('Route must allocate every overnight stay exactly once.');
 if(!Array.isArray(raw.components)||raw.components.length!==components.length)fail('Enter all eight cost components.');
 const costs=components.map(label=>{const matches=raw.components.filter(c=>c?.label===label);const c=matches[0];if(matches.length!==1||!int(c.low,0,1000000000)||!int(c.high,c.low,1000000000))fail(`Enter valid whole-party INR minimum and maximum for ${label}. Use zero only if covered elsewhere or not applicable.`);return {label,low:c.low,high:c.high};});
 if(!costs.some(c=>c.low>0))fail('Estimate must have a positive lower bound.');
 return {approved:false,currency:'INR',basis:'party_total',all_costs_covered:true,source,reviewed_on:raw.reviewed_on,valid_through:raw.valid_through,scope,components:costs};
}
/** @param {any[]} legacy @param {string} today @param {typeof db} [d] @param {any} [env] */
export async function loadBudgetRecords(legacy,today,d=db,env=process.env){
 if(env.MIO_BUDGET_KNOWLEDGE_ENABLED!=='true')return legacy;
 try{const records=[];for(let offset=0;offset<=1000;offset+=100){const rows=await d(`${table}?status=eq.approved&select=record,id&order=id.asc&limit=100&offset=${offset}`);if(!Array.isArray(rows)||rows.length>100)throw Error('Invalid estimate response');for(const row of rows){if(records.some(r=>r.id===row.id))throw Error('Concurrent list change');records.push(row);}if(records.length>1000)throw Error('Estimate limit exceeded');if(rows.length<100)break;}
 const usable=records.filter(r=>r.record?.valid_through>=today&&r.record?.scope?.start>=today).map(r=>({...validateBudgetEstimate(r.record,today),approved:true}));return [...legacy,...usable];
 }catch{return Object.defineProperty([], 'unavailable', {value:true});}// Fail closed: a hidden or unavailable approved estimate may conflict with the local file.
}
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const write=(method,body)=>({method,headers:{Prefer:'return=representation'},body:JSON.stringify(body)});
/** @param {{db: typeof db}} dependencies @param {any} env @param {{table:string,validate:(raw:any,today:string)=>any,enabledKey:string}} settings */
export function makeBudgetKnowledgeHandler(dependencies={db},env=process.env,settings={table,validate:validateBudgetEstimate,enabledKey:'MIO_BUDGET_KNOWLEDGE_ENABLED'}){
 const table=settings.table,validate=settings.validate;return async req=>{
 if(env.NODE_ENV!=='development')return json({error:'Development portal only.'},404);
 if(!trainingAuthorized(req.headers.get('x-mio-training-code'),env))return json({error:'Invalid training access code.'},401);
 const origin=req.headers.get('origin');if(origin&&origin!==new URL(req.url).origin)return json({error:'Cross-origin request rejected.'},403);
 if(req.method!=='POST')return json({error:'Method not allowed.'},405);
 let body;try{const raw=await req.text();if(raw.length>30000)return json({error:'Request too large.'},413);body=JSON.parse(raw);if(!object(body))throw Error();}catch{return json({error:'Invalid JSON.'},400);}
 const d=dependencies.db,today=localToday();
 try{
 if(body.action==='list'){const offset=body.offset??0;if(!int(offset,0,1000000))return json({error:'Invalid page.'},400);return json({records:await d(`${table}?select=*&order=created_at.desc,id.desc&limit=50&offset=${offset}`),enabled:env[settings.enabledKey]==='true'});}
 if(body.confirm!==true)return json({error:'Explicit review confirmation required.'},400);
 if(body.action==='create'){let record;try{record=validate(body.record,today);}catch(e){return json({error:e.message},400);}const saved=await d(table,write('POST',{record,status:'draft'}));if(!saved?.length)throw Error('Save failed');return json({record:saved[0]});}
 if(!['approve','retire'].includes(body.action)||!uuid.test(typeof body.id==='string'?body.id:''))return json({error:'Invalid action or identifier.'},400);
 const path=`${table}?id=eq.${body.id}`;
 if(body.action==='approve'){const rows=await d(`${path}&status=eq.draft&select=*`);if(rows?.length!==1)return json({error:'Only drafts can be approved.'},409);try{validate(rows[0].record,today);}catch(e){return json({error:e.message},400);}}
 const from=body.action==='approve'?'eq.draft':'in.(draft,approved)',status=body.action==='approve'?'approved':'retired';
 const saved=await d(`${path}&status=${from}`,write('PATCH',{status,updated_at:new Date().toISOString()}));if(saved?.length!==1)return json({error:'Record state changed; refresh.'},409);return json({record:saved[0]});
 }catch{return json({error:'Budget knowledge request failed. Check migration and configuration; refresh before retrying.'},503);}
 };}
