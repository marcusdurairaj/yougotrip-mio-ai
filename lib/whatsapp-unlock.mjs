import {createHash,createHmac,randomBytes,randomInt,randomUUID} from 'node:crypto';
export const isId=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
export const validPhone=v=>typeof v==='string'&&/^\+[1-9][0-9]{7,14}$/.test(v);
export const validOtp=v=>typeof v==='string'&&/^\d{6}$/.test(v);
export const sessionHash=v=>createHash('sha256').update(v).digest('hex');
export const newOtp=()=>String(randomInt(0,1000000)).padStart(6,'0');
export function otpMac(secret,challenge,plan,session,otp){if(typeof secret!=='string'||! /^[a-f0-9]{64}$/i.test(secret))throw Error('Configure a random 32-byte hex OTP secret');return createHmac('sha256',Buffer.from(secret,'hex')).update(JSON.stringify([challenge,plan,session,otp])).digest('hex');}
export function senderConfig(env=process.env){
 const provider=env.MIO_WHATSAPP_PROVIDER||'meta';
 if(provider==='whatchimp'){
  const {MIO_WHATCHIMP_API_KEY:token,MIO_WHATCHIMP_PHONE_ID:phoneId,MIO_WHATSAPP_TEMPLATE:template,MIO_WHATSAPP_LANGUAGE:language,MIO_OTP_SECRET:secret}=env;
  const invalid=[];
  if(!/^wc_live_[A-Za-z0-9_-]+$/.test(token||''))invalid.push('MIO_WHATCHIMP_API_KEY');
  if(!/^ch_[A-Za-z0-9_-]+$/.test(phoneId||''))invalid.push('MIO_WHATCHIMP_PHONE_ID');
  if(!/^[a-z0-9_]+$/.test(template||''))invalid.push('MIO_WHATSAPP_TEMPLATE');
  if(!/^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(language||''))invalid.push('MIO_WHATSAPP_LANGUAGE');
  if(!/^[a-f0-9]{64}$/i.test(secret||''))invalid.push('MIO_OTP_SECRET');
  if(invalid.length){console.warn('[Mio OTP] Invalid or missing configuration: '+invalid.join(', '));throw Error('WhatChimp authentication configuration incomplete');}
  return {provider,version:undefined,phoneId,token,template,language,secret};
 }
 if(provider!=='meta')throw Error('Unsupported WhatsApp provider');
 const {MIO_WHATSAPP_GRAPH_VERSION:version,MIO_WHATSAPP_PHONE_ID:phoneId,MIO_WHATSAPP_TOKEN:token,MIO_WHATSAPP_TEMPLATE:template,MIO_WHATSAPP_LANGUAGE:language,MIO_OTP_SECRET:secret}=env;
 if(!/^v\d+\.\d+$/.test(version||'')||!/^\d+$/.test(phoneId||'')||!token||! /^(?!.*\s)[a-z0-9_]+$/.test(template||'')||! /^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(language||'')||! /^[a-f0-9]{64}$/i.test(secret||''))throw Error('WhatsApp authentication configuration incomplete');
 return {provider,version,phoneId,token,template,language,secret};
}
export function authenticationMessage(phone,otp,config){if(!validPhone(phone)||!validOtp(otp))throw Error('Invalid authentication message');return {messaging_product:'whatsapp',recipient_type:'individual',to:phone.slice(1),type:'template',template:{name:config.template,language:{code:config.language},components:[{type:'body',parameters:[{type:'text',text:otp}]},{type:'button',sub_type:'url',index:'0',parameters:[{type:'text',text:otp}]}]}};}
export async function sendWhatChimpOtp(phone,otp,config,fetcher=fetch){
 if(!validPhone(phone)||!validOtp(otp)||config.provider!=='whatchimp')throw Error('Invalid authentication message');
 const body=JSON.stringify({to:phone,from:config.phoneId,template:{name:config.template,language:config.language,values:{code:otp}}});
 let r;
 try{
  r=await fetcher('https://api.whatchimp.com/v1/messages',{method:'POST',headers:{Authorization:`Bearer ${config.token}`,'Idempotency-Key':randomUUID(),'Content-Type':'application/json'},body,signal:AbortSignal.timeout(15000),cache:'no-store',redirect:'error'});
 }catch{console.warn('[Mio OTP] WhatChimp network or timeout failure');throw Error('WhatsApp send failed');}
 if(!r.ok){console.warn('[Mio OTP] WhatChimp HTTP status:',r.status);throw Error('WhatsApp send failed');}
 let j;try{j=await r.json();}catch{console.warn('[Mio OTP] WhatChimp success response is not JSON');throw Error('WhatsApp acceptance not confirmed');}
 // New endpoint response schema is not yet live-verified. Require an explicit message ID
 // and reject declared errors. Never log response contents (may contain personal data).
 const envelope=j?.data??j?.message??j;
 const status=String(envelope?.status??j?.status??'').toLowerCase();
 const id=envelope?.id??envelope?.message_id??envelope?.messageId??envelope?.wa_message_id??j?.message_id??j?.id;
 if(!j||j.error||j.errors?.length||j.success===false||envelope?.error||envelope?.success===false||['failed','error','rejected','undeliverable','cancelled','canceled','0'].includes(status)||typeof id!=='string'||!id.trim()){
  console.warn('[Mio OTP] WhatChimp returned HTTP success without recognised message acceptance');
  throw Error('WhatsApp acceptance not confirmed');
 }
}
export async function sendWhatsAppOtp(phone,otp,config,fetcher=fetch){if(config.provider==='whatchimp')return sendWhatChimpOtp(phone,otp,config,fetcher);if(config.provider&&config.provider!=='meta')throw Error('Unsupported WhatsApp provider');const r=await fetcher(`https://graph.facebook.com/${config.version}/${config.phoneId}/messages`,{method:'POST',headers:{Authorization:`Bearer ${config.token}`,'Content-Type':'application/json'},body:JSON.stringify(authenticationMessage(phone,otp,config)),signal:AbortSignal.timeout(12000),cache:'no-store'});if(!r.ok)throw Error('WhatsApp send failed');const j=await r.json();if(!j.messages?.[0]?.id)throw Error('WhatsApp acceptance not confirmed');}
export async function findSession(db,token){if(!token||! /^[a-f0-9]{64}$/.test(token))return null;return (await db(`mio_sessions?token_hash=eq.${sessionHash(token)}&select=id&limit=1`))?.[0]||null;}
export async function createSession(db){const token=randomBytes(32).toString('hex');const [session]=await db('mio_sessions',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({token_hash:sessionHash(token)})});return {session,token};}
export async function ownedPlan(db,plan,session){if(!isId(plan)||!isId(session))return null;return (await db(`mio_itinerary_vault?id=eq.${plan}&session_id=eq.${session}&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&select=id,payload&limit=1`))?.[0]||null;}
export async function unlockedPlan(db,plan,session){const v=await ownedPlan(db,plan,session);if(!v)return null;const rows=await db(`mio_verified_enquiries?itinerary_id=eq.${plan}&session_id=eq.${session}&select=itinerary_id&limit=1`);return rows?.length? v.payload.itinerary:null;}
export async function reserveAndSend(db,config,plan,session,phone,send=sendWhatsAppOtp){const id=randomUUID(),otp=newOtp();const status=await db('rpc/mio_reserve_otp',{method:'POST',body:JSON.stringify({p_id:id,p_plan:plan,p_session:session,p_phone:phone,p_mac:otpMac(config.secret,id,plan,session,otp)})});if(status!=='reserved')return {status};try{await send(phone,otp,config);await db(`mio_otp_challenges?id=eq.${id}&status=eq.pending`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({status:'sent'})});return {status:'sent',challenge_id:id};}catch{try{await db(`mio_otp_challenges?id=eq.${id}&status=eq.pending`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({status:'failed'})});}catch{}return {status:'failed'};}}
export async function verifyChallenge(db,secret,plan,session,challenge,otp){return db('rpc/mio_verify_otp',{method:'POST',body:JSON.stringify({p_id:challenge,p_plan:plan,p_session:session,p_mac:otpMac(secret,challenge,plan,session,otp)})});}
