# Phase 8.11.3g — Keep contact details during itinerary navigation

Requires installed Phase 8.11.3 through 8.11.3e patches (including contact-validation.mjs).
Back up any locally modified files. Stop the development server, extract this archive into the project root, run `npm test`, then `npm run dev`. Hard-refresh the browser.

- Private itinerary panel stays mounted while Trip brief, City route or Experiences is selected. The hidden itinerary disables active visual generation.
- Same itinerary retains the contact form, successful capture and OTP/unlocked state. Switching tabs does not submit another enquiry.
- If the itinerary is regenerated or a different group itinerary selected, contact fields are prefilled from the current trip's in-memory draft; the customer must confirm consent and submit the new itinerary explicitly. The old itinerary's capture or verification does not unlock a new itinerary.
- New trip clears the draft after successful reset; changing access code or refreshing the page also discards this in-memory state. No browser local/session storage is used.
- No changes to CRM sync, Supabase, OTP server-side validation or language detection. No new migration or environment variable.
- Focused contact draft tests use a mock DOM; three passed. TSX transpilation and JS syntax checks passed. Full application build, real browser navigation and live CRM tests are not verified here; original project archive is unreadable.

Local acceptance: enter contact details, switch to Experiences without editing, return and verify fields/consent still present. Submit View Itinerary, switch tabs and return: Day 1 remains visible, no new capture request. If experiences are edited and plan regenerated, fields are prefilled and consent must be reconfirmed. Verify New trip clears the fields. Keep auto sync off until the existing CRM recovery tests pass.
