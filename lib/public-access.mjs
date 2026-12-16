import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
const hex64=/^[a-f0-9]{64}$/i;
export const PUBLIC_COOKIE='__Host-mio_public';
export const PUBLIC_ACTION='mio_entry';
export const PUBLIC_TTL=8*60*60;
export const publicEnabled=(env=process.env)=>env.MIO_PUBLIC_ACCESS_ENABLED==='true';
export function publicReady(env=process.env){
 const key=env.MIO_PUBLIC_SESSION_SECRET;
 const site=env.MIO_TURNSTILE_SITE_KEY, secret=env.MIO_TURNSTILE_SECRET_KEY;
 const privateKeys=[env.MIO_PILOT_ACCESS_CODE,env.MIO_DEV_ACCESS_CODE,env.MIO_ENQUIRY_ADMIN_CODE,env.MIO_TRAINING_ACCESS_CODE,env.MIO_OTP_SECRET,env.OPENAI_API_KEY,env.SUPABASE_SERVICE_ROLE_KEY,env.MIO_WHATCHIMP_API_KEY,env.MIO_BITRIX_WEBHOOK,env.MIO_WHATSAPP_TOKEN];
 return site!==secret&&site!==key&&secret!==key&&!privateKeys.includes(site)&&!privateKeys.includes(secret)&& publicEnabled(env)&&hex64.test(key||'')&&
 ![env.MIO_PILOT_ACCESS_CODE,env.MIO_DEV_ACCESS_CODE,env.MIO_ENQUIRY_ADMIN_CODE,env.MIO_TRAINING_ACCESS_CODE,env.MIO_OTP_SECRET,env.MIO_TURNSTILE_SECRET_KEY].includes(key)&&
 !!env.MIO_TURNSTILE_SITE_KEY?.trim()&&!!env.MIO_TURNSTILE_SECRET_KEY?.trim()&&
 ![env.MIO_TURNSTILE_SITE_KEY,env.MIO_TURNSTILE_SECRET_KEY].some(x=>/^(YOUR_|REPLACE_|CHANGE_ME)/i.test(x||''));
}
const hmac=(s,key)=>createHmac('sha256',key).update(s).digest('hex');
export function makePublicSession(env=process.env,now=Date.now()){
 const id=randomBytes(32).toString('hex'), exp=Math.floor(now/1000)+PUBLIC_TTL;
 const payload=`${id}.${exp}`;
 return {id,exp,token:`${payload}.${hmac(payload,env.MIO_PUBLIC_SESSION_SECRET)}`};
}
export function readPublicSession(req,env=process.env,now=Date.now()){
 if(!publicReady(env))return null;
 const values=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(PUBLIC_COOKIE+'='));
 if(values.length!==1)return null;
 const token=values[0].slice(PUBLIC_COOKIE.length+1);
 const match=token.match(/^([a-f0-9]{64})\.(\d{10})\.([a-f0-9]{64})$/);
 if(!match)return null;
 const [,id,expiry,sig]=match,exp=Number(expiry),n=Math.floor(now/1000);
 if(exp<=n||exp>n+PUBLIC_TTL)return null;
 if(!timingSafeEqual(Buffer.from(sig,'hex'),Buffer.from(hmac(`${id}.${expiry}`,env.MIO_PUBLIC_SESSION_SECRET),'hex')))return null;
 return {id,exp};
}
export async function admitPublic(req,token,db,env=process.env,fetcher=fetch){
 if(!publicReady(env))return {status:503,error:'Public entry is unavailable.'};
 if(typeof token!=='string'||!token.length||token.length>2048)return {status:400,error:'Complete the security check.'};
 try{
  const allowed=await db('rpc/mio_take_pilot_quota',{method:'POST',body:JSON.stringify({p_scope:'admission'})},5000);
  if(allowed!==true)return {status:allowed===false?429:503,error:'Entry temporarily limited. Please try later.'};
  const res=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({secret:env.MIO_TURNSTILE_SECRET_KEY,response:token}),signal:AbortSignal.timeout(8000)
  });
  if(!res.ok)return {status:503,error:'Security verification unavailable.'};
  const v=await res.json();
  if(v.success!==true||v.hostname!==new URL(env.MIO_PUBLIC_ORIGIN).hostname||v.action!==PUBLIC_ACTION)return {status:403,error:'Security check failed. Please try again.'};
  const session=makePublicSession(env);
  const claimed=await db('rpc/mio_claim_public_entry',{method:'POST',body:JSON.stringify({p_id:session.id,p_challenge:createHash('sha256').update(token).digest('hex'),p_exp:session.exp})},5000);
  if(claimed!==true)return {status:claimed===false?409:503,error:'Security check already used or unavailable. Please retry.'};
  return {session};
 }catch{return {status:503,error:'Security verification unavailable. Please retry.'};}
}
export async function reservePublicScope(req,scope,db,env=process.env){
 const session=readPublicSession(req,env);
 if(!session)return {status:401,error:'Visitor session expired or missing. Reload and complete the security check.'};
 try{
  const ok=await db('rpc/mio_take_public_quota',{method:'POST',body:JSON.stringify({p_id:session.id,p_scope:scope})},5000);
  if(ok!==true)return {status:ok===false?429:503,error:'Visitor request limit reached or session unavailable.'};
  return null;
 }catch{return {status:503,error:'Visitor safety controls unavailable.'};}
}
