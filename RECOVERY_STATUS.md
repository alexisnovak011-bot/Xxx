# Business Jarvis — recovery inventory

Snapshot date: 2026-12-08

## Live infrastructure
- Supabase project: `lyjmpimrdxcowqzflpbt`
- Supabase status at verification: `ACTIVE_HEALTHY`
- Render static site: `https://business-jarvis-dc4l.onrender.com`
- Render deploy: `LIVE`
- Production Render source branch: `main`
- This recovery snapshot branch is `recovery/supabase-source-snapshot` and is NOT connected to the Render production deploy.

## Files and source snapshots
- The production `main` branch contains the deployed `index.html`.
- The ChatGPT Library retains `Business-Jarvis-Render-Package.zip` (301,566 bytes; ZIP integrity test passed; 26 entries).
- The Library also retains the original `Business-Jarvis-backend.zip` (126,845 bytes; ZIP integrity test passed; 39 entries).
- The prepared package contains the frontend, 15 Edge Function source files, Supabase config, schema inventory, migration ledger, README and the untouched original backend ZIP.
- This branch adds source snapshots retrieved directly from the live Supabase project:
  - `business-jarvis-app`, version 90
  - `business-jarvis-web`, version 40
  - `jarvis-app-download`, version 85
- Live Supabase inventory reported 18 active Edge Functions in total. The 15 functions in the package plus the 3 files in this branch account for those 18 function source snapshots.

## Important recovery gaps — do not treat this as a full disaster-recovery backup
- Supabase reported 46 migration versions, but the original SQL bodies were not available through the migration-listing operation. The package has a migration ledger, not replayable migration SQL.
- The schema inventory is descriptive metadata, not a database restore script.
- No PostgreSQL data dump, Auth user export, Storage object export, or Supabase secrets export is included.
- The production Supabase project remains the authoritative live database and backend. No production database, function, or secret was changed while preparing this snapshot.
- Never commit service-role keys, secret keys, OAuth secrets, provider tokens, passwords, or personal data to this public repository.

## Safe next steps
1. Obtain a proper database backup/export using Supabase's supported backup facilities.
2. Recover or generate and review a schema baseline and migration SQL without applying it to production.
3. Keep the 15-function source package and these 3 live-function snapshots together in a dated external backup.
4. Only after completeness and restore checks, consider promoting source snapshots into the normal development branch.
