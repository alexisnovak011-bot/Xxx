# Proposal: fix Bearer authorization parsing in memory embeddings

Status: candidate only; not deployed.

## Confirmed defect

The production `jarvis-memory-embeddings v3` source contains:

```ts
authorization.replace(/^Bearer\\s+/i, "").trim()
```

The regular expression has two backslashes in its source. In a JavaScript regular-expression literal, this matches a literal backslash followed by `s`, not whitespace. A normal header such as `Bearer <token>` is therefore not stripped. The endpoint then passes the entire `Bearer <token>` string to Supabase Auth as the token, which can cause authentication failure for the user-facing `index` and `search` actions.

The worker-token indexing path is separate and does not use this Authorization parsing branch.

## Candidate change

The candidate changes the expression to:

```ts
authorization.replace(/^Bearer\s+/i, "").trim()
```

No other function behavior is intentionally changed.

## Tests

`tests/memory-embedding-auth.test.mjs` extracts and executes the actual regex from the function source. It checks:
- standard, lowercase and uppercase Bearer prefixes;
- unrelated authorization schemes are not stripped;
- the source expression uses a whitespace matcher rather than a literal backslash-s matcher.

The GitHub Actions workflow is source-only and does not call Supabase or Yandex.

## Production boundary

No live function, database row, embedding, queue, cron job, secret, or deployment was changed. Production remains `jarvis-memory-embeddings v3`. Deployment requires separate review and explicit approval.

## Integration note

This branch is the original isolated Bearer-parser fix. It is retained as audit history, but it is superseded for combined integration by `proposal/memory-embedding-save-result`, which now includes both this Bearer fix and the save-result accounting fix plus a regression assertion. Do not merge this branch over the combined branch's `jarvis-memory-embeddings` source, because doing so could discard the save-result correction.
