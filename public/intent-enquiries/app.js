const $=id=>document.getElementById(id);
let code='',epoch=0,busy=false;
const say=msg=>{$('notice').textContent=msg;};
async function api(body){
 const generation=epoch;
 const r=await fetch('/api/intent-enquiries',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','x-mio-enquiry-code':code},body:JSON.stringify(body)});
 const j=await r.json();if(generation!==epoch)throw Error('Dashboard locked.');if(!r.ok)throw Error(j.error||'Request failed.');return j;
}
const cell=value=>{const td=document.createElement('td');td.textContent=String(value??'—');return td;};
function render(rows){
 $('rows').replaceChildren();
 for(const r of rows){
  const tr=document.createElement('tr');tr.append(cell(new Date(r.created_at).toLocaleString('en-IN')),cell(r.itinerary_id),cell(r.crm_status),cell(r.crm_deal_id),cell(r.crm_error));
  const td=document.createElement('td'),button=document.createElement('button');
  const reconciliation=['syncing','review'].includes(r.crm_status);
  button.textContent=reconciliation?'Reconcile only':r.crm_status==='synced'?'Check verification / sync':'Sync to CRM';
  button.onclick=async()=>{if(busy||!code||!confirm(reconciliation?'Check for an existing deal without creating one?':'Confirm CRM sync for this captured enquiry?'))return;
   busy=true;button.disabled=true;try{const j=await api({action:reconciliation?'reconcile':'retry',itinerary_id:r.itinerary_id,confirm:true});say('CRM result: '+j.status+(j.deal_id?' · deal #'+j.deal_id:'')+(j.verification_update?' · verification update pending':'')+(j.diagnostic?' · '+j.diagnostic:''));await refresh(false);}catch(e){say(e.message);}finally{busy=false;button.disabled=false;}};
  td.append(button);
  if(r.crm_status==='review'){
   const recover=document.createElement('button');recover.textContent='Recover after CRM check';recover.style.marginTop='8px';
   recover.onclick=async()=>{if(busy||!code||!confirm('Only continue if you checked Bitrix for this enquiry by origin ID and customer/contact and confirmed no previous deal exists. Stop other sync attempts first. This action may create a deal. Continue?'))return;
    busy=true;recover.disabled=true;try{const j=await api({action:'recover',itinerary_id:r.itinerary_id,confirm:true,confirm_no_deal:true});say('CRM result: '+j.status+(j.deal_id?' · deal #'+j.deal_id:'')+(j.diagnostic?' · '+j.diagnostic:''));await refresh(false);}catch(e){say(e.message);}finally{busy=false;recover.disabled=false;}};
   td.append(document.createElement('br'),recover);
  }
  tr.append(td);
  const cb=cell(r.callback_status?`${r.callback_status}${r.callback_activity_id?' · activity #'+r.callback_activity_id:''}${r.callback_error?' · '+r.callback_error:''}`:'—');
  if(['pending','failed'].includes(r.callback_status)&&r.crm_status==='synced'){
   const retry=document.createElement('button');retry.textContent='Sync callback activity';
   retry.onclick=async()=>{if(busy||!code||!confirm('Create the requested callback activity on the existing deal?'))return;busy=true;retry.disabled=true;try{const j=await api({action:'callback-retry',itinerary_id:r.itinerary_id,confirm:true});say('Callback result: '+j.status+(j.activity_id?' · activity #'+j.activity_id:'')+(j.diagnostic?' · '+j.diagnostic:''));await refresh(false);}catch(e){say(e.message);}finally{busy=false;retry.disabled=false;}};
   cb.append(document.createElement('br'),retry);
  }
  if(['review','syncing'].includes(r.callback_status)){const hint=document.createElement('p');hint.textContent='Inspect the CRM timeline manually. Do not retry an ambiguous write.';cb.append(hint);}
  tr.append(cb);
  const feedback=cell(r.feedback_submitted_at?`${r.feedback_rating}/5 · ${r.feedback_topic||'General'}`:'—');
  if(r.feedback_submitted_at&&r.feedback_note){const details=document.createElement('details'),summary=document.createElement('summary'),note=document.createElement('p');summary.textContent='Read feedback';note.textContent=r.feedback_note;note.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-width:280px';details.append(summary,note);feedback.append(details);}
  tr.append(feedback);$('rows').append(tr);
 }
}
async function refresh(clear=true){const j=await api({action:'list'});render(j.rows||[]);$('workspace').hidden=false;$('login').hidden=true;if(clear)say('Loaded '+(j.rows?.length||0)+' enquiries.');}
$('loginform').onsubmit=async e=>{e.preventDefault();if(busy)return;code=$('code').value;busy=true;try{await refresh();}catch(e){say(e.message);code='';}finally{busy=false;}};
$('refresh').onclick=async()=>{if(!code||busy)return;busy=true;try{await refresh();}catch(e){say(e.message);}finally{busy=false;}};
$('check').onclick=async()=>{if(!code||busy)return;busy=true;try{const j=await api({action:'check'});say(`Stage: ${j.stage_ok?'OK':'FAIL'} · Source: ${j.source_ok?'OK':'FAIL'} · Base fields: ${j.fields_ok?'OK':'FAIL'} · Pipeline ${j.category} / ${j.stage}`);}catch(e){say(e.message);}finally{busy=false;}};
$('lock').onclick=()=>{epoch++;code='';$('code').value='';$('rows').replaceChildren();$('workspace').hidden=true;$('login').hidden=false;say('Locked.');};
