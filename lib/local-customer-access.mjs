// Non-secret UI readiness marker. Security here is the loopback-only
// development process + exact same-origin request; never use it in production.
export const LOCAL_CUSTOMER_MARKER='local-visitor';
export const localCustomerEnabled=(env=process.env)=>
 env.NODE_ENV==='development'&&env.MIO_LOCAL_CUSTOMER_MODE==='true';
const loopback=hostname=>['localhost','127.0.0.1','[::1]'].includes(hostname);
export function localCustomerOrigin(req,env=process.env){
 if(!localCustomerEnabled(env))return null;
 try{
  const url=new URL(req.url);
  if(!['http:','https:'].includes(url.protocol)||!loopback(url.hostname)||url.username||url.password)return null;
  const raw=req.headers.get('host')||url.host;
  // Next can canonicalize a loopback host in req.url, so use the actual
  // Host header when present, but require a valid loopback host and port.
  const actual=new URL(url.protocol+'//'+raw);
  if(actual.host!==raw||actual.pathname!=='/'||actual.search||actual.hash||actual.username||actual.password||
   !loopback(actual.hostname)||actual.port!==url.port)return null;
  return actual.origin;
 }catch{return null;}
}
