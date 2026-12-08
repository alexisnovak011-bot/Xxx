# Business Jarvis — recovery inventory

Snapshot date: 2026-12-08

## Live infrastructure
- Supabase project: `lyjmpimrdxcowqzflpbt`; status at verification: `ACTIVE_HEALTHY`.
- Render static site: `https://business-jarvis-dc4l.onrender.com`.
- Confirmed latest Render deploy: `dep-dcblukt9el5s7392fifg`, status `LIVE`, deployed Git commit `91ce689644ea58e736a712e7adf5423902956963` (frontend synced to live `business-jarvis-web v40`).
- Render production tracks GitHub `main` only. The recovery branch is not connected to the Render production deploy.
- Render service configuration reports `autoDeploy=yes`, but its repository source is the public Git URL `https://github.com/alexisnovak011-bot/Xxx`, not a connected Git-provider repository. Render's documentation states that public Git repository URL deployments do not support automatic deploys. The latest verified production deploy was therefore triggered through the Render API. Future Git pushes must not be assumed to deploy automatically until the service is reconnected through Render's GitHub integration.
- To enable native automatic deploys, connect GitHub under Render account Git Deployment Credentials, then link the existing service to the repository through the Git provider in the Render Dashboard. Do not delete/recreate the live service without a reviewed migration plan.
 
## Preserved source files
- GitHub `main`: production `index.html`, matching the live Supabase web function v40.
- This recovery branch: current source for all 18 active Supabase Edge Functions, retrieved directly from the live project:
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
- `database-recovery/` contains a live metadata snapshot: 46 applied migration records, 47 table inventory entries, and generated TypeScript database definitions. These are schema/metadata references, not a database data dump or a complete SQL restore package.
- The ChatGPT Library retains `Business-Jarvis-Render-Package.zip` (301,566 bytes; ZIP integrity test passed; 26 entries) and the original `Business-Jarvis-backend.zip` (126,845 bytes; ZIP integrity test passed; 39 entries).
- The prepared package contains the frontend, 15 Edge Function source files, Supabase config, schema inventory, migration ledger, README and the untouched original backend ZIP.
- Source scan for common hard-coded secret/token patterns found no matches in the 18 retrieved Edge Function sources. This is a pattern scan, not a guarantee that no sensitive value exists.

## Important recovery gaps — not yet a full disaster-recovery backup
- The 46 migration records list versions/names; the original SQL bodies were not available through the migration-listing operation.
- No PostgreSQL data dump, Auth user export, Storage object export, or Supabase secrets export is included.
- The Supabase organization is on the Free plan. Supabase does not provide automatic daily database backups on Free; its official guidance is to export regularly with the Supabase CLI and keep off-site copies.
- The connected tools do not expose a PostgreSQL dump operation or a way to retrieve the database password/connection string. A full backup cannot safely be completed through the current connection alone.
- The production Supabase project remains the authoritative live database and backend. No production database, function, or secret was changed while preparing this snapshot.
- Never commit service-role keys, secret keys, OAuth secrets, provider tokens, passwords, database dumps, or personal data to this public repository.

## Security note
- Read-only catalog inspection confirmed `private.provider_usage_monthly` has RLS disabled and no policies. It is in the private schema; do not enable RLS blindly because doing so without appropriate policies could break trusted internal access. Review the intended access paths before changing it.
- Supabase security checks currently report no critical security findings; a warning remains that leaked-password protection is disabled in Auth.

## Safe next steps
1. Create a secure off-site database backup using Supabase CLI `db dump` with a protected database connection string; keep the dump outside this public repository.
2. Export Storage objects separately; the database backup does not include object contents.
3. Securely preserve Auth configuration, provider/OAuth secrets, and a recovery inventory without exposing secret values.
4. Connect Render to GitHub through the Git-provider integration if native automatic deploys are required; until then, verify each manually triggered deploy.
5. Only after completeness and restore checks, consider promoting recovery sources into the normal development branch.
