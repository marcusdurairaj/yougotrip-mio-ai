'use strict';
import {categoryOptions,matchesCategory,classifySelected} from './classification.mjs?v=85';
import {publishSelected} from './bulk.mjs';
import {importDocument} from './documents.mjs?v=841';
const $=id=>document.getElementById(id);
let code='',drafts=[],records=[],selected=-1,busy=false;
const chosen=new Set();
for(const c of categoryOptions){const o=document.createElement('option');o.value=c;o.textContent=c;$('categoryfilter').append(o);}
const visibleIndices=()=>drafts.map((d,i)=>matchesCategory(d,$('categoryfilter').value)?i:-1).filter(i=>i>=0);

function syncBulk(){const n=chosen.size,v=visibleIndices(),count=v.filter(i=>chosen.has(i)).length;$('selectall').checked=!!v.length&&count===v.length;$('selectall').indeterminate=count>0&&count<v.length;$('selectall').disabled=busy||!v.length;$('selectioncount').textContent=`${n} of ${drafts.length} selected · ${v.length} visible`;$('bulkapprove').disabled=busy||!n;$('bulkpublish').disabled=busy||!n||!$('bulkapprove').checked;$('classify').disabled=busy||!n||!$('classifyconsent').checked;$('categoryfilter').disabled=busy;}
function selectionChanged(){ $('bulkapprove').checked=false;syncBulk(); }
function dirtyEditor(){if(selected<0||$('editor').hidden)return false;const d=readEditor(),old=drafts[selected];return ['source_key','title','content','valid_until'].some(k=>d[k]!==old[k]);}
function status(msg){$('status').textContent=msg;}
async function api(action,extra={}){
 const r=await fetch('/api/training',{method:'POST',headers:{'Content-Type':'application/json','x-mio-training-code':code},body:JSON.stringify({action,...extra}),cache:'no-store'});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Request failed');return data;
}
function run(fn){return async()=>{if(busy)return;busy=true;document.querySelectorAll('button,input,textarea,select').forEach(b=>b.disabled=true);status('Working…');try{await fn();}catch(e){status(e.message);}finally{busy=false;document.querySelectorAll('button,input,textarea,select').forEach(b=>b.disabled=false);syncBulk();}};}
function node(tag,text,parent){const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;}
function button(text,fn,parent){const b=node('button',text,parent);b.onclick=fn;return b;}
function tab(name){document.querySelectorAll('.tab').forEach(e=>e.hidden=e.id!==name);document.querySelectorAll('[data-tab]').forEach(e=>e.classList.toggle('active',e.dataset.tab===name));}
function readEditor(){return {source_key:$('key').value.trim(),title:$('title').value.trim(),content:$('content').value.trim(),valid_until:$('expiry').value.trim()||null,approved:false,review_note:drafts[selected]?.review_note||'',categories:drafts[selected]?.categories||[],original_title:drafts[selected]?.original_title,classification_flags:drafts[selected]?.classification_flags||[]};}
function openEditor(i){selected=i;const d=drafts[i];$('editor').hidden=false;$('key').value=d.source_key;$('title').value=d.title;$('content').value=d.content;$('expiry').value=d.valid_until||'';$('approve').checked=false;$('reviewnote').textContent=d.review_note||'';$('reviewnote').hidden=!d.review_note;$('categorynote').textContent=[d.categories?.length?'Categories: '+d.categories.join(' · '):'',...(d.classification_flags||[])].filter(Boolean).join(' | ');$('categorynote').hidden=!$('categorynote').textContent;}
function showDrafts(){ $('draftlist').replaceChildren();$('draftcount').textContent=`${drafts.length} draft records`;drafts.forEach((d,i)=>{if(!matchesCategory(d,$('categoryfilter').value))return;const row=node('div','',$('draftlist'));row.className='draftrow';const check=node('input','',row);check.type='checkbox';check.checked=chosen.has(i);check.disabled=busy;check.setAttribute('aria-label',`Select ${d.title||'untitled record'}`);check.onchange=()=>{if(check.checked)chosen.add(i);else chosen.delete(i);selectionChanged();};const b=button(d.title||'(Untitled record)',()=>{if(busy)return;if(dirtyEditor()&&!confirm('Discard unsaved editor changes?'))return;openEditor(i);},row);b.disabled=busy;});syncBulk();}
function appendDrafts(items){if(!Array.isArray(items)||items.length>200||!items.every(d=>d&&typeof d.source_key==='string'&&typeof d.title==='string'&&typeof d.content==='string'&&(d.valid_until==null||typeof d.valid_until==='string')))throw Error('Expected a JSON array of up to 200 knowledge records.');const known=new Set(drafts.map(d=>d.source_key));if(known.size+new Set(items.filter(d=>!known.has(d.source_key)).map(d=>d.source_key)).size>200)throw Error('Draft library limit is 200. Export drafts and start a fresh session.');for(const d of items){if(!known.has(d.source_key)){drafts.push({source_key:d.source_key,title:d.title,content:d.content,valid_until:d.valid_until||null,approved:false,review_note:typeof d.review_note==='string'?d.review_note.slice(0,500):'',categories:Array.isArray(d.categories)?d.categories.filter(c=>categoryOptions.includes(c)):[],original_title:typeof d.original_title==='string'?d.original_title.slice(0,200):undefined,classification_flags:Array.isArray(d.classification_flags)?d.classification_flags.filter(x=>typeof x==='string').slice(0,4).map(x=>x.slice(0,100)):[]});known.add(d.source_key);}}selectionChanged();showDrafts();}
async function refresh(){records=(await api('list')).records;$('records').replaceChildren();if(!records.length)node('p','No stored knowledge records yet.',$('records'));for(const d of records){const a=node('article','',$('records'));node('h3',d.title,a);node('p',`${d.source_key} · ${!d.approved?'Retired / unapproved':d.valid_until&&Date.parse(d.valid_until)<=Date.now()?'Expired':'Approved'} · Expiry: ${d.valid_until||'None'}`,a);const details=node('details','',a);node('summary','Read content',details);node('p',d.content,details);button('Review / edit',()=>{let i=drafts.findIndex(x=>x.source_key===d.source_key);if(i<0){drafts.push({...d,approved:false});i=drafts.length-1;}else if(!confirm('Replace your local draft with the currently stored version?'))return;else drafts[i]={...d,approved:false};selectionChanged();showDrafts();openEditor(i);tab('drafts');},a);if(d.approved)button('Retire',run(async()=>{if(!confirm('Disable this record for customer-facing retrieval?')){status('Cancelled.');return;}await api('retire',{source_key:d.source_key,expected_updated_at:d.updated_at,confirm:true});await refresh();status('Record retired.');}),a);}}
$('connect').onclick=run(async()=>{code=$('code').value;$('code').value='';try{await refresh();}catch(e){code='';throw e;}$('login').hidden=true;$('workspace').hidden=false;tab('drafts');status('Connected to the configured development database.');});
$('lock').onclick=()=>{if(busy)return;code='';records=[];drafts=[];selected=-1;chosen.clear();$('bulkapprove').checked=false;$('bulkresults').replaceChildren();$('bulkresults').hidden=true;$('bulkprogress').textContent='';$('documentreport').replaceChildren();$('documentfile').value='';$('publicdoc').checked=false;$('classifyconsent').checked=false;$('classifyreport').textContent='';$('categoryfilter').value='all';$('records').replaceChildren();$('result').replaceChildren();$('editor').hidden=true;['key','title','content','expiry','question'].forEach(id=>$(id).value='');$('approve').checked=false;showDrafts();$('workspace').hidden=true;$('login').hidden=false;status('Locked. Unsaved local drafts cleared.');};
document.querySelectorAll('[data-tab]').forEach(e=>e.onclick=()=>tab(e.dataset.tab));
$('brochure').onclick=run(async()=>{appendDrafts((await api('drafts')).drafts);status('Brochure drafts loaded. Nothing published.');});
$('new').onclick=()=>{if(dirtyEditor()&&!confirm('Discard unsaved editor changes?'))return;selectionChanged();drafts.push({source_key:'',title:'',content:'Source: ',valid_until:null,approved:false});showDrafts();openEditor(drafts.length-1);};
$('import').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>2_000_000)throw Error('JSON file too large (2 MB limit).');const items=JSON.parse(await f.text());if(busy||!code)throw Error('Import cancelled; please retry when the portal is ready.');appendDrafts(items);status('Imported as unapproved local drafts.');}catch(err){status(err.message);}finally{e.target.value='';}};
$('save').onclick=()=>{if(selected<0)return;const d=readEditor();if(drafts.some((x,i)=>i!==selected&&x.source_key===d.source_key)){status('Duplicate source key in drafts.');return;}drafts[selected]=d;$('approve').checked=false;selectionChanged();showDrafts();status('Draft saved in memory. Export to retain it.');};
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(drafts,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='mio-knowledge-drafts.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
['key','title','content','expiry'].forEach(id=>$(id).addEventListener('input',()=>{$('approve').checked=false;selectionChanged();}));
$('publish').onclick=run(async()=>{if(!$('approve').checked){status('Review and check the approval box first.');return;}const d=readEditor();const previous=records.find(x=>x.source_key===d.source_key);if(!confirm(previous?'Replace the currently stored record and enable customer-facing retrieval?':'Publish this record to customer-facing knowledge in the configured development database?')){status('Cancelled.');return;}await api('publish',{record:d,confirm:true,expected_updated_at:previous?.updated_at});drafts[selected]=d;chosen.delete(selected);selectionChanged();showDrafts();$('approve').checked=false;await refresh();status('Published successfully. Mio can retrieve the record while it is valid.');});
$('refresh').onclick=run(async()=>{await refresh();status('Records refreshed.');});
$('ask').onclick=run(async()=>{const result=await api('test',{question:$('question').value,knowledge_only:$('knowledgeOnly')?.checked===true});$('result').replaceChildren();const a=node('div','',$('result'));node('h3','Mio response',a);node('p',result.reply,a);node('p',result.escalation_required?'Consultant verification flagged.':'No escalation flag.',a);node('h3','Retrieved sources',a);for(const d of result.matches){const b=node('article','',a);node('h3',d.title,b);node('p',`Similarity: ${Number(d.similarity).toFixed(3)} · ${result.source_ids.includes(d.id)?'Cited by Mio':'Retrieved, not cited'}`,b);const details=node('details','',b);node('summary','Read matched knowledge',details);node('p',d.content,details);}if(!result.matches.length)node('p','No matching approved knowledge. General advice is not a verified YouGoTrip package.',a);if(result.missing?.length)node('p','Still needed: '+result.missing.map(k=>k.replaceAll('_',' ')).join(', '),a);status('Test completed.');});

$('selectall').onchange=()=>{const all=$('selectall').checked;chosen.clear();if(all)visibleIndices().forEach(i=>chosen.add(i));selectionChanged();showDrafts();};
$('bulkapprove').onchange=syncBulk;
$('bulkpublish').onclick=run(async()=>{
 if(!chosen.size||!$('bulkapprove').checked){status('Select and explicitly approve the reviewed drafts first.');return;}
 if(dirtyEditor()){status('Save or discard the unsaved editor changes before bulk publication.');return;}
 const items=[...chosen].sort((a,b)=>a-b).map(index=>({index,record:{...drafts[index]},expected_updated_at:records.find(r=>r.source_key===drafts[index].source_key)?.updated_at}));
 const keys=new Set(items.map(i=>i.record.source_key));
 if(keys.size!==items.length){status('Duplicate source keys selected. Correct them before publishing.');return;}
 const replacements=items.filter(i=>i.expected_updated_at).length;
 if(!confirm(`Publish ${items.length} reviewed record(s) to the configured development database? ${replacements} existing record(s) will be replaced if their versions still match. Each record creates an OpenAI embedding and becomes eligible for customer-facing retrieval. Successful records remain published even if others fail.`)){status('Cancelled. Nothing published.');return;}
 $('bulkapprove').checked=false;$('approve').checked=false;
 const out=$('bulkresults');out.replaceChildren();out.hidden=false;
 $('bulkprogress').textContent=`Publishing 0 of ${items.length}…`;
 const results=await publishSelected(items,api,(r,done,total)=>{
  if(r.ok){chosen.delete(r.index);records=records.filter(x=>x.source_key!==r.record.source_key);records.unshift(r.record);}
  const line=node('p',`${r.ok?'Published':'Failed'} — ${r.title||'(Untitled record)'}${r.ok?'':`: ${r.error}`}`,out);line.className=r.ok?'bulk-ok':'bulk-error';
  $('bulkprogress').textContent=`Processed ${done} of ${total}…`;syncBulk();
 });
 const good=results.filter(r=>r.ok).length;const failed=results.length-good;
 let refreshWarning='';try{await refresh();}catch{refreshWarning=' Published list refresh failed; use Refresh records before retrying.';}
 showDrafts();$('bulkprogress').textContent=`${good} published · ${failed} failed. ${failed?'Failed records remain selected; review results, refresh and approve again to retry.':'All selected records published.'}${refreshWarning}`;
 status($('bulkprogress').textContent);
});
syncBulk();

$('extractdoc').onclick=run(async()=>{
 if(!code||!$('publicdoc').checked){status('Confirm the document is authorised customer-facing material first.');return;}
 const file=$('documentfile').files[0];if(!file){status('Choose a PDF, DOCX or TXT file first.');return;}
 const out=$('documentreport');out.replaceChildren();const result=await importDocument(file,status);const before=drafts.length;appendDrafts(result.drafts);
 node('h3',`${drafts.length-before} new drafts · ${result.drafts.length-(drafts.length-before)} already loaded`,out);
 node('p',`${result.units} source pages/sections checked. No data has been published. Routine contact details are redacted; restricted pages remain withheld. Review each draft and original source, including tables and dates.`,out);
 if(result.warnings.length){const list=node('ul','',out);for(const warning of result.warnings)node('li',warning,list);}
 $('documentfile').value='';$('publicdoc').checked=false;status('Extraction completed. Review, edit and approve before publishing.');
});

$('categoryfilter').onchange=()=>{chosen.clear();selectionChanged();showDrafts();};
$('classifyconsent').onchange=syncBulk;
$('classify').onclick=run(async()=>{
 if(!chosen.size||!$('classifyconsent').checked){status('Select and authorise drafts first.');return;}
 if(dirtyEditor()){status('Save or discard unsaved edits first.');return;}
 const items=[...chosen].sort((a,b)=>a-b).map(index=>({index,record:{...drafts[index]}}));
 if(!confirm(`Classify ${items.length} selected record(s) using OpenAI? This edits local draft titles and labels only. Existing published knowledge is unchanged.`)){status('Cancelled.');return;}
 $('classifyconsent').checked=false;$('bulkapprove').checked=false;$('approve').checked=false;
 const report=$('classifyreport');report.textContent='Classifying…';
 const results=await classifySelected(items,api,(r,n,total)=>{if(r.ok){drafts[r.index]=r.record;chosen.delete(r.index);}report.textContent=`Classified ${n} of ${total} attempted…`;});
 const good=results.filter(x=>x.ok).length;const failed=results.filter(x=>!x.ok);report.textContent=`${good} classified · ${failed.length} failed. Nothing published. ${failed.map(x=>drafts[x.index].title+': '+x.error).join(' | ')}`;
 $('categoryfilter').value='all';showDrafts();if(selected>=0)openEditor(selected);status('Classification completed. Review labels and source text, then explicitly approve publication.');
});
