import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import postgres from "postgres";

const migration = readFileSync("supabase/migrations/20261208235000_plan_builder_atomic_save.sql", "utf8");
const source = readFileSync("supabase/functions/jarvis-plan-builder/index.ts", "utf8");
const ui = readFileSync("index.html", "utf8");

test("main RPC remains SECURITY INVOKER with a fixed empty search_path and authenticated-only grant", () => {
  const rpc = migration.slice(migration.indexOf("CREATE OR REPLACE FUNCTION public.jarvis_create_business_plan_draft_atomic"));
  assert.match(rpc, /security invoker/i);
  assert.match(rpc, /set search_path = ''/i);
  assert.match(rpc, /revoke all on function public\.jarvis_create_business_plan_draft_atomic[\s\S]*?from public, anon/i);
  assert.match(rpc, /grant execute on function public\.jarvis_create_business_plan_draft_atomic[\s\S]*?to authenticated/i);
});

test("membership lock helper is narrowly scoped and does not grant client UPDATE", () => {
  assert.match(migration, /CREATE OR REPLACE FUNCTION private\.jarvis_lock_workspace_write_membership[\s\S]*?SECURITY DEFINER[\s\S]*?auth\.uid\(\)[\s\S]*?role IN \('owner','admin','member'\)[\s\S]*?FOR SHARE/i);
  assert.match(migration, /REVOKE ALL ON FUNCTION private\.jarvis_lock_workspace_write_membership\(uuid\) FROM PUBLIC, anon/i);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION private\.jarvis_lock_workspace_write_membership\(uuid\) TO authenticated/i);
  assert.match(migration, /IF NOT private\.jarvis_lock_workspace_write_membership\(v_workspace_id\)/i);
});

