# Memory embedding save-result validation (proposal only)

## Finding

Both indexing paths in the live `jarvis-memory-embeddings v3` awaited their save RPC but ignored its boolean result. They incremented `indexed` and returned a success count even when the RPC returned `false` (for example, if the chunk had been deleted or was no longer eligible between listing and saving).

## Candidate change

The isolated proposal checks that the worker RPC and authenticated-user RPC each return literal boolean `true` before incrementing the indexed count. A false result increments `skipped` instead. Responses now expose both counts. Exceptions continue through the existing error path.

The semantic-search branch and embedding generation are unchanged.

## Scope and safety

- Candidate branch: `proposal/memory-embedding-save-result`
- Production function remains `jarvis-memory-embeddings v3`.
- No Yandex API calls, Supabase writes, indexing runs, data changes, or deployments were performed.
- No secrets or memory contents were added to the repository.
- Candidate is not deployed.

## Validation

Run `node --test tests/memory-embedding-save-result.test.mjs`.
Deno typecheck and authenticated indexing end-to-end testing remain unverified.
