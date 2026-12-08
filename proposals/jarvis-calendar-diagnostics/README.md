# Proposed diagnostics patch: Google Calendar

Status: **proposal only — not deployed to Supabase or Render**.

## Why this exists
On 08.12.2026 the live `jarvis-calendar v2` endpoint returned HTTP 502 on two user requests. The live handler maps a non-2xx Google Calendar API response to `google_calendar_api_error`, but current runtime logs contain only boot/shutdown events. The exact upstream Google error is therefore not recoverable from the retained logs.

## Change
This candidate adds structured, sanitized diagnostics for the Google Calendar API failure branch:
- upstream HTTP status;
- Google error code and status;
- up to three provider reason codes;
- a message capped at 500 characters.

It does not log access tokens, refresh tokens, authorization headers, event data, email addresses, or request payloads. Provider error text is sanitized to redact email addresses, bearer/access-token patterns, URLs, and control characters, then capped at 500 characters. It preserves the existing 502 response and read-only calendar behavior while returning provider status/reason to the UI.

## Added source tests
A Node.js built-in test suite checks redaction of email/token/URL patterns, control-character removal, the 500-character cap, and that both the response and structured log use the sanitized message. These are source-level tests, not live Google API tests.

## Verification required before deployment
1. Type-check with the project's pinned Deno/runtime dependency set.
2. Exercise a successful list request with the authorized Google account.
3. Exercise an intentionally invalid/unauthorized Google API response in a non-production test environment.
4. Confirm diagnostics contain no tokens or personal event data.
5. Confirm the UI displays the useful provider message.
6. Only then consider a separately approved production deployment.

No production data, secrets, OAuth grants, or deployed functions were changed while preparing this proposal.

## Latest verification note
- The sanitizer was executed directly in an isolated JavaScript runtime against synthetic email, Bearer token, Google `ya29.*` token, URL, newline/control-character and overlength inputs. All 12 source-level checks passed.
- GitHub Actions run `48119368443` passed the 12 source-level checks on the tested candidate commit. This does not replace Deno typecheck or live Google API testing.
- Live Supabase was re-read: `jarvis-calendar v2` remains unchanged and does not contain the sanitizer.
- This proposal does not fix the separately confirmed token-refresh concurrency race. Calendar and Gmail Sync both update the same `private.gmail_integrations` token fields; their refresh paths must be hardened together in a separate combined proposal.
