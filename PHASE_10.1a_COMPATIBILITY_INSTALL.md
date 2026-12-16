Phase 10.1a — Restore Phase 8.14e dependencies

The Phase 10.1 page and API route use the feedback module and the VisualBrochure onCustomize prop introduced in Phase 8.14e. This archive restores those dependencies without replacing the Phase 10.1 page, API routes, pilot security code, or environment configuration.

1. Back up the project. Stop Next.js.
2. Extract to the existing project root with overwrite enabled.
3. If not already applied, run supabase/018_mio_itinerary_feedback.sql in the Supabase SQL editor. Do not skip migration 019 from Phase 10.1.
4. Run npm test, npx tsc --noEmit --pretty false, and npm run build.
5. If any errors remain, copy the complete TypeScript diagnostic lines (including error TS codes), not just the summary.

This patch addresses a likely incomplete Phase 8.14e installation. The screenshot does not show the actual compiler error descriptions, so this diagnosis is not confirmed. Production launch is blocked until full checks pass.
