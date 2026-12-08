import test from "node:test";
import assert from "node:assert/strict";
import postgres from "postgres";

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl) throw new Error("TEST_DATABASE_URL is required for the PostgreSQL concurrency test");
const sql = postgres(databaseUrl, { max: 10, prepare: false });
const userId = "00000000-0000-0000-0000-000000000010";
const workspaceId = "00000000-0000-0000-0000-000000000020";

async function resetSchema() {
  await sql.unsafe("drop schema if exists google_refresh_test cascade");
  await sql.unsafe("create schema google_refresh_test");
  await sql.unsafe("create table google_refresh_test.members (user_id uuid not null,workspace_id uuid not null,primary key(user_id,workspace_id))");
  await sql.unsafe("create table google_refresh_test.integrations (id uuid primary key,user_id uuid not null,workspace_id uuid not null,provider text not null,access_token text not null,refresh_token text not null,expires_at timestamptz not null,status text not null,unique(user_id,provider,workspace_id))");
  await sql.unsafe("insert into google_refresh_test.members values ($1::uuid,$2::uuid)", [userId,workspaceId]);
  await sql.unsafe("insert into google_refresh_test.integrations values ($1::uuid,$2::uuid,$3::uuid,'google','expired-access','refresh-1',now()-interval '1 minute','connected')", ["00000000-0000-0000-0000-000000000030",userId,workspaceId]);
}

test("Calendar and Gmail Sync serialize refreshes on the same Google integration row", async (t) => {
  await resetSchema();
  let providerCalls = 0;

  async function providerRefresh() {
    providerCalls++;
    await new Promise((resolve) => setTimeout(resolve, 100));
    return "access-" + providerCalls;
  }
  async function calendarRefresh() {
    return await sql.begin(async (tx) => {
      const rows = await tx.unsafe("select access_token,refresh_token,expires_at,status from google_refresh_test.integrations where user_id=$1::uuid and workspace_id=$2::uuid and provider='google' for update", [userId,workspaceId]);
      const row = rows[0];
      if (!row || row.status !== "connected") return null;
      if (new Date(row.expires_at).getTime() > Date.now() + 60000) return String(row.access_token);
      const next = await providerRefresh();
      await tx.unsafe("update google_refresh_test.integrations set access_token=$1,expires_at=now()+interval '1 hour' where user_id=$2::uuid and workspace_id=$3::uuid and provider='google'", [next,userId,workspaceId]);
      return next;
    });
  }
  async function gmailRefresh() {
    return await sql.begin(async (tx) => {
      const membership = await tx.unsafe("select 1 from google_refresh_test.members where user_id=$1::uuid and workspace_id=$2::uuid for share", [userId,workspaceId]);
      if (!membership.length) throw new Error("workspace_access_revoked");
      const rows = await tx.unsafe("select access_token,refresh_token,expires_at,status from google_refresh_test.integrations where user_id=$1::uuid and workspace_id=$2::uuid and provider='google' for update", [userId,workspaceId]);
      const row = rows[0];
      if (!row || row.status !== "connected") return null;
      if (new Date(row.expires_at).getTime() > Date.now() + 120000) return String(row.access_token);
      const next = await providerRefresh();
      await tx.unsafe("update google_refresh_test.integrations set access_token=$1,expires_at=now()+interval '1 hour' where user_id=$2::uuid and workspace_id=$3::uuid and provider='google'", [next,userId,workspaceId]);
      return next;
    });
  }

  t.after(async () => {
    await sql.unsafe("drop schema if exists google_refresh_test cascade");
    await sql.end();
  });

  const [calendarToken,gmailToken] = await Promise.all([calendarRefresh(),gmailRefresh()]);
  assert.equal(providerCalls,1);
  assert.equal(calendarToken,gmailToken);
  assert.equal(calendarToken,"access-1");
});

test("workspace revocation waits for a Gmail refresh that already holds membership FOR SHARE", async (t) => {
  await resetSchema();
  let releaseRefresh;
  let signalMembershipLocked;
  const waitForRelease = new Promise((resolve) => { releaseRefresh = resolve; });
  const membershipLocked = new Promise((resolve) => { signalMembershipLocked = resolve; });
  let revoked = false;

  const refresh = sql.begin(async (tx) => {
    const membership = await tx.unsafe("select 1 from google_refresh_test.members where user_id=$1::uuid and workspace_id=$2::uuid for share", [userId,workspaceId]);
    if (!membership.length) throw new Error("workspace_access_revoked");
    signalMembershipLocked();
    await waitForRelease;
    await tx.unsafe("select id from google_refresh_test.integrations where user_id=$1::uuid and workspace_id=$2::uuid and provider='google' for update", [userId,workspaceId]);
    await tx.unsafe("update google_refresh_test.integrations set access_token='access-after-refresh',expires_at=now()+interval '1 hour' where user_id=$1::uuid and workspace_id=$2::uuid and provider='google'", [userId,workspaceId]);
  });

  await membershipLocked;
  const revoke = sql.begin(async (tx) => {
    await tx.unsafe("delete from google_refresh_test.members where user_id=$1::uuid and workspace_id=$2::uuid", [userId,workspaceId]);
    revoked = true;
  });
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(revoked,false);
  releaseRefresh();
  await Promise.all([refresh,revoke]);
  assert.equal(revoked,true);

  t.after(async () => {
    await sql.unsafe("drop schema if exists google_refresh_test cascade");
    await sql.end();
  });
});

test("Gmail refresh refuses to call the provider after membership has already been revoked", async (t) => {
  await resetSchema();
  await sql.unsafe("delete from google_refresh_test.members where user_id=$1::uuid and workspace_id=$2::uuid", [userId,workspaceId]);
  let providerCalls = 0;
  await assert.rejects(async () => {
    await sql.begin(async (tx) => {
      const membership = await tx.unsafe("select 1 from google_refresh_test.members where user_id=$1::uuid and workspace_id=$2::uuid for share", [userId,workspaceId]);
      if (!membership.length) throw new Error("workspace_access_revoked");
      providerCalls++;
    });
  }, /workspace_access_revoked/);
  assert.equal(providerCalls,0);
  t.after(async () => {
    await sql.unsafe("drop schema if exists google_refresh_test cascade");
    await sql.end();
  });
});
