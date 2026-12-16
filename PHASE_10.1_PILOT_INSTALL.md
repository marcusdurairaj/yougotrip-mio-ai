# Mio AI — Phase 10.1: controlled production pilot

## Scope
This patch is based on the consolidated Phase 8.12.1b release and the Editorial Escape, callback, feedback and launch preflight patches. It replaces development-only customer route checks with a **closed-by-default, invite-only production pilot**. It does not implement unrestricted public access. Existing development access remains available locally. The planner still asks for a code; never publish the pilot code or put it into `NEXT_PUBLIC_` variables. Other training/administration routes retain their existing development-only restrictions; the enquiry diagnostics route uses its own admin credential.

## Install
1. Back up your current project and .env.local securely. Stop the development server.
2. Extract this patch into your existing project folder, replacing matching files.
3. Apply `supabase/019_mio_production_pilot.sql` using the target project's SQL Editor after migrations 001–018. The migration adds a fixed-size rate-limit table and service-role-only RPC, without changing existing customer records.
4. In server environment settings (or .env.local for preflight), add:
   ```
   MIO_PRODUCTION_PILOT_ENABLED=true
   MIO_PUBLIC_ORIGIN=https://mio.yougotrip.com
   MIO_PILOT_ACCESS_CODE=<independent random 64 hex characters>
   ```
   Use the actual deployed HTTPS origin with no trailing slash. Generate the code using `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Do not reuse other credentials.
5. Run `npm test`, `npx tsc --noEmit`, `npm run build`, and `node --env-file=.env.local scripts/mio-pilot-preflight.mjs`. The original launch preflight describes the earlier baseline; use the new pilot-specific script.
6. Deploy to a private HTTPS staging URL, then enter the pilot code (not the dev code) in the planner. Set the configured origin to that URL. Secure cookies require HTTPS, so do not treat a plain HTTP local production test as a complete substitute.
7. For CRM production smoke testing use a controlled test customer, check CRM automations and review the created deal. Keep auto-sync disabled until that target environment is ready.
8. Verify private and group planning, contact gate, OTP delivery/rejection/expiry, PDF, callback, feedback, admin credential separation, wrong code/foreign origin rejection and quota enforcement. Check on mobile. Verify database migration on the actual target.
9. Rollback: set `MIO_PRODUCTION_PILOT_ENABLED=false` and restart/redeploy. Keep the backup and database data intact.

## Limits (global shared pilot, not per user)
Fixed UTC minute/day buckets: chat 30/300, reset 12/100, catalogue 30/300, intent 20/200, OTP 15/150, image 6/60, image cache 30/300, sightseeing 8/80, diagnostics admin 15/200. These are request counts, not user counts, spend limits, or guarantees of availability. Existing per-session/phone OTP and contact controls remain in place. Database or quota failures deny production operations. Browser reset does not reset these quotas. Image generation can be disabled with MIO_IMAGES_ENABLED=false or configured cache-only if appropriate. Never expose service-role credentials. Set upstream spend controls, WAF/request body caps and monitoring on the host. Public access needs reviewed per-client limits, bot mitigation and session bootstrapping, not sharing the pilot code.

## Verification
638 Node tests passed in the reconstructed source (including eight new pilot tests). SQL and integration tests use static or simulated checks; the migration has not been executed on the target. Full production compilation, live HTTPS behavior and external CRM/OTP are not verified by this patch. Hosting choice, actual URL, source changes made locally since the last release and public access controls remain to be confirmed.
