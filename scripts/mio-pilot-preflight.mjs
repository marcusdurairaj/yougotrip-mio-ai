// Static pilot check; no credentials printed, no provider calls.
import {existsSync,readFileSync} from 'node:fs';
import {pilotReady} from '../lib/pilot-access.mjs';
import {senderConfig} from '../lib/whatsapp-unlock.mjs';
let errors=0;
const check=(name,ok)=>{console.log(`[${ok?'OK':'BLOCK'}] ${name}`);if(!ok)errors++;};
const env=process.env;
const has=k=>!!env[k]?.trim()&&!/^(YOUR_|REPLACE_|CHANGE_ME)/i.test(env[k]);
check('Pilot enabled, exact HTTPS origin and independent 64-hex pilot code',pilotReady(env));
check('Independent enquiry admin code',(env.MIO_ENQUIRY_ADMIN_CODE||'').length>=24&&![env.MIO_PILOT_ACCESS_CODE,env.MIO_DEV_ACCESS_CODE,env.MIO_TRAINING_ACCESS_CODE].includes(env.MIO_ENQUIRY_ADMIN_CODE));
for(const k of ['OPENAI_API_KEY','OPENAI_MODEL','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','MIO_BITRIX_WEBHOOK'])check(k,has(k));
for(const [k,v] of Object.entries({MIO_WHATSAPP_PROVIDER:'whatchimp',MIO_WHATSAPP_TEMPLATE:'mio_itinerary_otp',MIO_WHATSAPP_LANGUAGE:'en_US',MIO_WHATSAPP_UNLOCK_ENABLED:'true',MIO_BITRIX_ENABLED:'true',MIO_BITRIX_INTENT_CAPTURE_ENABLED:'true',MIO_BITRIX_CATEGORY_ID:'3',MIO_BITRIX_STAGE_ID:'C3:NEW',MIO_BITRIX_SOURCE_ID:'WEB'}))check(k,env[k]===v);
let senderOk=false;try{senderConfig(env);senderOk=true;}catch{}check('OTP sender configuration',senderOk);
check('Migration 019 file present',existsSync('supabase/019_mio_production_pilot.sql'));
for(const file of ['chat','group-packages','intent-enquiries','itinerary-unlock','itinerary-image','itinerary-image-cache','sightseeing']){
 const path=`app/api/${file}/route.ts`;
 check(`Pilot gate in ${file}`,existsSync(path)&&readFileSync(path,'utf8').includes('authorizePlanner(req,'));
}
console.log('[MANUAL] Apply migrations through 019 on target DB; verify HTTPS, deployed build, provider/CRM delivery, rate limits, privacy and rollback.');
console.log('[MANUAL] Keep the pilot code private. Do not publish it or open unrestricted access.');
process.exitCode=errors?1:0;
