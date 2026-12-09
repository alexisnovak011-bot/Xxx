-- Proposal only: serialize authenticated enqueue/approval actions with workspace membership revocation.
-- Do not apply to production without review and explicit approval.

CREATE OR REPLACE FUNCTION private.enqueue_agent_job(
  p_workspace_id uuid,
  p_project_id uuid,
  p_agent_key text,
  p_objective text,
  p_idempotency_key text
)
RETURNS TABLE(run_id uuid, run_status text, was_existing boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_run_id uuid;
  v_status text;
  v_existing boolean := false;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'authentication_required' USING errcode='28000';
  END IF;
  IF p_workspace_id IS NULL THEN
    RAISE EXCEPTION 'workspace_required' USING errcode='22023';
  END IF;
  IF p_agent_key IS NULL OR p_agent_key NOT IN ('market_research','business_analyst','supplier_scout','product_scout','marketing_strategist','sales_assistant','finance_analyst','operations_coordinator','compliance_controller','tax_adviser','director','auditor') THEN
    RAISE EXCEPTION 'invalid_agent_key' USING errcode='22023';
  END IF;
  IF p_objective IS NULL OR char_length(btrim(p_objective)) < 10 OR char_length(p_objective) > 4000 THEN
    RAISE EXCEPTION 'invalid_objective' USING errcode='22023';
  END IF;
  IF p_idempotency_key IS NULL OR char_length(btrim(p_idempotency_key)) < 16 OR char_length(p_idempotency_key) > 200 THEN
    RAISE EXCEPTION 'invalid_idempotency_key' USING errcode='22023';
  END IF;

  -- Hold membership until the run insert and queue send commit. Concurrent
  -- membership deletion/revocation must wait for this transaction to finish.
  PERFORM 1
  FROM public.business_workspace_members m
  WHERE m.user_id = v_user_id
    AND m.workspace_id = p_workspace_id
    AND m.role IN ('owner','admin','member')
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'workspace_access_denied' USING errcode='42501';
  END IF;

  IF p_project_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.business_projects p
    WHERE p.id = p_project_id
      AND p.workspace_id = p_workspace_id
  ) THEN
    RAISE EXCEPTION 'project_workspace_mismatch' USING errcode='42501';
  END IF;

  SELECT a.id, a.status INTO v_run_id, v_status
  FROM public.agent_runs a
  WHERE a.user_id = v_user_id
    AND a.workspace_id = p_workspace_id
    AND a.idempotency_key = btrim(p_idempotency_key);

  IF v_run_id IS NOT NULL THEN
    v_existing := true;
    RETURN QUERY SELECT v_run_id, v_status, v_existing;
    RETURN;
  END IF;

  INSERT INTO public.agent_runs(user_id,workspace_id,project_id,agent_key,objective,status,input_data,model,idempotency_key)
  VALUES(v_user_id,p_workspace_id,p_project_id,p_agent_key,btrim(p_objective),'queued',
    jsonb_build_object('queue','pgmq','queued_at',now()),null,btrim(p_idempotency_key))
  RETURNING id,status INTO v_run_id,v_status;

  PERFORM pgmq.send('jarvis_agent_jobs',jsonb_build_object(
    'run_id',v_run_id,'user_id',v_user_id,'workspace_id',p_workspace_id,
    'project_id',p_project_id,'agent_key',p_agent_key,'objective',btrim(p_objective)
  ));

  RETURN QUERY SELECT v_run_id,v_status,v_existing;
EXCEPTION WHEN unique_violation THEN
  SELECT a.id,a.status INTO v_run_id,v_status
  FROM public.agent_runs a
  WHERE a.user_id=v_user_id
    AND a.workspace_id=p_workspace_id
    AND a.idempotency_key=btrim(p_idempotency_key);
  IF v_run_id IS NULL THEN RAISE; END IF;
  RETURN QUERY SELECT v_run_id,v_status,true;
END;
$function$;

CREATE OR REPLACE FUNCTION private.review_task_approval_internal(
  p_approval_id uuid,
  p_decision text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_workspace_id uuid;
  v_approval public.action_approvals%rowtype;
  v_task_id uuid;
  v_task_count integer;
  v_next_status text;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000';
  END IF;
  IF p_decision IS NULL OR p_decision NOT IN ('approved','rejected') THEN
    RAISE EXCEPTION 'Decision must be approved or rejected' USING ERRCODE='22023';
  END IF;

  -- Read only the workspace identifier first; do not lock an approval row
  -- until the caller's authority for that workspace has been established.
  SELECT workspace_id INTO v_workspace_id
  FROM public.action_approvals
  WHERE id=p_approval_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Approval not found or inaccessible' USING ERRCODE='P0002';
  END IF;

  -- Membership-first lock order prevents unauthorized callers from holding
  -- approval row locks and serializes review with concurrent access revocation.
  PERFORM 1
  FROM public.business_workspace_members m
  WHERE m.workspace_id = v_workspace_id
    AND m.user_id = v_actor
    AND m.role IN ('owner','admin')
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only workspace owners or admins may review approvals' USING ERRCODE='42501';
  END IF;

  SELECT * INTO v_approval
  FROM public.action_approvals
  WHERE id=p_approval_id
    AND workspace_id=v_workspace_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Approval not found or inaccessible' USING ERRCODE='P0002';
  END IF;

  IF v_approval.status<>'pending' THEN
    RETURN jsonb_build_object('success',true,'already_reviewed',true,'status',v_approval.status);
  END IF;
  IF v_approval.expires_at IS NOT NULL AND v_approval.expires_at<=now() THEN
    RAISE EXCEPTION 'Approval has expired' USING ERRCODE='22023';
  END IF;

  IF v_approval.action_type IN ('task_external_action','task_requires_approval') THEN
    IF coalesce(v_approval.payload->>'task_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      RAISE EXCEPTION 'Approval has an invalid task reference' USING ERRCODE='22023';
    END IF;
    v_task_id := (v_approval.payload->>'task_id')::uuid;
    v_next_status := CASE WHEN p_decision='approved' THEN 'pending' ELSE 'cancelled' END;

    UPDATE public.action_approvals
    SET status=p_decision, reviewed_at=now()
    WHERE id=p_approval_id AND workspace_id=v_approval.workspace_id AND status='pending';

    UPDATE public.tasks
    SET status=v_next_status
    WHERE id=v_task_id
      AND workspace_id=v_approval.workspace_id
      AND status='awaiting_approval'
      AND approval_required=true;
    GET DIAGNOSTICS v_task_count=ROW_COUNT;
    IF v_task_count<>1 THEN
      RAISE EXCEPTION 'Linked task is missing, belongs to another workspace, or is no longer awaiting approval' USING ERRCODE='P0002';
    END IF;
  ELSE
    UPDATE public.action_approvals
    SET status=p_decision, reviewed_at=now()
    WHERE id=p_approval_id AND workspace_id=v_approval.workspace_id AND status='pending';
  END IF;

  INSERT INTO public.action_logs(user_id,workspace_id,action_type,description,input_data,result_data,status)
  VALUES(
    v_actor,v_approval.workspace_id,'approval_'||p_decision,
    coalesce(v_approval.description,v_approval.action_type),
    jsonb_build_object('approval_id',p_approval_id,'action_type',v_approval.action_type,'payload',v_approval.payload),
    jsonb_build_object('status',p_decision,'task_id',v_task_id,'external_action_executed',false),
    'completed'
  );

  RETURN jsonb_build_object('success',true,'already_reviewed',false,'status',p_decision,'task_id',v_task_id,'external_action_executed',false);
END;
$function$;
