# Mio AI — Phase 8.11.3: View Itinerary lead capture (staging)
Patch only. Extract the ZIP contents into the existing `mio-ai-starter` project root, retaining folder paths; replace matching files after backing up the project. Do not replace `.env.local` or upload your secrets. This patch contains no real credentials or dependencies.

## 1. Database
Run `supabase/015_mio_intent_capture.sql` in your Supabase SQL Editor. It assumes migrations 001–014 are already installed. It creates a separate RLS-protected intent table and a service-role-only capture RPC. It never inserts OTP verification records. Do not rerun older migrations unnecessarily.

## 2. Configuration
In your existing `.env.local`, retain the actual webhook and service keys. Add/change only these settings:

```
MIO_BITRIX_ENABLED=true
MIO_BITRIX_AUTO_SYNC=false
MIO_BITRIX_INTENT_CAPTURE_ENABLED=true
MIO_BITRIX_CATEGORY_ID=3
MIO_BITRIX_STAGE_ID=C3:NEW
MIO_BITRIX_SOURCE_ID=WEB
```

Retain your existing `MIO_ENQUIRY_ADMIN_CODE` (minimum 24 characters), or generate a fresh one locally with:
`node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`
Set it in `.env.local`. Never share it. Do not use the customer development code as the admin code.
Do not modify WhatsApp provider settings while the template is pending.

## 3. Test locally
Run `npm test`, then `npx tsc --noEmit`, then `npm run dev`.
Open http://localhost:3000/intent-enquiries/index.html, enter the enquiry admin code, and click **Check Bitrix (read only)**. Confirm stage/source/base fields show OK. This does not validate every mapped field or write permission.

Start a test private itinerary or complete a published group selection. Enter your own test contact information and agree to enquiry processing. Leave optional WhatsApp marketing consent unchecked. Click **View Itinerary**. The Day 1 preview should be shown, and full itinerary/PDF should remain locked. Refresh the admin page; there should be a pending enquiry. Click **Sync to CRM** for the test record. This is a deliberate write to the configured Bitrix account, not a mock. Check the new deal in pipeline 3/New Enquiry and verify contact, requirements, custom fields and source. Do not use a real customer for the test without consent. If existing CRM automations run on new deals, check their behavior first.

Repeat the same capture with the same contact and same stored plan; it should not create another deal. Once test writes and field mapping are verified, set `MIO_BITRIX_AUTO_SYNC=true` in local `.env.local` and restart. Use a fresh test itinerary and confirm the deal is automatically created when View Itinerary is clicked, without OTP. Leave production deployment on hold.

## Behavior and limitations
- Private cinematic and standard brochure flows submit intent on View Itinerary. Group previews remain public catalogue previews; selected departure + traveller composition + diet are required before the capture form.
- Pending/failed captures are stored in Supabase; an identical repeat or authorized manual sync can retry. Ambiguous remote writes go to review; reconcile searches by origin and never blindly creates another deal. No background retry worker is included.
- Deduplication is per stored itinerary ID; group snapshots are deterministic within the same session and selection. New generated private itineraries, changed group selections, or new sessions can produce a new enquiry. Cross-revision trip merging is a future milestone.
- If an intent is already submitted, changed contact details are rejected rather than silently rewriting a deal. For the same stored plan, OTP must use its submitted number. Successful OTP updates the same deal's Source information and mirrors sync status into the verified record. This is not a new deal, does not imply marketing consent, and does not change sales stage or assignment.
- Customer requirements and trip preferences are mapped from the server-owned plan. Unavailable or unmatched dropdown options remain blank; free-text fields preserve details. Standard Contact stores international phone as text; the numeric deal phone field is only populated for 10-digit Indian numbers. Budget is not revenue. Sales Agent is unassigned (Bitrix may default Responsible person separately).
- New route is development-only, like the existing OTP route. Do not expose it publicly until production authentication/rate limiting/retention and CRM automation behavior are reviewed. Real Supabase migration, browser flow and Bitrix write have not been executed in this environment.
- The supplied archive contained only index.html and app.js for the prior verified-enquiries UI; its referenced style/export assets and API route were absent. This patch adds an independent intent diagnostics page, not a repair of that older dashboard.
- The uploaded archive also contained `.env.local`. No secret values were read or copied. Rotate any exposed webhook/API/service-role credentials if the archive was shared outside your secure environment.
