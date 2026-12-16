# Phase 10.2 — Public access and Turnstile
Prerequisite: working Phase 10.1a, migrations through 019, independent pilot/admin secrets, successful type check and production build. Back up project and production configuration. Do not copy .env.local into source control or share credentials.

1. Extract patch at project root. Run supabase/020_mio_public_access.sql in target Supabase SQL Editor after 019. It retains existing global quotas and adds visitor admission, replay protection and session quotas. Use a staging database first where available.
2. In Cloudflare Turnstile create a Managed widget for the exact deployment hostname (e.g. mio.yougotrip.com, not a URL). Copy the site key and secret key separately.
3. Add to private environment configuration:
   MIO_PUBLIC_ACCESS_ENABLED=false
   MIO_TURNSTILE_SITE_KEY=<widget site key>
   MIO_TURNSTILE_SECRET_KEY=<widget secret key>
   MIO_PUBLIC_SESSION_SECRET=<new independent 64-hex random secret>
   Keep existing MIO_PRODUCTION_PILOT_ENABLED=true, MIO_PUBLIC_ORIGIN=<exact HTTPS deployment origin>, MIO_PILOT_ACCESS_CODE, MIO_ENQUIRY_ADMIN_CODE and existing credentials. Generate secret with node -e "console.log(require('crypto').randomBytes(32).toString('hex'))".
4. npm test; npx tsc --noEmit --pretty false; npm run build. Development mode retains the development access code. Public mode requires production NODE_ENV and actual configured HTTPS hostname.
5. Only on restricted HTTPS staging, set MIO_PUBLIC_ACCESS_ENABLED=true, run node --env-file=.env.local scripts/mio-public-preflight.mjs for local configuration (or equivalent with target environment), redeploy/restart. Set same variables in hosting provider, never NEXT_PUBLIC for secret keys. Check preflight for both earlier pilot/admin config and new flags.
6. Test fresh/incognito browser: no pilot code field; successful challenge; direct API without visitor cookie denied; admin endpoint requires separate code; pilot code cannot bypass public gate; private and group journeys; CRM, feedback, callback, OTP wrong/valid, PDF lock/unlock, reset, mobile. Verify invalid/expired challenge, replay, per-visitor and shared quotas, HTTPS and actual database migration. Test live providers using authorized test contacts.
7. Rollback: MIO_PUBLIC_ACCESS_ENABLED=false and redeploy/restart. The existing invite-only pilot mode returns; no database rollback needed. To close all production planner access set MIO_PRODUCTION_PILOT_ENABLED=false. Do not expose pilot codes publicly.

Notes:
- Eight-hour signed HttpOnly/Secure/SameSite=Strict host-only visitor cookie. It is separate from trip ownership and OTP verification.
- Admission: 12 attempts/minute and 200/day shared; existing global caps (including chat 30/minute, 300/day) are retained. Per visitor chat 6/minute, 60 per 8-hour session. Limits count requests, not customers. They are conservative pilot limits, not capacity benchmarks. Budget previews and other chat actions share chat quota. Do not raise limits without spend and concurrency testing. Shared limits can be exhausted by abusive traffic; use edge controls and monitoring before broad release.
- Admission stores only hashed challenge token, random visitor ID, expiry and counters. Expired rows older than one day are removed on subsequent admission. Existing trip and enquiry retention unchanged.
- Expired visitor session requires reload and challenge; unsaved browser trip state may be lost. This patch does not add background renewal.
- Turnstile is validated server-side against expected action and hostname. No real provider or database calls were made in automated tests. Full compilation, browser and production HTTPS regression tests remain necessary.
