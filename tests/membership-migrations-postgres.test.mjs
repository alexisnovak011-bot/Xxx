import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import postgres from "postgres";

const workerMigration = await readFile(new URL("../supabase/migrations/20261208210000_agent_worker_membership_finalize_guard.sql", import.meta.url), "utf8");
const userActionMigration = await readFile(new URL("../supabase/migrations/20261208230000_user_action_membership_locks.sql", import.meta.url), "utf8");
const providerRlsMigration = await readFile(new URL("../supabase/migrations/20261209000000_enable_provider_usage_monthly_rls.sql", import.meta.url), "utf8");

test("agent-worker and user-action membership migrations execute and enforce guards on PostgreSQL 16", { skip: !process.env.TEST_DATABASE_URL }, async () => {
  const admin = postgres(process.env.TEST_DATABASE_URL, { max: 1 });
  const dbName = "membership_migrations_" + process.pid + "_" + randomUUID().replaceAll("-", "");
  let db, authDb, workerDb;
  try {
    await admin.unsafe(`
      DO $body$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $body$;
      DO $body$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $body$;
      DO $body$ BEGIN CREATE ROLE service_role NOLOGIN BYPASSRLS; EXCEPTION WHEN duplicate_object THEN NULL; END $body$;
    `);
    await admin.unsafe('CREATE DATABASE "' + dbName + '"');
    db = postgres(process.env.TEST_DATABASE_URL, { database: dbName, max: 1 });

    await db.unsafe(`
      CREATE SCHEMA auth;
      CREATE SCHEMA private;
      CREATE SCHEMA pgmq;

      CREATE TABLE private.provider_usage_monthly (
        provider text NOT NULL,
        month_start date NOT NULL,
        credits_used integer NOT NULL DEFAULT 0,
        request_count integer NOT NULL DEFAULT 0,
        hard_limit integer NOT NULL DEFAULT 950,
        updated_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY(provider,month_start)
      );
      INSERT INTO private.provider_usage_monthly(provider,month_start) VALUES('tavily','2026-12-01');
      CREATE FUNCTION private.reserve_provider_credit(p_provider text,p_month_start date,p_limit integer)
      RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
      AS $body$
      BEGIN
        UPDATE private.provider_usage_monthly
        SET credits_used=credits_used+1,request_count=request_count+1,updated_at=now()
        WHERE provider=p_provider AND month_start=p_month_start AND credits_used<p_limit;
        RETURN FOUND;
      END
      $body$;
      REVOKE ALL ON FUNCTION private.reserve_provider_credit(text,date,integer) FROM PUBLIC,anon,authenticated;
      GRANT EXECUTE ON FUNCTION private.reserve_provider_credit(text,date,integer) TO service_role;

      CREATE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE
      AS $body$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $body$;

      CREATE TABLE public.business_workspace_members (
        user_id uuid NOT NULL,
        workspace_id uuid NOT NULL,
        role text NOT NULL,
        PRIMARY KEY(user_id,workspace_id)
      );
      CREATE TABLE public.business_projects (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL,
        workspace_id uuid NOT NULL
      );
      CREATE TABLE public.agent_runs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL,
        workspace_id uuid NOT NULL,
        project_id uuid,
        agent_key text NOT NULL,
        objective text NOT NULL,
        status text NOT NULL,
        input_data jsonb NOT NULL DEFAULT '{}'::jsonb,
        result_data jsonb,
        summary text,
        model text,
        error_message text,
        started_at timestamptz,
        completed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        idempotency_key text,
        parent_run_id uuid,
        workflow_id uuid,
        workflow_stage text,
        delegation_depth smallint NOT NULL DEFAULT 0
      );
      CREATE UNIQUE INDEX agent_runs_user_workspace_idempotency_idx
        ON public.agent_runs(user_id,workspace_id,idempotency_key)
        WHERE idempotency_key IS NOT NULL;

      CREATE TABLE public.action_approvals (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL,
        workspace_id uuid NOT NULL,
        action_type text NOT NULL,
        description text NOT NULL,
        payload jsonb NOT NULL,
        status text NOT NULL,
        expires_at timestamptz,
        reviewed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE public.tasks (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL,
        workspace_id uuid NOT NULL,
        title text NOT NULL,
        status text NOT NULL,
        priority text NOT NULL DEFAULT 'normal',
        approval_required boolean NOT NULL DEFAULT false
      );
      CREATE TABLE public.action_logs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL,
        workspace_id uuid NOT NULL,
        action_type text NOT NULL,
        description text,
        input_data jsonb NOT NULL DEFAULT '{}'::jsonb,
        result_data jsonb NOT NULL DEFAULT '{}'::jsonb,
        status text NOT NULL DEFAULT 'completed',
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE pgmq.sent (
        id bigserial PRIMARY KEY,
        queue_name text NOT NULL,
        message jsonb NOT NULL
      );
      CREATE FUNCTION pgmq.send(p_queue_name text,p_message jsonb) RETURNS bigint
      LANGUAGE plpgsql
      AS $body$
      DECLARE v_id bigint;
      BEGIN
        INSERT INTO pgmq.sent(queue_name,message) VALUES(p_queue_name,p_message) RETURNING id INTO v_id;
        RETURN v_id;
      END
      $body$;

      CREATE FUNCTION public.jarvis_validate_agent_worker_token(p_token text) RETURNS boolean
      LANGUAGE sql STABLE AS $body$ SELECT p_token='good' $body$;

      CREATE FUNCTION private.enqueue_agent_child_job(
        p_token text,p_parent_run_id uuid,p_agent_key text,p_objective text,p_idempotency_key text,p_workflow_stage text
      ) RETURNS TABLE(run_id uuid,run_status text,was_existing boolean)
      LANGUAGE sql AS $body$ SELECT gen_random_uuid(),'queued'::text,false $body$;

      CREATE FUNCTION private.enqueue_agent_job(
        p_workspace_id uuid,p_project_id uuid,p_agent_key text,p_objective text,p_idempotency_key text
      ) RETURNS TABLE(run_id uuid,run_status text,was_existing boolean)
      LANGUAGE sql AS $body$ SELECT gen_random_uuid(),'queued'::text,false $body$;

      CREATE FUNCTION private.review_task_approval_internal(p_approval_id uuid,p_decision text)
      RETURNS jsonb LANGUAGE sql AS $body$ SELECT '{}'::jsonb $body$;

      REVOKE ALL ON FUNCTION private.enqueue_agent_job(uuid,uuid,text,text,text) FROM PUBLIC;
      GRANT EXECUTE ON FUNCTION private.enqueue_agent_job(uuid,uuid,text,text,text) TO authenticated;
      REVOKE ALL ON FUNCTION private.review_task_approval_internal(uuid,text) FROM PUBLIC;
      GRANT EXECUTE ON FUNCTION private.review_task_approval_internal(uuid,text) TO authenticated;
      REVOKE ALL ON FUNCTION private.enqueue_agent_child_job(text,uuid,text,text,text,text) FROM PUBLIC;
      GRANT EXECUTE ON FUNCTION private.enqueue_agent_child_job(text,uuid,text,text,text,text) TO service_role;

      GRANT USAGE ON SCHEMA public,auth,private,pgmq TO authenticated,service_role;
      GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
      GRANT EXECUTE ON FUNCTION public.jarvis_validate_agent_worker_token(text) TO service_role;
      GRANT SELECT,INSERT,UPDATE,DELETE ON public.business_workspace_members,public.business_projects,
        public.agent_runs,public.action_approvals,public.tasks,public.action_logs TO authenticated,service_role;
    `);

    await db.unsafe(workerMigration);
    await db.unsafe(userActionMigration);
    await db.unsafe(providerRlsMigration);
    await db.unsafe("GRANT SELECT ON private.provider_usage_monthly TO authenticated,service_role");

    authDb = postgres(process.env.TEST_DATABASE_URL, { database: dbName, max: 1 });
    workerDb = postgres(process.env.TEST_DATABASE_URL, { database: dbName, max: 1 });
    await authDb.unsafe("SET ROLE authenticated");
    await workerDb.unsafe("SET ROLE service_role");

    const userId = randomUUID(), workspaceId = randomUUID(), projectId = randomUUID();
    await db.unsafe("INSERT INTO public.business_workspace_members(user_id,workspace_id,role) VALUES($1::uuid,$2::uuid,'member')",[userId,workspaceId]);
    await db.unsafe("INSERT INTO public.business_projects(id,user_id,workspace_id) VALUES($1::uuid,$2::uuid,$3::uuid)",[projectId,userId,workspaceId]);
    await authDb.unsafe("SELECT set_config('request.jwt.claim.sub',$1,false)",[userId]);

    const hiddenLedger = await authDb.unsafe("SELECT count(*)::int AS count FROM private.provider_usage_monthly");
    assert.equal(hiddenLedger[0].count,0);
    const ledgerPolicy = await db.unsafe("SELECT c.relrowsecurity,c.relforcerowsecurity,(SELECT count(*)::int FROM pg_policy p WHERE p.polrelid=c.oid) AS policies FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='private' AND c.relname='provider_usage_monthly'");
    assert.equal(ledgerPolicy[0].relrowsecurity,true);
    assert.equal(ledgerPolicy[0].relforcerowsecurity,false);
    assert.equal(ledgerPolicy[0].policies,0);

    const key = "test-idempotency-key-0001";
    const enqueued = await authDb.unsafe(
      "SELECT * FROM private.enqueue_agent_job($1::uuid,$2::uuid,$3,$4,$5)",
      [workspaceId,projectId,"finance_analyst","Prepare a detailed financial analysis",key]
    );
    assert.equal(enqueued[0].run_status,"queued");
    assert.equal(enqueued[0].was_existing,false);
    const duplicate = await authDb.unsafe(
      "SELECT * FROM private.enqueue_agent_job($1::uuid,$2::uuid,$3,$4,$5)",
      [workspaceId,projectId,"finance_analyst","Prepare a detailed financial analysis",key]
    );
    assert.equal(duplicate[0].run_id,enqueued[0].run_id);
    assert.equal(duplicate[0].was_existing,true);
    const queueCount = await db.unsafe("SELECT count(*)::int AS count FROM pgmq.sent");
    assert.equal(queueCount[0].count,1);

    // Keep the enqueue transaction open and prove its FOR SHARE membership lock blocks revocation/update.
    let releaseEnqueue, enqueueLockReady;
    const enqueueReady = new Promise(resolve => { enqueueLockReady = resolve; });
    const holdEnqueue = authDb.begin(async (tx) => {
      await tx.unsafe(
        "SELECT * FROM private.enqueue_agent_job($1::uuid,$2::uuid,$3,$4,$5)",
        [workspaceId,projectId,"finance_analyst","Hold membership lock during enqueue","test-lock-key-00000001"]
      );
      enqueueLockReady();
      await new Promise(resolve => { releaseEnqueue = resolve; });
    });
    await enqueueReady;
    try {
      await assert.rejects(
        () => db.unsafe("SELECT 1 FROM public.business_workspace_members WHERE user_id=$1::uuid AND workspace_id=$2::uuid FOR UPDATE NOWAIT",[userId,workspaceId]),
        /could not obtain lock/
      );
    } finally {
      releaseEnqueue();
    }
    await holdEnqueue;

    await db.unsafe("UPDATE public.business_workspace_members SET role='viewer' WHERE user_id=$1::uuid AND workspace_id=$2::uuid",[userId,workspaceId]);
    await assert.rejects(
      () => authDb.unsafe("SELECT * FROM private.enqueue_agent_job($1::uuid,$2::uuid,$3,$4,$5)",[workspaceId,projectId,"finance_analyst","Prepare a detailed financial analysis","viewer-key-00000001"]),
      /workspace_access_denied/
    );
    await db.unsafe("UPDATE public.business_workspace_members SET role='owner' WHERE user_id=$1::uuid AND workspace_id=$2::uuid",[userId,workspaceId]);

    const taskId = randomUUID(), approvalId = randomUUID();
    await db.unsafe("INSERT INTO public.tasks(id,user_id,workspace_id,title,status,approval_required) VALUES($1::uuid,$2::uuid,$3::uuid,'Test approval task','awaiting_approval',true)",[taskId,userId,workspaceId]);
    await db.unsafe(
      "INSERT INTO public.action_approvals(id,user_id,workspace_id,action_type,description,payload,status) VALUES($1::uuid,$2::uuid,$3::uuid,'task_requires_approval','Test task approval',$4::jsonb,'pending')",
      [approvalId,userId,workspaceId,{task_id:taskId}]
    );
    const approvedRows = await authDb.unsafe("SELECT private.review_task_approval_internal($1::uuid,'approved') AS result",[approvalId]);
    const approved = typeof approvedRows[0].result === "string" ? JSON.parse(approvedRows[0].result) : approvedRows[0].result;
    assert.equal(approved.success,true);
    assert.equal(approved.external_action_executed,false);
    const taskState = await db.unsafe("SELECT status FROM public.tasks WHERE id=$1::uuid",[taskId]);
    const approvalState = await db.unsafe("SELECT status FROM public.action_approvals WHERE id=$1::uuid",[approvalId]);
    assert.equal(taskState[0].status,"pending");
    assert.equal(approvalState[0].status,"approved");
    const already = await authDb.unsafe("SELECT private.review_task_approval_internal($1::uuid,'approved') AS result",[approvalId]);
    assert.equal(already[0].result.already_reviewed,true);
    const logCount = await db.unsafe("SELECT count(*)::int AS count FROM public.action_logs");
    assert.equal(logCount[0].count,1);

    const revokedApprovalId = randomUUID(), revokedTaskId = randomUUID();
    await db.unsafe("INSERT INTO public.tasks(id,user_id,workspace_id,title,status,approval_required) VALUES($1::uuid,$2::uuid,$3::uuid,'Revoked task','awaiting_approval',true)",[revokedTaskId,userId,workspaceId]);
    await db.unsafe(
      "INSERT INTO public.action_approvals(id,user_id,workspace_id,action_type,description,payload,status) VALUES($1::uuid,$2::uuid,$3::uuid,'task_requires_approval','Revoked approval',$4::jsonb,'pending')",
      [revokedApprovalId,userId,workspaceId,{task_id:revokedTaskId}]
    );
    await db.unsafe("DELETE FROM public.business_workspace_members WHERE user_id=$1::uuid AND workspace_id=$2::uuid",[userId,workspaceId]);
    await assert.rejects(() => authDb.unsafe("SELECT private.review_task_approval_internal($1::uuid,'approved')",[revokedApprovalId]),/Only workspace owners or admins/);
    const stillPending = await db.unsafe("SELECT status FROM public.action_approvals WHERE id=$1::uuid",[revokedApprovalId]);
    assert.equal(stillPending[0].status,"pending");

    // A caller without membership must fail before attempting to lock the approval row.
    // Hold that row from another connection; the unauthorized call must still fail immediately
    // with an authorization error rather than waiting on the approval row lock.
    let releaseApprovalRow, approvalRowLockReady;
    const approvalRowReady = new Promise(resolve => { approvalRowLockReady = resolve; });
    const waitForApprovalRelease = new Promise(resolve => { releaseApprovalRow = resolve; });
    const holdApprovalRow = db.begin(async tx => {
      await tx.unsafe("SELECT id FROM public.action_approvals WHERE id=$1::uuid FOR UPDATE",[revokedApprovalId]);
      approvalRowLockReady();
      await waitForApprovalRelease;
    });
    await approvalRowReady;
    try {
      await assert.rejects(
        () => authDb.begin(async tx => {
          await tx.unsafe("SET LOCAL lock_timeout='500ms'");
          await tx.unsafe("SELECT private.review_task_approval_internal($1::uuid,'approved')",[revokedApprovalId]);
        }),
        /Only workspace owners or admins/
      );
    } finally {
      releaseApprovalRow();
      await holdApprovalRow;
    }

    await db.unsafe("INSERT INTO public.business_workspace_members(user_id,workspace_id,role) VALUES($1::uuid,$2::uuid,'member')",[userId,workspaceId]);
    const providerRunId = randomUUID();
    await db.unsafe("INSERT INTO public.agent_runs(id,user_id,workspace_id,agent_key,objective,status) VALUES($1::uuid,$2::uuid,$3::uuid,'director','Test provider gate','running')",[providerRunId,userId,workspaceId]);
    const begin = await workerDb.unsafe("SELECT public.jarvis_begin_agent_provider_call('good',$1::uuid) AS result",[providerRunId]);
    assert.equal(begin[0].result,true);
    const duplicateBegin = await workerDb.unsafe("SELECT public.jarvis_begin_agent_provider_call('good',$1::uuid) AS result",[providerRunId]);
    assert.equal(duplicateBegin[0].result,false);

    // Keep the provider-gate transaction open and prove the worker's membership lock blocks revocation.
    const lockedProviderRunId = randomUUID();
    await db.unsafe("INSERT INTO public.agent_runs(id,user_id,workspace_id,agent_key,objective,status) VALUES($1::uuid,$2::uuid,$3::uuid,'director','Held provider membership lock','running')",[lockedProviderRunId,userId,workspaceId]);
    let releaseProvider, providerLockReady;
    const providerReady = new Promise(resolve => { providerLockReady = resolve; });
    const holdProvider = workerDb.begin(async (tx) => {
      await tx.unsafe("SELECT public.jarvis_begin_agent_provider_call('good',$1::uuid)",[lockedProviderRunId]);
      providerLockReady();
      await new Promise(resolve => { releaseProvider = resolve; });
    });
    await providerReady;
    try {
      await assert.rejects(
        () => db.unsafe("SELECT 1 FROM public.business_workspace_members WHERE user_id=$1::uuid AND workspace_id=$2::uuid FOR UPDATE NOWAIT",[userId,workspaceId]),
        /could not obtain lock/
      );
    } finally {
      releaseProvider();
    }
    await holdProvider;

    const completed = await workerDb.unsafe("SELECT public.jarvis_complete_agent_run('good',$1::uuid,$2::jsonb,$3) AS result",[providerRunId,{ok:true},"Test result"]);
    assert.equal(completed[0].result,true);
    const completedRun = await db.unsafe("SELECT status,result_data->>'ok' AS result_ok FROM public.agent_runs WHERE id=$1::uuid",[providerRunId]);
    assert.equal(completedRun[0].status,"completed");
    assert.equal(completedRun[0].result_ok,"true");

    const revokedBeginId = randomUUID();
    await db.unsafe("INSERT INTO public.agent_runs(id,user_id,workspace_id,agent_key,objective,status) VALUES($1::uuid,$2::uuid,$3::uuid,'director','Revoked provider gate','running')",[revokedBeginId,userId,workspaceId]);
    await db.unsafe("DELETE FROM public.business_workspace_members WHERE user_id=$1::uuid AND workspace_id=$2::uuid",[userId,workspaceId]);
    const revokedBegin = await workerDb.unsafe("SELECT public.jarvis_begin_agent_provider_call('good',$1::uuid) AS result",[revokedBeginId]);
    assert.equal(revokedBegin[0].result,false);
    const revokedRun = await db.unsafe("SELECT status FROM public.agent_runs WHERE id=$1::uuid",[revokedBeginId]);
    assert.equal(revokedRun[0].status,"cancelled");

    await db.unsafe("INSERT INTO public.business_workspace_members(user_id,workspace_id,role) VALUES($1::uuid,$2::uuid,'member')",[userId,workspaceId]);
    const revokedCompleteId = randomUUID();
    await db.unsafe("INSERT INTO public.agent_runs(id,user_id,workspace_id,agent_key,objective,status) VALUES($1::uuid,$2::uuid,$3::uuid,'director','Revoked completion','running')",[revokedCompleteId,userId,workspaceId]);
    await db.unsafe("DELETE FROM public.business_workspace_members WHERE user_id=$1::uuid AND workspace_id=$2::uuid",[userId,workspaceId]);
    const revokedComplete = await workerDb.unsafe("SELECT public.jarvis_complete_agent_run('good',$1::uuid,$2::jsonb,$3) AS result",[revokedCompleteId,{should_not_save:true},"Must not persist"]);
    assert.equal(revokedComplete[0].result,false);
    const cancelledRun = await db.unsafe("SELECT status,result_data FROM public.agent_runs WHERE id=$1::uuid",[revokedCompleteId]);
    assert.equal(cancelledRun[0].status,"cancelled");
    assert.equal(cancelledRun[0].result_data,null);

    await db.unsafe("INSERT INTO public.business_workspace_members(user_id,workspace_id,role) VALUES($1::uuid,$2::uuid,'member')",[userId,workspaceId]);
    const parentId = randomUUID();
    await db.unsafe("INSERT INTO public.agent_runs(id,user_id,workspace_id,agent_key,objective,status) VALUES($1::uuid,$2::uuid,$3::uuid,'director','Parent workflow run','running')",[parentId,userId,workspaceId]);
    const child = await workerDb.unsafe(
      "SELECT * FROM public.jarvis_enqueue_agent_child_job('good',$1::uuid,'finance_analyst','Prepare a detailed finance report','child-idempotency-key-0001','specialist')",
      [parentId]
    );
    assert.equal(child[0].run_status,"queued");
    assert.equal(child[0].was_existing,false);

    const deniedParentId = randomUUID();
    await db.unsafe("INSERT INTO public.agent_runs(id,user_id,workspace_id,agent_key,objective,status) VALUES($1::uuid,$2::uuid,$3::uuid,'director','Denied parent workflow run','running')",[deniedParentId,userId,workspaceId]);
    await db.unsafe("DELETE FROM public.business_workspace_members WHERE user_id=$1::uuid AND workspace_id=$2::uuid",[userId,workspaceId]);
    await assert.rejects(
      () => workerDb.unsafe(
        "SELECT * FROM public.jarvis_enqueue_agent_child_job('good',$1::uuid,'finance_analyst','Prepare a detailed finance report','child-idempotency-key-0002','specialist')",
        [deniedParentId]
      ),
      /workspace_access_revoked/
    );

    const serviceLedger = await workerDb.unsafe("SELECT count(*)::int AS count FROM private.provider_usage_monthly");
    assert.equal(serviceLedger[0].count,1);
    const reserved = await workerDb.unsafe("SELECT private.reserve_provider_credit('tavily','2026-12-01'::date,950) AS result");
    assert.equal(reserved[0].result,true);
    const ledgerCount = await db.unsafe("SELECT credits_used,request_count FROM private.provider_usage_monthly WHERE provider='tavily' AND month_start='2026-12-01'::date");
    assert.equal(ledgerCount[0].credits_used,1);
    assert.equal(ledgerCount[0].request_count,1);

    const grants = await db.unsafe(`
      SELECT
        has_function_privilege('authenticated','public.jarvis_complete_agent_run(text,uuid,jsonb,text)','execute') AS authenticated_can_complete,
        has_function_privilege('service_role','public.jarvis_complete_agent_run(text,uuid,jsonb,text)','execute') AS service_can_complete
    `);
    assert.equal(grants[0].authenticated_can_complete,false);
    assert.equal(grants[0].service_can_complete,true);
  } finally {
    if (authDb) await authDb.end({ timeout: 5 });
    if (workerDb) await workerDb.end({ timeout: 5 });
    if (db) await db.end({ timeout: 5 });
    await admin.unsafe('DROP DATABASE IF EXISTS "' + dbName + '" WITH (FORCE)').catch(()=>{});
    await admin.end({ timeout: 5 });
  }
});
