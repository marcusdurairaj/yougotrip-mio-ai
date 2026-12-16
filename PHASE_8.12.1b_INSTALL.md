Phase 8.12.1b — WhatChimp test compatibility
Prerequisite: Phase 8.12.1 WhatChimp API fix already installed.
Back up tests/whatchimp-otp.test.mjs and extract into the project root with overwrite.
Only the legacy test is replaced; no application code, secrets or environment settings are included.
Run:
  node --test tests/whatchimp-otp.test.mjs tests/whatchimp-v1-compatibility.test.mjs
  npm test
The two targeted suites passed 13/13 under Node 22.16.0 with the Phase 8.12.1 sender module.
Warnings from intentionally rejected mock responses/configurations are expected.
Full project tests and live WhatsApp delivery remain unverified.
