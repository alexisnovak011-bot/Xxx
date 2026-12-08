# Gmail intelligence membership guard (proposal only)

## Finding

Live `jarvis-gmail-intelligence v3` authenticates the user and checks workspace membership before reading pending Gmail messages and sending them to Yandex AI. Analysis can take time. Before this proposal, the persistence transaction did not recheck workspace membership or the connected integration status. If membership was revoked during analysis, results could still be saved after revocation.

## Candidate change

Immediately inside the transaction that writes `private.gmail_message_analysis`, the candidate:
- rechecks current workspace membership using `FOR SHARE`;
- rechecks that the same Gmail integration still belongs to this user/workspace and remains connected, also using `FOR SHARE`;
- aborts the transaction if either condition is no longer true;
- returns 403 for revoked workspace access and 409 if the Gmail integration is no longer connected.

The row locks make the authorization decision and subsequent writes atomic relative to concurrent membership/integration changes. No AI retry or extra Yandex request is introduced. Existing analysis still occurs before the transaction.

## Scope and safety

- Candidate branch: `proposal/gmail-intelligence-membership-guard`
- Production function remains `jarvis-gmail-intelligence v3`.
- No Gmail messages were read from live tables, no Yandex calls were made, no Supabase writes or deployments were performed.
- Candidate is not deployed.

## Validation

Run `node --test tests/gmail-intelligence-membership-guard.test.mjs`.
Deno typecheck and authenticated Gmail-analysis end-to-end testing remain unverified.
