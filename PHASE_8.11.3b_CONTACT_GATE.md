# Mio AI — Phase 8.11.3b: Mandatory contact details

Prerequisite: Phase 8.11.3 Intent Lead Capture already installed. Extract this incremental patch into the existing project root, replacing matching files after backing up. No secrets, .env files or SQL migrations are included.

## Changes
- Shared private/cinematic and selected group itinerary contact form now starts with View Itinerary disabled.
- Full name (minimum two characters), phone with country code, and enquiry processing consent are required on both client and server.
- India (+91) is the default and requires ten national digits. Common calling codes and a custom-code option are supported. Other countries use general international-format validation, not carrier verification.
- Email and city are optional. WhatsApp marketing opt-in is independent and unchecked by default.
- Captures through the existing intent API; no changes to OTP gating, CRM field IDs, or duplicate prevention.
- Existing migration 015 accepts blank optional email/city values. No new migration required.

## Test
1. Stop the server (Ctrl+C), extract the patch into the project root.
2. Keep MIO_BITRIX_AUTO_SYNC=false. Keep the existing private admin code (minimum 24 characters).
3. Run `node --test tests/contact-validation.test.mjs`, then `npm test` and `npm run dev`.
4. Start a new private plan and a selected group plan. Verify the form appears before Day 1, the button is disabled with missing or invalid data, and is enabled only with valid name, number, and enquiry consent.
5. Submit using your own test contact, with marketing consent unchecked. Day 1 should appear; OTP must still gate the full itinerary/PDF.
6. Open http://localhost:3000/intent-enquiries/index.html. Verify a pending enquiry, run Check Bitrix, and manually sync only the test enquiry after reviewing any existing CRM automation. Inspect name, linked contact phone, trip details, stage, and consent.
7. Enable auto sync only after successful live test and duplicate check.

## Verification limits
Five focused Node tests passed against the patch files. The full uploaded project archive could not be opened (incomplete ZIP), so full-suite, browser, and live CRM tests have not been performed in this environment. No new CRM calls were made.
