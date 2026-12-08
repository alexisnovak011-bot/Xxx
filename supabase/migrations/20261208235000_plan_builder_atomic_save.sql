-- Atomic persistence for a generated business-plan draft and its audit record.
-- SECURITY INVOKER deliberately preserves caller identity and existing RLS policies.
create or replace function public.jarvis_create_business_plan_draft_atomic(
  p_plan jsonb,
  p_action_log jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_plan public.business_plans%rowtype;
  v_user_id uuid;
  v_workspace_id uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;

  if jsonb_typeof(p_plan) <> 'object' or jsonb_typeof(p_action_log) <> 'object' then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;

  v_user_id := nullif(p_plan->>'user_id', '')::uuid;
  v_workspace_id := nullif(p_plan->>'workspace_id', '')::uuid;

  if v_user_id is distinct from auth.uid()
     or nullif(p_action_log->>'user_id', '')::uuid is distinct from auth.uid()
     or nullif(p_action_log->>'workspace_id', '')::uuid is distinct from v_workspace_id then
    raise exception 'payload_identity_mismatch' using errcode = '42501';
  end if;

  insert into public.business_plans (
    user_id, workspace_id, project_id, name, plan_type, status, objective,
    start_date, end_date, baseline_metrics, target_metrics, review_notes, draft_tasks
  ) values (
    v_user_id,
    v_workspace_id,
    nullif(p_plan->>'project_id', '')::uuid,
    p_plan->>'name',
    coalesce(p_plan->>'plan_type', 'custom'),
    coalesce(p_plan->>'status', 'draft'),
    p_plan->>'objective',
    nullif(p_plan->>'start_date', '')::date,
    nullif(p_plan->>'end_date', '')::date,
    coalesce(p_plan->'baseline_metrics', '{}'::jsonb),
    coalesce(p_plan->'target_metrics', '{}'::jsonb),
    p_plan->>'review_notes',
    coalesce(p_plan->'draft_tasks', '[]'::jsonb)
  )
  returning * into v_plan;

  insert into public.action_logs (
    user_id, workspace_id, action_type, description, input_data, result_data, status
  ) values (
    auth.uid(),
    v_workspace_id,
    p_action_log->>'action_type',
    p_action_log->>'description',
    coalesce(p_action_log->'input_data', '{}'::jsonb),
    jsonb_set(
      coalesce(p_action_log->'result_data', '{}'::jsonb),
      '{plan_id}',
      to_jsonb(v_plan.id),
      true
    ),
    coalesce(p_action_log->>'status', 'completed')
  );

  return jsonb_build_object(
    'plan', jsonb_build_object(
      'id', v_plan.id,
      'name', v_plan.name,
      'plan_type', v_plan.plan_type,
      'status', v_plan.status,
      'objective', v_plan.objective,
      'start_date', v_plan.start_date,
      'end_date', v_plan.end_date,
      'project_id', v_plan.project_id,
      'created_at', v_plan.created_at
    )
  );
end;
$function$;

revoke all on function public.jarvis_create_business_plan_draft_atomic(jsonb, jsonb) from public, anon;
grant execute on function public.jarvis_create_business_plan_draft_atomic(jsonb, jsonb) to authenticated;
