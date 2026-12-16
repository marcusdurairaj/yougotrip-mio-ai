import {existsSync} from 'node:fs';
import {pilotReady} from '../lib/pilot-access.mjs';
import {publicReady,publicEnabled} from '../lib/public-access.mjs';
let failures=0;
function check(label,ok){console.log(`[${ok?'OK':'BLOCK'}] ${label}`);if(!ok)failures++;}
check('Pilot rollback configuration and exact HTTPS origin',pilotReady());
const e=process.env;
check('Independent enquiry admin code',(e.MIO_ENQUIRY_ADMIN_CODE||'').length>=24&&![e.MIO_PILOT_ACCESS_CODE,e.MIO_DEV_ACCESS_CODE,e.MIO_TRAINING_ACCESS_CODE,e.MIO_OTP_SECRET].includes(e.MIO_ENQUIRY_ADMIN_CODE));
check('Public mode enabled and Turnstile/session configuration valid',publicEnabled()&&publicReady());
check('Public entry route and migration file present',existsSync('app/api/public-entry/route.ts')&&existsSync('supabase/020_mio_public_access.sql'));
console.log('[MANUAL] Apply 019 and 020 on the target database; verify actual Turnstile challenge, visitor quotas, admin isolation, CRM, OTP and PDF on HTTPS staging. File presence is not database verification.');
process.exitCode=failures?1:0;
