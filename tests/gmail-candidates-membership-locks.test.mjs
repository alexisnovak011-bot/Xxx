import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source=readFileSync(new URL("../supabase/functions/jarvis-gmail-candidates/index.ts",import.meta.url),"utf8");
const between=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+1);assert.notEqual(i,-1);assert.notEqual(j,-1);return source.slice(i,j);};
test("membership role is selected and locked FOR SHARE",()=>{assert.match(source,/select role from public\.business_workspace_members[\s\S]{0,180}for share/i);});
test("sync performs membership lock inside the same transaction as candidate writes",()=>{const block=between('if(action==="sync")','if(action==="promote")');assert.match(block,/sql\.begin\(async\(tx:any\)=>/);assert.match(block,/requireWorkspaceRoleTx\(tx,workspaceId,userId,\["owner","admin","member"\]\)/);assert.ok(block.indexOf("requireWorkspaceRoleTx")<block.indexOf("insert into public.gmail_action_candidates"));assert.match(block,/tx\.unsafe\(\x60insert into public\.gmail_action_candidates/);});
test("sync locks the connected Gmail integration in its transaction",()=>{const block=between('if(action==="sync")','if(action==="promote")');assert.match(block,/from private\.gmail_integrations[\s\S]{0,180}for share/i);});
test("promote rechecks owner/admin inside transaction before project and candidate mutations",()=>{const block=between('if(action==="promote")','if(action==="review")');assert.match(block,/sql\.begin\(async\(tx:any\)=>/);assert.ok(block.indexOf('requireWorkspaceRoleTx(tx,workspaceId,userId,["owner","admin"])')<block.indexOf("select id from public.business_projects"));assert.ok(block.indexOf('requireWorkspaceRoleTx(tx,workspaceId,userId,["owner","admin"])')<block.indexOf("for update"));});
test("review rechecks owner/admin inside transaction before candidate lock",()=>{const block=between('if(action==="review")','if(action==="list")');assert.ok(block.indexOf('requireWorkspaceRoleTx(tx,workspaceId,userId,["owner","admin"])')<block.indexOf("for update"));});
test("revoked membership and demoted role return 403",()=>{assert.ok(source.includes('m==="workspace_access_revoked"||m==="owner_or_admin_required"'));assert.ok(source.includes('json({error:"workspace_access_denied"},403)'));});
test("external task actions still require separate approval",()=>{assert.match(source,/approvalRequired=externalAction/);assert.match(source,/action_approvals/);assert.match(source,/awaiting_approval/);});
test("explicit confirmation and approved-candidate requirement remain",()=>{assert.match(source,/body\.confirm!==true/);assert.match(source,/candidate_must_be_approved_first/);});

test("Gmail candidate authentication request has a bounded timeout", () => {
  assert.match(source, /auth\/v1\/user[\s\S]*?AbortSignal\.timeout\(10000\)/);
});
