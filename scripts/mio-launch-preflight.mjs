// Local-only launch preflight. Never prints environment values or makes network calls.
import fs from 'node:fs';
import path from 'node:path';
let blockers=0, warnings=0;
const report=(status,label,detail='')=>{
  if(status==='BLOCK') blockers++;
  if(status==='WARN') warnings++;
  console.log(`[${status}] ${label}${detail ? ': '+detail : ''}`);
};
const env=process.env;
const has=(k)=>typeof env[k]==='string' && env[k].trim().length>0 && !/^(YOUR_|REPLACE_|CHANGE_ME)/i.test(env[k].trim());
const check=(label,ok,detail='')=>report(ok?'OK':'BLOCK',label,ok?'':detail);
const read=(file)=>{try{return fs.readFileSync(file,'utf8');}catch{return null;}};
if(!fs.existsSync('package.json') || !fs.existsSync('app/api/chat/route.ts')){
  report('BLOCK','Project root','Run from the Mio AI project directory.');
  process.exit(1);
}
console.log('MIO AI / LAUNCH PREFLIGHT — local static checks only');
console.log('\nConfiguration (values are never displayed)');
for(const k of ['OPENAI_API_KEY','OPENAI_MODEL','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','MIO_DEV_ACCESS_CODE','MIO_ENQUIRY_ADMIN_CODE','MIO_BITRIX_WEBHOOK','MIO_WHATCHIMP_API_KEY','MIO_WHATCHIMP_PHONE_ID','MIO_OTP_SECRET']){
  check(k,has(k),'Missing or placeholder.');
}
check('OTP secret format',/^[a-f0-9]{64}$/i.test(env.MIO_OTP_SECRET||''),'Expected 64 hexadecimal characters.');
check('WhatChimp key format',/^wc_live_.+/.test(env.MIO_WHATCHIMP_API_KEY||''),'Expected live API key, not template ID.');
check('WhatChimp channel format',/^ch_.+/.test(env.MIO_WHATCHIMP_PHONE_ID||''),'Expected ch_ channel ID.');
check('Admin code length and separation',(env.MIO_ENQUIRY_ADMIN_CODE||'').length>=24 && env.MIO_ENQUIRY_ADMIN_CODE!==env.MIO_DEV_ACCESS_CODE,'Use a separate, strong admin code of at least 24 characters.');
for(const [k,v] of Object.entries({MIO_WHATSAPP_PROVIDER:'whatchimp',MIO_WHATSAPP_TEMPLATE:'mio_itinerary_otp',MIO_WHATSAPP_LANGUAGE:'en_US',MIO_WHATSAPP_UNLOCK_ENABLED:'true',MIO_BITRIX_ENABLED:'true',MIO_BITRIX_INTENT_CAPTURE_ENABLED:'true',MIO_BITRIX_CATEGORY_ID:'3',MIO_BITRIX_STAGE_ID:'C3:NEW',MIO_BITRIX_SOURCE_ID:'WEB'})){
  check(k,env[k]===v,'Does not match the tested YouGoTrip configuration.');
}
report(env.MIO_BITRIX_AUTO_SYNC==='true'?'OK':'WARN','Automatic CRM sync',env.MIO_BITRIX_AUTO_SYNC==='true'?'Enabled':'Enable only when the target environment passes live write tests.');
console.log('\nSource and migration inventory');
const migrationFiles=fs.existsSync('supabase')?fs.readdirSync('supabase'):[];
for(let i=1;i<=18;i++){
 const prefix=String(i).padStart(3,'0')+'_';
 check('Migration '+String(i).padStart(3,'0'),migrationFiles.some(n=>n.startsWith(prefix)&&n.endsWith('.sql')),'SQL file missing.');
}
for(const file of ['lib/whatsapp-unlock.mjs','lib/bitrix-sync.mjs','lib/intent-enquiries.mjs','lib/callback-requests.mjs','lib/itinerary-feedback.mjs','app/editorial-escape.css','tests/whatchimp-v1-compatibility.test.mjs','tests/whatchimp-otp.test.mjs','tests/callback-requests.test.mjs','tests/itinerary-feedback.test.mjs']){
 check(file,fs.existsSync(file),'File missing.');
}
console.log('\nProduction blockers');
for(const file of ['app/api/group-packages/route.ts','app/api/intent-enquiries/route.ts','app/api/itinerary-image/route.ts','app/api/itinerary-image-cache/route.ts','app/api/itinerary-unlock/route.ts','app/api/sightseeing/route.ts']){
 const content=read(file);
 if(content===null) report('BLOCK',file,'Missing route.');
 else if(/NODE_ENV\s*!==\s*['"]development['"]/.test(content)) report('BLOCK',file,'Contains a development-only guard. Requires reviewed production access controls, not a blind removal.');
 else report('WARN',file,'Known guard not found; production authorization still requires review.');
}
const chat=read('app/api/chat/route.ts')||'';
if(chat.includes('x-mio-dev-code')) report('BLOCK','Public planner access','Chat still requires a development access code. Replace with reviewed public session and abuse controls before opening to customers.');
else report('WARN','Public planner access','Known dev header not found; review auth and rate limiting.');
report('WARN','External verification','Check deployed Supabase migrations, HTTPS, production build, provider delivery, CRM mapping, rate limits, privacy and rollback manually.');
console.log(`\n${blockers} blockers, ${warnings} warnings. A clean static check is not launch approval.`);
process.exitCode=blockers?1:0;
