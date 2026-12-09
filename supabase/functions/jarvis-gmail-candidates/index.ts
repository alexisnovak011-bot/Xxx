import postgres from "npm:postgres@3.4.5";
const URL=Deno.env.get("SUPABASE_URL")||"https://lyjmpimrdxcowqzflpbt.supabase.co";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json; charset=utf-8"};
let db:any=null;
function database(){const url=Deno.env.get("SUPABASE_DB_URL");if(!url)throw new Error("database_configuration_missing");if(!db)db=postgres(url,{max:1,prepare:false,idle_timeout:20,connect_timeout:10});return db;}
function json(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:cors});}
async function authenticate(req:Request){const auth=req.headers.get("Authorization")??"";if(!auth.startsWith("Bearer "))return null;const key=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY")??"";if(!key)throw new Error("auth_configuration_missing");const r=await fetch(URL+"/auth/v1/user",{headers:{apikey:key,Authorization:auth},signal:AbortSignal.timeout(10000)});if(!r.ok)return null;const u=await r.json();return u?.id?String(u.id):null;}
async function requireWorkspaceRoleTx(tx:any,workspaceId:string,userId:string,roles:string[]){const rows=await tx.unsafe("select role from public.business_workspace_members where user_id=$1::uuid and workspace_id=$2::uuid for share",[userId,workspaceId]);if(!rows.length)throw new Error("workspace_access_revoked");const role=String(rows[0].role||"");if(!roles.includes(role))throw new Error("owner_or_admin_required");return role;}
function asArray(v:any){if(Array.isArray(v))return v;if(v&&typeof v==="object")return [v];return [];}
function candidateText(v:any){if(typeof v==="string")return v;if(v==null)return "";if(typeof v==="number"||typeof v==="boolean")return String(v);return JSON.stringify(v);}
function titleOf(v:any,type:string){if(typeof v==="string")return v.trim().slice(0,240);const t=v?.title??v?.name??v?.task??v?.description??v?.company??v?.contact_name??v?.document_type;return candidateText(t||("Кандидат: "+type)).slice(0,240);}
function detailsOf(v:any){if(typeof v==="string")return v.slice(0,3000);if(v&&typeof v==="object"){const s=v.description??v.details??v.summary??v.reason??v.action??v.next_step??v.value;return (s?candidateText(s)+"\n":"")+JSON.stringify(v).slice(0,2500);}return candidateText(v).slice(0,3000);}
Deno.serve(async(req:Request)=>{if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return json({error:"method_not_allowed"},405);try{
 const userId=await authenticate(req);if(!userId)return json({error:"unauthorized"},401);
 const body=await req.json().catch(()=>({}));const action=String(body.action||"list");const sql=database();
 const requestedWorkspaceId=String(body.workspace_id||"");
 if(requestedWorkspaceId&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestedWorkspaceId))return json({error:"invalid_workspace_id"},400);
 const memberships=await sql.unsafe("select workspace_id,role from public.business_workspace_members where user_id=$1::uuid and ($2::uuid is null or workspace_id=$2::uuid) order by created_at asc limit 2",[userId,requestedWorkspaceId||null]);
 if(!requestedWorkspaceId&&memberships.length>1)return json({error:"workspace_id_required",message:"Укажите рабочее пространство."},400);
 const workspaceId=memberships.length?String(memberships[0].workspace_id):null;
 const workspaceRole=memberships.length?String(memberships[0].role):"";
 if(!workspaceId)return json({error:"workspace_not_found"},409);
 if(["review","promote"].includes(action)&&!["owner","admin"].includes(workspaceRole))return json({error:"owner_or_admin_required"},403);
 if(action==="sync"){
  const result=await sql.begin(async(tx:any)=>{
   await requireWorkspaceRoleTx(tx,workspaceId,userId,["owner","admin","member"]);
   const integrations=await tx.unsafe("select id from private.gmail_integrations where user_id=$1::uuid and workspace_id=$2::uuid and provider='google' and status='connected' limit 1 for share",[userId,workspaceId]);
   if(!integrations.length)throw new Error("gmail_not_connected");
   const integrationId=String(integrations[0].id);
   const rows=await tx.unsafe("select id,gmail_message_id,category,priority,summary,action_items,contacts,opportunities,financial_documents,risks,confidence,source_subject,source_from,source_date from private.gmail_message_analysis where integration_id=$1::uuid order by source_date desc nulls last limit 100",[integrationId]);
   let seen=0;
   const fields=[["task","action_items"],["contact","contacts"],["opportunity","opportunities"],["financial_document","financial_documents"],["risk","risks"]];
   for(const row of rows){for(const [type,field] of fields){for(const item of asArray(row[field])){const title=titleOf(item,type);if(!title)continue;const details=detailsOf(item);await tx.unsafe(`insert into public.gmail_action_candidates(user_id,workspace_id,integration_id,gmail_message_id,analysis_id,candidate_type,title,details,source_subject,source_from,source_date,confidence,raw_candidate)
 values($1::uuid,$2::uuid,$3::uuid,$4,$5::uuid,$6,$7,$8,$9,$10,$11,$12::numeric,$13::jsonb)
 on conflict(workspace_id,user_id,gmail_message_id,candidate_type,title) do update set details=case when public.gmail_action_candidates.status='pending' then excluded.details else public.gmail_action_candidates.details end,raw_candidate=case when public.gmail_action_candidates.status='pending' then excluded.raw_candidate else public.gmail_action_candidates.raw_candidate end,updated_at=now()`,
 [userId,workspaceId,integrationId,String(row.gmail_message_id),String(row.id),type,title,details,String(row.source_subject||""),String(row.source_from||""),row.source_date,row.confidence??null,JSON.stringify(item??{})]);
   seen++;
   }}}
   const counts=await tx.unsafe("select status,count(*)::int as count from public.gmail_action_candidates where user_id=$1::uuid and workspace_id=$2::uuid group by status",[userId,workspaceId]);
   return {ok:true,processed:rows.length,candidates_seen:seen,status_counts:counts,message:"Кандидаты сохранены для проверки. Задачи и CRM-записи не создавались."};
  });
  return json(result);
 }
 if(action==="promote"){
  if(body.confirm!==true)return json({error:"explicit_confirmation_required"},400);
  const id=String(body.id||"");if(!id)return json({error:"candidate_id_required"},400);
  const projectId=body.project_id?String(body.project_id):null;
  const result=await sql.begin(async(tx:any)=>{
   await requireWorkspaceRoleTx(tx,workspaceId,userId,["owner","admin"]);
   if(projectId){const owned=await tx.unsafe("select id from public.business_projects where id=$1::uuid and workspace_id=$2::uuid",[projectId,workspaceId]);if(!owned.length)throw new Error("project_not_found_or_forbidden");}
   const rows=await tx.unsafe("select * from public.gmail_action_candidates where id=$1::uuid and user_id=$2::uuid and workspace_id=$3::uuid for update",[id,userId,workspaceId]);
   if(!rows.length)throw new Error("candidate_not_found");
   const c=rows[0];
   if(c.status!=="approved")throw new Error("candidate_must_be_approved_first");
   if(c.created_task_id||c.created_customer_id) return {already_created:true,task_id:c.created_task_id,customer_id:c.created_customer_id,title:c.title,type:c.candidate_type};
   if(c.candidate_type==="task"){
    const raw=c.raw_candidate&&typeof c.raw_candidate==="object"?c.raw_candidate:{};
    const p=String(raw.priority||"medium").toLowerCase();
    const priority=["low","medium","high","urgent"].includes(p)?p:"medium";
    const taskTitle=String(c.title).slice(0,240);
    const taskDescription=("Из письма: "+String(c.source_subject||"без темы")+"\\n"+String(c.details||"")).slice(0,5000);
    const actionText=(taskTitle+" "+taskDescription).toLocaleLowerCase("ru-RU");
    const externalTerms=["оплат","платеж","платёж","перевод средств","закуп","заказ","отправ","написать","позвон","связаться","обратиться","запросить","переговор","подписать","договор","зарегистрир","создать аккаунт","опубликов","разместить","изменить цену","изменить каталог","запустить магазин","принять заказ","подать заявку","подать документы","арендовать","нанять","подключить оплат","включить платеж"];
    const externalAction=externalTerms.some(term=>actionText.includes(term));
    const approvalRequired=externalAction;
    const task=await tx.unsafe("insert into public.tasks(user_id,workspace_id,project_id,title,description,status,priority,category,approval_required,external_action,evidence) values($1::uuid,$2::uuid,$3::uuid,$4,$5,$6,$7,'email',$8,$9,$10::jsonb) returning id,title",[userId,c.workspace_id,projectId,taskTitle,taskDescription,approvalRequired?"awaiting_approval":"pending",priority,approvalRequired,externalAction,JSON.stringify([{source:"gmail",message_id:c.gmail_message_id,analysis_id:c.analysis_id,confidence:c.confidence}])]);
    if(approvalRequired){
      await tx.unsafe("insert into public.action_approvals(user_id,workspace_id,action_type,description,payload,status) values($1::uuid,$2::uuid,'task_external_action',$3,$4::jsonb,'pending')",[userId,c.workspace_id,"Требуется отдельное подтверждение задачи из Gmail: "+taskTitle,JSON.stringify({task_id:task[0].id,source:"gmail",candidate_id:id,message_id:c.gmail_message_id,external_action:true})]);
    }
    await tx.unsafe("update public.gmail_action_candidates set created_task_id=$1::uuid,promoted_at=now(),updated_at=now() where id=$2::uuid",[task[0].id,id]);
    await tx.unsafe("insert into public.action_logs(user_id,workspace_id,action_type,description,input_data,result_data,status) values($1::uuid,$2::uuid,'gmail_candidate_to_task','Создана задача из подтверждённого предложения Gmail',$3::jsonb,$4::jsonb,'completed')",[userId,c.workspace_id,JSON.stringify({candidate_id:id,message_id:c.gmail_message_id,project_id:projectId}),JSON.stringify({task_id:task[0].id,title:task[0].title,project_id:projectId})]);
    return {already_created:false,task_id:task[0].id,title:task[0].title,type:c.candidate_type};
   }
   if(c.candidate_type==="contact"){
    const raw=c.raw_candidate&&typeof c.raw_candidate==="object"?c.raw_candidate:{};
    const email=String(raw.email||raw.contact_email||"").trim().slice(0,320)||null;
    const phone=String(raw.phone||raw.contact_phone||"").trim().slice(0,80)||null;
    const customer=await tx.unsafe("insert into public.business_customers(user_id,workspace_id,project_id,name,email,phone,source,status,notes) values($1::uuid,$2::uuid,$3::uuid,$4,$5,$6,'Gmail','lead',$7) returning id,name",[userId,c.workspace_id,projectId,String(c.title).slice(0,240),email,phone,("Из письма: "+String(c.source_subject||"без темы")+"\\n"+String(c.details||"")).slice(0,5000)]);
    await tx.unsafe("update public.gmail_action_candidates set created_customer_id=$1::uuid,promoted_at=now(),updated_at=now() where id=$2::uuid",[customer[0].id,id]);
    await tx.unsafe("insert into public.action_logs(user_id,workspace_id,action_type,description,input_data,result_data,status) values($1::uuid,$2::uuid,'gmail_candidate_to_customer','Создан контакт из подтверждённого предложения Gmail',$3::jsonb,$4::jsonb,'completed')",[userId,c.workspace_id,JSON.stringify({candidate_id:id,message_id:c.gmail_message_id,project_id:projectId}),JSON.stringify({customer_id:customer[0].id,name:customer[0].name,project_id:projectId})]);
    return {already_created:false,customer_id:customer[0].id,title:customer[0].name,type:c.candidate_type};
   }
   throw new Error("promotion_supported_for_task_or_contact_only");
  });
  return json({ok:true,result,message:result.already_created?"Запись уже была создана ранее.":"Рабочая запись создана по явному подтверждению владельца."});
 }
 if(action==="review"){
  const id=String(body.id||"");const status=String(body.status||"");
  if(!id||!["approved","rejected","pending"].includes(status))return json({error:"invalid_review"},400);
  const reviewed=await sql.begin(async(tx:any)=>{
   await requireWorkspaceRoleTx(tx,workspaceId,userId,["owner","admin"]);
   const rows=await tx.unsafe("select id,status,title,candidate_type,created_task_id,created_customer_id,gmail_message_id from public.gmail_action_candidates where id=$1::uuid and user_id=$2::uuid and workspace_id=$3::uuid for update",[id,userId,workspaceId]);
   if(!rows.length)throw new Error("candidate_not_found");
   const c=rows[0];
   if(c.created_task_id||c.created_customer_id)throw new Error("candidate_already_promoted_review_locked");
   const updated=await tx.unsafe("update public.gmail_action_candidates set status=$1,reviewed_at=case when $1='pending' then null else now() end,updated_at=now() where id=$2::uuid and user_id=$3::uuid and workspace_id=$4::uuid returning id,status,title,candidate_type",[status,id,userId,workspaceId]);
   await tx.unsafe("insert into public.action_logs(user_id,workspace_id,action_type,description,input_data,result_data,status) values($1::uuid,$2::uuid,'gmail_candidate_review','Изменён статус предложения из Gmail',$3::jsonb,$4::jsonb,'completed')",[userId,c.workspace_id,JSON.stringify({candidate_id:id,message_id:c.gmail_message_id,previous_status:c.status}),JSON.stringify({status:updated[0].status,candidate_type:c.candidate_type,title:c.title})]);
   return updated[0];
  });
  return json({ok:true,candidate:reviewed,message:"Решение записано в журнал. Рабочие данные и внешние действия не менялись."});
 }
 if(action==="list"){
  const status=String(body.status||"pending");if(!["pending","approved","rejected","all"].includes(status))return json({error:"invalid_status"},400);
  const rows=await sql.begin(async(tx:any)=>{await requireWorkspaceRoleTx(tx,workspaceId,userId,["owner","admin","member","viewer"]);return await tx.unsafe("select id,candidate_type,title,details,source_subject,source_from,source_date,confidence,status,created_at,created_task_id,created_customer_id,promoted_at from public.gmail_action_candidates where user_id=$1::uuid and workspace_id=$2::uuid and ($3='all' or status=$3) order by created_at desc limit 100",[userId,workspaceId,status]);});
  return json({ok:true,candidates:rows});
 }
 return json({error:"unknown_action"},400);
}catch(e){const m=e instanceof Error?e.message:String(e);if(m==="workspace_access_revoked"||m==="owner_or_admin_required")return json({error:"workspace_access_denied"},403);if(m==="gmail_not_connected")return json({ok:false,error:"gmail_not_connected"},409);if(m==="project_not_found_or_forbidden")return json({error:"project_not_found_or_forbidden"},404);console.error("gmail-candidates-error",m);return json({error:"candidates_unavailable",details:m.slice(0,350)},500);}});
