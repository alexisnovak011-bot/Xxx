-- Atomic and idempotent persistence for a generated business-plan draft and its audit record.
-- Proposal only: this migration has not been applied to production.
ALTER TABLE public.business_plans
  ADD COLUMN IF NOT EXISTS idempotency_key uuid;

CREATE UNIQUE INDEX IF NOT EXISTS business_plans_idempotency_key_uidx
  ON public.business_plans(user_id, workspace_id, project_id, idempotency_key);

-- SECURITY INVOKER cannot take a row lock on the membership table because authenticated
-- intentionally has no UPDATE privilege. This narrowly scoped definer helper locks only
-- the caller's own write-capable membership and returns no membership data.
CREATE OR REPLACE FUNCTION private.jarvis_lock_workspace_write_membership(
  p_workspace_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR p_workspace_id IS NULL THEN
    RETURN false;
  END IF;

  PERFORM 1
  FROM public.business_workspace_members m
  WHERE m.user_id = auth.uid()
    AND m.workspace_id = p_workspace_id
    AND m.role IN ('owner','admin','member')
  FOR SHARE;

  RETURN FOUND;
END;
$function$;

REVOKE ALL ON FUNCTION private.jarvis_lock_workspace_write_membership(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.jarvis_lock_workspace_write_membership(uuid) TO authenticated;

DROP FUNCTION IF EXISTS public.jarvis_create_business_plan_draft_atomic(jsonb, jsonb);

CREATE OR REPLACE FUNCTION public.jarvis_create_business_plan_draft_atomic(
  p_plan jsonb,
  p_action_log jsonb,
  p_idempotency_key uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_plan public.business_plans%rowtype;
  v_user_id uuid;
  v_workspace_id uuid;
  v_project_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication_required' USING ERRCODE='42501';
  END IF;

  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'idempotency_key_required' USING ERRCODE='22023';
  END IF;

  IF jsonb_typeof(p_plan) <> 'object' OR jsonb_typeof(p_action_log) <> 'object' THEN
    RAISE EXCEPTION 'invalid_payload' USING ERRCODE='22023';
  END IF;

  v_user_id := nullif(p_plan->>'user_id', '')::uuid;
  v_workspace_id := nullif(p_plan->>'workspace_id', '')::uuid;
  v_project_id := nullif(p_plan->>'project_id', '')::uuid;

  IF v_user_id IS DISTINCT FROM auth.uid()
     OR nullif(p_action_log->>'user_id', '')::uuid IS DISTINCT FROM auth.uid()
     OR nullif(p_action_log->>'workspace_id', '')::uuid IS DISTINCT FROM v_workspace_id THEN
    RAISE EXCEPTION 'payload_identity_mismatch' USING ERRCODE='42501';
  END IF;

  IF v_workspace_id IS NULL OR v_project_id IS NULL THEN
    RAISE EXCEPTION 'project_workspace_mismatch' USING ERRCODE='42501';
  END IF;

  IF NOT private.jarvis_lock_workspace_write_membership(v_workspace_id) THEN
    RAISE EXCEPTION 'workspace_access_denied' USING ERRCODE='42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.business_projects p
    WHERE p.id = v_project_id
      AND p.workspace_id = v_workspace_id
  ) THEN
    RAISE EXCEPTION 'project_workspace_mismatch' USING ERRCODE='42501';
  END IF;

  IF p_action_log->>'action_type' IS DISTINCT FROM 'business_plan_draft_generated' THEN
    RAISE EXCEPTION 'invalid_action_type' USING ERRCODE='22023';
  END IF;

  INSERT INTO public.business_plans (
    user_id, workspace_id, project_id, idempotency_key,
    name, plan_type, status, objective, start_date, end_date,
    baseline_metrics, target_metrics, review_notes, draft_tasks
  ) VALUES (
    v_user_id,
    v_workspace_id,
    v_project_id,
    p_idempotency_key,
    p_plan->>'name',
    coalesce(p_plan->>'plan_type', 'custom'),
    'draft',
    p_plan->>'objective',
    nullif(p_plan->>'start_date', '')::date,
    nullif(p_plan->>'end_date', '')::date,
    coalesce(p_plan->'baseline_metrics', '{}'::jsonb),
    coalesce(p_plan->'target_metrics', '{}'::jsonb),
    p_plan->>'review_notes',
    coalesce(p_plan->'draft_tasks', '[]'::jsonb)
  )
  ON CONFLICT (user_id, workspace_id, project_id, idempotency_key)
  DO NOTHING
  RETURNING * INTO v_plan;

  IF NOT FOUND THEN
    SELECT *
    INTO v_plan
    FROM public.business_plans
    WHERE user_id = v_user_id
      AND workspace_id = v_workspace_id
      AND project_id = v_project_id
      AND idempotency_key = p_idempotency_key
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'idempotency_conflict_without_existing_plan' USING ERRCODE='40001';
    END IF;

    RETURN jsonb_build_object(
      'plan', jsonb_build_object(
        'id', v_plan.id,
        'name', v_plan.name,
        'plan_type', v_plan.plan_type,
        'status', v_plan.status,
        'objective', v_plan.objective,
        'start_date', v_plan.start_date,
        'end_date', v_plan.end_date,
        'project_id', v_plan.project_id,
        'created_at', v_plan.created_at,
        'draft_tasks', v_plan.draft_tasks,
        'idempotency_key', v_plan.idempotency_key
      ),
      'was_existing', true
    );
  END IF;

  INSERT INTO public.action_logs (
    user_id, workspace_id, action_type, description, input_data, result_data, status
  ) VALUES (
    auth.uid(),
    v_workspace_id,
    'business_plan_draft_generated',
    p_action_log->>'description',
    coalesce(p_action_log->'input_data', '{}'::jsonb),
    jsonb_set(
      coalesce(p_action_log->'result_data', '{}'::jsonb),
      '{plan_id}',
      to_jsonb(v_plan.id),
      true
    ),
    'completed'
  );

  RETURN jsonb_build_object(
    'plan', jsonb_build_object(
      'id', v_plan.id,
      'name', v_plan.name,
      'plan_type', v_plan.plan_type,
      'status', v_plan.status,
      'objective', v_plan.objective,
      'start_date', v_plan.start_date,
      'end_date', v_plan.end_date,
      'project_id', v_plan.project_id,
      'created_at', v_plan.created_at,
      'draft_tasks', v_plan.draft_tasks,
      'idempotency_key', v_plan.idempotency_key
    ),
    'was_existing', false
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.jarvis_create_business_plan_draft_atomic(jsonb, jsonb, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.jarvis_create_business_plan_draft_atomic(jsonb, jsonb, uuid) TO authenticated;
