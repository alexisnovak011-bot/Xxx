const URL=Deno.env.get("SUPABASE_URL")||"https://lyjmpimrdxcowqzflpbt.supabase.co";
const ADMIN_KEY=(()=>{
 try{
  const legacy=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
  if(legacy)return legacy;
  const keys=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}");
  return typeof keys.default==="string"?keys.default:"";
 }catch{return "";}
})();
function json(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}})}
async function adminRest(path:string,method="GET",body?:unknown,prefer?:string){
 if(!ADMIN_KEY)throw new Error("Coordinator server configuration is incomplete.");
 const headers:Record<string,string>={apikey:ADMIN_KEY,"Content-Type":"application/json"};
 if(!ADMIN_KEY.startsWith("sb_secret_"))headers.Authorization="Bearer "+ADMIN_KEY;
 if(prefer)headers.Prefer=prefer;
 const r=await fetch(URL+"/rest/v1/"+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 const t=await r.text();
 if(!r.ok)throw new Error("Supabase "+r.status+": "+t.slice(0,500));
 return t?JSON.parse(t):null;
}
function compactRun(run:any){
 const result=run?.result_data&&typeof run.result_data==="object"?run.result_data:{};
 const agentKey=String(run?.agent_key||"unknown");
 const workflowStage=String(run?.workflow_stage||"unknown");
 return {
  // Keep the specialist identity distinct from the shared workflow stage.
  role:agentKey,
  agent_key:agentKey,
  workflow_stage:workflowStage,
  status:run?.status||"unknown",
  summary:String(result.summary||run?.summary||"").slice(0,1000),
  facts:Array.isArray(result.facts)?result.facts.slice(0,4):[],
  hypotheses:Array.isArray(result.hypotheses)?result.hypotheses.slice(0,3):[],
  unknowns:Array.isArray(result.unknowns)?result.unknowns.slice(0,5):[],
  recommendations:Array.isArray(result.recommendations)?result.recommendations.slice(0,4):[],
  risks:Array.isArray(result.risks)?result.risks.slice(0,5):[],
  audit_verdict:result.audit_verdict||null,
  findings:Array.isArray(result.findings)?result.findings.slice(0,8):[],
  delegation_errors:Array.isArray(result.delegation_errors)?result.delegation_errors.slice(0,5):[]
 };
}
function buildObjective(kind:string,root:any,specialists:any[],auditor?:any){
 const payload:any={workflow:"Business Jarvis",stage:kind,root_director:compactRun(root),specialists:specialists.map(compactRun)};
 if(auditor)payload.audit_report=compactRun(auditor);
 const header=kind==="auditor"
  ?"Проведи независимый аудит завершённого результата директора и всех специалистов. Укажи факты, неизвестное, противоречия и обязательные исправления. Верни audit_verdict строго pass, needs_revision или blocked и findings с severity, reason, required_fix. Не одобряй внешние действия.\n"
  :"Подготовь итоговую сборку Business Jarvis на основе результата директора, специалистов и независимого аудита. Сохрани audit_verdict и findings без смягчения; если аудит blocked или needs_revision, явно обозначь ограничения и не объявляй план одобренным. Не делегируй повторно и не выполняй внешние действия.\n";
 let body=JSON.stringify(payload);
 if(body.length>3300){
  payload.specialists=payload.specialists.map((x:any)=>({role:x.role,status:x.status,summary:String(x.summary||"").slice(0,450),unknowns:(x.unknowns||[]).slice(0,2),risks:(x.risks||[]).slice(0,2)}));
  payload.root_director.summary=String(payload.root_director.summary||"").slice(0,650);
  if(payload.audit_report)payload.audit_report.summary=String(payload.audit_report.summary||"").slice(0,650);
  body=JSON.stringify(payload);
 }
 return (header+body).slice(0,3950);
}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const token=req.headers.get("x-jarvis-worker-token")||"";
 if(!token)return json({error:"Unauthorized"},401);
 try{
  const valid=await adminRest("rpc/jarvis_validate_agent_worker_token","POST",{p_token:token});
  if(valid!==true)return json({error:"Unauthorized"},401);
  const roots=await adminRest("agent_runs?select=id,user_id,workspace_id,project_id,agent_key,objective,status,summary,result_data,workflow_id,workflow_stage,parent_run_id,delegation_depth&agent_key=eq.director&status=eq.completed&parent_run_id=is.null&workflow_stage=eq.director&workflow_id=not.is.null&order=completed_at.asc&limit=20");
  let auditsEnqueued=0,synthesesEnqueued=0,waiting=0,alreadyHandled=0;
  const errors:any[]=[];
  for(const root of Array.isArray(roots)?roots:[]){
   const children=await adminRest("agent_runs?select=id,agent_key,objective,status,summary,result_data,workflow_stage,parent_run_id&parent_run_id=eq."+root.id+"&order=created_at.asc&limit=12");
   const childRuns=Array.isArray(children)?children:[];
   const specialists=childRuns.filter((x:any)=>x.workflow_stage==="specialist");
   const auditors=childRuns.filter((x:any)=>x.workflow_stage==="auditor");
   const syntheses=childRuns.filter((x:any)=>x.workflow_stage==="synthesis");
   const terminal=new Set(["completed","failed","cancelled"]);
   if(auditors.length===0){
    if(specialists.some((x:any)=>!terminal.has(x.status))){waiting++;continue;}
    const objective=buildObjective("auditor",root,specialists);
    try{
     await adminRest("rpc/jarvis_enqueue_agent_child_job","POST",{
      p_token:token,p_parent_run_id:root.id,p_agent_key:"auditor",p_objective:objective,
      p_idempotency_key:"business-jarvis:"+root.id+":auditor",p_workflow_stage:"auditor"
     });
     auditsEnqueued++;
    }catch(e){
     errors.push({run_id:root.id,stage:"auditor",error:String(e instanceof Error?e.message:e).slice(0,300)});
    }
    continue;
   }
   const auditor=auditors[0];
   if(auditor.status==="completed"&&syntheses.length===0){
    const objective=buildObjective("synthesis",root,specialists,auditor);
    try{
     await adminRest("rpc/jarvis_enqueue_agent_child_job","POST",{
      p_token:token,p_parent_run_id:root.id,p_agent_key:"director",p_objective:objective,
      p_idempotency_key:"business-jarvis:"+root.id+":synthesis",p_workflow_stage:"synthesis"
     });
     synthesesEnqueued++;
    }catch(e){
     errors.push({run_id:root.id,stage:"synthesis",error:String(e instanceof Error?e.message:e).slice(0,300)});
    }
   }else if(syntheses.length>0||(auditor.status!=="completed"&&terminal.has(auditor.status))){
    alreadyHandled++;
   }else{
    waiting++;
   }
  }
  return json({ok:true,roots_checked:Array.isArray(roots)?roots.length:0,audits_enqueued:auditsEnqueued,syntheses_enqueued:synthesesEnqueued,waiting,already_handled:alreadyHandled,errors:errors.slice(0,10)});
 }catch(e){
  console.error("JARVIS_WORKFLOW_COORDINATOR_ERROR",e instanceof Error?e.message:String(e));
  return json({error:"Workflow coordination failed."},500);
 }
});