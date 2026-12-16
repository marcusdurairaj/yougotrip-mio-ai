'use client';
import {useRef,useState} from 'react';
export default function CallbackPanel({code,itineraryId}:{code:string;itineraryId:string}){
 const [state,setState]=useState<'idle'|'sending'|'requested'|'error'>('idle');
 const busy=useRef(false);
 async function request(){
  if(busy.current||state==='requested')return;
  busy.current=true;setState('sending');
  try{
   const r=await fetch('/api/intent-enquiries',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','x-mio-dev-code':code},body:JSON.stringify({action:'callback',itinerary_id:itineraryId,confirm:true})});
   const j=await r.json();
   if(!r.ok||j.status!=='requested')throw Error('request failed');
   setState('requested');
  }catch{setState('error');}finally{busy.current=false;}
 }
 return <aside className="mio-callback-card" aria-label="Travel consultant assistance">
  <div className="mio-callback-symbol" aria-hidden="true">✦</div>
  <div className="mio-callback-copy"><small>THE HUMAN TOUCH · YOUGOTRIP</small><h3>Want to talk through your trip?</h3><p>Request a call from a travel consultant using the number you provided. No need to enter your details again.</p><p className="mio-callback-note">This is a request for assistance with this enquiry, not marketing consent or a confirmed appointment.</p></div>
  <div className="mio-callback-action"><button type="button" disabled={state==='sending'||state==='requested'} onClick={request}>{state==='sending'?'Sending request…':state==='requested'?'✓ Request received':state==='error'?'Retry callback request':'Request a callback →'}</button><span role="status" aria-live="polite">{state==='requested'?'Your request has been recorded.':state==='error'?'Could not confirm the request. Please retry.':''}</span></div>
 </aside>;
}
