# Chat persistence hardening proposal

Status: **proposal only — not deployed**.

## Findings
The live frontend awaited `persistChatMessage("user", ...)` before entering the main `try/catch`. The persistence helper itself did not catch exceptions. A thrown workspace lookup or insert exception could therefore abort the send flow before `jarvis-brain` is invoked. The send button was also disabled only after an awaited operation, allowing a short double-submit window.

## Candidate changes
- Move auth, workspace lookup, AI invocation, and persistence under one `try/catch/finally` flow.
- Disable the send button before the first await.
- Make persistence return an explicit boolean and catch its own failures.
- Continue the AI request if message persistence fails, but report incomplete history instead of claiming it was saved.
- Reuse the same resolved workspace context for both message inserts.
- Report full success only when both user and assistant messages were persisted.
- Mirror the exact same HTML payload in both `business-jarvis-app` and `business-jarvis-web` Edge Function candidates.

## Safety
- Does not weaken RLS or alter database schema.
- Does not change AI prompts, providers, billing, OAuth, or business data.
- Does not automatically retry inserts, avoiding duplicate rows when a network timeout occurs after a successful server-side commit.
- Not deployed to Supabase or Render.

## Verification included
A Node.js built-in test suite and GitHub Actions workflow check:
1. Both Edge Function wrappers parse and serve byte-identical HTML.
2. Persistence catches exceptions, returns explicit success/failure, and makes one insert attempt only.
3. The send flow disables the button before auth lookup, keeps auth inside try/finally, checks both save outcomes, and always restores the button.

These are source-regression tests, not browser or live Supabase integration tests.

## Still required before production
1. Deno/Edge Function type-check and browser runtime testing.
2. Isolated authenticated test workspace: successful inserts for both roles.
3. Insert failure and workspace lookup failure; verify the UI still reports status accurately.
4. Rapid double tap; confirm only one request is active.
5. Reload chat history and verify RLS still isolates the workspace.
