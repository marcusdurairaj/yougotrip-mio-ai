'use client';
import {useEffect,useRef,useState} from 'react';
import Script from 'next/script';
type Config={mode:'code'|'local'|'public'|'closed';siteKey?:string;verified?:boolean};
export default function PublicEntry({code,onCode}:{code:string;onCode:(code:string)=>void}){
 const [config,setConfig]=useState<Config|null>(null),[loaded,setLoaded]=useState(false),[verified,setVerified]=useState(false),[error,setError]=useState('');
 const [attempt,setAttempt]=useState(0);
 const host=useRef<HTMLDivElement>(null);
 useEffect(()=>{let alive=true;fetch('/api/public-entry',{cache:'no-store'}).then(r=>r.json()).then((c:Config)=>{if(!alive)return;setConfig(c);if(c.mode==='local'){onCode('local-visitor');}else if(c.mode==='public'&&c.verified){setVerified(true);onCode('public-visitor');}}).catch(()=>{if(alive){setConfig({mode:'closed'});}});return()=>{alive=false;};},[onCode]);
 useEffect(()=>{
  if(!loaded||config?.mode!=='public'||verified||!host.current||!config.siteKey)return;
  const api=(window as any).turnstile;if(!api){setError('Security check unavailable. Reload to retry.');return;}
  let active=true;let id:string|undefined;let sending=false;
  try{id=api.render(host.current,{sitekey:config.siteKey,action:'mio_entry',callback:async(token:string)=>{
   if(!active||sending)return;sending=true;setError('');
   try{const r=await fetch('/api/public-entry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})});const d=await r.json();if(!r.ok||d.verified!==true)throw Error(d.error||'Security check failed.');if(active){setVerified(true);onCode('public-visitor');}}catch(e){if(active)setError(e instanceof Error?e.message:'Security check failed.');}finally{sending=false;}
  },'error-callback':()=>{if(active)setError('Security check unavailable. Retry below.');},'expired-callback':()=>{if(active&&!sending)setError('Security check expired. Retry below.');}});}catch{setError('Security check unavailable. Retry below.');}
  return()=>{active=false;if(id!==undefined)api.remove(id);};
 },[loaded,config,verified,onCode,attempt]);
 if(!config)return <div className="access"><small>Preparing your travel studio…</small></div>;
 if(config.mode==='local')return null;
 if(config.mode==='code')return <div className="access"><label>Planner access code<input type="password" autoComplete="off" value={code} onChange={e=>onCode(e.target.value)}/></label><small>Access is restricted to invited participants.</small></div>;
 if(config.mode==='closed')return <div className="access"><small role="alert">Mio AI is not open for access yet.</small></div>;
 if(verified)return <div className="access"><small>✓ Secure visitor session active</small></div>;
 return <div className="access mio-public-entry"><Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={()=>setLoaded(true)} onError={()=>setError('Security check could not load. Check your connection and reload.')}/><small>Complete the security check to start planning.</small><div ref={host}/>{error&&<><small role="alert">{error}</small><button type="button" className="secondary" onClick={()=>{setError('');setAttempt(n=>n+1);}}>Retry security check</button></>}</div>;
}
