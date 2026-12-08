# Proposal: fix memory deletion intent and confirmation matching

Status: candidate only; not deployed.

## Confirmed defect

In production `jarvis-brain v49`, two regular-expression literals contain doubled backslashes before `s`:
- `isMemoryDeleteRequest()`;
- `isMemoryDeleteConfirmation()`.

In a JavaScript regex literal, `\\s` matches a literal backslash followed by `s`, not whitespace. As a result, ordinary Russian deletion requests and explicit confirmations may not be recognized by these functions. This can prevent the intended deletion flow from starting; no deletion was performed during this review.

The separate `memoryDeleteTarget()` cleanup regexes were inspected and use normal whitespace patterns; they are not changed by this proposal.

## Candidate change

The candidate changes only the two malformed regex literals to use `\s` whitespace patterns. No deletion behavior, database operation, confirmation policy, or memory content is changed.

## Tests

`tests/brain-memory-delete-regex.test.mjs` extracts and executes the actual functions from the candidate TypeScript source. It covers:
- common Russian deletion requests;
- unrelated messages that must not trigger deletion;
- explicit confirmation phrases;
- unrelated replies that must not count as confirmation.

The GitHub Actions workflow is source-only and does not connect to Supabase or modify memory.

## Production boundary

No memory records were read for content or deleted, no database writes were made, and no function was deployed. Production remains `jarvis-brain v49`. Deployment requires separate review and explicit approval.
