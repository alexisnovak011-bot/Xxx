# Proposal: flatten agent orchestrator business context specs

Status: candidate only; not deployed.

## Confirmed defect

The live `jarvis-agent-orchestrator v?` source declares the business context `specs` array with an extra opening bracket before the final three table definitions. Consequently, the definitions for:
- `product_compliance` / `business_product_compliance`;
- `tax_scenarios` / `business_tax_scenarios`;
- `privacy_activities` / `business_privacy_activities`;

are nested as one array item instead of three independent `[contextKey, tableName, selectColumns]` tuples.

The subsequent `specs.map(async s => ...)` expects each item to be a three-field tuple. For the nested item, `s[1]` and `s[2]` are undefined, so these three data sources are not loaded into the specialist context as intended. This weakens compliance, tax and privacy analysis because the orchestrator may not see the existing business records.

## Candidate change

The candidate removes the extra nesting and matching closing bracket only. No queries, table columns, permissions, prompts, queue behavior, or provider calls are changed.

## Tests

`tests/orchestrator-context-specs.test.mjs` extracts and evaluates the actual source array. It checks:
- all 14 context sources are independent three-field tuples;
- product compliance, tax scenarios and privacy activities map to the intended tables;
- expected grounding columns are present.

The GitHub Actions workflow is source-only and does not connect to Supabase or invoke Yandex.

## Production boundary

No production function, database row, queue, cron job, secret, or deployment was changed. The live orchestrator source remains unchanged. Deployment requires separate review and explicit approval.


## Additional live schema verification

After preparing the candidate, its 14 table/column definitions were compared read-only against `information_schema.columns` in the active Supabase project. All 14 sources passed; no selected column was missing. A further isolated runtime check confirms 14 tuples, three-string tuple shape, unique context keys, unique table names, and all three corrected mappings (7/7 checks). This validates the candidate's declared context field names against the current schema, but does not execute the orchestrator or prove that authenticated row-level access succeeds. GitHub Actions currently shows no run/status for the test commit; CI remains unconfirmed.