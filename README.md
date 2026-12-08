# Business Jarvis — backend source snapshot

This repository contains a source snapshot of the Business Jarvis backend deployed in Supabase project `lyjmpimrdxcowqzflpbt`.

## Included
- 15 active backend Edge Functions under `supabase/functions/`.
- Supabase function configuration in `supabase/config.toml`.
- Public database schema inventory (tables, columns, primary keys, foreign keys, RLS status) in `docs/public-schema-inventory.json`.
- Migration history manifest in `docs/migrations-ledger.json`.
- GitHub Actions workflow that packages the backend into `Business-Jarvis-backend.zip` on pushes to `main`.

## Deliberately excluded
- `business-jarvis-app` and `business-jarvis-web`: these contain the browser interface, not backend service logic.
- `jarvis-app-download`: archive-delivery endpoint, not core backend.
- Supabase secrets, service-role/secret keys, OAuth client secrets, provider API keys, worker tokens, database credentials, and production data.

## Important completeness note
The Supabase migration listing available during export exposed only migration versions and names, not the original SQL bodies. Therefore `supabase/migrations/` currently contains a migration-history note, not replayable SQL migrations. The schema inventory is descriptive metadata, not a database restore script. This repository is a source snapshot of Edge Functions plus a schema/migration inventory; it is **not yet a complete disaster-recovery backup**.

## Deployment
The Edge Functions target the existing Supabase project. Configure required secrets in Supabase project settings/Vault only; never commit them here. The static frontend is deployed separately and should use only the public publishable/anon key.

## Security
This repository is currently public by the owner's explicit instruction. The owner plans to make it private after the platform build is complete. Do not commit credentials or personal data.

The current Supabase table inventory reported one critical RLS warning on `private.provider_usage_monthly`. No RLS change was made during this export; review that table's access policy separately before production use.
