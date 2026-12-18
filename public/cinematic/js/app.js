import {mountUnlock} from '../../itinerary-access/unlock.mjs';
import {mountIntent} from '../../itinerary-access/intent.mjs';
import {validPreview,lockedMessage} from '../../itinerary-access/preview.mjs';
import {applyDestinationOption} from '../../budget/destinations.mjs';
import {fetchEarlyBudget,earlyBudgetKey,budgetLedStay,applyBudgetOption} from '../../budget/assessment.mjs';
import {needsBudgetChoice,canContinueIllustrative,customerBudgetMessage,customerOptionText,customerDestinationText} from '../../budget/customer-budget.mjs';
import {mountDeparture} from '../../departure/editor.mjs';
import {emptyWishlist,activeWishlist,privateTrip,wishlistSections} from '../../private-builder/wishlist.mjs';
import {mountWishlist} from '../../private-builder/editor.mjs';
import {mountVisual,monthOf} from '../../visuals/client.mjs';
import {openItineraryPdf} from '../../visuals/pdf-export.mjs';
import {dayDate,activityTags} from '../../visuals/brochure.mjs';
import * as B from './integration.mjs';
/* Mio AI — journey director: camera moves, animations, questions and local state. */
(()=>{
const $=s=>document.querySelector(s);
const D=window.MioData, A=window.MioAudio;
const canvas=$('#world');
let E=window.MioStartup.fallback(), graphicsAttempt=0, graphicsPending=false, graphicsRenderer=null;
function graphicsStatus(text){ $('#graphicsStatus').textContent=text; }
function stopGraphics(message='3D off · planning remains available.'){
 graphicsAttempt++;graphicsPending=false;E=window.MioStartup.fallback(E);canvas.style.visibility='hidden';$('#graphics').textContent='Enable 3D';$('#quality').disabled=true;graphicsStatus(message);hideLoader();
}
async function startGraphics(auto=false){
 if(graphicsPending||!E.lightweight)return;
 const attempt=++graphicsAttempt;graphicsPending=true;$('#graphics').textContent='Cancel 3D';graphicsStatus('Preparing 3D in the background…');
 try{
  await new Promise(r=>setTimeout(r,0));if(attempt!==graphicsAttempt)return;
  // Automatic startup must not initiate synchronous compilation on drivers without the extension.
  if(!graphicsRenderer)graphicsRenderer=new window.MioEngine(canvas,{requireParallel:auto});
  const candidate=graphicsRenderer;const target=E.scene||'room';
  await candidate.whenReady(target,{timeoutMs:12000,cancelled:()=>attempt!==graphicsAttempt});
  if(attempt!==graphicsAttempt)return;
  // The traveller may already have reached a later question. Do not swap in a stale scene.
  if((E.scene||'room')!==target){stopGraphics('Planning continued. Enable 3D again to render the current scene.');return;}
  candidate.cam=E.cam;candidate.post={...candidate.post,...E.post,trans:1};candidate.params=E.params;candidate.setQuality(E.quality);candidate.setScene(target);
  E=candidate;graphicsPending=false;canvas.style.visibility='visible';$('#graphics').textContent='Disable 3D';$('#quality').disabled=false;graphicsStatus('');
 }catch(err){if(attempt===graphicsAttempt){console.warn('Mio graphics:',err.message);stopGraphics(auto?'3D not ready · continue planning or enable 3D manually.':'3D unavailable · continue planning without graphics.');}}
}
canvas.addEventListener('mio-graphics-lost',()=>{graphicsRenderer=null;stopGraphics('Graphics context lost · planning remains available.');});
function fail(msg){ $('#loader').classList.remove('hide'); $('#loader').innerHTML='<div class="brand">Mio <i>AI</i></div><p id="fatal"></p><p>Please open this page in a recent Chrome or Edge with hardware acceleration, or <a href="/">open the standard planner</a>.</p>'; $('#fatal').textContent=msg; }

const iso=d=>{ const x=new Date(d); x.setMinutes(x.getMinutes()-x.getTimezoneOffset()); return x.toISOString().slice(0,10); };
const fresh=()=>({dest:null,occasion:null,travellers:2,exps:[],diet:null,stay:null,pace:null,city:'Coimbatore',from:iso(Date.now()+45*864e5),to:iso(Date.now()+51*864e5)});
let state=fresh();
// The existing Phase 6.3 profile is authoritative; visual-only choices never overwrite it.
let profile=B.blankProfile(), route=[], plan=null, access='', activeFetch=null, resetInFlight=null, recap='', reviewOpen=false;
let localizedQuestions={},replyLanguage='',wishes=emptyWishlist(),earlyAccepted='',earlyAcceptedStatus='',finalReviewKey='';
const displayedQuestion=(key,p)=>{const original=B.questionFor(key,p);return localizedQuestions[original]||original;};
const esc=B.esc;
const refresh=()=>{state=B.visualState(profile,D);};
function change(k,v){const old=profile,before=JSON.stringify(profile);profile=B.patchChoice(profile,k,v);if(JSON.stringify(profile)!==before){if(old.destination!==profile.destination||old.trip_type!==profile.trip_type)wishes=emptyWishlist(profile.destination);plan=null;if(['destination','dates'].includes(k))route=[];}refresh();}
async function api(message,mode='chat'){
 const my=run; const controller=new AbortController(); activeFetch=controller;
 try{if(resetInFlight)await resetInFlight;if(my!==run)throw CANCEL;
 const init={method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','x-mio-dev-code':access},body:JSON.stringify({message,mode,profile,route,budget_review_key:finalReviewKey,...((mode==='plan'&&privateTrip(profile)||mode==='budget_final_preview'&&privateTrip(profile))?{private_customization:activeWishlist(profile,wishes)}:{})}),signal:controller.signal};
 const r=await fetch('/api/chat',init);
 const j=await r.json();if(my!==run)throw CANCEL;if(!r.ok)throw Error(j.error||'Mio request failed.');
 if(mode==='budget_final_preview')return j;
 localizedQuestions=j.reply_language===replyLanguage?{...localizedQuestions,...(j.localized_questions||{})}:(j.localized_questions||{});replyLanguage=j.reply_language||'';
 if(mode==='chat'){const old=profile;profile=B.cleanProfile(j.profile);if(JSON.stringify(old)!==JSON.stringify(profile)){if(old.destination!==profile.destination||old.trip_type!==profile.trip_type)wishes=emptyWishlist(profile.destination);plan=null;if(old.destination!==profile.destination||old.start!==profile.start||old.end!==profile.end||old.route_notes!==profile.route_notes)route=[];}refresh();recap=[j.reply,...(j.sources||[]).map(s=>'Source: '+s.title),...(j.escalation_required?['Some details require consultant verification.']:[])].join('\n');}
 return j;
 }finally{if(activeFetch===controller)activeFetch=null;}
}
async function resetSession(){const r=await fetch('/api/chat',{method:'DELETE',credentials:'same-origin',headers:{'x-mio-dev-code':access}});if(!r.ok){const j=await r.json().catch(()=>({}));throw Error(j.error||'Unable to start a new session.');}}
function authBrief(){const my=run;return new Promise(res=>{
 panel(`<div class="mio-glass"><p class="kicker">Private development sandbox</p><h1>Tell Mio about your dream holiday.</h1><form id="intake"><label>Development access code<input id="access" type="password" autocomplete="off" required value="${esc(access)}"></label><label>Describe your trip (optional)<textarea id="enquiry" maxlength="2000" placeholder="Describe any destination, ask a travel question, or enter your full trip requirements…"></textarea></label><div class="actions"><button class="cta" type="submit">Ask Mio / plan my trip</button><button type="button" class="ghost" id="guided">Start guided planning</button></div></form><p id="intakeError" class="note">Fictional test enquiries only. No bookings or CRM writes.</p><p id="intakeAnswer" class="recap" style="white-space:pre-wrap" aria-live="polite"></p></div>`,'integrated');
 let pending=false,sessionStarted=false;async function start(useAI){if(pending)return;const code=$('#access').value;if(!code.trim()){$('#intakeError').textContent='Enter the development access code.';return;}const text=$('#enquiry').value.trim();access=code;pending=true;ui.querySelectorAll('button').forEach(b=>b.disabled=true);$('#intakeError').textContent='Preparing your private trip…';try{if(!sessionStarted){resetInFlight=resetSession();await resetInFlight;resetInFlight=null;sessionStarted=true;}if(my!==run)return;if(useAI&&text){const result=await api(text);if(my!==run)return;if(result.planning_request!==true){$('#intakeAnswer').textContent=recap;$('#enquiry').value='';$('#intakeError').textContent='Ask a follow-up or start planning your trip.';ui.querySelectorAll('button').forEach(b=>b.disabled=false);pending=false;return;}}if(my!==run)return;leave();res();}catch(e){resetInFlight=null;if(my!==run||e===CANCEL)return;$('#intakeError').textContent=e.message;ui.querySelectorAll('button').forEach(b=>b.disabled=false);pending=false;}}
 $('#intake').onsubmit=e=>{e.preventDefault();start(true);};$('#guided').onclick=()=>start(false);
 });}
async function openGroupWorkspace(){await button(`<p class="kicker">YouGoTrip group tours</p><h1>Explore published itineraries</h1><p>Review our scheduled group tours in the full-page planner, or choose a private holiday there. You will need to enter your development access code again.</p>`,'Open group catalogue','integrated');sessionStorage.setItem('mio-group-handoff',JSON.stringify(profile));location.assign('/');throw CANCEL;}
function fieldForm(k,force=false){if(!force&&B.ready(profile,k))return Promise.resolve();const my=run,s=B.steps.find(x=>x.key===k),p=profile;
 return new Promise(res=>{
 const val=v=>esc(v);const options=(s.options||[]).map(x=>`<button type="button" class="opt" data-value="${val(x)}">${val(B.optionLabel(k,x,p))}</button>`).join('');
 let inner='';
 if(k==='travellers')inner=`<label>Adults<input id="adults" type="number" min="1" max="50" value="${p.adults||2}" required></label><label>Children (0–17)<input id="children" type="number" min="0" max="49" value="${p.children}" required></label><label>Child ages (comma-separated; if known)<input id="ages" value="${val(p.child_ages.join(', '))}" placeholder="16"></label>`;
 else if(k==='departure_city')inner='<div id="departurePicker"></div>';
 else if(k==='dates')inner=`<p class="note">${val(p.date_note||'Choose your dates.')} ${p.requested_days?`${p.requested_days} days requested.`:''}</p><label>Departure<input id="start" type="date" min="${B.localToday()}" value="${val(p.start)}" required></label><label>Return<input id="end" type="date" min="${B.localToday()}" value="${val(p.end)}" required></label>`;
 else if(k==='budget')inner=p.budget_pending_amount?`<p>₹${p.budget_pending_amount.toLocaleString('en-IN')} — confirm budget basis</p><label>Budget basis<select id="basis"><option value="">Choose</option><option value="per_person">Per person</option><option value="total">Entire party (average ₹${Math.floor(p.budget_pending_amount/Math.max(1,p.adults+p.children)).toLocaleString('en-IN')} per traveller, not fare)</option></select></label>`:`<label>Budget per person (INR)<input id="amount" inputmode="numeric" value="${p.budget_per_person||''}" placeholder="80000"></label><label class="checkline"><input id="flexible" type="checkbox" ${p.budget_flexible?'checked':''}> Flexible budget</label>`;
 else if(s.kind==='multi')inner=`<div class="options">${options}</div>`;
 else if(s.kind==='choice')inner=`<div class="options">${options}</div>`;
 else inner=`<div class="options">${options}</div><label>Or enter your own<input id="custom" maxlength="100" value="${val(p[k]||'')}"></label>`;
 panel(`<div class="mio-glass"><p class="kicker">Mio · ${val(k.replaceAll('_',' '))}</p><h1>${val(displayedQuestion(k,p))}</h1><form id="fieldForm">${inner}<button class="cta" type="submit">Confirm and continue</button></form><p class="note" id="fieldError"></p></div>`,'integrated');
 const departurePicker=k==='departure_city'?mountDeparture($('#departurePicker'),{value:p.departure_city}):null;
 let picked=s.kind==='multi'?[...p.interests]:(p[k]||'');const opts=[...ui.querySelectorAll('[data-value]')];const redraw=()=>opts.forEach(b=>b.classList.toggle('on',Array.isArray(picked)?picked.includes(b.dataset.value):picked===b.dataset.value));redraw();opts.forEach(b=>b.onclick=()=>{const v=b.dataset.value;if(s.kind==='multi'){picked=picked.includes(v)?picked.filter(x=>x!==v):v==='Let Mio suggest'?[v]:[...picked.filter(x=>x!=='Let Mio suggest'),v];}else{picked=v;if($('#custom'))$('#custom').value=v;}redraw();A.chime();});
 if(k==='dates'&&p.requested_days)$('#start').onchange=()=>{if($('#start').value)$('#end').value=new Date(Date.parse($('#start').value)+(p.requested_days-1)*86400000).toISOString().slice(0,10);};
 $('#fieldForm').onsubmit=e=>{e.preventDefault();if(my!==run)return;try{let v=picked;
 if(k==='travellers'){const adults=+$('#adults').value,children=+$('#children').value,raw=$('#ages').value.trim(),ages=raw?raw.split(',').map(x=>/^\d{1,2}$/.test(x.trim())?Number(x.trim()):NaN):[];if(ages.length&&(ages.length!==children||ages.some(a=>!Number.isInteger(a)||a<0||a>17)))throw Error('Enter one valid age (0–17) for each child, or leave ages blank.');v={adults,children,child_ages:ages};}
 else if(k==='dates'){v={start:$('#start').value,end:$('#end').value};if(p.requested_days&&B.duration(v)!==p.requested_days&&!force)throw Error('Please match the requested '+p.requested_days+' days or edit dates from the trip brief.');}
 else if(k==='budget'){v=p.budget_pending_amount?B.confirmBudgetBasis(p.budget_pending_amount,$('#basis').value,p.adults,p.children):B.confirmedBudget($('#amount').value,$('#flexible').checked);if(!v)throw Error('Confirm a valid per-person budget or budget basis.');}
 else if(departurePicker){v=departurePicker.getValue();if(!v)throw Error('Enter or select a departure city or airport.');}
 else if($('#custom'))v=$('#custom').value.trim();
 change(k,v);departurePicker?.dispose();A.chime();leave();res();}catch(err){$('#fieldError').textContent=err.message;}};
 });}
async function collect(keys){for(const k of keys)await fieldForm(k);}
async function earlyBudgetReview(){
 if(!privateTrip(profile)||!profile.budget_per_person||profile.budget_pending_amount||earlyAccepted===earlyBudgetKey(profile))return;
 const my=run;
 while(my===run){
  let a;const controller=new AbortController();activeFetch=controller;
  try{caption('Personalising your trip','Preparing ideas around your preferences.');a=await fetchEarlyBudget(profile,access,controller.signal);}catch(e){if(my!==run)throw CANCEL;a={ready:false,label:'Budget assessment unavailable',budget:{},recommendedStay:'Let Mio suggest',message:'Affordability cannot be confirmed. You may continue with a cost-conscious unpriced draft.'};}finally{if(activeFetch===controller)activeFetch=null;}
  if(my!==run)throw CANCEL;
  if(!a.ready||!needsBudgetChoice(a)){earlyAccepted=earlyBudgetKey(profile);earlyAcceptedStatus=a.status||'unknown';return;}
  const alternatives=Array.isArray(a.alternatives)?a.alternatives:[];
  const destinations=Array.isArray(a.destinationAlternatives)?a.destinationAlternatives:[];
  const destinationHTML=destinations.length?`<h2>Explore alternative destinations</h2>${destinations.map((o,i)=>`<div style="border:1px solid #34455f;border-radius:12px;padding:12px;margin:8px 0"><p style="white-space:pre-line">${esc(customerDestinationText(o))}</p><button type="button" class="ghost destination-option" data-index="${i}">Switch destination and reset route &amp; attractions</button></div>`).join('')}`:'';
  const optionHTML=alternatives.length?`<h2>Budget-friendly alternatives</h2><p class="note">Select an option to change the listed details and reassess.</p>${alternatives.map((o,i)=>`<div style="border:1px solid #34455f;border-radius:12px;padding:12px;margin:8px 0"><p style="white-space:pre-line">${esc(customerOptionText(o))}</p><button type="button" class="ghost budget-option" data-index="${i}">Select this alternative</button></div>`).join('')}`: '';
  const action=await new Promise(resolve=>{panel(`<div class="mio-glass"><h1>Would you like to adjust your trip?</h1><p class="recap">${esc(customerBudgetMessage(a))}</p>${optionHTML}${destinationHTML}<div class="actions"><button type="button" class="cta" id="budgetProceed">Keep my preferences</button><button type="button" class="ghost" id="budgetRevise">Revise budget</button></div><p class="note">Accommodation remains editable. No prices or bookings are guaranteed.</p></div>`,'integrated');$('#budgetProceed').onclick=()=>{leave();resolve('continue');};$('#budgetRevise').onclick=()=>{leave();resolve('revise');};cards.querySelectorAll('.budget-option').forEach(b=>b.onclick=()=>{leave();resolve(Number(b.dataset.index));});cards.querySelectorAll('.destination-option').forEach(b=>b.onclick=()=>{leave();resolve({destinationIndex:Number(b.dataset.index)});});});
  if(my!==run)throw CANCEL;if(action&&typeof action==='object'){const next=applyDestinationOption(profile,destinations[action.destinationIndex]);if(next){profile=next;route=[];wishes=emptyWishlist(profile.destination);plan=null;recap='';finalReviewKey='';earlyAccepted='';earlyAcceptedStatus='';refresh();}continue;}if(typeof action==='number'){const option=alternatives[action],next=applyBudgetOption(profile,option);if(next){profile=next;if(option.kind==='duration')route=[];plan=null;finalReviewKey='';earlyAccepted='';refresh();}continue;}if(action==='revise'){await fieldForm('budget',true);if(profile.budget_flexible)return;continue;}
  profile=budgetLedStay(profile,a);refresh();earlyAccepted=earlyBudgetKey(profile);earlyAcceptedStatus=a.status||'unknown';return;
 }
}
function briefHTML(){return `<div class="brief-grid">${B.steps.map(s=>`<div><small>${esc(s.key.replaceAll('_',' '))}</small><strong>${B.stepValid(s.key,profile)?esc(B.labelFor(s.key,profile)):'Not yet captured'}</strong></div>`).join('')}</div>${profile.inclusions.length?`<p>Requested inclusions: ${esc(profile.inclusions.join(', '))}</p>`:''}${profile.route_notes?`<p>Route preferences: ${esc(profile.route_notes)}</p>`:''}`;}
async function review(){const my=run;reviewOpen=true;cards.scrollTop=0;return new Promise(res=>{
 function render(){clearUI();cards.className='workspace show';const opts=B.rankedCities(profile.destination,profile.interests);const days=B.duration(profile);const err=B.validateRoute(route,profile.destination,days);
 cards.innerHTML=`<section class="workspace-inner"><div class="actions"><button class="ghost" id="backWorld">Back to check-in scene</button><button class="ghost" id="newReview">Start a new trip</button></div><p class="kicker">Your personal holiday · review before departure</p><h1>${esc(profile.destination||'Your trip')}</h1>${recap?`<details><summary>Mio’s latest response</summary><p class="recap">${esc(recap)}</p></details>`:''}${briefHTML()}<div class="actions">${B.steps.map(s=>`<button class="ghost edit-field" data-key="${s.key}">Edit ${esc(s.key.replaceAll('_',' '))}</button>`).join('')}</div><form id="updateBrief"><label>Tell Mio more or ask a travel question<textarea id="more" maxlength="2000" placeholder="Change my stay to luxury, or ask about a package…"></textarea></label><button class="cta">Send to Mio</button></form><div id="privateWishlist"></div><h2>Design your city route</h2><p>Optional · ${Math.max(0,days-1)} nights to allocate. No selected route lets Mio suggest one.</p><div class="route-grid">${opts.map(c=>`<button class="opt add-city" data-city="${esc(c.city)}" ${route.some(s=>s.city===c.city)?'disabled':''}><b>${esc(c.city)}</b><small>${esc(c.country)} · ${esc(c.description)}</small></button>`).join('')||'<p>No curated cities for this destination. Mio can suggest a route.</p>'}</div><ol class="route-list">${route.map((s,i)=>`<li><strong>${esc(s.city)}</strong><label>Nights<input class="night" data-i="${i}" type="number" min="1" max="13" value="${s.nights}"></label><button class="ghost up" data-i="${i}" ${i===0?'disabled':''}>Up</button><button class="ghost down" data-i="${i}" ${i===route.length-1?'disabled':''}>Down</button><button class="ghost remove" data-i="${i}">Remove</button></li>`).join('')}</ol><p id="reviewError" class="note">${esc(err||'')}</p><div id="budgetFinal" aria-live="polite"></div><div class="actions"><button class="ghost" id="clearRoute">Let Mio choose cities</button><button class="cta" id="confirmBrief" ${B.missing(profile,B.localToday()).length||err?'disabled':''}>Confirm and begin my journey</button></div><p class="fine">Illustrative travel planning only; no live prices, availability or bookings.</p></section>`;
 if(privateTrip(profile))mountWishlist($('#privateWishlist'),{value:activeWishlist(profile,wishes),interests:profile.interests,cities:route.map(s=>s.city),code:access,onChange:next=>{wishes=next;plan=null;}});
 $('#backWorld').onclick=()=>goto(7);$('#newReview').onclick=restart;
 cards.querySelectorAll('.edit-field').forEach(b=>b.onclick=async()=>{cards.className='';await fieldForm(b.dataset.key,true);if(my===run&&['Group tour','Flexible'].includes(profile.trip_type)&&!profile.suggested_fields.includes('trip_type')){reviewOpen=false;await openGroupWorkspace();return;}if(my===run)render();});
 cards.querySelectorAll('.add-city').forEach(b=>b.onclick=()=>{route.push({city:b.dataset.city,nights:1});plan=null;render();});
 cards.querySelectorAll('.night').forEach(b=>b.onchange=()=>{route[+b.dataset.i].nights=+b.value;plan=null;render();});
 for(const [cls,delta] of [['up',-1],['down',1],['remove',0]])cards.querySelectorAll('.'+cls).forEach(b=>b.onclick=()=>{const i=+b.dataset.i;if(!delta)route.splice(i,1);else [route[i],route[i+delta]]=[route[i+delta],route[i]];plan=null;render();});
 $('#clearRoute').onclick=()=>{route=[];plan=null;render();};
 $('#updateBrief').onsubmit=async e=>{e.preventDefault();const msg=$('#more').value.trim();if(!msg)return;cards.querySelectorAll('button').forEach(b=>b.disabled=true);$('#reviewError').textContent='Mio is reviewing your message…';try{await api(msg);if(my!==run)return;if(['Group tour','Flexible'].includes(profile.trip_type)&&!profile.suggested_fields.includes('trip_type')){reviewOpen=false;await openGroupWorkspace();return;}for(const k of B.missing(profile,B.localToday())){cards.className='';await fieldForm(k);}if(my===run)render();}catch(err){if(my===run){render();$('#reviewError').textContent=err.message;}}};
 $('#confirmBrief').onclick=async()=>{if(my!==run)return;const buttons=[...cards.querySelectorAll('button')];const states=buttons.map(b=>b.disabled);buttons.forEach(b=>b.disabled=true);$('#reviewError').textContent='Preparing your itinerary…';try{const result=await api('Review final budget','budget_final_preview');if(my!==run)return;$('#reviewError').textContent='';if(canContinueIllustrative(result.assessment)){finalReviewKey=result.review_key;reviewOpen=false;leave();res();return;}if(!needsBudgetChoice(result.assessment))throw Error('Unable to prepare your trip. Please try again.');const host=$('#budgetFinal');host.innerHTML=`<div class="mio-glass"><h2>Would you like to adjust your trip?</h2><p>${esc(customerBudgetMessage(result.assessment))}</p><div class="actions"><button class="cta" id="finalProceed">Explore my itinerary</button><button class="ghost" id="finalEdit">Back to trip details</button></div></div>`;host.scrollIntoView({block:'nearest'});$('#finalProceed').onclick=()=>{if(my!==run)return;finalReviewKey=result.review_key;reviewOpen=false;leave();res();};$('#finalEdit').onclick=()=>{if(my===run)render();};}catch(e){if(my===run){$('#reviewError').textContent=e.message;buttons.forEach((b,i)=>b.disabled=states[i]);}}};
 }
 render();});}

refresh(); let forceScene=-1;

/* ---------- time, tweens and cancellation ---------- */
const view={pos:[0,2,5],tar:[0,1,0],fov:0.9,roll:0,sway:1,focus:null};
let tweens=[], tickers=[], run=0, skipping=false, busy=false, current=0, clock=0;
const CANCEL=Symbol('cancel');
const ease={io:t=>t<0.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2, out:t=>1-Math.pow(1-t,3), in:t=>t*t*t, lin:t=>t, sine:t=>0.5-0.5*Math.cos(Math.PI*t)};
function tween(sec,fn,e=ease.io){
  const my=run;
  return new Promise((res,rej)=>{
    if(my!==run) return rej(CANCEL);
    if(E.lightweight||skipping||matchMedia('(prefers-reduced-motion: reduce)').matches){ fn(e(1),1); return res(); }
    tweens.push({t:0,sec,fn,e,res,rej,my});
  });
}
const wait=s=>tween(s,()=>{},ease.lin);
const lerp=(a,b,t)=>a+(b-a)*t;
const mix3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
function spline(pts,t){
  const n=pts.length-1; if(n===1) return mix3(pts[0],pts[1],t);
  const s=Math.min(n-1e-6,t*n), i=Math.floor(s), u=s-i;
  const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(n,i+2)];
  return p1.map((_,k)=>0.5*((2*p1[k])+(-p0[k]+p2[k])*u+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*u*u+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*u*u*u));
}
function fly(sec,pos,tar,fov,e=ease.io){
  const P=[view.pos.slice(),...pos], T=[view.tar.slice(),...tar], f0=view.fov, f1=fov||f0;
  return tween(sec,(k,raw)=>{ view.pos=spline(P,k); view.tar=spline(T,k); view.fov=lerp(f0,f1,k); E.post.blur=skipping?0:Math.sin(Math.PI*raw)*Math.min(1,Math.hypot(...P[0].map((v,i)=>v-P[P.length-1][i]))/(sec*2.4))*0.32; },e);
}
const P=()=>E.params;
function anim(key,i,to,sec,e){ const from=P()[key][i]; return tween(sec,k=>{ P()[key][i]=lerp(from,to,k); },e); }
function place(o){
  view.pos=o.pos.slice(); view.tar=o.tar.slice(); view.fov=o.fov; view.roll=0; view.sway=o.sway??1;
  Object.assign(E.post,{exposure:o.exp??1,aperture:o.ap??0,blur:0,fade:1});
  view.focus=o.focus||null;
  E.params={a:[0,0,0,0],b:[0,0,0,0],c:[0,0,0,0],d:[0,0,0,0],...JSON.parse(JSON.stringify(o.p||{}))};
}
const MODE={fade:0,iris:1,bloom:2,dip:3};
/* move into another environment with a cinematic match cut */
async function cut(scene,setup,mode='fade',sec=1.4){
  const my=run;
  if(!E.lightweight&&!E.programs[scene]?.ready){
    const renderer=E;showLoader('Preparing the next 3D scene…');$('#skipGraphics').hidden=false;
    try{await renderer.whenReady(scene,{timeoutMs:12000,cancelled:()=>E!==renderer||my!==run});}
    catch(err){if(my!==run)throw CANCEL;if(E===renderer){console.warn('Mio scene:',err.message);stopGraphics('3D scene unavailable · continuing your planner.');}}
    if(my===run)hideLoader();
  }
  if(my!==run) throw CANCEL;
  const had=!!E.scene&&E.frame>0; if(had){ E.snapshot(); }
  tickers=[]; E.setScene(scene); setup(); A.ambience(scene); if(scene!=='flight'&&scene!=='road') A.engine(0,0);
  if(had&&!skipping){ A.whoosh(); E.post.mode=MODE[mode]; E.post.trans=0; await tween(sec,k=>E.post.trans=k,ease.sine); }
  E.post.trans=1;
}
function every(fn){ tickers.push(fn); }

/* ---------- render loop ---------- */
let last=performance.now(), mx=0,my=0, smx=0,smy=0, motionSpeed=2;
let resetClock=true;
document.addEventListener('visibilitychange',()=>{resetClock=true;last=performance.now();});
addEventListener('pointermove',e=>{ mx=e.clientX/innerWidth-0.5; my=e.clientY/innerHeight-0.5; });
function draw(dt){
  const f=[view.tar[0]-view.pos[0],view.tar[1]-view.pos[1],view.tar[2]-view.pos[2]], dist=Math.hypot(...f);
  const len=Math.hypot(f[0],f[2])||1, rx=-f[2]/len, rz=f[0]/len, s=view.sway*dist*0.006;
  smx+=(mx-smx)*0.04; smy+=(my-smy)*0.04;
  const ox=Math.sin(clock*0.31)*s*0.6+smx*s*3.2, oy=Math.sin(clock*0.43)*s*0.35-smy*s*2.0;
  E.cam.pos=[view.pos[0]+rx*ox,view.pos[1]+oy,view.pos[2]+rz*ox]; E.cam.tar=view.tar; E.cam.fov=view.fov; E.cam.roll=view.roll;
  E.post.focus=view.focus?Math.hypot(...view.focus.map((v,i)=>v-E.cam.pos[i])):dist;
  E.render(clock,dt);
}
function frame(now){
  const {real,visual:dt}=window.MioPerformance.elapsed(now,last,document.hidden||resetClock,motionSpeed); last=now; resetClock=false;
  if(document.hidden){requestAnimationFrame(frame);return;}
  clock+=real;
  const list=tweens; tweens=[];
  for(const w of list){
    if(w.my!==run){ w.rej(CANCEL); continue; }
    w.t+=dt; const k=(E.lightweight||skipping||matchMedia('(prefers-reduced-motion: reduce)').matches)?1:Math.min(1,w.t/w.sec); w.fn(w.e(k),k);
    if(k>=1) w.res(); else tweens.push(w);
  }
  tickers.forEach(f=>f(dt));
  // Do not ray-march a hidden world behind the full-page review/itinerary.
  const covered=cards.classList.contains('workspace')&&cards.classList.contains('show')&&!tweens.length&&!tickers.length;
  try{ if(!covered&&!E.lightweight)draw(real); }catch(e){ console.warn('Mio render:',e.message);stopGraphics('Graphics stopped · continue planning.'); }
  requestAnimationFrame(frame);
}

/* ---------- interface ---------- */
const ui=$('#ui'), cards=$('#cards'), loader=$('#loader');
function showLoader(t){ $('#loadText').textContent=t; loader.classList.remove('hide'); }
function hideLoader(){ loader.classList.add('hide');const skip=$('#skipGraphics');if(skip)skip.hidden=true; }
function clearUI(){ ui.classList.remove('show'); ui.innerHTML=''; cards.innerHTML=''; cards.className=''; }
function panel(html,cls=''){
  skipping=false; busy=false; ui.className=cls; ui.innerHTML=html;
  requestAnimationFrame(()=>ui.classList.add('show')); setNav();
}
function question(kicker,title,options,{multi=false,selected=[],cta,note,onPick}={}){
  const my=run;
  return new Promise(res=>{
    panel(`<p class="kicker">${kicker}</p><h1>${title}</h1>${note?`<p class="note">${note}</p>`:''}
      <div class="options">${options.map(o=>`<button class="opt${selected.includes(o[0])?' on':''}" data-v="${o[0]}"><span>${o[1]}</span>${o[2]?`<small>${o[2]}</small>`:''}</button>`).join('')}</div>
      ${cta?`<button class="cta" id="cta" ${selected.length?'':'disabled'}>${cta}</button>`:''}`);
    const sel=new Set(selected); let locked=false;
    ui.querySelectorAll('.opt').forEach(b=>b.onclick=async()=>{
      if(my!==run||locked) return; const v=b.dataset.v; A.chime();
      if(multi){ sel.has(v)?sel.delete(v):sel.add(v); b.classList.toggle('on'); $('#cta').disabled=!sel.size; return; }
      ui.querySelectorAll('.opt').forEach(x=>x.classList.toggle('on',x===b)); sel.clear(); sel.add(v);
      if(onPick){ $('#cta').disabled=true; locked=true; try{ await onPick(v); }catch(e){ if(e!==CANCEL) throw e; return; } locked=false; skipping=false; const c=$('#cta'); if(c) c.disabled=false; return; }
      locked=true; setTimeout(()=>{ if(my===run){ leave(); res(v);} },320);
    });
    const c=$('#cta'); if(c) c.onclick=()=>{ if(my!==run) return; A.chime(); leave(); res(multi?[...sel]:[...sel][0]); };
  });
}
function leave(){ busy=true; clearUI(); setNav(); }
function button(html,label,cls){
  const my=run;
  return new Promise(res=>{ panel(`${html}<button class="cta" id="cta">${label}</button>`,cls); $('#cta').onclick=()=>{ if(my===run){ A.chime(); leave(); res(); } }; });
}
function caption(t,sub=''){ ui.className='caption'; ui.innerHTML=`<h2>${esc(t)}</h2><p>${esc(sub)}</p>`; requestAnimationFrame(()=>ui.classList.add('show')); }

const STEPS=['Destination','Occasion','Experiences','Dining','Stay','Pace','Departure','Check-in','Boarding','Flight','Arrival'];
$('#progress').innerHTML=STEPS.map(s=>`<li><i></i><span>${s}</span></li>`).join('');
function setNav(){
  [...$('#progress').children].forEach((li,i)=>li.className=i<current?'done':i===current?'now':'');
  $('#stepName').textContent=`${current+1} / ${STEPS.length} · ${STEPS[current]}`;
  $('#back').disabled=current===0||reviewOpen||!!activeFetch; $('#skip').disabled=!busy; $('#brief').disabled=!access||busy||reviewOpen||B.missing(profile,B.localToday()).length>0;
}
const dest=()=>{const d=D.destinations.find(d=>d.id===state.dest);return {...(d||{world:2,tod:0,nights:[],at:{}}),name:profile.destination||'Your destination',city:d?.city||'Your destination',code:d?.code||'—'};};
const find=(list,v)=>list.find(x=>x[0]===v);

/* ---------- camera positions ---------- */
const ROOM={wide:{pos:[2.95,1.9,2.85],tar:[-0.15,0.9,-1.7],fov:0.95},case:{pos:[1.0,2.05,0.35],tar:[0.4,0.62,-1.2],fov:0.82},table:{pos:[2.7,1.42,1.1],tar:[2.02,0.36,-0.3],fov:0.78}};
const roomBase=(o,extra={})=>({...o,exp:0.9,...extra});
const occNum=()=>state.occasion?find(D.occasions,state.occasion)[2]:0;
function roomPacked(closed){ return {a:[closed?0:1,0,occNum(),closed?Math.min(6,state.travellers):0],b:closed?[1,1,1,1]:[0,0,0,0],c:[closed?1:0,closed?1:0,1,0]}; }

/* experience worlds: where the camera travels */
const SHOTS={1:{a:[-2,2.6,16],b:[2.5,2.1,4],t:[2,2.6,-22]},2:{a:[0,4,24],b:[0,9,0],t:[0,11,-60]},3:{a:[0,2.2,16],b:[-2,4.5,-8],t:[-4,4,-45]},
  4:{a:[-2,3,16],b:[5,4.2,-6],t:[7,6,-34]},5:{a:[0,3,12],b:[0,8,-20],t:[0,10,-90],exp:1.05},6:{a:[0,1.9,13],b:[0,2.4,-9],t:[0,3.2,-34],exp:1.0},7:{a:[-8,6,22],b:[3,3.2,4],t:[0,8,-60]}};
const DEST_SHOT={11:{a:[2,3,20],b:[-1,5.5,0],t:[-1,12,-60]},12:{a:[-3,16,34],b:[1,9.5,14],t:[1,7,-45]},13:{a:[14,5,22],b:[1,9,-12],t:[2,13,-80],exp:1.0},
  14:{a:[0,4,18],b:[0,12,-14],t:[0,23,-74]},15:{a:[-4,9,30],b:[1,4,6],t:[1,5,-30]},16:{a:[4,7,30],b:[-1,3,6],t:[-1,5,-34]}};

/* ---------- the journey ---------- */
const enter=[]; /* instant set-up used by Back */
const steps=[];

/* 1. luxury room */
enter[0]=()=>cut('room',()=>place(roomBase(ROOM.wide,{ap:0.12,p:{a:[1,0,0,0],c:[0,0,1,0]}})),'dip',1.2);
steps[0]=async()=>{
  if(!access||forceScene===-2){await authBrief();forceScene=-1;} await fieldForm('destination',forceScene===0); await fieldForm('trip_type'); if(['Group tour','Flexible'].includes(profile.trip_type)&&!profile.suggested_fields.includes('trip_type')){await openGroupWorkspace();return;} if(recap){await button(`<p class="kicker">Mio understood your trip</p><p class="recap">${esc(recap)}</p>`,'Continue','integrated');}
  caption(dest().name,'A lovely choice. Let us start packing.');
  await fly(3.4,[[2.5,2.45,1.5],ROOM.case.pos],[[0.2,0.8,-1.5],ROOM.case.tar],ROOM.case.fov);
};

/* 2. suitcase */
enter[1]=()=>cut('room',()=>place(roomBase(ROOM.case,{ap:0.3,p:roomPacked(false)})),'dip',1.0);
steps[1]=async()=>{
  E.post.aperture=0.3;
  await fieldForm('occasion',forceScene===1);
  P().a[2]=occNum(); P().b=[0,0,0,0]; P().c=[0,0,1,0];
  caption('Packing for your '+profile.occasion.toLowerCase());
  fly(4,[[0.85,2.0,0.0]],[[0.43,0.66,-1.22]],0.74).catch(()=>{});
  const slots=[['b',0],['b',1],['b',2],['b',3],['c',0],['c',1]];
  const all=slots.map(([k,i],n)=>wait(n*0.38).then(()=>anim(k,i,1,1.15,ease.lin)));
  await Promise.all(all); await wait(0.5);
  
  fly(1.4,[[0.8,2.15,0.25]],[[0.42,0.6,-1.0]],0.8).catch(()=>{});
  await fieldForm('travellers'); await fieldForm('trip_type');
  await collect(['departure_city','dates','budget']); await earlyBudgetReview();
  caption(state.travellers===1?'One traveller':state.travellers+(state.travellers>5?'+':'')+' travellers','Passports ready.');
  await anim('a',3,Math.min(6,state.travellers),0.35+state.travellers*0.22,ease.lin); await wait(0.8);
  caption('All packed');
  await fly(1.2,[[1.55,1.75,0.5]],[[0.45,0.75,-1.25]],0.8);
  await anim('a',0,0,1.5,ease.io); await wait(0.6);
};

/* 3. experiences */
enter[2]=()=>cut('room',()=>place(roomBase(ROOM.table,{ap:0.55,p:roomPacked(true)})),'dip',1.0);
steps[2]=async()=>{
  E.post.aperture=0.55;
  await fly(2.8,[[2.5,1.55,0.75],ROOM.table.pos],[[1.6,0.7,-0.8],ROOM.table.tar],ROOM.table.fov);
  await fieldForm('interests',forceScene===2);
  caption('Look through the lens');
  const L=[2.092,0.662,-0.231], dir=[0.276,0,0.961], at=d=>L.map((v,i)=>v+dir[i]*d);
  E.post.aperture=0.7;
  await fly(2.6,[at(0.55),at(0.11)],[L,at(-0.2)],0.62,ease.in);
  const picks=state.exps.slice(0,3); let first=true;
  for(const key of picks){
    const x=find(D.experiences,key), sh=SHOTS[x[2]];
    await cut('land',()=>place({pos:sh.a,tar:sh.t,fov:0.95,exp:sh.exp??0.8,sway:0.7,p:{a:[x[2],0,0.5,x[3]]}}),first?'iris':'bloom',1.6); first=false;
    caption(x[1],'Illustrative visual impression');
    await fly(picks.length>1?4.2:6,[sh.b],[sh.t],0.88,ease.sine);
  }
};

/* 4. dining */
const DINE={pos:[0.05,1.02,1.36],tar:[0,-0.15,-0.1],fov:0.74}, DINE_NEAR={pos:[0.12,0.66,0.68],tar:[0,-0.04,0],fov:0.72};
const dineSet=()=>place({...DINE,ap:0.65,exp:1.0,p:{a:[0,0,0,0]}});
enter[3]=()=>cut('dining',dineSet,'dip',1.0);
steps[3]=async()=>{
  if(E.scene!=='dining'){ await cut('dining',()=>{ dineSet(); view.pos=[-1.1,1.35,1.7]; },'bloom',1.7); await fly(2.4,[DINE.pos],[DINE.tar],DINE.fov,ease.out); }
  await fieldForm('diet',forceScene===3);
  P().a[1]=find(D.diets,state.diet)[2];
  caption(profile.diet,'Illustrative dining visual, not a meal guarantee.');
  fly(2.8,[DINE_NEAR.pos],[DINE_NEAR.tar],DINE_NEAR.fov).catch(()=>{});
  await wait(0.6); await anim('a',0,1,2.0,ease.io);
  await wait(0.8); await fly(3.0,[[-0.3,0.6,0.65]],[[0.02,-0.02,-0.02]],0.7,ease.sine);
};

/* 5. accommodation */
const DOOR={pos:[0,1.95,4.1],tar:[0,2.0,-3],fov:0.85};
const entSet=(o,open)=>place({...o,exp:1.0,ap:0.12,p:{a:[open,0,0,0]}});
const HOTEL={pos:[3.0,1.85,2.6],tar:[-0.35,0.95,-1.8],fov:0.98};
const hotelSet=tier=>place({...HOTEL,exp:tier===3?0.92:0.9,ap:0.1,p:{a:[0,tier,0,0],c:[0,0,0,0]}});
enter[4]=()=>cut('entrance',()=>entSet(DOOR,1),'dip',1.0);
steps[4]=async()=>{
  if(E.scene!=='entrance'){ await cut('entrance',()=>entSet({pos:[-3.4,3.1,12.5],tar:[0,2.4,-2],fov:0.85},0),'fade',1.6);
    caption('Your stay');
    const walk=fly(4.6,[[-0.9,2.1,8.0],DOOR.pos],[[0,2.2,-2],DOOR.tar],DOOR.fov);
    await wait(2.2); await Promise.all([anim('a',0,1,2.4),walk]); }
  await fieldForm('stay',forceScene===4);
  const tier=find(D.stays,state.stay)[2];
  await fly(1.8,[[0,1.9,0.2],[0,1.85,-3.4]],[[0,1.9,-6],[0,1.8,-9]],0.95,ease.in);
  await cut('room',()=>{hotelSet(tier);view.pos=[3.5,2.2,3.6];},'bloom',1.5);
  await fly(2.6,[HOTEL.pos],[HOTEL.tar],HOTEL.fov,ease.out);
  caption('Step out to the view');
  await fly(2.6,[[1.2,1.65,-0.6],[0.9,1.65,-3.7]],[[0.4,1.4,-5],[0.6,1.6,-12]],0.95,ease.in);
};

/* 6. travel pace, on a balcony above the destination */
const BAL={pos:[0.7,9.35,23.2],tar:[-0.3,7.8,-8],fov:0.95};
function balconySet(){ const d=dest(); place({...BAL,exp:d.world===13?1.0:0.82,ap:0.08,sway:0.5,p:{a:[d.world,1,0.4,d.tod]}}); }
enter[5]=()=>cut('land',balconySet,'dip',1.0);
steps[5]=async()=>{
  if(E.scene!=='land'||P().a[1]<0.5){ await cut('land',()=>{ balconySet(); view.pos=[0.7,9.6,27]; },'bloom',1.7); await fly(3,[BAL.pos],[BAL.tar],BAL.fov,ease.out); }
  const d=dest();
  await fieldForm('pace',forceScene===5);
  const speed={relaxed:0.08,balanced:0.55,fast:1.9}[state.pace]; P().a[2]=speed;
  tickers=[]; caption('Time to leave');
  await fly(2.2,[[0.3,9.6,19]],[[0,9,-30]],1.05,ease.in);
};

/* 7. departure */
const PORCH={pos:[-5.9,2.15,5.7],tar:[-1.5,0.85,0],fov:0.74};
const porchSet=()=>place({...PORCH,exp:0.88,ap:0.2,p:{a:[0,0,0,1],b:[0,0,0,0]}});
enter[6]=()=>cut('road',porchSet,'dip',1.0);
steps[6]=async()=>{
  if(E.scene!=='road'){ await cut('road',()=>{ porchSet(); view.pos=[-9,3.4,8.5]; },'bloom',1.6); await fly(2.8,[PORCH.pos],[PORCH.tar],PORCH.fov,ease.out); }
  await fieldForm('departure_city',forceScene===6); await fieldForm('dates'); await fieldForm('budget');
  caption('Loading your luggage','Leaving from '+state.city);
  fly(4,[[-5.4,2.5,3.9]],[[-2.0,0.85,0.2]],0.74).catch(()=>{});
  await anim('a',1,1,0.9); await anim('a',2,1,2.1,ease.lin); await wait(0.3); await anim('a',1,0,0.9); await wait(0.5);
  /* the drive */
  await cut('road',()=>{ place({pos:[-8.5,1.5,3.4],tar:[0.5,0.8,0],fov:0.8,exp:0.9,sway:0.3,p:{a:[0,0,0,0],b:[0,1,0,0]}}); },'dip',1.1);
  A.engine(0.5,0.25);
  every(dt=>{ P().a[0]+=dt*17; });
  caption('On the way to the airport');
  await fly(4.2,[[-4.5,1.0,4.6],[2.2,0.75,4.3]],[[0,0.75,0],[0.4,0.7,0]],0.78,ease.sine);
  await fly(3.6,[[7.0,1.6,4.8],[4.5,3.2,7.0]],[[0.2,0.8,-0.4],[1,1,-1]],0.8,ease.sine);
  anim('b',0,1,4.6,ease.out).catch(()=>{});
  caption('International departures');
  await fly(4.8,[[-3,2.6,6.5],[-9.5,2.4,3.2]],[[4,1.8,-3],[14,2.8,-7]],0.85,ease.sine);
  A.engine(0,0);
};

/* 8. check-in */
const CHECK={pos:[-1.9,2.15,3.5],tar:[0.35,1.05,-1.9],fov:0.85};
const checkSet=()=>place({...CHECK,exp:0.82,ap:0.22,focus:null,p:{a:[-6.2,0,0,0]}});
function passHTML(){return `<div class="pass"><header><b>Mio <i>AI</i></b><span>Travel planning card · not an airline ticket</span></header><div class="route"><div><strong>${esc(profile.departure_city)}</strong></div><em></em><div><strong>${esc(profile.destination)}</strong></div></div><dl>${[['Leaving',profile.start],['Returning',profile.end],['Travellers',B.labelFor('travellers',profile)],['Trip type',profile.trip_type],['Stay',profile.stay],['Dining',profile.diet]].map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>`;}
enter[7]=()=>cut('terminal',checkSet,'dip',1.0);
steps[7]=async()=>{
  if(E.scene!=='terminal'){ await cut('terminal',()=>{ checkSet(); view.pos=[-7,3.2,7.5]; view.tar=[0,2,-4]; },'fade',1.8); await fly(3.2,[CHECK.pos],[CHECK.tar],CHECK.fov); }
  caption('Check-in');
  await anim('a',0,0.2,3.2,ease.out);
  cards.innerHTML=passHTML(); cards.className='pass-wrap show';
  const my=run; let go=true;
  await new Promise(res=>{ panel(`<button class="cta" id="cta">Send my bag and continue</button>`,'bare'); $('#cta').onclick=()=>{ if(my===run){ A.chime(); leave(); res(); } }; });
  fly(3.4,[[1.0,2.0,2.8]],[[4.6,1.0,-1.8]],0.82).catch(()=>{});
  await anim('a',0,7.4,3.4,ease.in);
};

/* 9. boarding gate */
const GATE={pos:[-0.4,2.1,-5.4],tar:[1.2,3.1,-30],fov:0.92};
const gateSet=()=>place({...GATE,exp:0.8,ap:0.05,p:{a:[-20,0,0,0]}});
enter[8]=()=>cut('terminal',gateSet,'dip',1.0);
steps[8]=async()=>{
  if(Math.abs(view.pos[2]-GATE.pos[2])>0.5||E.scene!=='terminal'){
    caption('Walking to your gate'); A.boarding();
    await fly(5.8,[[4.0,1.85,1.8],[8.9,1.75,-0.2],[7.5,1.85,-3.4],[2.4,2.0,-3.0],GATE.pos],[[12,1.8,-5],[10,2,-9],[4,2.4,-16],[1,2.9,-26],GATE.tar],GATE.fov,ease.sine);
  }
  await collect(B.missing(profile,B.localToday())); await earlyBudgetReview(); await review();
};

/* 10. takeoff */
steps[9]=async()=>{
  const d=dest();
  const set=()=>place({pos:[31,6.5,33],tar:[2,5,0],fov:0.72,exp:0.82,sway:0.25,p:{a:[0,0,0,1],b:[0,0,0,0],d:[0,0,0,0.2]}});
  await cut('flight',set,'dip',1.6);
  let speed=2, off=[31,2,33], look=[2,0.5,0];
  const follow=()=>{ const y=P().a[1]; view.pos=[off[0],Math.max(2.0,y+4.5+off[1]),off[2]]; view.tar=[look[0],y+4.5+look[1],look[2]]; };
  every(dt=>{ P().a[0]+=speed*dt; follow(); });
  const cam=(sec,o,l,f)=>{ const o0=off.slice(),l0=look.slice(),f0=view.fov; return tween(sec,k=>{ off=mix3(o0,o,k); look=mix3(l0,l,k); view.fov=lerp(f0,f||f0,k); }); };
  caption('Cleared for take-off'); A.engine(0.35,0.2);
  await wait(1.2); A.engine(1,0.8);
  const roll=tween(5.2,k=>{ speed=lerp(2,85,k); view.roll=Math.sin(clock*38)*0.0016*k; },ease.in);
  await Promise.all([roll,cam(5.2,[8,-0.5,38],[3,0.5,0],0.78)]);
  view.roll=0; caption('Lift-off');
  await anim('a',2,0.23,1.1);
  await Promise.all([anim('a',1,26,3.6,ease.in),cam(3.6,[-14,-2.5,36],[2,0,0],0.8)]);
  caption('Gear up'); anim('a',3,0,2.6,ease.io).catch(()=>{});
  await Promise.all([anim('a',1,62,3.4,ease.lin),cam(3.4,[8,-12,42],[0,-1,0],0.82)]);
  caption('Climbing through the clouds');
  await Promise.all([anim('a',1,152,7.5,ease.out),cam(7.5,[-34,9,30],[4,-1,0],0.8),wait(3.5).then(()=>anim('a',2,0.04,3.5))]);
  tickers=[];
};

/* 11. cruise */
const cruiseSet=()=>place({pos:[38,164,40],tar:[1,155,0],fov:0.74,exp:0.8,sway:0.4,p:{a:[400,150,0.03,0],b:[1,0,0,0],d:[0,0,0,0.25]}});
steps[10]=async()=>{ };
async function cruise(){
  const my=run;
  if(E.scene!=='flight') await cut('flight',cruiseSet,'dip',1.2);
  P().b[0]=1; tickers=[]; let t=0, off=[34,10,36];
  every(dt=>{ t+=dt; P().a[0]+=dt*34; P().a[1]=150+Math.sin(t*0.5)*0.7; P().b[2]=Math.sin(t*0.34)*0.035; const a=t*0.075;
    view.pos=[Math.cos(0.85+a)*50,P().a[1]+13-t*0.35,Math.sin(0.85+a)*50]; view.tar=[0,P().a[1]-3.5,0]; });
  A.engine(0.55,0.5);
  caption('Mio is preparing your itinerary','Awaiting the validated AI response…');
  while(true){
    const result=await flightRequest;
    if(my!==run)throw CANCEL;
    if(result.error){if(/Review the budget assessment/.test(result.error)){goto(8);throw CANCEL;}await button(`<p class="kicker">Planning paused</p><h1>We couldn't complete your itinerary.</h1><p class="note">${esc(result.error)}</p>`,'Retry itinerary','integrated');flightRequest=requestPlan();continue;}
    plan=result.data;break;
  }
  tickers=[];

}

/* 12. landing and reveal */
async function landing(){
  const d=dest();
  let speed=60, off=[-40,15,32], look=[7,0,-4];
  await cut('flight',()=>place({pos:[-40,80,32],tar:[7,65,-4],fov:0.8,exp:0.8,sway:0.25,p:{a:[0,62,-0.04,1],b:[2,1,0,0],d:[0,0,0,0.5]}}),'bloom',1.6);
  every(dt=>{ P().a[0]+=speed*dt; const y=P().a[1]; view.pos=[off[0],y+4.5+off[1],off[2]]; view.tar=[look[0],y+4.5+look[1],look[2]]; });
  const cam=(sec,o,l)=>{ const o0=off.slice(),l0=look.slice(); return tween(sec,k=>{ off=mix3(o0,o,k); look=mix3(l0,l,k); }); };
  A.engine(0.45,0.35); caption('Approaching your destination','Cinematic visual impression');
  await Promise.all([anim('a',1,20,4.6,ease.lin),cam(4.6,[-30,9,38],[6,-1,-4])]);
  caption('Gear down');
  await Promise.all([anim('a',3,1,2.2),anim('a',1,7,3.2,ease.lin),anim('a',2,0.07,3.2),cam(3.2,[14,3,36],[3,0,0])]);
  await Promise.all([anim('a',1,0,2.4,ease.out),cam(2.4,[27,1.0,30],[2,0,0])]);
  A.engine(0.8,0.6); caption('Touchdown');
  await Promise.all([anim('a',2,0,1.6),tween(4.2,k=>speed=lerp(60,10,k),ease.out),cam(4.2,[38,3,26],[0,0,0])]);
  tickers=[]; A.engine(0,0);
  const sh=DEST_SHOT[d.world]||SHOTS[2];
  await cut('land',()=>place({pos:sh.a,tar:sh.t,fov:0.95,exp:sh.exp??0.8,sway:0.8,p:{a:[d.world,0,0.35,d.tod]}}),'bloom',2.2);
  const move=fly(9,[sh.b],[sh.t],0.86,ease.sine);
  await wait(1.6);
  ui.className='welcome'; ui.innerHTML=`<p class="kicker">${esc(d.name)}</p><h1>Welcome to your destination.</h1><p class="note">Artistic destination impression, not actual footage.</p>`; ui.classList.add('show');
  await move;
}
let clearVisuals=()=>{};
let capturedIntent=null;
async function revealItinerary(){
 const my=run;
 if(capturedIntent?.itinerary_id===plan?.preview?.itinerary_id)return;
 await new Promise(resolve=>{
  panel(`<p class="kicker">Your journey is ready</p><h1>View your itinerary</h1><p>Confirm your details to see Day 1. WhatsApp verification is separate.</p><div id="mio-intent"></div>`,'integrated');
  const host=$('#mio-intent');
  const dispose=mountIntent(host,{code:access,itineraryId:plan.preview.itinerary_id,onCaptured:result=>{if(my!==run)return;capturedIntent=result;dispose();leave();resolve();}});
 });
 if(my!==run)throw CANCEL;
}

function itinerary(){
  clearVisuals();
  if(!plan)return;
  cards.className='workspace show';
  cards.scrollTop=0;
  cards.innerHTML=`<section class="workspace-inner final-plan"><div class="mio-brochure"><div class="mio-brochure-hero"><figure class="mio-visual mio-visual-cover" id="mio-cover"></figure><div class="mio-hero-copy"><p class="mio-kicker">YOUGOTRIP / MIO AI</p><h2>${esc(profile.destination)}</h2><p>${B.duration(profile)} days / ${B.duration(profile)-1} nights · Private holiday</p><ul class="mio-meta"><li>${esc(B.labelFor('travellers',profile))}</li><li>${esc(B.labelFor('budget',profile))}</li></ul><a class="mio-brochure-link" href="#mio-days">Explore your journey ↓</a><p class="mio-hero-note">AI-generated destination illustrations. Not actual supplier photography.</p></div></div><div class="mio-brochure-content" id="mio-days"><div class="mio-brochure-heading"><div><p class="mio-kicker">YOUR JOURNEY / DAY BY DAY</p><h2>Your itinerary</h2></div><span class="mio-visual-label">✦ AI visual itinerary</span></div><p class="mio-brochure-note">${esc(plan.preview.summary)}</p><nav class="mio-day-nav" aria-label="Jump to itinerary day">${plan.itinerary.map((d,i)=>`<a href="#mio-day-${i}">D${String(d.day).padStart(2,'0')}</a>`).join('')}</nav><ol class="days-grid mio-visual-days">${plan.itinerary.map((d,i)=>`<li class="mio-photo-day" id="mio-day-${i}"><figure class="mio-visual mio-visual-day" data-visual-day="${d.day}"></figure><div class="mio-day-copy"><p class="mio-day-number">DAY ${String(d.day).padStart(2,'0')}${dayDate(profile.start,d.day)?' · '+esc(dayDate(profile.start,d.day)):''}</p><details open><summary><h3>${esc(d.title)}</h3>${d.city?`<span class="mio-city">⌖ ${esc(d.city)}</span>`:''}<span class="mio-expand" aria-hidden="true"></span></summary><ul>${d.activities.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></details><div class="mio-activity-tags" aria-label="Topics mentioned in this day">${activityTags(d.activities.join('; ')).map(t=>`<span>${esc(t)}</span>`).join('')}</div></div></li>`).join('')}</ol>${plan.preview.locked?`<section class="group-option" style="padding:20px;border:1px solid #d8b36d;border-radius:12px;margin-top:16px"><p class="kicker">PROTECTED ITINERARY</p><h2>${plan.preview.total_days>1?`Day 2–${plan.preview.total_days} · Locked`:`Full PDF · Locked`}</h2><p>${esc(lockedMessage)}</p><div id="mio-unlock"></div></section>`:''}</div></div><details class="mio-trip-summary"><summary>Review trip preferences</summary>${briefHTML()}${wishlistSections(activeWishlist(profile,wishes)).map(s=>`<p>${esc(s.label)}: ${esc(s.items.join('; '))}</p>`).join('')}</details>${plan.sources?.length?`<p>Knowledge referenced: ${plan.sources.map(s=>esc(s.title)).join('; ')}</p>`:''}<p class="fine">Illustrative only. Live prices, flight times, supplier rates, visa requirements and availability require verification.</p><div class="actions"><button class="ghost" id="hidePlan">Enjoy the view</button><button class="ghost" id="print" ${plan.preview.locked?'disabled':''}>${plan.preview.locked?'PDF locked':'Download PDF'}</button><button class="ghost" id="editPlan">Edit trip / regenerate</button><button class="cta" id="again">Plan another journey</button></div></section>`;
  const cleanups=[mountVisual($('#mio-cover'),{kind:'cover',destination:profile.destination,title:profile.destination,month:monthOf(profile.start)},access)];
  for(const d of plan.itinerary){const host=cards.querySelector(`[data-visual-day="${d.day}"]`);if(host)cleanups.push(mountVisual(host,{kind:'day',destination:profile.destination,title:d.title,city:d.city,description:d.activities.join('; '),month:monthOf(profile.start)},access));}
  if(plan.preview.locked){const original=plan;cleanups.push(mountUnlock($('#mio-unlock'),{code:access,itineraryId:plan.preview.itinerary_id,phone:capturedIntent?.itinerary_id===plan.preview.itinerary_id?capturedIntent.phone:undefined,total:plan.preview.total_days,mode:'private',onUnlock:days=>{if(plan!==original)return;plan={...original,itinerary:days,preview:{...original.preview,locked:false,summary:'Your verified personalised itinerary is ready.'}};itinerary();}}));}
  clearVisuals=()=>{cleanups.forEach(fn=>fn());clearVisuals=()=>{};};
  $('#hidePlan').onclick=()=>{cards.className='';panel('<button class="cta" id="cta">Show my itinerary</button>','bare');$('#cta').onclick=()=>{ui.classList.remove('show');cards.className='workspace show';};};
  $('#print').onclick=()=>{if(plan.preview?.locked)return;if(!openItineraryPdf({title:profile.destination,destination:profile.destination,subtitle:`${B.duration(profile)} days / ${B.duration(profile)-1} nights · Private holiday`,mode:'private',days:plan.itinerary,month:monthOf(profile.start),start:profile.start,metadata:[B.labelFor('travellers',profile),B.labelFor('budget',profile),B.labelFor('dates',profile)],sections:[{label:'Requested trip preferences (not confirmed services)',items:B.steps.filter(s=>B.stepValid(s.key,profile)&&!profile.suggested_fields?.includes(s.key)).map(s=>`${s.key.replaceAll('_',' ')}: ${B.labelFor(s.key,profile)}`)},{label:'Requested inclusions',items:profile.inclusions||[]},...wishlistSections(activeWishlist(profile,wishes))]},access))alert('Allow popups to open the PDF brochure.');};$('#again').onclick=restart;$('#editPlan').onclick=()=>goto(8);
}
let flightRequest=null;
function requestPlan(){return api('Build my personalised day-by-day itinerary.','plan').then(data=>{if(!validPreview(data,B.duration(profile),route[0]?.city))throw Error('The AI did not return a valid protected itinerary preview.');return {data};}).catch(e=>({error:e===CANCEL?'Journey cancelled.':e.message}));}
/* ---------- control ---------- */
async function journey(from){
  const my=run;
  try{
    for(let i=from;i<=8;i++){ current=i; busy=true; setNav(); await steps[i](); if(my!==run) return; forceScene=-1; clearUI(); }
    current=9; busy=true; setNav(); flightRequest=requestPlan(); await steps[9](); clearUI(); skipping=false;
    await cruise(); if(my!==run)return; clearUI(); skipping=false;
    current=10; setNav(); await landing();
    await revealItinerary();
    busy=false; setNav(); itinerary();
  }catch(e){ if(e!==CANCEL){ console.error(e); fail(e.message); } }
}
async function goto(i){
  clearVisuals();
  run++; const my=run; activeFetch?.abort(); reviewOpen=false; tweens.forEach(w=>w.rej(CANCEL)); tweens=[]; tickers=[]; skipping=false; clearUI(); hideLoader();
  current=i; busy=true; setNav(); E.post.trans=1; view.roll=0;
  try{ await enter[i](); }catch(e){ if(e===CANCEL) return; return fail(e.message); }
  if(my===run) journey(i);
}
function restart(){ localizedQuestions={};capturedIntent=null;earlyAccepted='';earlyAcceptedStatus='';finalReviewKey='';replyLanguage='';profile=B.blankProfile();wishes=emptyWishlist();route=[];plan=null;recap='';refresh();forceScene=-2;E.scene=null;goto(0); }
$('#back').onclick=()=>{if(current>0&&!reviewOpen){const i=Math.min(current-1,8);forceScene=i;goto(i);}};
$('#brief').onclick=()=>{if(!B.missing(profile,B.localToday()).length)goto(8);};
$('#restart').onclick=()=>{if(!resetInFlight)restart();};
$('#skip').onclick=()=>{ if(busy){ skipping=true; E.post.trans=1; } };
$('#full').onclick=()=>{ const d=document; if(d.fullscreenElement) d.exitFullscreen(); else d.documentElement.requestFullscreen?.(); };
$('#graphics').onclick=()=>{if(graphicsPending||!E.lightweight)stopGraphics();else startGraphics(false);};
$('#skipGraphics').onclick=()=>stopGraphics();
$('#quality').onclick=e=>{const modes=['Auto','Fast','High'];const next=modes[(modes.indexOf(E.quality)+1)%modes.length];E.setQuality(next);e.currentTarget.textContent='Graphics: '+next;};
$('#paceSpeed').onclick=e=>{motionSpeed=motionSpeed===2?1:2;e.currentTarget.textContent=motionSpeed===2?'Motion: Fast':'Motion: Cinema';};
$('#sound').onclick=e=>{ const on=A.toggle(); e.currentTarget.classList.toggle('on',on); e.currentTarget.setAttribute('aria-pressed',on); if(on) A.ambience(E.scene); };
addEventListener('keydown',e=>{ if(e.target.matches('input,select,textarea,button')) return; if(e.key==='f') $('#full').click(); if(e.key==='s') $('#skip').click(); if(e.key==='m') $('#sound').click(); if(e.key==='Backspace') $('#back').click(); });

/* First paint and trip form never wait for GPU shader compilation. */
async function boot(){
 setNav();canvas.style.visibility='hidden';$('#quality').disabled=true;hideLoader();
 graphicsStatus('3D preparing · you can start planning now.');
 requestAnimationFrame(frame);
 // goto(0) uses the lightweight scene state until the real renderer is ready.
 goto(0);
 // Give the initial form two paint opportunities. Only auto-start on drivers
 // supporting parallel compilation; no eager compilation of later scenes.
 requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(()=>startGraphics(true),250)));
}
window.MIO={current:()=>current,busy:()=>busy,performance:()=>({...E.stats(),motionSpeed,graphicsPending,tabHidden:document.hidden})};
boot();
})();
