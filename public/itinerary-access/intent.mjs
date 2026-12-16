import {normalizeContactPhone,validateContact} from './contact-validation.mjs';
/**
 * @param {{code:string,itineraryId?:string,group?:any,contact:any}} options
 * @param {typeof fetch} fetcher
 */
export async function intentRequest(options,fetcher=fetch){
 const r=await fetcher('/api/intent-enquiries',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','x-mio-dev-code':options.code},body:JSON.stringify({action:'capture',itinerary_id:options.itineraryId,group:options.itineraryId?undefined:options.group,contact:options.contact})});
 const j=await r.json();
 if(!r.ok||j.status!=='captured'||typeof j.itinerary_id!=='string')throw Error(j.error||'Unable to save your enquiry.');
 return j;
}
/** @param {HTMLElement} host @param {{code:string,itineraryId?:string,group?:any,contactDraft?:{current:{name:string,country:string,other:string,phone:string,email:string,location:string}|null},onCaptured:(result:{itinerary_id:string,phone:string})=>void}} options */
export function mountIntent(host,options){
 let alive=true,busy=false,completed=false;
 host.innerHTML=`<form data-form style="display:grid;gap:12px;text-align:left;max-width:560px;margin:0 auto">
 <p style="margin:0">Enter your contact details to view your itinerary. Name and mobile number are required.</p>
 <label style="display:grid;gap:5px">Full name *<input data-name required minlength="2" maxlength="120" autocomplete="name" placeholder="Enter your full name" style="width:100%;box-sizing:border-box"></label>
 <div style="display:grid;grid-template-columns:minmax(105px,0.75fr) minmax(0,2fr);gap:8px">
 <label style="display:grid;gap:5px">Country code *<select data-country required aria-label="Country calling code" style="width:100%;box-sizing:border-box">
 <option value="+91">India +91</option><option value="+1">US / Canada +1</option><option value="+44">UK +44</option><option value="+971">UAE +971</option><option value="+65">Singapore +65</option><option value="+60">Malaysia +60</option><option value="+61">Australia +61</option><option value="+64">New Zealand +64</option><option value="+94">Sri Lanka +94</option><option value="+966">Saudi Arabia +966</option><option value="+974">Qatar +974</option><option value="other">Other code</option>
 </select></label>
 <label style="display:grid;gap:5px">Mobile / WhatsApp number *<input data-phone required type="tel" inputmode="tel" maxlength="24" autocomplete="tel-national" placeholder="Enter mobile number" style="width:100%;box-sizing:border-box"></label></div>
 <label data-other-wrap hidden style="display:none;gap:5px">Other country calling code *<input data-other type="tel" inputmode="tel" maxlength="4" placeholder="+33" autocomplete="tel-country-code" disabled style="width:100%"></label>
 <label style="display:grid;gap:5px">Email (optional)<input data-email type="email" maxlength="254" autocomplete="email" placeholder="Enter email address" style="width:100%"></label>
 <label style="display:grid;gap:5px">City (optional)<input data-location maxlength="120" autocomplete="address-level2" placeholder="Enter your city" style="width:100%"></label>
 <label style="display:flex;align-items:start;gap:8px"><input data-contact required type="checkbox" style="width:auto;min-width:16px"> I agree that YouGoTrip may store my contact and trip details in its CRM and contact me about this travel enquiry. *</label>
 <label style="display:flex;align-items:start;gap:8px"><input data-marketing type="checkbox" style="width:auto;min-width:16px"> I agree to receive WhatsApp offers and updates from YouGoTrip (optional).</label>
 <button type="submit" class="cta" data-submit disabled style="width:100%;padding:14px;opacity:.5;cursor:not-allowed">View Itinerary →</button><p data-status role="status" aria-live="polite" style="margin:0">Enter your name and mobile number, and agree to enquiry processing.</p>
 <small>WhatsApp verification is separate and is required only to unlock the full itinerary and PDF.</small></form>`;
 const q=s=>host.querySelector(s),form=q('[data-form]'),submit=q('[data-submit]'),status=q('[data-status]'),country=q('[data-country]'),other=q('[data-other]'),otherWrap=q('[data-other-wrap]');
 // Contact fields are kept only in the parent trip's in-memory draft.
 // Consent is deliberately not copied to a different itinerary.
 const draft=options.contactDraft?.current;
 if(draft){
  q('[data-name]').value=draft.name;
  country.value=draft.country;
  other.value=draft.other;
  q('[data-phone]').value=draft.phone;
  q('[data-email]').value=draft.email;
  q('[data-location]').value=draft.location;
 }
 function remember(){
  if(!alive||!options.contactDraft)return;
  options.contactDraft.current={name:q('[data-name]').value,country:country.value,other:other.value,phone:q('[data-phone]').value,email:q('[data-email]').value,location:q('[data-location]').value};
 }
 function details(){
  const code=country.value==='other'?other.value:country.value;
  return {name:q('[data-name]').value.trim(),phone:normalizeContactPhone(code,q('[data-phone]').value),email:q('[data-email]').value.trim(),location:q('[data-location]').value.trim(),contact_consent:q('[data-contact]').checked,marketing_consent:q('[data-marketing]').checked};
 }
 function refresh(){
  const custom=country.value==='other';
  otherWrap.hidden=!custom;otherWrap.style.display=custom?'grid':'none';other.disabled=!custom;other.required=custom;
  const result=validateContact(details());
  const ready=!busy&&!completed&&!result.error&&form.checkValidity();
  submit.disabled=!ready;submit.style.opacity=ready?'1':'.5';submit.style.cursor=ready?'pointer':'not-allowed';
  if(!busy&&!completed)status.textContent=result.error||'Your details are ready. View your itinerary to continue.';
  return result;
 }
 function update(){remember();refresh();}
 form.addEventListener('input',update);
 form.addEventListener('change',update);
 refresh();
 form.onsubmit=async e=>{
  e.preventDefault();if(!alive||busy||completed)return;
  const result=refresh();if(result.error||!form.reportValidity())return;
  remember();
  const contact=result.contact;
  busy=true;refresh();status.textContent='Saving your enquiry…';
  try{const result=await intentRequest({...options,contact});if(alive){completed=true;status.textContent='Enquiry saved.';options.onCaptured({itinerary_id:result.itinerary_id,phone:contact.phone});}}
  catch(e){if(alive){busy=false;refresh();status.textContent=e.message||'Please try again.';}}
  finally{busy=false;if(alive&&completed)refresh();}
 };
 return ()=>{alive=false;host.replaceChildren();};
}
