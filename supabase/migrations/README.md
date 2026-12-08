# Migration SQL recovery status

The connected Supabase migration-listing operation exposed only 46 migration versions and names, not original SQL bodies. See `docs/migrations-ledger.json`.

This directory is intentionally not populated with fabricated SQL. The public schema metadata snapshot is at `docs/public-schema-inventory.json`; it is not a restore script. Recover the original migration SQL or generate and review a baseline before using this repository to recreate a database.
