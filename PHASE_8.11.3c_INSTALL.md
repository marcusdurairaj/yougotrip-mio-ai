# Mio AI — Phase 8.11.3c: CRM reliability and diagnostics

Apply on top of Phase 8.11.3b. Back up the project and stop the local server. Keep `MIO_BITRIX_AUTO_SYNC=false` during recovery. Do not remove the unique phone lock or delete enquiry rows.

1. Run `supabase/016_mio_crm_diagnostics.sql` in Supabase SQL Editor after migration 015.
2. Extract this ZIP into the existing project root, allowing the listed files to replace their counterparts. No secrets or environment files are included.
3. Run `npm test`, then `npm run dev`. Hard-refresh `http://localhost:3000/intent-enquiries/index.html` and log in.
4. Inspect the `review` row first. Click Reconcile only (read only). If it finds a deal, inspect that deal and its association. If not, independently check Bitrix using `crm.deal.list` with `filter[=ORIGINATOR_ID]=YOUGOTRIP_MIO_AI` and `filter[=ORIGIN_ID]` equal to that row's itinerary ID. Also check the contact/phone and existing deals to confirm no previous deal exists, including manually created test records. Only use Recover after CRM check when you have confirmed no prior deal and stopped any other sync attempts. Recovery has a five-minute cooldown and retains the same-phone uniqueness lock.
5. Sync only one enquiry at a time. If a failure recurs, inspect Last CRM error and the status above the table; do not repeatedly recover or reset rows. Check the Bitrix deal fields on a successful sync, then test a fresh enquiry before re-enabling automatic sync. The manually created test deals are separate from Mio's captured enquiries.

Changes: fresh 30-second timeout per Bitrix call (instead of a shared deadline), allowlisted error codes and custom field identifiers, persistent `crm_error` for intent rows, explicit admin-only review recovery, duplicate lookup and original lock preserved, hidden Other country code when not selected.

Tests: 595/595 project Node tests passed using source from the uploaded archive with both previous patches applied, including 36 focused CRM/contact tests. No live database or API calls were performed. This update does not implement a durable background retry worker or production deployment. Automatic capture still awaits the CRM attempt before replying when auto-sync is enabled, which can increase response latency. No raw API descriptions or credentials are persisted by the new diagnostics.
