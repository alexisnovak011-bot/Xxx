# Todoist token refresh concurrency fix

Status: isolated proposal only; not deployed.

## Confirmed live defect

The live `jarvis-todoist v2` handler reads the current refresh token and calls the Todoist token endpoint before opening its database transaction. Only after the provider response does it create replacement Vault secrets, delete the previous secrets, and update `private.todoist_integrations`.

Two requests that observe an expired access token can therefore refresh concurrently using the same refresh token. If Todoist rotates refresh tokens, one request can invalidate the other or the two transactions can race while replacing Vault secret references.

## Candidate correction

- Fast-path a still-valid access token.
- For an expired token, open a database transaction and select the unique integration row for the authenticated user using `FOR UPDATE`.
- Re-read the current access-token reference and expiry after obtaining the lock. If another request has already refreshed it, return that token without making another provider request.
- Otherwise read the current refresh token and call Todoist while the integration row remains locked.
- Create replacement Vault secrets and update the integration row in the same transaction. Delete the old access token only after a successful provider response; replace the refresh token only when Todoist returns a new one.
- Mark the integration `needs_reauth` only for `invalid_grant` or a missing refresh token. Transient provider/network failures return a retryable 502 and leave existing credentials intact.

This serializes concurrent refreshes for one integration. The second request waits, re-reads the row, and uses the first request's newly stored access token.

## Validation

- Six Node regression tests passed, and GitHub Actions run `48128716729` also passed Deno 2.9.8 typechecking for `jarvis-todoist/index.ts`. The first Deno run exposed an inferred map type in the existing OAuth client-credentials helper; explicit `Map<string,string>` and return typing corrected it.
- GitHub Actions workflow: `.github/workflows/todoist-token-refresh-lock-proposal.yml`.
- Disposable PostgreSQL testing and authenticated concurrent Todoist refresh testing remain unverified.
- No Todoist API calls, OAuth flows, Vault writes, Supabase database changes, or deployments were performed while preparing this proposal.

## Deployment constraints

Do not deploy this Edge Function alone until the SQL/runtime assumptions have been checked against the live project and the concurrent refresh behavior has been tested in an isolated environment. Production remains `jarvis-todoist v2`.
