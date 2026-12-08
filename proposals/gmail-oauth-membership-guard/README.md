# Gmail OAuth membership guard (proposal only)

## Finding

The live `jarvis-gmail-oauth v5` start action checks that the authenticated user belongs to the requested workspace before redirecting to Google. However, the callback may be opened several minutes later. Before this proposal, the callback consumed the one-time state and saved Google access/refresh tokens without checking whether the user was still a workspace member.

If workspace access was revoked while Google consent was open, the callback could leave a new integration and Vault secrets associated with a workspace the user no longer belongs to. The Gmail sync endpoint separately checks current workspace membership, so this finding does not establish that the removed user can continue syncing mail.

## Candidate change

The isolated candidate rechecks membership inside the same database transaction that stores tokens, using a row lock (`FOR SHARE`). If membership is absent, it stops before creating Vault secrets and returns a safe Russian message. This closes the callback gap for membership revocation that completed before the callback transaction obtains its lock.

## Scope and safety

- Candidate branch: `proposal/gmail-oauth-membership-guard`
- Production function remains `jarvis-gmail-oauth v5`.
- No Supabase writes, OAuth requests, Google token exchanges, Vault changes, or deployments were performed.
- No secrets or personal data are included.
- The change is not deployed and must not be treated as production behavior.

## Validation

Run `node --test tests/gmail-oauth-membership-guard.test.mjs`.
Deno typecheck and authenticated OAuth end-to-end testing remain unverified.
