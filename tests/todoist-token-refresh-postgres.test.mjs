import test from "node:test";
import assert from "node:assert/strict";
import postgres from "postgres";

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl) throw new Error("TEST_DATABASE_URL is required for the PostgreSQL concurrency test");
const sql = postgres(databaseUrl, { max: 10, prepare: false });

test("parallel Todoist refreshes serialize and only the first calls the provider", async (t) => {
  await sql.unsafe("drop schema if exists todoist_refresh_test cascade");
  await sql.unsafe("create schema todoist_refresh_test");
  await sql.unsafe("create table todoist_refresh_test.integrations (user_id uuid primary key, access_token text not null, refresh_token text not null, expires_at timestamptz not null, status text not null)");
  await sql.unsafe("insert into todoist_refresh_test.integrations values ($1::uuid,'expired-access','refresh-1',now()-interval '1 minute','connected')", ["00000000-0000-0000-0000-000000000001"]);
  let providerCalls = 0;

  async function refresh() {
    return await sql.begin(async (tx) => {
      const rows = await tx.unsafe("select user_id,access_token,refresh_token,expires_at,status from todoist_refresh_test.integrations where user_id=$1::uuid for update", ["00000000-0000-0000-0000-000000000001"]);
      const row = rows[0];
      if (!row || row.status !== "connected") return null;
      if (new Date(row.expires_at).getTime() > Date.now() + 60000) return String(row.access_token);
      providerCalls++;
      await new Promise((resolve) => setTimeout(resolve, 100));
      const nextAccess = "access-" + providerCalls;
      const nextRefresh = "refresh-" + providerCalls;
      await tx.unsafe("update todoist_refresh_test.integrations set access_token=$1,refresh_token=$2,expires_at=now()+interval '1 hour' where user_id=$3::uuid", [nextAccess, nextRefresh, "00000000-0000-0000-0000-000000000001"]);
      return nextAccess;
    });
  }

  t.after(async () => {
    await sql.unsafe("drop schema if exists todoist_refresh_test cascade");
    await sql.end();
  });

  const [first, second] = await Promise.all([refresh(), refresh()]);
  assert.equal(providerCalls, 1);
  assert.equal(first, second);
  assert.equal(first, "access-1");
});
