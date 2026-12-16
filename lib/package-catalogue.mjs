import {trainingAuthorized, validateDraft} from './training.mjs';
import {db, embed, extractPackage} from './service.mjs';
import {screenCatalogueSource} from '../public/packages/source-screen.mjs';
const keyPattern=/^[a-z0-9][a-z0-9_-]{2,79}$/;
const sourcePattern=/^[a-z0-9][a-z0-9_-]{2,119}$/;
const fail=m=>{throw Error(m);};
const text=(v,max)=>{if(typeof v!=='string'||v.length>max)fail('Invalid or oversized text field.');return v.trim();};
const list=(v,max=40)=>{if(!Array.isArray(v)||v.length>max)fail('Invalid or oversized list.');return v.map(x=>text(x,500)).filter(Boolean);};
const date=v=>{if(typeof v!=='string'||!/^\d{4}-\d\d-\d\d$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)fail('Use valid dates (YYYY-MM-DD).');return v;};
// Normalise only model-extracted drafts. Published packages still require strict ISO dates.
const months={jan:1,january:1,feb:2,february:2,mar:3,march:3,apr:4,april:4,may:5,jun:6,june:6,jul:7,july:7,aug:8,august:8,sep:9,sept:9,september:9,oct:10,october:10,nov:11,november:11,dec:12,december:12};
function calendarISO(y,m,d){
 const iso=`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
 try{return date(iso);}catch{return null;}
}
export function normaliseExtractedDate(v){
 if(typeof v!=='string'||v.length>100)return null;
 const s=v.trim().toLowerCase();let m;
 if((m=s.match(/^(\d{4})([-/.])(\d{1,2})\2(\d{1,2})$/)))return calendarISO(m[1],+m[3],+m[4]);
 if((m=s.match(/^(\d{1,2})([-/.])(\d{1,2})\2(\d{4})$/))){
  const a=+m[1],b=+m[3];
  if(a===b||a>12&&b<=12)return calendarISO(m[4],b,a);
  if(b>12&&a<=12)return calendarISO(m[4],a,b);
  return null; // 04/05/2027 could refer to April or May.
 }
 if((m=s.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]+)\.?[\s,-]+(\d{4})$/))&&Object.hasOwn(months,m[2]))return calendarISO(m[3],months[m[2]],+m[1]);
 if((m=s.match(/^([a-z]+)\.?[\s-]+(\d{1,2})(?:st|nd|rd|th)?[\s,-]+(\d{4})$/))&&Object.hasOwn(months,m[1]))return calendarISO(m[3],months[m[1]],+m[2]);
 return null; // No guessed years, ambiguous dates, ranges or partial dates.
}
export function prepareExtractedDates(p){
 if(!p||typeof p!=='object'||Array.isArray(p)||!Array.isArray(p.departures)||p.departures.length>100||!Array.isArray(p.review_flags))return p;
 const flags=[...p.review_flags],departures=[];let converted=0,unresolved=0;
 for(const raw of p.departures){const iso=normaliseExtractedDate(raw);if(!iso){unresolved++;continue;}if(iso!==raw)converted++;departures.push(iso);}
 if(converted)flags.push(`${converted} extracted departure date(s) converted to YYYY-MM-DD. Verify against the original brochure.`);
 if(unresolved)flags.push(`${unresolved} ambiguous, incomplete or invalid departure date(s) omitted from this draft. Check the original brochure and enter every confirmed departure separately as YYYY-MM-DD before approving.`);
 let valid_until=p.valid_until;
 if(valid_until!=null&&valid_until!==''){
  const iso=normaliseExtractedDate(valid_until);
  if(!iso)flags.push('Extracted package validity date is uncertain or invalid. Enter a confirmed validity date before publishing any advertised price.');
  else if(iso!==valid_until)flags.push('Extracted package validity date converted to YYYY-MM-DD. Verify against the original brochure.');
  valid_until=iso;
 }
 return {...p,departures,valid_until,review_flags:flags};
}
const amount=v=>{if(v===null)return null;if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>100000000||Math.round(v*100)/100!==v)fail('Invalid INR amount.');return v;};
const nullableInt=(v,min,max)=>{if(v===null)return null;if(!Number.isInteger(v)||v<min||v>max)fail('Invalid duration or day number.');return v;};
const types=['Group tour','Private / FIT','Both','Unspecified'];
export const packageSchema={type:'object',additionalProperties:false,required:['name','destinations','days','nights','tour_type','base_inr','net_inr','pricing_notes','departures','itinerary','accommodation','meals','transport','inclusions','exclusions','visa','policies','optional_activities','review_flags'],properties:{
 name:{type:'string'},destinations:{type:'array',items:{type:'string'}},days:{type:['integer','null']},nights:{type:['integer','null']},tour_type:{type:'string',enum:types},base_inr:{type:['number','null']},net_inr:{type:['number','null']},pricing_notes:{type:'string'},departures:{type:'array',items:{type:'string'}},itinerary:{type:'array',items:{type:'object',additionalProperties:false,required:['day','description'],properties:{day:{type:'integer'},description:{type:'string'}}}},...Object.fromEntries(['accommodation','meals','transport','inclusions','exclusions','visa','policies','optional_activities','review_flags'].map(k=>[k,{type:'array',items:{type:'string'}}]))}};
export function validatePackage(p,{publish=false,today=new Date().toISOString().slice(0,10)}={}){
 if(!p||typeof p!=='object'||Array.isArray(p))fail('Invalid package.');
 const out={name:text(p.name,200),destinations:list(p.destinations,15),days:nullableInt(p.days,1,365),nights:nullableInt(p.nights,0,364),tour_type:p.tour_type,base_inr:amount(p.base_inr),net_inr:amount(p.net_inr),pricing_notes:text(p.pricing_notes,2000),departures:[],itinerary:[]};
 if(!types.includes(out.tour_type))fail('Invalid tour type.');
 if(!Array.isArray(p.departures)||p.departures.length>100)fail('Invalid departure list.');
 out.departures=[...new Set(p.departures.map(date))].sort();
 if(!Array.isArray(p.itinerary)||p.itinerary.length>365)fail('Invalid itinerary.');
 out.itinerary=p.itinerary.map(x=>{if(!x||!Number.isInteger(x.day)||x.day<1||x.day>365)fail('Invalid itinerary day.');return {day:x.day,description:text(x.description,2000)};}).sort((a,b)=>a.day-b.day);
 for(const k of ['accommodation','meals','transport','inclusions','exclusions','visa','policies','optional_activities','review_flags'])out[k]=list(p[k],k==='review_flags'?100:40);
 out.valid_until=p.valid_until==null||p.valid_until===''?null:date(p.valid_until);
 if(out.days!==null&&out.nights!==null&&out.days!==out.nights+1)out.review_flags.push('Duration differs from nights + 1; verify overnight travel or correct the duration.');
 if(out.base_inr!==null&&out.net_inr!==null&&out.net_inr<out.base_inr)out.review_flags.push('Listed net is below base price; verify amounts.');
 if(out.itinerary.some((x,i)=>i&&x.day===out.itinerary[i-1].day)||out.itinerary.some(x=>out.days!==null&&x.day>out.days))out.review_flags.push('Duplicate or out-of-range itinerary days; correct before publishing.');
 if(publish){
  if(!out.name||!out.destinations.length||out.days===null||out.nights===null)fail('Name, destinations, days and nights are required to publish.');
  if(out.itinerary.some((x,i)=>i&&x.day===out.itinerary[i-1].day)||out.itinerary.some(x=>x.day>out.days||!x.description))fail('Correct invalid itinerary days before publishing.');
  if((out.base_inr!==null||out.net_inr!==null)&&(!out.pricing_notes||!out.valid_until))fail('Advertised prices require basis/occupancy/tax notes and an explicit validity date.');
  if(out.valid_until&&out.valid_until<today)fail('Package validity date is past.');
  if(out.tour_type==='Group tour'&&out.departures.length&&!out.departures.some(d=>d>=today))fail('All group departures are in the past.');
  if(screenCatalogueSource(JSON.stringify(out)).blocked)fail('Potentially restricted information in package. Remove contact details, private information and payment identifiers.');
 }
 out.review_flags=[...new Set(out.review_flags)];return out;
}
const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const fields='source_key,title,content,approved,valid_until,updated_at';
const snapshots=rows=>rows.map(({source_key,title,updated_at,valid_until})=>({source_key,title,updated_at,valid_until}));
async function loadSources(keys,dbFn){
 if(!Array.isArray(keys)||!keys.length||keys.length>30||new Set(keys).size!==keys.length||!keys.every(k=>typeof k==='string'&&sourcePattern.test(k)))fail('Select 1–30 unique source records for a single package.');
 const rows=await dbFn(`mio_knowledge?source_key=in.(${keys.map(encodeURIComponent).join(',')})&select=${fields}`);
 if(!Array.isArray(rows)||rows.length!==keys.length||!keys.every(k=>rows.some(r=>r.source_key===k))||rows.some(r=>r.approved!==true||(r.valid_until&&Date.parse(r.valid_until)<=Date.now())))fail('Selected sources must exist, be approved and unexpired. Refresh the source library.');
 if(rows.reduce((n,r)=>n+r.content.length,0)>80000)fail('Selected source text exceeds 80,000 characters. Use fewer records.');
 return rows.sort((a,b)=>keys.indexOf(a.source_key)-keys.indexOf(b.source_key));
}
function snapshotMatches(expected,actual){return Array.isArray(expected)&&expected.length===actual.length&&actual.every(r=>expected.some(e=>e?.source_key===r.source_key&&e.updated_at===r.updated_at));}
const dependencies={db,embed,extract:extractPackage};
export function makePackageHandler(deps=dependencies,env=process.env){return async req=>{
 if(env.NODE_ENV!=='development')return response({error:'Catalogue is development-only.'},404);
 if(!trainingAuthorized(req.headers.get('x-mio-training-code'),env))return response({error:'Invalid training code.'},401);
 if(req.headers.get('origin')&&req.headers.get('origin')!==new URL(req.url).origin)return response({error:'Cross-origin requests are not allowed.'},403);
 if(req.method!=='POST')return response({error:'Method not allowed.'},405);
 let b;try{const raw=await req.text();if(raw.length>180000)return response({error:'Request too large.'},413);b=JSON.parse(raw);if(!b||typeof b!=='object')throw Error();}catch{return response({error:'Invalid JSON.'},400);}
 try{
  if(b.action==='sources'){
   const offset=Number.isInteger(b.offset)&&b.offset>=0&&b.offset<=100000?b.offset:0;
   const rows=await deps.db(`mio_knowledge?select=${fields}&approved=eq.true&or=(valid_until.is.null,valid_until.gt.${encodeURIComponent(new Date().toISOString())})&order=source_key.asc&limit=100&offset=${offset}`);
   return response({records:rows,next_offset:rows.length===100?offset+100:null});
  }
  if(b.action==='publish_source'){
   if(b.confirm!==true)return response({error:'Review and explicitly approve this source before publishing.'},400);
   let d;try{d=validateDraft(b.record);}catch(e){return response({error:e.message},400);}
   if(!/^doc-[a-f0-9]{64}-[ps]\d+-\d+$/.test(d.source_key))return response({error:'Use a document-generated source key.'},400);
   const check=screenCatalogueSource(`${d.title}\n${d.content}`);
   if(check.blocked)return response({error:`Source blocked: ${check.reasons.join(', ')}. Sanitise or deselect it.`},400);
   const old=await deps.db(`mio_knowledge?source_key=eq.${encodeURIComponent(d.source_key)}&select=${fields}`);
   if(old.length){const r=old[0];if(r.approved===true&&(!r.valid_until||Date.parse(r.valid_until)>Date.now())&&r.title===d.title&&r.content===d.content&&(r.valid_until?Date.parse(r.valid_until):null)===(d.valid_until?Date.parse(d.valid_until):null))return response({record:r,reused:true});return response({error:'This source key already exists with different content, expiry or status. Review it in Training Centre; no existing record was overwritten.'},409);}
   const embedding=await deps.embed(`${d.title}\n${d.content}`);
   if(!Array.isArray(embedding)||embedding.length!==1536||!embedding.every(Number.isFinite))throw Error('Invalid embedding');
   const saved=await deps.db('mio_knowledge',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({...d,approved:true,updated_at:new Date().toISOString(),embedding})});
   if(!saved?.length)throw Error('Source not saved');
   return response({record:{...d,approved:true,updated_at:saved[0].updated_at},reused:false});
  }
  if(b.action==='list')return response({records:await deps.db('mio_package_current?select=*&order=package_key.asc&limit=200')});
  if(b.action==='history'){
   if((typeof b.package_key!=='string'||!keyPattern.test(b.package_key)))return response({error:'Invalid package key.'},400);
   return response({records:await deps.db(`mio_package_versions?package_key=eq.${b.package_key}&select=*&order=version.desc&limit=100`)});
  }
  if(b.action==='extract'||b.action==='publish'){
   if(b.confirm!==true)return response({error:'Explicit confirmation required.'},400);
   let rows;try{rows=await loadSources(b.source_keys,deps.db);}catch(e){return response({error:e.message},400);}
   const sources=snapshots(rows);
   if(b.action==='extract'){
    // Do not send suspected restricted records to the model, even when approved.
    const blocked=rows.map(r=>({source_key:r.source_key,...screenCatalogueSource(`${r.title}\n${r.content}`)})).filter(r=>r.blocked);
    if(blocked.length)return response({error:`Blocked sources: ${blocked.map(r=>`${r.source_key} (${r.reasons.join(', ')})`).join('; ')}. Deselect or sanitise these records in Training Centre.`,blocked_sources:blocked.map(({source_key,reasons})=>({source_key,reasons}))},400);
    const extracted=await deps.extract(rows.map(({source_key,title,content})=>({source_key,title,content:screenCatalogueSource(content).text})));
    let p;try{p=validatePackage(prepareExtractedDates(extracted));}catch(e){return response({error:`Extracted package needs correction: ${e instanceof Error&&e.constructor===Error?e.message:'Invalid draft structure.'} Review the linked source records or retry extraction.`},422);}
    return response({package:p,sources});
   }
   if(!snapshotMatches(b.sources,sources))return response({error:'Sources changed since review. Re-select sources and review before publication.'},409);
   let p;try{p=validatePackage(b.package,{publish:true});}catch(e){return response({error:e.message},400);}
   if((typeof b.package_key!=='string'||!keyPattern.test(b.package_key))||!Number.isInteger(b.expected_version)||b.expected_version<0)return response({error:'Invalid package key or version.'},400);
   const current=await deps.db(`mio_package_current?package_key=eq.${b.package_key}&select=version`);
   if((current[0]?.version||0)!==b.expected_version)return response({error:'Package changed or key already exists. Refresh catalogue before publishing.'},409);
   const record={package_key:b.package_key,version:b.expected_version+1,status:'published',package:p,sources};
   const saved=await deps.db('mio_package_versions',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(record)});
   return response({record:saved[0]});
  }
  if(b.action==='retire'){
   if(b.confirm!==true||(typeof b.package_key!=='string'||!keyPattern.test(b.package_key))||!Number.isInteger(b.expected_version))return response({error:'Confirm retirement and supply current version.'},400);
   const rows=await deps.db(`mio_package_current?package_key=eq.${b.package_key}&select=*`),r=rows[0];
   if(!r||r.version!==b.expected_version||r.status!=='published')return response({error:'Package changed or already retired. Refresh catalogue.'},409);
   const saved=await deps.db('mio_package_versions',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({package_key:r.package_key,version:r.version+1,status:'retired',package:r.package,sources:r.sources})});return response({record:saved[0]});
  }
  return response({error:'Unknown catalogue action.'},400);
 }catch(e){console.error('Mio catalogue request failed:',e instanceof Error?e.message:'Unknown');return response({error:'Catalogue request failed. Check the migration, server logs and configuration. Refresh before retrying a publication.'},503);}
};}
export const packageHandler=makePackageHandler();
