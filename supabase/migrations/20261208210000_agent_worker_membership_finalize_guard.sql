-- Proposal only: make agent child enqueue and result persistence atomic with workspace membership.
-- Do not apply to production without review and explicit approval.

CREATE OR REPLACE FUNCTION public.jarvis_enqueue_agent_child_job(
  p_token text,
  p_parent_run_id uuid,
  p_agent_key text,
  p_objective text,
  p_idempotency_key text,
  p_workflow_stage text
)
RETURNS TABLE(run_id uuid, run_status text, was_existing boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_parent public.agent_runs%rowtype;
BEGIN
  IF NOT public.jarvis_validate_agent_worker_token(p_token) THEN
    RAISE EXCEPTION 'worker_unauthorized' USING errcode='42501';
  END IF;

  SELECT * INTO v_parent
  FROM public.agent_runs
  WHERE id = p_parent_run_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'parent_run_not_found' USING errcode='P0002';
  END IF;

  PERFORM 1
  FROM public.business_workspace_members
  WHERE user_id = v_parent.user_id
    AND workspace_id = v_parent.workspace_id
    AND role IN ('owner','admin','member')
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'workspace_access_revoked' USING errcode='42501';
  END IF;

  -- The membership row lock is held for the rest of this transaction,
  -- including child-run creation and queue insertion in the private function.
  RETURN QUERY
  SELECT *
  FROM private.enqueue_agent_child_job(
    p_token,
    p_parent_run_id,
    p_agent_key,
    p_objective,
    p_idempotency_key,
    p_workflow_stage
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.jarvis_complete_agent_run(
  p_token text,
  p_run_id uuid,
  p_result jsonb,
  p_summary text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_run public.agent_runs%rowtype;
BEGIN
  IF NOT public.jarvis_validate_agent_worker_token(p_token) THEN
    RAISE EXCEPTION 'worker_unauthorized' USING errcode='42501';
  END IF;

  SELECT * INTO v_run
  FROM public.agent_runs
  WHERE id = p_run_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'agent_run_not_found' USING errcode='P0002';
  END IF;

  IF v_run.status <> 'running' THEN
    RETURN false;
  END IF;

  PERFORM 1
  FROM public.business_workspace_members
  WHERE user_id = v_run.user_id
    AND workspace_id = v_run.workspace_id
    AND role IN ('owner','admin','member')
  FOR SHARE;

  IF NOT FOUND THEN
    UPDATE public.agent_runs
    SET status = 'cancelled',
        error_message = 'Рабочий доступ был отозван во время выполнения. Результат не сохранён.',
        completed_at = now(),
        updated_at = now()
    WHERE id = p_run_id
      AND status = 'running';
    RETURN false;
  END IF;

  UPDATE public.agent_runs
  SET status = 'completed',
      result_data = coalesce(p_result, '{}'::jsonb),
      summary = left(coalesce(p_summary, ''), 12000),
      workflow_id = coalesce(workflow_id, id),
      workflow_stage = coalesce(workflow_stage, 'director'),
      completed_at = now(),
      updated_at = now()
  WHERE id = p_run_id
    AND status = 'running';

  RETURN FOUND;
END;
$function$;

REVOKE ALL ON FUNCTION public.jarvis_enqueue_agent_child_job(text,uuid,text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.jarvis_enqueue_agent_child_job(text,uuid,text,text,text,text) TO service_role;

REVOKE ALL ON FUNCTION public.jarvis_complete_agent_run(text,uuid,jsonb,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.jarvis_complete_agent_run(text,uuid,jsonb,text) TO service_role;
