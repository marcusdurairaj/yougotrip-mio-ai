import {publicEnabled,publicReady,reservePublicScope} from './public-access.mjs';
import {localCustomerEnabled,localCustomerOrigin,LOCAL_CUSTOMER_MARKER} from './local-customer-access.mjs';
import {createHash,timingSafeEqual} from 'node:crypto';
const digest=v=>createHash('sha256').update(v).digest();
const eq=(a,b)=>typeof a==='string'&&typeof b==='string'&&timingSafeEqual(digest(a),digest(b));
const denied=(status,error)=>({status,error});
const scopes=new Set(['chat','reset','catalogue','intent','otp','image','image-cache','sightseeing','admin']);
export function pilotOrigin(env=process.env){
 const raw=env.MIO_PUBLIC_ORIGIN;
 try{const u=new URL(raw);return u.protocol==='https:'&&u.origin===raw&&u.hostname!=='localhost'?u.origin:null;}catch{return null;}
}
export function pilotReady(env=process.env){
 const code=env.MIO_PILOT_ACCESS_CODE;
 return env.MIO_PRODUCTION_PILOT_ENABLED==='true'&&!!pilotOrigin(env)&&/^[a-f0-9]{64}$/i.test(code||'')&&
 ![env.MIO_DEV_ACCESS_CODE,env.MIO_ENQUIRY_ADMIN_CODE,env.MIO_TRAINING_ACCESS_CODE,env.MIO_OTP_SECRET].some(x=>eq(code,x));
}
/** @param {Request} req @param {string} scope @param {Function} db @param {Record<string,string|undefined>} [env] @param {boolean} [strictDevOrigin] */
export async function authorizePlanner(req,scope,db,env=process.env,strictDevOrigin=false){
 if(!scopes.has(scope))return denied(404,'Unavailable.');
 const prod=env.NODE_ENV==='production';
 if(!prod&&env.NODE_ENV!=='development')return denied(404,'Unavailable.');
 if(prod&&(!pilotReady(env)||(publicEnabled(env)&&!publicReady(env))))return denied(503,'The planner is not open for production access.');
 const origin=req.headers.get('origin');
 // The dedicated launcher binds to loopback. This intentionally code-free
 // local mode can never authorize a production or staff/admin request.
 if(scope!=='admin'&&localCustomerEnabled(env)){
  const local=localCustomerOrigin(req,env);
  if(!local||origin!==local)return denied(403,'Local planning requires a same-origin loopback request.');
  if(req.headers.get('x-mio-dev-code')!==LOCAL_CUSTOMER_MARKER)return denied(401,'Local planning session unavailable. Reload Mio.');
  return null;
 }
 const expected=prod?pilotOrigin(env):new URL(req.url).origin;
 if((prod||strictDevOrigin||origin)&&origin!==expected)return denied(403,'Cross-origin request denied.');
 const admin=scope==='admin';
 const secret=admin?env.MIO_ENQUIRY_ADMIN_CODE:prod?env.MIO_PILOT_ACCESS_CODE:env.MIO_DEV_ACCESS_CODE;
 const given=req.headers.get(admin?'x-mio-enquiry-code':'x-mio-dev-code')||'';
 if(prod&&!admin&&publicEnabled(env)){
  const gate=await reservePublicScope(req,scope,db,env);if(gate)return gate;
 }else if(!secret||(admin&&(secret.length<24||[env.MIO_DEV_ACCESS_CODE,env.MIO_PILOT_ACCESS_CODE,env.MIO_TRAINING_ACCESS_CODE,env.MIO_OTP_SECRET,env.MIO_PUBLIC_SESSION_SECRET,env.MIO_TURNSTILE_SECRET_KEY].some(x=>eq(secret,x))))||!eq(given,secret))return denied(401,admin?'Invalid enquiry admin code.':'Invalid planner access code.');
 if(!prod)return null;
 try{
  const allowed=await db('rpc/mio_take_pilot_quota',{method:'POST',body:JSON.stringify({p_scope:scope})},5000);
  if(allowed===false)return denied(429,'The pilot request limit has been reached. Please try later.');
  if(allowed!==true)return denied(503,'Pilot safety controls unavailable.');
  return null;
 }catch{return denied(503,'Pilot safety controls unavailable.');}
}
