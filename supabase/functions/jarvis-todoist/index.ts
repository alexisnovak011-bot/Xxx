import postgres from "npm:postgres@3.4.5";
const U=Deno.env.get("SUPABASE_URL")??"https://lyjmpimrdxcowqzflpbt.supabase.co";
const REDIRECT=U+"/functions/v1/jarvis-todoist/callback";
const SCOPES="data:read";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json; charset=utf-8"};
let db:any=null;function sql(){const u=Deno.env.get("SUPABASE_DB_URL");if(!u)throw Error("database_configuration_missing");if(!db)db=postgres(u,{max:1,prepare:false});return db;}
function out(x:unknown,s=200){return new Response(JSON.stringify(x),{status:s,headers:cors});}
function htmlPage(title:string,msg:string){return new Response('<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><body style="font:16px system-ui;background:#101722;color:#edf2f7;display:grid;place-items:center;min-height:90vh;margin:0;padding:24px"><main style="max-width:520px;background:#1a2635;border-radius:18px;padding:28px"><b style="color:#8fc5ff">BUSINESS JARVIS</b><h2>'+title+'</h2><p>'+msg+'</p><a style="color:#8fc5ff" href="'+U+'/functions/v1/business-jarvis-app">Вернуться в Business Jarvis</a></main></body></html>',{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}});}
function b64(a:Uint8Array){let s="";for(const x of a)s+=String.fromCharCode(x);return btoa(s).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");}
async function hash(v:string){const a=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return [...new Uint8Array(a)].map(x=>x.toString(16).padStart(2,"0")).join("");}
function key(){const v=Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");if(v){try{const p=JSON.parse(v);if(p.default)return p.default;const x=Object.values(p)[0];if(typeof x==="string")return x;}catch{}}return Deno.env.get("SUPABASE_ANON_KEY")??"";}
async function user(req:Request){const h=req.headers.get("Authorization")??"";if(!h.startsWith("Bearer "))return null;const k=key();if(!k)throw Error("auth_key_missing");const r=await fetch(U+"/auth/v1/user",{headers:{apikey:k,Authorization:h},signal:AbortSignal.timeout(10000)});if(!r.ok)return null;const d=await r.json();return d?.id?String(d.id):null;}
async function putSecret(tx:any,v:string,label:string){const r=await tx.unsafe("select vault.create_secret($1,$2,$3) as id",[v,"todoist-"+crypto.randomUUID(),label]);return String(r[0].id);}
async function dropSecret(tx:any,id:string|null){if(id)await tx.unsafe("delete from vault.secrets where id=$1::uuid",[id]);}
async function clientCreds():Promise<{id:string;secret:string}>{
 const rows=await sql().unsafe("select client_id_secret_id,client_secret_secret_id from private.todoist_oauth_clients where singleton=true");
 if(rows[0]){const vals=await sql().unsafe("select id,decrypted_secret from vault.decrypted_secrets where id=any($1::uuid[])",[[rows[0].client_id_secret_id,rows[0].client_secret_secret_id]]);const map=new Map<string,string>(vals.map((x:any)=>[String(x.id),String(x.decrypted_secret)] as [string,string]));const id=map.get(String(rows[0].client_id_secret_id)),secret=map.get(String(rows[0].client_secret_secret_id));if(id&&secret)return {id,secret};}
 const response=await fetch("https://api.todoist.com/oauth/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({client_name:"Business Jarvis",client_uri:U+"/functions/v1/business-jarvis-app",redirect_uris:[REDIRECT],scope:"data:read",grant_types:["authorization_code","refresh_token"],response_types:["code"],token_endpoint_auth_method:"client_secret_post"}),signal:AbortSignal.timeout(15000)});
 const d=await response.json();if(!response.ok||!d.client_id||!d.client_secret)throw Error("todoist_dynamic_registration_failed");
 await sql().begin(async(tx:any)=>{const id=await putSecret(tx,String(d.client_id),"Todoist OAuth client ID");const secret=await putSecret(tx,String(d.client_secret),"Todoist OAuth client secret");await tx.unsafe("insert into private.todoist_oauth_clients(singleton,client_id_secret_id,client_secret_secret_id,updated_at) values(true,$1::uuid,$2::uuid,now()) on conflict(singleton) do update set client_id_secret_id=excluded.client_id_secret_id,client_secret_secret_id=excluded.client_secret_secret_id,updated_at=now()",[id,secret]);});
 return {id:String(d.client_id),secret:String(d.client_secret)};
}
async function start(req:Request){const uid=await user(req);if(!uid)return out({error:"unauthorized"},401);const c=await clientCreds();const state=b64(crypto.getRandomValues(new Uint8Array(32)));await sql().unsafe("insert into private.todoist_oauth_states(state_hash,user_id,expires_at) values($1,$2::uuid,now()+interval '10 minutes')",[await hash(state),uid]);const u=new URL("https://app.todoist.com/oauth/authorize");u.searchParams.set("client_id",c.id);u.searchParams.set("scope",SCOPES);u.searchParams.set("state",state);u.searchParams.set("redirect_uri",REDIRECT);u.searchParams.set("response_type","code");return out({authorization_url:u.toString(),scopes:SCOPES});}
async function callback(req:Request){const u=new URL(req.url);if(u.searchParams.get("error"))return htmlPage("Подключение отменено","Todoist не завершил авторизацию. Вернитесь в Jarvis и повторите подключение, если захотите.");const code=u.searchParams.get("code"),state=u.searchParams.get("state");if(!code||!state)return htmlPage("Ошибка авторизации","В ответе Todoist отсутствуют обязательные параметры.");const uid=await sql().begin(async(tx:any)=>{const r=await tx.unsafe("update private.todoist_oauth_states set consumed_at=now() where state_hash=$1 and consumed_at is null and expires_at>now() returning user_id",[await hash(state)]);return r[0]?.user_id?String(r[0].user_id):null;});if(!uid)return htmlPage("Ссылка устарела","Состояние авторизации недействительно или уже использовано. Начните подключение заново.");
const c=await clientCreds();const response=await fetch("https://api.todoist.com/oauth/access_token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:c.id,client_secret:c.secret,code,redirect_uri:REDIRECT,grant_type:"authorization_code"}),signal:AbortSignal.timeout(15000)});const d=await response.json();if(!response.ok||!d.access_token)return htmlPage("Не удалось получить доступ","Todoist отклонил обмен кода авторизации. Попробуйте подключить аккаунт ещё раз.");
const scopes=String(d.scope??"").split(/[,\s]+/).filter(Boolean);if(!scopes.includes("data:read"))return htmlPage("Недостаточно разрешений","Не выдано разрешение на чтение задач и проектов. Подключите Todoist повторно и подтвердите чтение данных.");
await sql().begin(async(tx:any)=>{const old=await tx.unsafe("select access_token_secret_id,refresh_token_secret_id from private.todoist_integrations where user_id=$1::uuid for update",[uid]);const access=await putSecret(tx,String(d.access_token),"Todoist access token");const refresh=d.refresh_token?await putSecret(tx,String(d.refresh_token),"Todoist refresh token"):null;for(const x of old){await dropSecret(tx,x.access_token_secret_id?String(x.access_token_secret_id):null);await dropSecret(tx,x.refresh_token_secret_id?String(x.refresh_token_secret_id):null);}await tx.unsafe("insert into private.todoist_integrations(user_id,access_token_secret_id,refresh_token_secret_id,access_token_expires_at,granted_scopes,status,last_error,updated_at) values($1::uuid,$2::uuid,$3::uuid,now()+($4::int*interval '1 second'),$5::text[],'connected',null,now()) on conflict(user_id) do update set access_token_secret_id=excluded.access_token_secret_id,refresh_token_secret_id=excluded.refresh_token_secret_id,access_token_expires_at=excluded.access_token_expires_at,granted_scopes=excluded.granted_scopes,status='connected',last_error=null,updated_at=now()",[uid,access,refresh,Number(d.expires_in??3600),scopes]);});
return htmlPage("Todoist подключён","Доступ успешно подключён. Business Jarvis сможет читать задачи и проекты и добавлять новые задачи в рамках выданных разрешений.");}
async function getAccess(i:any,userId:string):Promise<string|null>{
  const expiry= i.access_token_expires_at ? new Date(i.access_token_expires_at).getTime() : 0;
  if(i.access_token_secret_id && expiry>Date.now()+60000){
    const cached=await sql().unsafe("select decrypted_secret from vault.decrypted_secrets where id=$1::uuid",[i.access_token_secret_id]);
    const current=cached[0]?.decrypted_secret?String(cached[0].decrypted_secret):null;
    if(current)return current;
  }

  // Load OAuth client credentials before opening the integration transaction.
  // The integration row is re-read and locked below because the request's
  // initial row snapshot may have become stale while another refresh completed.
  const c=await clientCreds();
  return await sql().begin(async(tx:any)=>{
    const rows=await tx.unsafe(
      "select id,user_id,access_token_secret_id,refresh_token_secret_id,access_token_expires_at,status from private.todoist_integrations where user_id=$1::uuid for update",
      [userId]
    );
    const currentRow=rows[0];
    if(!currentRow || currentRow.status!=="connected")return null;

    if(currentRow.access_token_secret_id && currentRow.access_token_expires_at && new Date(currentRow.access_token_expires_at).getTime()>Date.now()+60000){
      const cached=await tx.unsafe("select decrypted_secret from vault.decrypted_secrets where id=$1::uuid",[String(currentRow.access_token_secret_id)]);
      const current=cached[0]?.decrypted_secret?String(cached[0].decrypted_secret):null;
      if(current)return current;
    }

    if(!currentRow.refresh_token_secret_id){
      await tx.unsafe("update private.todoist_integrations set status='needs_reauth',last_error='refresh_token_unavailable',updated_at=now() where id=$1::uuid",[String(currentRow.id)]);
      return null;
    }
    const refreshRows=await tx.unsafe("select decrypted_secret from vault.decrypted_secrets where id=$1::uuid",[String(currentRow.refresh_token_secret_id)]);
    const refresh=refreshRows[0]?.decrypted_secret?String(refreshRows[0].decrypted_secret):null;
    if(!refresh){
      await tx.unsafe("update private.todoist_integrations set status='needs_reauth',last_error='refresh_token_unavailable',updated_at=now() where id=$1::uuid",[String(currentRow.id)]);
      return null;
    }

    const response=await fetch("https://api.todoist.com/oauth/access_token",{
      method:"POST",
      headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body:new URLSearchParams({client_id:c.id,client_secret:c.secret,grant_type:"refresh_token",refresh_token:refresh}),
      signal:AbortSignal.timeout(15000)
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok || !data.access_token){
      if(data?.error==="invalid_grant"){
        await tx.unsafe("update private.todoist_integrations set status='needs_reauth',last_error='refresh_token_invalid',updated_at=now() where id=$1::uuid",[String(currentRow.id)]);
        return null;
      }
      throw Error("todoist_token_refresh_failed");
    }

    const nextAccess=await putSecret(tx,String(data.access_token),"Todoist access token");
    const nextRefresh=data.refresh_token?await putSecret(tx,String(data.refresh_token),"Todoist refresh token"):null;
    await dropSecret(tx,currentRow.access_token_secret_id?String(currentRow.access_token_secret_id):null);
    if(nextRefresh)await dropSecret(tx,String(currentRow.refresh_token_secret_id));
    await tx.unsafe(
      "update private.todoist_integrations set access_token_secret_id=$1::uuid,refresh_token_secret_id=coalesce($2::uuid,refresh_token_secret_id),access_token_expires_at=now()+($3::int*interval '1 second'),status='connected',last_error=null,updated_at=now() where id=$4::uuid and user_id=$5::uuid",
      [nextAccess,nextRefresh,Number(data.expires_in??3600),String(currentRow.id),userId]
    );
    return String(data.access_token);
  });
}
async function run(req:Request){const uid=await user(req);if(!uid)return out({error:"unauthorized"},401);const body=await req.json().catch(()=>({}));if(body.action==="start")return await start(req);const rows=await sql().unsafe("select id,access_token_secret_id,refresh_token_secret_id,access_token_expires_at,granted_scopes,status from private.todoist_integrations where user_id=$1::uuid limit 1",[uid]);const i=rows[0];if(body.action==="status")return out({connected:!!i&&i.status==="connected",needs_reauth:!i||i.status!=="connected",scopes:i?.granted_scopes??[]});if(!i||i.status!=="connected")return out({connected:false,needs_reauth:true});
const scopes=Array.isArray(i.granted_scopes)?i.granted_scopes:[];if(!scopes.includes("data:read"))return out({connected:false,needs_reauth:true});if(body.action!=="list")return out({error:"unknown_action"},400);
let token:string|null;try{token=await getAccess(i,uid);}catch(e){console.error("TODOIST_TOKEN_REFRESH_ERROR",e instanceof Error?e.message:String(e));return out({error:"todoist_token_refresh_failed",message:"Не удалось безопасно обновить доступ Todoist. Повтори попытку позже."},502);}if(!token)return out({connected:false,needs_reauth:true,reason:"todoist_reauth_required"},409);
const headers={Authorization:"Bearer "+token};const [tr,pr]=await Promise.all([fetch("https://api.todoist.com/api/v1/tasks?limit=30",{headers,signal:AbortSignal.timeout(15000)}),fetch("https://api.todoist.com/api/v1/projects?limit=100",{headers,signal:AbortSignal.timeout(15000)})]);const td=await tr.json(),pd=await pr.json();if(!tr.ok||!pr.ok)return out({error:"todoist_api_error",message:"Todoist API не вернул список задач или проектов."},502);
const tasks=Array.isArray(td)?td:(td.results??td.items??[]),projects=Array.isArray(pd)?pd:(pd.results??pd.items??[]);return out({connected:true,read_only_existing_data:true,can_add_tasks:scopes.includes("task:add"),tasks,projects});}
Deno.serve(async(req:Request)=>{if(req.method==="OPTIONS")return new Response("ok",{headers:cors});const path=new URL(req.url).pathname;if(path.endsWith("/callback")&&req.method==="GET"){try{return await callback(req);}catch{return htmlPage("Ошибка подключения","Не удалось завершить подключение Todoist. Попробуйте ещё раз.");}}if(req.method!=="POST")return out({error:"method_not_allowed"},405);try{return await run(req);}catch(e){return out({error:"internal_error",message:e instanceof Error?e.message:"internal_error"},500);}});
