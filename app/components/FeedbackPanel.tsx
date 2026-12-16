'use client';
import {useEffect,useRef,useState} from 'react';
const topics=[['','Choose a topic (optional)'],['itinerary','Itinerary quality'],['experiences','Experiences and activities'],['budget','Budget guidance'],['ease','Ease of planning'],['other','Other']];
const labels=['Very poor','Poor','Okay','Good','Excellent'];
export default function FeedbackPanel({code,itineraryId,verified,onCustomize}:{code:string;itineraryId:string;verified:boolean;onCustomize?:(tab:'profile'|'route'|'experiences')=>void}){
 const [rating,setRating]=useState(0),[topic,setTopic]=useState(''),[note,setNote]=useState('');
 const [state,setState]=useState<'idle'|'sending'|'submitted'|'error'>('idle');
 const busy=useRef(false);
 useEffect(()=>{
  const controller=new AbortController();let live=true;
  fetch('/api/intent-enquiries',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','x-mio-dev-code':code},body:JSON.stringify({action:'feedback-status',itinerary_id:itineraryId}),signal:controller.signal})
   .then(async r=>{if(r.ok&&(await r.json()).status==='submitted'&&live)setState('submitted');}).catch(()=>{});
  return()=>{live=false;controller.abort();};
 },[code,itineraryId]);
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy.current||state==='submitted'||rating<1||rating>5)return;
  busy.current=true;setState('sending');
  try{
   const r=await fetch('/api/intent-enquiries',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','x-mio-dev-code':code},body:JSON.stringify({action:'feedback',itinerary_id:itineraryId,feedback:{rating,topic,note}})});
   const j=await r.json();if(!r.ok||j.status!=='submitted')throw Error('Unable to save feedback');
   setState('submitted');
  }catch{setState('error');}finally{busy.current=false;}
 }
 return <section className="mio-feedback-card" aria-label="Trip feedback and customisation">
  <div className="mio-feedback-heading"><small>MAKE IT YOURS · YOUGOTRIP</small><h3>{onCustomize?'Your journey, your way.':'Tell us about your planning experience.'}</h3><p>{onCustomize?'Refine your private trip using the options below. Your current plan stays available until you change its inputs.':'Published group programmes are fixed. Contact a consultant for assistance or choose a private trip to customise the route.'}</p></div>
  {onCustomize&&<div className="mio-feedback-actions"><button type="button" onClick={()=>onCustomize('profile')}>▤ &nbsp; Edit preferences</button><button type="button" onClick={()=>onCustomize('route')}>⌖ &nbsp; Refine city route</button><button type="button" onClick={()=>onCustomize('experiences')}>✧ &nbsp; Change experiences</button></div>}
  {onCustomize&&<p className="mio-feedback-note">Changes may require regenerating your itinerary and confirming a revised enquiry. Previously verified access applies only to its original itinerary.</p>}
  <div className="mio-feedback-divider"/>
  {state==='submitted'?<div className="mio-feedback-thanks" role="status">✓ Thank you. Your feedback has been recorded for this itinerary.</div>:<form onSubmit={submit}>
   <fieldset disabled={state==='sending'}><legend>How was your {verified?'itinerary':'planning'} experience?</legend>
   <div className="mio-rating-options">{labels.map((label,i)=><label key={label} className={rating===i+1?'mio-rating-selected':''}><input type="radio" name={'mio-rating-'+itineraryId} value={i+1} checked={rating===i+1} onChange={()=>setRating(i+1)} required/><span aria-hidden="true">★</span><strong>{i+1}</strong><small>{label}</small></label>)}</div>
   <div className="mio-feedback-fields"><label>Feedback topic<select value={topic} onChange={e=>setTopic(e.target.value)}>{topics.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
   <label>Anything we could improve? (optional)<textarea maxLength={600} rows={3} value={note} onChange={e=>setNote(e.target.value)} placeholder="Tell us what could be better. Please do not include personal or payment information."/><small>{note.length}/600</small></label></div>
   <button className="mio-feedback-submit" type="submit" disabled={!rating||state==='sending'}>{state==='sending'?'Saving feedback…':'Send feedback →'}</button></fieldset>
   <p className="mio-feedback-note">Optional feedback is saved for internal improvement. It does not change your itinerary, request a callback or affect access.</p>
   <p role="status" aria-live="polite">{state==='error'?'Unable to confirm feedback. Please try again.':''}</p>
  </form>}
 </section>;
}
