# Memory embedding combined fix proposal

Status: isolated proposal only; not deployed to Supabase.

## Confirmed findings

The live `jarvis-memory-embeddings v3` had two independent defects:

1. Both indexing paths awaited their save RPC but ignored its boolean result. They could count a chunk as indexed even when the RPC returned `false`.
2. The authenticated-user path used a malformed Bearer expression that matched a literal backslash followed by `s`, rather than whitespace. A normal `Authorization: Bearer <token>` header could therefore be rejected.

## Combined candidate

This branch now contains both corrections:

- Worker and authenticated-user indexing increment `indexed` only when the corresponding save RPC returns literal boolean `true`; otherwise the chunk increments `skipped`.
- The authenticated-user path uses the correct `/^Bearer\\s+/i` parser.
- A regression assertion covers the Bearer parser alongside the save-result assertions.
- Semantic search and embedding generation are unchanged.

The candidate was reconciled against the separate `proposal/memory-embedding-auth-fix` branch. That separate branch must not be merged over this file without preserving the save-result checks; this branch now carries both changes.

## Validation and limitations

- Seven source-level assertions were checked against the current branch contents and passed (7/7).
- A GitHub Actions run for the latest combined commit was not returned by the Actions API, so this is not reported as a CI pass.
- Deno typecheck, authenticated indexing E2E, semantic-search E2E, and live memory-data checks remain unverified.
- Production remains `jarvis-memory-embeddings v3`; no deployment, indexing run, Yandex call, or database write was performed.

## Safety

This is an isolated source proposal only. No secrets or memory contents were added to GitHub. Do not deploy until the full Edge Function is typechecked and tested against a disposable environment.
