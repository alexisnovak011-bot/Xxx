import postgres from "npm:postgres@3.4.5";
const U=Deno.env.get("SUPABASE_URL")??"https://lyjmpimrdxcowqzflpbt.supabase.co",S="https://www.googleapis.com/auth/calendar.readonly";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json; charset=utf-8"};
let db:any=null;function sql(){const u=Deno.env.get("SUPABASE_DB_URL");if(!u)throw Error("database_configuration_missing");if(!db)db=postgres(u,{max:1,prepare:false});return db;}
function out(x:unknown,s=200){return new Response(JSON.stringify(x),{status:s,headers:cors});}
function sanitizeProviderMessage(value:unknown){
 return String(value??"Google Calendar API error")
  .replace(/[\u0000-\u001f\u007f]+/g," ")
  .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,"[redacted-email]")
  .replace(/\bBearer\s+\S+/gi,"Bearer [redacted]")
  .replace(/\bya29\.[A-Za-z0-9._-]+/g,"[redacted-token]")
  .replace(/https?:\/\/\S+/gi,"[redacted-url]")
  .slice(0,500);
}
function key(){const v=Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");if(v){try{const p=JSON.parse(v);if(p.default)return p.default;const x=Object.values(p)[0];if(typeof x==="string")return x;}catch{}}return Deno.env.get("SUPABASE_ANON_KEY")??"";}
async function user(req:Request){const h=req.headers.get("Authorization")??"";if(!h.startsWith("Bearer "))return null;const k=key();if(!k)throw Error("auth_key_missing");const r=await fetch(U+"/auth/v1/user",{headers:{apikey:k,Authorization:h}});if(!r.ok)return null;const d=await r.json();return d?.id?String(d.id):null;}
async function secret(id:string){const r=await sql().unsafe("select decrypted_secret from vault.decrypted_secrets where id=$1::uuid",[id]);return r[0]?.decrypted_secret?String(r[0].decrypted_secret):null;}
async function accessToken(i:any,userId:string,workspaceId:string):Promise<string|null>{
 const clientId=Deno.env.get("GOOGLE_CLIENT_ID"),clientSecret=Deno.env.get("GOOGLE_CLIENT_SECRET");
 if(!clientId||!clientSecret)throw Error("google_oauth_not_configured");
 return await sql().begin(async(tx:any)=>{
  const membership=await tx.unsafe("select 1 from public.business_workspace_members where user_id=$1::uuid and workspace_id=$2::uuid for share",[userId,workspaceId]);
  if(!membership.length)throw Error("workspace_access_denied");
  const rows=await tx.unsafe(
   "select id,refresh_token_secret_id,access_token_secret_id,access_token_expires_at,status from private.gmail_integrations where id=$1::uuid and user_id=$2::uuid and workspace_id=$3::uuid and provider='google' for update",
   [String(i.id),userId,workspaceId]
  );
  const currentRow=rows[0];
  if(!currentRow||currentRow.status!=="connected")return null;
  if(currentRow.access_token_secret_id&&currentRow.access_token_expires_at&&new Date(currentRow.access_token_expires_at).getTime()>Date.now()+60000){
   const cached=await tx.unsafe("select decrypted_secret from vault.decrypted_secrets where id=$1::uuid",[String(currentRow.access_token_secret_id)]);
   const token=cached[0]?.decrypted_secret?String(cached[0].decrypted_secret):null;
   if(token)return token;
  }
  if(!currentRow.refresh_token_secret_id){
   await tx.unsafe("update private.gmail_integrations set status='needs_reauth',last_error='refresh_token_unavailable',updated_at=now() where id=$1::uuid",[String(currentRow.id)]);
   return null;
  }
  const refreshRows=await tx.unsafe("select decrypted_secret from vault.decrypted_secrets where id=$1::uuid",[String(currentRow.refresh_token_secret_id)]);
  const refresh=refreshRows[0]?.decrypted_secret?String(refreshRows[0].decrypted_secret):null;
  if(!refresh){
   await tx.unsafe("update private.gmail_integrations set status='needs_reauth',last_error='refresh_token_unavailable',updated_at=now() where id=$1::uuid",[String(currentRow.id)]);
   return null;
  }
  const response=await fetch("https://oauth2.googleapis.com/token",{
   method:"POST",
   headers:{"Content-Type":"application/x-www-form-urlencoded"},
   body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,refresh_token:refresh,grant_type:"refresh_token"}),
   signal:AbortSignal.timeout(15000)
  });
  const data=await response.json().catch(()=>({}));
  if(!response.ok||!data.access_token){
   if(data?.error==="invalid_grant"){
    await tx.unsafe("update private.gmail_integrations set status='needs_reauth',last_error='google_refresh_invalid_grant',updated_at=now() where id=$1::uuid",[String(currentRow.id)]);
    return null;
   }
   throw Error("google_token_refresh_failed");
  }
  const created=await tx.unsafe("select vault.create_secret($1,$2,$3) as id",[String(data.access_token),"calendar-access-"+crypto.randomUUID(),"Google Calendar access token"]);
  const newId=String(created[0].id);
  const newRefreshId=data.refresh_token
   ?String((await tx.unsafe("select vault.create_secret($1,$2,$3) as id",[String(data.refresh_token),"calendar-refresh-"+crypto.randomUUID(),"Google Calendar refresh token"]))[0].id)
   :null;
  if(currentRow.access_token_secret_id)await tx.unsafe("delete from vault.secrets where id=$1::uuid",[String(currentRow.access_token_secret_id)]);
  if(newRefreshId&&currentRow.refresh_token_secret_id)await tx.unsafe("delete from vault.secrets where id=$1::uuid",[String(currentRow.refresh_token_secret_id)]);
  await tx.unsafe(
   "update private.gmail_integrations set access_token_secret_id=$1::uuid,refresh_token_secret_id=coalesce($2::uuid,refresh_token_secret_id),access_token_expires_at=now()+($3::int*interval '1 second'),status='connected',last_error=null,updated_at=now() where id=$4::uuid and user_id=$5::uuid and workspace_id=$6::uuid",
   [newId,newRefreshId,Number(data.expires_in??3600),String(currentRow.id),userId,workspaceId]
  );
  return String(data.access_token);
 });
}
async function run(req:Request){
 const uid=await user(req);
 if(!uid)return out({error:"unauthorized"},401);
 const body=await req.json().catch(()=>({}));
 const workspaceId=String(body?.workspace_id??"");
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(workspaceId))return out({error:"invalid_workspace_id"},400);
 const rows=await sql().begin(async(tx:any)=>{
  const membership=await tx.unsafe("select 1 from public.business_workspace_members where user_id=$1::uuid and workspace_id=$2::uuid for share",[uid,workspaceId]);
  if(!membership.length)throw Error("workspace_access_denied");
  return await tx.unsafe("select id,account_email,refresh_token_secret_id,access_token_secret_id,access_token_expires_at,granted_scopes,status from private.gmail_integrations where user_id=$1::uuid and workspace_id=$2::uuid and provider='google' limit 1 for share",[uid,workspaceId]);
 });
 const i=rows[0];
 if(!i||i.status!=="connected")return out({connected:false,needs_reauth:true,reason:"google_account_not_connected"});
 const scopes=Array.isArray(i.granted_scopes)?i.granted_scopes:[];
 if(!scopes.includes(S))return out({connected:false,needs_reauth:true,reason:"calendar_scope_not_granted",account_email:i.account_email});
 if(body.action==="status")return out({connected:true,account_email:i.account_email,read_only:true});
 if(body.action!=="list")return out({error:"unknown_action"},400);
 let token:string|null;
 try{token=await accessToken(i,uid,workspaceId);}
 catch(e){
  if(e instanceof Error&&e.message==="workspace_access_denied")return out({error:"workspace_access_denied"},403);
  console.error("JARVIS_CALENDAR_TOKEN_REFRESH_ERROR",e instanceof Error?e.message:String(e));
  return out({error:"google_token_refresh_failed",message:"Google временно не смог обновить доступ. Повтори попытку позже."},502);
 }
 if(!token)return out({connected:false,needs_reauth:true,reason:"google_reauthorization_required"},409);
 const now=new Date();
 const p=new URLSearchParams({maxResults:"30",singleEvents:"true",orderBy:"startTime",timeMin:now.toISOString(),timeMax:new Date(now.getTime()+30*24*60*60*1000).toISOString()});
 const providerResult=await sql().begin(async(tx:any)=>{
  const membership=await tx.unsafe("select 1 from public.business_workspace_members where user_id=$1::uuid and workspace_id=$2::uuid for share",[uid,workspaceId]);
  if(!membership.length)throw Error("workspace_access_denied");
  const current=await tx.unsafe("select 1 from private.gmail_integrations where id=$1::uuid and user_id=$2::uuid and workspace_id=$3::uuid and provider='google' and status='connected' for share",[String(i.id),uid,workspaceId]);
  if(!current.length)throw Error("google_account_not_connected");
  const response=await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events?"+p,{headers:{Authorization:"Bearer "+token},signal:AbortSignal.timeout(20000)});
  const data=await response.json().catch(()=>({}));
  return {ok:response.ok,status:response.status,data};
 });
 const d=providerResult.data;
 if(!providerResult.ok){
  const googleError=d?.error??{};
  const reasons=Array.isArray(googleError.errors)?googleError.errors.map((x:any)=>String(x?.reason??"")).filter(Boolean).slice(0,3):[];
  const diagnostic={provider:"google_calendar",http_status:providerResult.status,google_code:googleError.code??null,google_status:googleError.status??null,reasons,message:sanitizeProviderMessage(googleError.message)};
  console.error("JARVIS_CALENDAR_PROVIDER_ERROR",JSON.stringify(diagnostic));
  return out({error:"google_calendar_api_error",provider_status:providerResult.status,provider_reason:reasons[0]??null,message:diagnostic.message},502);
 }
 const events=(d.items??[]).filter((e:any)=>e.status!=="cancelled").map((e:any)=>({id:String(e.id??""),summary:String(e.summary??"Без названия"),start:e.start?.dateTime??e.start?.date??null,end:e.end?.dateTime??e.end?.date??null,location:e.location?String(e.location):null,htmlLink:e.htmlLink?String(e.htmlLink):null}));
 return out({connected:true,account_email:i.account_email,read_only:true,events});
}
async function run(req:Request){const uid=await user(req);if(!uid)return out({error:"unauthorized"},401);const body=await req.json().catch(()=>({}));const rows=await sql().unsafe("select id,account_email,refresh_token_secret_id,access_token_secret_id,access_token_expires_at,granted_scopes,status from private.gmail_integrations where user_id=$1::uuid and provider='google' limit 1",[uid]);const i=rows[0];if(!i||i.status!=="connected")return out({connected:false,needs_reauth:true,reason:"google_account_not_connected"});const scopes=Array.isArray(i.granted_scopes)?i.granted_scopes:[];if(!scopes.includes(S))return out({connected:false,needs_reauth:true,reason:"calendar_scope_not_granted",account_email:i.account_email});if(body.action==="status")return out({connected:true,account_email:i.account_email,read_only:true});if(body.action!=="list")return out({error:"unknown_action"},400);
let token:string|null;try{token=await accessToken(i,uid);}catch(e){console.error("JARVIS_CALENDAR_TOKEN_REFRESH_ERROR",e instanceof Error?e.message:String(e));return out({error:"google_token_refresh_failed",message:"Google временно не смог обновить доступ. Повтори попытку позже."},502);}if(!token)return out({connected:false,needs_reauth:true,reason:"google_reauthorization_required"},409);
const now=new Date();const p=new URLSearchParams({maxResults:"30",singleEvents:"true",orderBy:"startTime",timeMin:now.toISOString(),timeMax:new Date(now.getTime()+30*24*60*60*1000).toISOString()});const r=await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events?"+p,{headers:{Authorization:"Bearer "+token}});
const d=await r.json().catch(()=>({}));
if(!r.ok){
 const googleError=d?.error??{};
 const reasons=Array.isArray(googleError.errors)
  ?googleError.errors.map((x:any)=>String(x?.reason??"")).filter(Boolean).slice(0,3)
  :[];
 const diagnostic={
  provider:"google_calendar",
  http_status:r.status,
  google_code:googleError.code??null,
  google_status:googleError.status??null,
  reasons,
  message:sanitizeProviderMessage(googleError.message),
 };
 console.error("JARVIS_CALENDAR_PROVIDER_ERROR",JSON.stringify(diagnostic));
 return out({
  error:"google_calendar_api_error",
  provider_status:r.status,
  provider_reason:reasons[0]??null,
  message:diagnostic.message
 },502);
}
const events=(d.items??[]).filter((e:any)=>e.status!=="cancelled").map((e:any)=>({id:String(e.id??""),summary:String(e.summary??"Без названия"),start:e.start?.dateTime??e.start?.date??null,end:e.end?.dateTime??e.end?.date??null,location:e.location?String(e.location):null,htmlLink:e.htmlLink?String(e.htmlLink):null}));return out({connected:true,account_email:i.account_email,read_only:true,events});}
Deno.serve(async(req:Request)=>{if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return out({error:"method_not_allowed"},405);try{return await run(req);}catch(e){if(e instanceof Error&&e.message==="workspace_access_denied")return out({error:"workspace_access_denied"},403);return out({error:"internal_error",message:e instanceof Error?e.message:"internal_error"},500);}});
