import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {authorizePlanner} from '../lib/pilot-access.mjs';
import {LOCAL_CUSTOMER_MARKER,localCustomerEnabled,localCustomerOrigin} from '../lib/local-customer-access.mjs';
import {makePublicSession,PUBLIC_COOKIE} from '../lib/public-access.mjs';
const local='http://127.0.0.1:3000';
const env={NODE_ENV:'development',MIO_LOCAL_CUSTOMER_MODE:'true',MIO_DEV_ACCESS_CODE:'restricted-code',MIO_ENQUIRY_ADMIN_CODE:'b2'.repeat(32)};
const prodOrigin='https://mio.example.com';
const prod={...env,NODE_ENV:'production',MIO_PRODUCTION_PILOT_ENABLED:'true',MIO_PUBLIC_ACCESS_ENABLED:'true',MIO_PUBLIC_ORIGIN:prodOrigin,MIO_PILOT_ACCESS_CODE:'a1'.repeat(32),MIO_PUBLIC_SESSION_SECRET:'c3'.repeat(32),MIO_TURNSTILE_SITE_KEY:'example-site',MIO_TURNSTILE_SECRET_KEY:'example-secret'};
const req=(url=local,headers={})=>new Request(url+'/api/chat',{method:'POST',headers:{origin:url,'x-mio-dev-code':LOCAL_CUSTOMER_MARKER,...headers}});
const never=()=>assert.fail('unexpected quota call');
test('opt-in loopback preview serves all customer scopes without a manual code',async()=>{
 assert.equal(localCustomerEnabled(env),true);
 for(const scope of ['chat','reset','catalogue','intent','otp','image','image-cache','sightseeing']){
  assert.equal(await authorizePlanner(req(),scope,never,env),null);
 }
});
test('loopback preview requires the canonical loopback host, matching origin and readiness marker',async()=>{
 for(const r of [req('http://192.168.1.12:3000'),req(local,{host:'example.com:3000'}),req(local,{host:'127.0.0.1:3001'}),req(local,{origin:'https://other.example.com'}),req(local,{origin:''}),req(local,{host:'127.0.0.1:3000/path'})]){
  assert.equal((await authorizePlanner(r,'chat',never,env)).status,403);
 }
 assert.equal((await authorizePlanner(req(local,{'x-mio-dev-code':''}),'chat',never,env)).status,401);
 assert.equal(localCustomerOrigin(req('http://localhost:3000',{host:'127.0.0.1:3000',origin:local}),env),local);
});
test('normal development remains restricted if the local customer launcher is not in use',async()=>{
 const e={...env,MIO_LOCAL_CUSTOMER_MODE:'false'};
 assert.equal(localCustomerEnabled(e),false);
 assert.equal((await authorizePlanner(req(),'chat',never,e)).status,401);
 assert.equal(await authorizePlanner(req(local,{'x-mio-dev-code':env.MIO_DEV_ACCESS_CODE}),'chat',never,e),null);
});
test('local mode never authorizes admin access',async()=>{
 assert.equal((await authorizePlanner(req(local,{'x-mio-enquiry-code':LOCAL_CUSTOMER_MARKER}),'admin',never,env)).status,401);
 assert.equal(await authorizePlanner(req(local,{'x-mio-enquiry-code':env.MIO_ENQUIRY_ADMIN_CODE}),'admin',never,env),null);
});
test('production cannot use the dev readiness marker, must have a valid visitor cookie and quotas',async()=>{
 assert.equal(localCustomerEnabled(prod),false);
 assert.equal((await authorizePlanner(req(prodOrigin),'chat',never,prod)).status,401);
 assert.equal((await authorizePlanner(req(prodOrigin),'chat',never,{...prod,MIO_PUBLIC_ACCESS_ENABLED:'false'})).status,401);
 const token=makePublicSession(prod).token,calls=[];
 assert.equal(await authorizePlanner(req(prodOrigin,{cookie:PUBLIC_COOKIE+'='+token}),'chat',async(path)=>{calls.push(path);return true;},prod),null);
 assert.deepEqual(calls,['rpc/mio_take_public_quota','rpc/mio_take_pilot_quota']);
});
test('customer UI activates automatically locally; group drawer no longer asks for a second code',()=>{
 const source=name=>readFileSync(name,'utf8');
 const ui=source('app/components/PublicEntry.tsx');
 assert.match(ui,/c\.mode==='local'\)\{onCode\('local-visitor'\)/);
 assert.match(ui,/config\.mode==='local'\)return null/);
 assert.doesNotMatch(source('app/page.tsx'),/Planner access code/);
 assert.doesNotMatch(source('app/components/GroupCatalogue.tsx'),/development access code/i);
 assert.match(source('app/api/public-entry/route.ts'),/localCustomerOrigin\(req\)\?reply\(\{mode:'local'\}\)/);
 assert.match(source('scripts/mio-dev-customer.mjs'),/'--hostname','127\.0\.0\.1'/);
});
