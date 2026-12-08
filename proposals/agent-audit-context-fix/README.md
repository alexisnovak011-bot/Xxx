# Proposal: preserve specialist identity in audit context

Status: candidate only; not deployed.

## Confirmed defect

The production `jarvis-workflow-coordinator` v1 `compactRun()` mapped:

```ts
role: run?.workflow_stage || run?.agent_key || "unknown"
```

Every specialist run has the shared stage `specialist`, so the independent auditor received each specialist as role `specialist` instead of its actual identity (for example `finance_analyst` or `supplier_scout`). This loses provenance and makes it harder for the auditor to attribute findings and compare specialist outputs.

## Candidate change

The candidate preserves three separate fields:
- `role` — actual agent key;
- `agent_key` — explicit agent identity;
- `workflow_stage` — workflow phase.

The existing summary, facts, unknowns, recommendations, risks, and audit fields remain unchanged.

## Tests

`tests/agent-audit-context.test.mjs` executes the actual extracted `compactRun()` function and checks:
- two different specialists retain distinct identities despite sharing stage `specialist`;
- auditor identity and verdict remain available;
- missing metadata becomes explicit `unknown`.

The GitHub Actions workflow is source-only. It does not call Supabase or Yandex AI.

## Production boundary

No Supabase function, database row, queue, cron job, Render service, secret, or paid AI provider was changed or invoked. Production remains `jarvis-workflow-coordinator v1`. Deployment requires separate review and explicit approval.
