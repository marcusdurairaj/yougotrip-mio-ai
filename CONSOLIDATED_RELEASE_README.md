# Mio AI — Consolidated source baseline (Phase 8.12.1b)
Built from the current project upload, all available incremental patches through Phase 8.12.1b, and the corrected .env.example. Archive paths are relative to the project root.

## Installation into existing project (recommended)
1. Stop the dev server and make a backup of your existing project, including your private .env.local.
2. Extract this ZIP directly into the existing mio-ai-starter directory, replacing matching files. Keep existing .env.local and existing public/training/vendor/standard_fonts assets.
3. Run npm ci if dependencies need reinstalling, then npm test and npm run dev.
4. Verify that Supabase migrations 001–016 have been applied in the correct environment. Do not blindly rerun historical migrations or reset CRM statuses.
5. Keep live CRM autosync off during isolated OTP delivery testing. Configure real credentials locally and do not commit them.

## Fresh installation
Extract into a new folder, run npm ci, copy .env.example to .env.local and populate it securely. The PDF.js standard fonts are not bundled in this archive; restore them from your original project's public/training/vendor/standard_fonts folder, or copy the standard fonts from the installed pdfjs-dist dependency:
PowerShell: Copy-Item -Path ".\node_modules\pdfjs-dist\standard_fonts\*" -Destination ".\public\training\vendor\standard_fonts" -Force
Then run npm test and npm run dev.

## Verification
615 offline tests passed, zero failed or skipped. 54 test files and 16 SQL migrations included. All latest operational patch files and historical installation notes included. No live external requests, production build, or database migration verification performed for this package.
The language-detection fix (8.11.3f) remains pending; production authorization, live OTP delivery and automatic CRM sync still require verification.
Excluded: private environment files, dependency and build caches, Git metadata, old troubleshooting log, and raw standard-font assets (restore locally as above). The archive is a consolidated source release, not a deployment with credentials.
