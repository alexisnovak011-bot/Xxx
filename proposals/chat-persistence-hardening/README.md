# Chat persistence hardening proposal

Status: **proposal only — not deployed**.

## Findings
The live frontend awaited `persistChatMessage("user", ...)` before entering the `try/catch` around the main chat request. The persistence helper itself did not catch exceptions. A thrown workspace lookup or insert exception could therefore abort the send flow before `jarvis-brain` is invoked. The send button was also disabled only after that await, allowing a short double-submit window.

## Candidate changes
- Move all chat workflow operations under the main `try/catch`.
- Disable the send button before the first awaited persistence operation.
- Make persistence return an explicit boolean and catch its own failures.
- Continue the AI request if message persistence fails, but report that history is incomplete instead of claiming it was saved.
- Reuse the same resolved workspace context for both message inserts to avoid repeated membership lookup.
- Report success only when both user and assistant messages were persisted.

## Safety
- Does not weaken RLS or alter database schema.
- Does not change AI prompts, providers, billing, OAuth, or business data.
- Does not automatically retry inserts, avoiding duplicate rows when a network timeout occurs after a successful server-side commit.
- Not deployed to Supabase or Render.

## Required verification
1. Type-check the wrapped Edge Function source and extract/validate the HTML payload.
2. Test insert success for both message roles using an isolated authenticated test workspace.
3. Test insert failure and workspace lookup failure; verify the AI response path is still handled and the UI reports incomplete history.
4. Test rapid double taps; confirm only one request is active.
5. Verify the rows can be reloaded and RLS still isolates the workspace.
