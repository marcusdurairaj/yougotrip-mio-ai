import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {authorizePlanner,pilotReady,pilotOrigin} from '../lib/pilot-access.mjs';
const code='a1'.repeat(32),admin='b2'.repeat(32),origin='https://pilot.example.com';
const env={NODE_ENV:'production',MIO_PRODUCTION_PILOT_ENABLED:'true',MIO_PUBLIC_ORIGIN:origin,MIO_PILOT_ACCESS_CODE:code,MIO_ENQUIRY_ADMIN_CODE:admin,MIO_DEV_ACCESS_CODE:'dev-only'};
const req=(secret=code,o=origin,header='x-mio-dev-code')=>new Request(origin+'/api/chat',{method:'POST',headers:{...(o?{origin:o}:{}),[header]:secret}});
const never=()=>assert.fail('quota must not be called');
test('production denies access by default, invalid origin config, weak or reused codes',async()=>{
 for(const patch of [{MIO_PRODUCTION_PILOT_ENABLED:'false'},{MIO_PUBLIC_ORIGIN:'http://pilot.example.com'},{MIO_PUBLIC_ORIGIN:origin+'/'},{MIO_PILOT_ACCESS_CODE:'short'},{MIO_PILOT_ACCESS_CODE:admin},{MIO_DEV_ACCESS_CODE:code}]){
  assert.equal(pilotReady({...env,...patch}),false);
  assert.equal((await authorizePlanner(req(),'chat',never,{...env,...patch})).status,503);
 }
 assert.equal(pilotOrigin(env),origin);
});
test('wrong, missing and dev credentials rejected before database',async()=>{
 for(const s of ['','wrong','dev-only',admin])assert.equal((await authorizePlanner(req(s),'chat',never,env)).status,401);
});
test('production requires exact configured origin; rejects absent and foreign origin',async()=>{
 for(const o of ['', 'https://evil.example.com',origin+'.evil.example.com'])assert.equal((await authorizePlanner(req(code,o),'chat',never,env)).status,403);
});
test('valid pilot access requires successful database reservation',async()=>{
 let calls=0;
 assert.equal(await authorizePlanner(req(),'chat',async(p,o)=>{calls++;assert.equal(p,'rpc/mio_take_pilot_quota');assert.deepEqual(JSON.parse(o.body),{p_scope:'chat'});return true;},env),null);
 assert.equal(calls,1);
 assert.equal((await authorizePlanner(req(),'chat',async()=>false,env)).status,429);
 for(const v of [null,[],{},'true'])assert.equal((await authorizePlanner(req(),'chat',async()=>v,env)).status,503);
 assert.equal((await authorizePlanner(req(),'chat',async()=>{throw Error('offline');},env)).status,503);
});
test('admin requires separate secret; planner code cannot invoke diagnostics',async()=>{
 assert.equal((await authorizePlanner(req(code,origin,'x-mio-enquiry-code'),'admin',never,env)).status,401);
 assert.equal(await authorizePlanner(req(admin,origin,'x-mio-enquiry-code'),'admin',async(p,o)=>{assert.deepEqual(JSON.parse(o.body),{p_scope:'admin'});return true;},env),null);
 assert.equal((await authorizePlanner(req(admin,origin,'x-mio-enquiry-code'),'admin',never,{...env,MIO_ENQUIRY_ADMIN_CODE:code})).status,503);
});
test('development retains independent dev access and rejects foreign origin',async()=>{
 const dev={...env,NODE_ENV:'development'};
 assert.equal(await authorizePlanner(req('dev-only'),'chat',never,dev),null);
 assert.equal((await authorizePlanner(req(),'chat',never,dev)).status,401);
 assert.equal((await authorizePlanner(req('dev-only','https://evil.example.com'),'chat',never,dev)).status,403);
 assert.equal((await authorizePlanner(req('dev-only',''),'otp',never,dev,true)).status,403);
});
test('all customer routes use pilot authorization before provider operations',()=>{
 const scopes={'chat':'chat','group-packages':'catalogue','intent-enquiries':'intent','itinerary-unlock':'otp','itinerary-image':'image','itinerary-image-cache':'image-cache','sightseeing':'sightseeing'};
 for(const [route,scope] of Object.entries(scopes)){const s=readFileSync('app/api/'+route+'/route.ts','utf8');assert.ok(s.includes("authorizePlanner(req,'"+scope+"'"),route);}
 assert.ok(readFileSync('app/api/chat/route.ts','utf8').includes("authorizePlanner(req,'reset'"));
});
test('quota migration uses atomic bounded counters and service-role-only access',()=>{
 const s=readFileSync('supabase/019_mio_production_pilot.sql','utf8');
 assert.match(s,/on conflict\(scope\) do update/i);
 assert.match(s,/q\.day_count<day_cap/);
 assert.match(s,/q\.minute_count<minute_cap/);
 assert.match(s,/enable row level security/);
 assert.match(s,/revoke all on function public\.mio_take_pilot_quota\(text\) from public,anon,authenticated,service_role/);
 assert.match(s,/grant execute on function public\.mio_take_pilot_quota\(text\) to service_role/);
});
