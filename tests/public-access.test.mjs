import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {publicReady,makePublicSession,readPublicSession,admitPublic,PUBLIC_COOKIE} from '../lib/public-access.mjs';
import {authorizePlanner} from '../lib/pilot-access.mjs';
const origin='https://mio.example.com',pilot='a1'.repeat(32),admin='b2'.repeat(32);
const env={NODE_ENV:'production',MIO_PRODUCTION_PILOT_ENABLED:'true',MIO_PUBLIC_ACCESS_ENABLED:'true',MIO_PUBLIC_ORIGIN:origin,MIO_PILOT_ACCESS_CODE:pilot,MIO_ENQUIRY_ADMIN_CODE:admin,MIO_PUBLIC_SESSION_SECRET:'c3'.repeat(32),MIO_TURNSTILE_SITE_KEY:'example-site',MIO_TURNSTILE_SECRET_KEY:'example-secret'};
const request=(token='',other={})=>new Request(origin+'/api/chat',{method:'POST',headers:{origin,...(token?{cookie:`${PUBLIC_COOKIE}=${token}`} :{}),...other}});
const never=()=>assert.fail('unexpected call');
const good=async()=>new Response(JSON.stringify({success:true,hostname:'mio.example.com',action:'mio_entry'}));
test('public mode fails closed on incomplete or reused secrets',async()=>{
 for(const patch of [{MIO_PUBLIC_SESSION_SECRET:pilot},{MIO_PUBLIC_SESSION_SECRET:'short'},{MIO_TURNSTILE_SECRET_KEY:''},{MIO_TURNSTILE_SITE_KEY:'YOUR_KEY'}]){
 const e={...env,...patch};assert.equal(publicReady(e),false);assert.equal((await authorizePlanner(request(),'chat',never,e)).status,503);
 }
});
test('signed cookie rejects tamper, expiry, duplicates and secret rotation',()=>{
 const now=Date.now(),s=makePublicSession(env,now);
 assert.equal(readPublicSession(request(s.token),env,now).id,s.id);
 assert.equal(readPublicSession(request(s.token.replace(/^./,s.token[0]==='a'?'b':'a')),env,now),null);
 assert.equal(readPublicSession(request(s.token),env,s.exp*1000),null);
 assert.equal(readPublicSession(request(s.token,{cookie:`${PUBLIC_COOKIE}=${s.token}; ${PUBLIC_COOKIE}=${s.token}`}),env,now),null);
 assert.equal(readPublicSession(request(s.token),{...env,MIO_PUBLIC_SESSION_SECRET:'d4'.repeat(32)},now),null);
});
test('public endpoints deny pilot code without signed cookie and reject cross-origin',async()=>{
 assert.equal((await authorizePlanner(request('',{'x-mio-dev-code':pilot}),'chat',never,env)).status,401);
 const s=makePublicSession(env);
 assert.equal((await authorizePlanner(request(s.token,{origin:'https://evil.example.com'}),'chat',never,env)).status,403);
});
test('valid visitor must reserve session quota and global quota',async()=>{
 const s=makePublicSession(env),calls=[];
 assert.equal(await authorizePlanner(request(s.token),'chat',async(p,o)=>{calls.push([p,JSON.parse(o.body)]);return true;},env),null);
 assert.deepEqual(calls,[['rpc/mio_take_public_quota',{p_id:s.id,p_scope:'chat'}],['rpc/mio_take_pilot_quota',{p_scope:'chat'}]]);
 assert.equal((await authorizePlanner(request(s.token),'chat',async()=>false,env)).status,429);
 assert.equal((await authorizePlanner(request(s.token),'chat',async()=>{throw Error('db');},env)).status,503);
 assert.equal((await authorizePlanner(request(s.token),'chat',async(p)=>p.includes('public'),env)).status,429);
});
test('public cookie does not grant admin access and admin still uses separate code',async()=>{
 const s=makePublicSession(env);
 assert.equal((await authorizePlanner(request(s.token),'admin',never,env)).status,401);
 assert.equal(await authorizePlanner(request(s.token,{'x-mio-enquiry-code':admin}),'admin',async(p)=>p==='rpc/mio_take_pilot_quota',env),null);
});
test('admission requires success, hostname and action before atomic claim',async()=>{
 for(const v of [{success:false},{success:true,hostname:'evil.example.com',action:'mio_entry'},{success:true,hostname:'mio.example.com',action:'other'}]){
 let calls=0;const r=await admitPublic(request(),'test-token',async()=>{calls++;return true;},env,async()=>new Response(JSON.stringify(v)));
 assert.equal(r.status,403);assert.equal(calls,1);
 }
});
test('admission blocks replay, malformed and exhausted requests',async()=>{
 assert.equal((await admitPublic(request(),'a'.repeat(2049),never,env,never)).status,400);
 assert.equal((await admitPublic(request(),'valid',async()=>false,env,never)).status,429);
 assert.equal((await admitPublic(request(),'valid',async(p)=>p==='rpc/mio_take_pilot_quota',env,good)).status,409);
});
test('successful challenge reserves quota, uses server verification then claims hashed token',async()=>{
 const calls=[];const r=await admitPublic(request(),'example-token',async(p,o)=>{calls.push([p,JSON.parse(o.body)]);return true;},env,async(url,opts)=>{assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');assert.equal(JSON.parse(opts.body).secret,env.MIO_TURNSTILE_SECRET_KEY);return good();});
 assert.ok(r.session);assert.equal(calls[0][1].p_scope,'admission');assert.match(calls[1][1].p_challenge,/^[a-f0-9]{64}$/);assert.equal(calls[1][1].p_id,r.session.id);
});
test('migration keeps global limits, uses row lock and unique replay key and service role grants',()=>{
 const s=readFileSync('supabase/020_mio_public_access.sql','utf8');
 assert.match(s,/challenge_hash text unique/);assert.match(s,/for update;/);assert.match(s,/on conflict do nothing/);assert.match(s,/enable row level security/);assert.match(s,/grant execute on function public\.mio_take_public_quota\(text,text\) to service_role/);
});
test('entry cookie is host-only secure and public configuration excludes private keys',()=>{
 const s=readFileSync('app/api/public-entry/route.ts','utf8');assert.match(s,/httpOnly:true,secure:true,sameSite:'strict',path:'\/'/);assert.match(s,/req\.headers\.get\('origin'\)!==pilotOrigin/);assert.ok(!s.includes('MIO_TURNSTILE_SECRET_KEY'));
});
