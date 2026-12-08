# Business Jarvis — recovery inventory

Snapshot date: 2026-12-08

## Live infrastructure
- Supabase project: `lyjmpimrdxcowqzflpbt`; status at verification: `ACTIVE_HEALTHY`.
- Render static site: `https://business-jarvis-dc4l.onrender.com`; latest deployment status: `LIVE`.
- Render production tracks GitHub `main` only.
- This recovery branch is `recovery/supabase-source-snapshot`; it is not connected to the Render production deploy.

## Preserved source files
- GitHub `main`: deployed `index.html`.
- This recovery branch: the current source for all 18 active Supabase Edge Functions, retrieved directly from the live project:
  - business-jarvis-app v90
  - business-jarvis-web v40
  - jarvis-agent-orchestrator v42
  - jarvis-agent-worker v22
  - jarvis-app-download v85
  - jarvis-brain v49
  - jarvis-calendar v2
  - jarvis-gmail-candidates v9
  - jarvis-gmail-insights v2
  - jarvis-gmail-intelligence v3
  - jarvis-gmail-oauth v5
  - jarvis-gmail-sync v4
  - jarvis-memory-embeddings v3
  - jarvis-plan-builder v24
  - jarvis-todoist v2
  - jarvis-web-research v3
  - jarvis-workflow-coordinator v1
  - jarvis-workspace-invitations v3
- The ChatGPT Library retains `Business-Jarvis-Render-Package.zip` (301,566 bytes; ZIP integrity test passed; 26 entries) and the original `Business-Jarvis-backend.zip` (126,845 bytes; ZIP integrity test passed; 39 entries).
- The prepared package contains the frontend, 15 Edge Function source files, Supabase config, schema inventory, migration ledger, README and the untouched original backend ZIP.
- Source scan for common hard-coded secret/token patterns found no matches in the 18 retrieved Edge Function sources. This is a pattern scan, not a guarantee that no sensitive value exists.

## Important recovery gaps — not yet a full disaster-recovery backup
- Supabase reported 46 migration versions, but the original SQL bodies were not available through the migration-listing operation. The package has a migration ledger, not replayable migration SQL.
- The schema inventory is descriptive metadata, not a database restore script.
- No PostgreSQL data dump, Auth user export, Storage object export, or Supabase secrets export is included.
- The production Supabase project remains the authoritative live database and backend. No production database, function, or secret was changed while preparing this snapshot.
- Never commit service-role keys, secret keys, OAuth secrets, provider tokens, passwords, or personal data to this public repository.

## Security note
- The Supabase table inventory reported RLS disabled on `private.provider_usage_monthly` as a critical issue. No automatic change was made, because enabling RLS without appropriate policies could block internal application access. Review and fix this separately.

## Safe next steps
1. Obtain a proper database backup/export using Supabase's supported backup facilities.
2. Recover or generate and review a schema baseline and migration SQL without applying it to production.
3. Preserve database/Auth/Storage backups and secret configuration separately and securely.
4. Only after completeness and restore checks, consider promoting recovery sources into the normal development branch.