test("idempotency key is stored under a workspace/project-scoped unique index", () => {
  assert.match(migration, /add column if not exists idempotency_key uuid/i);
  assert.match(migration, /create unique index if not exists business_plans_idempotency_key_uidx[\s\S]*?\(user_id, workspace_id, project_id, idempotency_key\)/i);
  assert.match(migration, /on conflict \(user_id, workspace_id, project_id, idempotency_key\)\s+do nothing/i);
  assert.match(migration, /was_existing', true/i);
});

test("database forces every generated plan to remain a draft", () => {
  assert.match(migration, /p_plan->>'name'[\s\S]*?'draft'[\s\S]*?p_plan->>'objective'/i);
  assert.doesNotMatch(migration, /coalesce\(p_plan->>'status'/i);
  assert.match(source, /status:"draft"/);
});

test("caller identity, project workspace and audit action type are validated", () => {
  assert.match(migration, /v_user_id is distinct from auth\.uid\(\)/i);
  assert.match(migration, /business_projects[\s\S]*?p\.workspace_id = v_workspace_id/i);
  assert.match(migration, /business_plan_draft_generated/);
});

test("Edge Function validates and checks the idempotency key before calling Yandex", () => {
  assert.match(source, /body\.idempotency_key/);
  assert.match(source, /business_plans\?[\s\S]*?idempotency_key/);
  assert.ok(source.indexOf("idempotency_key") < source.indexOf("https://ai.api.cloud.yandex.net"));
  assert.match(source, /p_idempotency_key:idempotencyKey/);
  assert.match(source, /saved\.was_existing===true/);
});

test("frontend reuses a stable key for retries and clears it only after success", () => {
  assert.match(ui, /bjPlanDraftRequest/);
  assert.match(ui, /crypto\.randomUUID\(\)/);
  assert.match(ui, /idempotency_key:idempotencyKey/);
  assert.match(ui, /sessionStorage\.removeItem\("bjPlanDraftRequest"\)/);
});

test("plan and audit record are inserted in one transaction; duplicates do not create a second audit row", () => {
  assert.match(migration, /insert into public\.business_plans[\s\S]*?returning \* into v_plan/i);
  assert.match(migration, /if not found then[\s\S]*?was_existing', true[\s\S]*?end if;/i);
  assert.match(migration, /insert into public\.action_logs/i);
  assert.match(migration, /was_existing', false/i);
});

test("migration executes on PostgreSQL 16 with RLS, idempotency and rollback semantics", { skip: !process.env.TEST_DATABASE_URL }, async () => {
  const admin = postgres(process.env.TEST_DATABASE_URL, { max: 1 });
  const dbName = "plan_builder_" + process.pid + "_" + randomUUID().replaceAll("-", "");
  let db;
  try {
    await admin.unsafe(`
      DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
      DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await admin.unsafe('CREATE DATABASE "' + dbName + '"');
    db = postgres(process.env.TEST_DATABASE_URL, { database: dbName, max: 1 });

    await db.unsafe(`
      CREATE SCHEMA auth;
      CREATE SCHEMA private;
      CREATE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE
      AS $auth$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $auth$;

      CREATE TABLE public.business_workspace_members (
        workspace_id uuid NOT NULL,
        user_id uuid NOT NULL,
        role text NOT NULL CHECK (role IN ('owner','admin','member','viewer')),
        PRIMARY KEY (workspace_id,user_id)
      );
      CREATE TABLE public.business_projects (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL,
        workspace_id uuid NOT NULL
      );
      CREATE TABLE public.business_plans (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL,
        workspace_id uuid NOT NULL,
        project_id uuid,
        name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 200),
        plan_type text NOT NULL CHECK (plan_type IN ('30_day','90_day','custom')),
        status text NOT NULL CHECK (status IN ('draft','active','paused','completed','archived')),
        objective text,
        start_date date,
        end_date date,
        baseline_metrics jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(baseline_metrics)='object'),
        target_metrics jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(target_metrics)='object'),
        review_notes text,
        draft_tasks jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(draft_tasks)='array'),
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE public.action_logs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL,
        workspace_id uuid NOT NULL,
        action_type text NOT NULL,
        description text CHECK (description IS NULL OR description <> 'force rollback'),
        input_data jsonb NOT NULL DEFAULT '{}'::jsonb,
        result_data jsonb NOT NULL DEFAULT '{}'::jsonb,
        status text NOT NULL DEFAULT 'completed',
        created_at timestamptz NOT NULL DEFAULT now()
      );
      ALTER TABLE public.business_workspace_members ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.business_projects ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.business_plans ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.action_logs ENABLE ROW LEVEL SECURITY;
      CREATE POLICY members_self_select ON public.business_workspace_members FOR SELECT TO authenticated USING (user_id=auth.uid());
      CREATE POLICY projects_owner ON public.business_projects FOR SELECT TO authenticated USING (user_id=auth.uid());
      CREATE POLICY plans_owner ON public.business_plans FOR ALL TO authenticated USING (user_id=auth.uid()) WITH CHECK (user_id=auth.uid());
      CREATE POLICY logs_owner ON public.action_logs FOR ALL TO authenticated USING (user_id=auth.uid()) WITH CHECK (user_id=auth.uid());
      GRANT USAGE ON SCHEMA public, auth, private TO authenticated;
      GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
      GRANT SELECT ON public.business_workspace_members TO authenticated;
      GRANT SELECT, INSERT, UPDATE ON public.business_projects, public.business_plans, public.action_logs TO authenticated;
    `);

    try {
      await db.unsafe(migration);
    } catch (error) {
      console.error("PLAN_BUILDER_MIGRATION_SQL_ERROR", {
        message: error.message,
        position: error.position,
        detail: error.detail,
        hint: error.hint,
        where: error.where,
      });
      throw error;
    }
    const userId = randomUUID(), workspaceId = randomUUID(), projectId = randomUUID();
    // Seed the project as the database owner before switching to the RLS-limited role.
    await db.unsafe("INSERT INTO public.business_projects(id,user_id,workspace_id) VALUES($1::uuid,$2::uuid,$3::uuid)", [projectId,userId,workspaceId]);
    await db.unsafe("INSERT INTO public.business_workspace_members(workspace_id,user_id,role) VALUES($1::uuid,$2::uuid,'owner')", [workspaceId,userId]);
    await db.unsafe("SET ROLE authenticated");
    await db.unsafe("SELECT set_config('request.jwt.claim.sub',$1,false)", [userId]);

    const plan = {
      user_id:userId, workspace_id:workspaceId, project_id:projectId,
      name:"Test plan", plan_type:"30_day", status:"active", objective:"Test atomic save",
      baseline_metrics:{}, target_metrics:{}, draft_tasks:[{title:"One task"}]
    };
    const action = {
      user_id:userId, workspace_id:workspaceId, action_type:"business_plan_draft_generated",
      description:"Generated test draft", input_data:{}, result_data:{task_count:1}
    };
    const key = randomUUID();
    const membershipPrivileges = await db.unsafe("SELECT has_table_privilege(current_user,'public.business_workspace_members','UPDATE') AS can_update");
    assert.equal(membershipPrivileges[0].can_update,false);
    const invoke = async (p=plan,a=action,k=key) => {
      try {
        const rows = await db.unsafe(
          "SELECT public.jarvis_create_business_plan_draft_atomic($1::jsonb,$2::jsonb,$3::uuid) AS result",
          [p,a,k]
        );
        return typeof rows[0].result === "string" ? JSON.parse(rows[0].result) : rows[0].result;
      } catch (error) {
        console.error("PLAN_BUILDER_RPC_SQL_ERROR", {
          message: error.message,
          position: error.position,
          detail: error.detail,
          hint: error.hint,
          where: error.where,
        });
        throw error;
      }
    };

    const first = await invoke();
    assert.equal(first.was_existing,false);
    assert.equal(first.plan.status,"draft");
    assert.equal(first.plan.draft_tasks.length,1);

    // The SECURITY DEFINER helper must hold the caller's membership row lock
    // through the surrounding transaction without granting UPDATE to authenticated.
    const observer = postgres(process.env.TEST_DATABASE_URL, { database: dbName, max: 1 });
    let releaseMembershipLock;
    let signalMembershipLocked;
    const membershipLocked = new Promise(resolve => { signalMembershipLocked = resolve; });
    const waitForRelease = new Promise(resolve => { releaseMembershipLock = resolve; });
    const lockHolder = db.begin(async tx => {
      const result = await tx.unsafe(
        "SELECT private.jarvis_lock_workspace_write_membership($1::uuid) AS locked",
        [workspaceId],
      );
      assert.equal(result[0].locked,true);
      signalMembershipLocked();
      await waitForRelease;
    });
    await membershipLocked;
    try {
      await assert.rejects(
        () => observer.unsafe(
          "SELECT 1 FROM public.business_workspace_members WHERE workspace_id=$1::uuid AND user_id=$2::uuid FOR UPDATE NOWAIT",
          [workspaceId,userId],
        ),
        error => error.code === "55P03",
      );
    } finally {
      releaseMembershipLock();
      await lockHolder;
      await observer.end({ timeout: 5 });
    }

    const retryPlan = {...plan,name:"Changed payload must not overwrite committed draft",draft_tasks:[{title:"Different"}]};
    const retry = await invoke(retryPlan,{...action,description:"Retry must not duplicate audit"},key);
    assert.equal(retry.was_existing,true);
    assert.equal(retry.plan.id,first.plan.id);
    assert.equal(retry.plan.name,"Test plan");
    assert.deepEqual(retry.plan.draft_tasks,[{title:"One task"}]);

    const counts = await db.unsafe("SELECT (SELECT count(*)::int FROM public.business_plans WHERE idempotency_key=$1::uuid) AS plans,(SELECT count(*)::int FROM public.action_logs) AS logs",[key]);
    assert.equal(counts[0].plans,1);
    assert.equal(counts[0].logs,1);

    const failingKey = randomUUID();
    await assert.rejects(() => invoke(plan,{...action,description:"force rollback"},failingKey));
    const rolledBack = await db.unsafe("SELECT count(*)::int AS count FROM public.business_plans WHERE idempotency_key=$1::uuid",[failingKey]);
    assert.equal(rolledBack[0].count,0);
  } catch (error) {
    console.error("PLAN_BUILDER_TEST_DATABASE_ERROR", {
      message: error.message,
      position: error.position,
      detail: error.detail,
      hint: error.hint,
      where: error.where,
    });
    throw error;
  } finally {
    if (db) await db.end({ timeout: 5 });
    await admin.unsafe('DROP DATABASE IF EXISTS "' + dbName + '" WITH (FORCE)').catch(()=>{});
    await admin.end({ timeout: 5 });
  }
});

test("static Render HTML matches both embedded app and web interfaces", () => {
  const extract = (content) => {
    const marker = "const html = ";
    const markerIndex = content.indexOf(marker);
    assert.ok(markerIndex >= 0, "missing embedded HTML");
    const start = content.indexOf('"', markerIndex + marker.length);
    let end = start + 1, escaped = false;
    for (; end < content.length; end++) {
      const char = content[end];
      if (escaped) { escaped = false; continue; }
      if (char === "\\") { escaped = true; continue; }
      if (char === '"') break;
    }
    return JSON.parse(content.slice(start, end + 1));
  };
  const web = readFileSync("supabase/functions/business-jarvis-web/index.ts", "utf8");
  const app = readFileSync("supabase/functions/business-jarvis-app/index.ts", "utf8");
  assert.equal(extract(web), ui);
  assert.equal(extract(app), ui);
});

test("downloadable ZIP embeds the current static UI and accurate Render hosting information", () => {
  const download = readFileSync("supabase/functions/jarvis-app-download/index.ts", "utf8");
  const extractLiteral = (content, marker) => {
    const markerIndex = content.indexOf(marker);
    assert.ok(markerIndex >= 0, "missing " + marker);
    const start = content.indexOf('"', markerIndex + marker.length);
    let end = start + 1, escaped = false;
    for (; end < content.length; end++) {
      const char = content[end];
      if (escaped) { escaped = false; continue; }
      if (char === "\\") { escaped = true; continue; }
      if (char === '"') break;
    }
    return JSON.parse(content.slice(start, end + 1));
  };
  assert.equal(extractLiteral(download, "const appHtml = "), ui);
  const readme = extractLiteral(download, "const readme = ");
  assert.match(readme, /https:\/\/business-jarvis-dc4l\.onrender\.com/);
  assert.doesNotMatch(readme, /Платформа хостинга пока не подключена/);
});

test("plan builder bounds Supabase, authentication and AI provider requests", () => {
  assert.match(source, /rest\/v1\/\" \+ path[\s\S]*?AbortSignal\.timeout\(12000\)/);
  assert.match(source, /auth\/v1\/user[\s\S]*?AbortSignal\.timeout\(10000\)/);
  assert.match(source, /ai\.api\.cloud\.yandex\.net\/v1\/chat\/completions[\s\S]*?AbortSignal\.timeout\(45000\)/);
  assert.match(source, /error\.name === "TimeoutError"[\s\S]*?upstream_timeout/);
});
