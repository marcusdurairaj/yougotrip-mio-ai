# Mio AI — Phase 8.11.3e: itinerary generation validation recovery

Prerequisite: existing Mio AI project, including previously installed CRM patches.
Back up `lib/service.mjs` and `lib/consultation-turn.mjs` before extraction. These replacements are based on source recovered from the earlier project archive; preserve any newer local edits to these two files.

Extract the archive directly into the project root. No database migrations or environment changes are required. Leave automatic CRM sync disabled until live testing succeeds.

Run:
  node --test tests/plan-generation-retry.test.mjs
  npm test
  npm run dev

Generate a fresh private itinerary, approve its budget assessment and verify that the resulting plan contains the exact confirmed number of days and city route. One automatic regeneration is allowed when the first plan fails these checks. If both attempts fail, the request still rejects the incomplete plan. The terminal now logs the validation reason, expected and received day counts, and attempt number, without logging contact details or credentials. An incomplete upstream response is logged and rejected rather than parsed as a complete plan.

Plan requests use a higher output token cap (9000 versus 4500); actual output usage and latency can increase, particularly on retries. Ordinary chat retains the original cap. Budget-review and CRM code are unchanged. Do not change OTP access rules.

Verification: five focused tests passed locally using recovered source, simulated AI responses, and a stub for the unavailable coaching module. Syntax checks passed for changed modules. The complete original ZIP was truncated, so full-project tests and live provider/CRM verification must run in the actual project.
