import postgres from "npm:postgres@3.4.5";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "https://lyjmpimrdxcowqzflpbt.supabase.co";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
let db: any = null;
function database() {
  const url = Deno.env.get("SUPABASE_DB_URL");
  if (!url) throw new Error("database_configuration_missing");
  if (!db) db = postgres(url, { max: 1, prepare: false, idle_timeout: 20, connect_timeout: 10 });
  return db;
}
function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: cors });
}
function publishableKey() {
  const raw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed.default) return parsed.default;
      const first = Object.values(parsed)[0];
      if (typeof first === "string") return first;
    } catch { /* legacy fallback */ }
  }
  return Deno.env.get("SUPABASE_ANON_KEY") ?? "";
}
async function authenticatedUser(req: Request) {
  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return null;
  const key = publishableKey();
  if (!key) throw new Error("supabase_auth_configuration_missing");
  const response = await fetch(SUPABASE_URL + "/auth/v1/user", { headers: { apikey: key, Authorization: auth }, signal: AbortSignal.timeout(10000) });
  if (!response.ok) return null;
  const user = await response.json();
  return user?.id ? { id: String(user.id) } : null;
}
async function getAccessToken(integration:any,userId:string,workspaceId:string,clientId:string,clientSecret:string):Promise<{accessToken:string,integration:any}|null>{
  return await database().begin(async(tx:any)=>{
    // Lock membership first, matching the Gmail OAuth callback and sync persistence lock order.
    const membership=await tx.unsafe(
      "select 1 from public.business_workspace_members where user_id=$1::uuid and workspace_id=$2::uuid and role in ('owner','admin','member') for share",
      [userId,workspaceId]
    );
    if(!membership.length)throw new Error("workspace_access_revoked");

    // This is the same integration row Calendar locks before refreshing its Google token.
    const rows=await tx.unsafe(
      "select id,account_email,refresh_token_secret_id,access_token_secret_id,access_token_expires_at,status from private.gmail_integrations where user_id=$1::uuid and provider='google' and workspace_id=$2::uuid for update",
      [userId,workspaceId]
    );
    const currentRow=rows[0];
    if(!currentRow||currentRow.status!=="connected")return null;

    if(currentRow.access_token_secret_id&&currentRow.access_token_expires_at&&new Date(currentRow.access_token_expires_at).getTime()>Date.now()+120000){
      const cached=await tx.unsafe("select decrypted_secret from vault.decrypted_secrets where id=$1::uuid",[String(currentRow.access_token_secret_id)]);
      const token=cached[0]?.decrypted_secret?String(cached[0].decrypted_secret):null;
      if(token)return {accessToken:token,integration:currentRow};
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

    const tokenResponse=await fetch("https://oauth2.googleapis.com/token",{
      method:"POST",
      headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,refresh_token:refresh,grant_type:"refresh_token"}),
      signal:AbortSignal.timeout(15000)
    });
    const tokenData=await tokenResponse.json().catch(()=>({}));
    if(!tokenResponse.ok||!tokenData.access_token){
      if(tokenData?.error==="invalid_grant"){
        await tx.unsafe("update private.gmail_integrations set status='needs_reauth',last_error='google_refresh_invalid_grant',updated_at=now() where id=$1::uuid",[String(currentRow.id)]);
        return null;
      }
      throw new Error("google_token_refresh_failed");
    }

    const created=await tx.unsafe(
      "select vault.create_secret($1,$2,$3) as id",
      [String(tokenData.access_token),"gmail-access-"+crypto.randomUUID(),"Short-lived Gmail access token"]
    );
    const newId=String(created[0].id);
    const newRefreshId=tokenData.refresh_token
      ?String((await tx.unsafe("select vault.create_secret($1,$2,$3) as id",[String(tokenData.refresh_token),"gmail-refresh-"+crypto.randomUUID(),"Google Gmail refresh token"]))[0].id)
      :null;
    if(currentRow.access_token_secret_id){
      await tx.unsafe("delete from vault.secrets where id=$1::uuid",[String(currentRow.access_token_secret_id)]);
    }
    if(newRefreshId&&currentRow.refresh_token_secret_id){
      await tx.unsafe("delete from vault.secrets where id=$1::uuid",[String(currentRow.refresh_token_secret_id)]);
    }
    await tx.unsafe(
      "update private.gmail_integrations set access_token_secret_id=$1::uuid,refresh_token_secret_id=coalesce($2::uuid,refresh_token_secret_id),access_token_expires_at=now()+($3::int*interval '1 second'),status='connected',last_error=null,updated_at=now() where id=$4::uuid and user_id=$5::uuid and workspace_id=$6::uuid",
      [newId,newRefreshId,Number(tokenData.expires_in??3600),String(currentRow.id),userId,workspaceId]
    );
    return {
      accessToken:String(tokenData.access_token),
      integration:{...currentRow,access_token_secret_id:newId,access_token_expires_at:new Date(Date.now()+Number(tokenData.expires_in??3600)*1000).toISOString(),status:"connected"}
    };
  });
}
function decodeBase64Url(value: string) {
  let base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  while (base64.length % 4) base64 += "=";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder("utf-8").decode(bytes);
}
function collectText(payload: any): { plain: string; html: string } {
  let plain = "";
  let html = "";
  function walk(part: any) {
    if (!part) return;
    const mime = String(part.mimeType ?? "").toLowerCase();
    const data = part.body?.data;
    if (data) {
      try {
        const decoded = decodeBase64Url(String(data));
        if (mime === "text/plain" && !plain) plain = decoded;
        if (mime === "text/html" && !html) html = decoded;
      } catch { /* ignore malformed body part */ }
    }
    for (const child of part.parts ?? []) walk(child);
  }
  walk(payload);
  if (!plain && html) plain = html.replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/\s+/g, " ").trim();
  return { plain: plain.slice(0, 50000), html };
}
function header(headers: any[], name: string) {
  const h = (headers ?? []).find((x) => String(x.name).toLowerCase() === name.toLowerCase());
  return String(h?.value ?? "");
}
function addresses(value: string) {
  return value.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 50);
}
async function sync(req: Request, body: any) {
  const user = await authenticatedUser(req);
  if (!user) return json({ error: "unauthorized" }, 401);
  const workspaceId = String(body?.workspace_id ?? "");
  if (!workspaceId) return json({ error: "workspace_id_required" }, 400);
  const membership = await database().unsafe(
    "select 1 from public.business_workspace_members where user_id=$1::uuid and workspace_id=$2::uuid and role in ('owner','admin','member') limit 1",
    [user.id, workspaceId],
  );
  if (!membership.length) return json({ error: "workspace_access_denied" }, 403);
  const sql = database();
  const rows = await sql.unsafe(
    "select id, account_email, refresh_token_secret_id, access_token_secret_id, access_token_expires_at from private.gmail_integrations where user_id=$1::uuid and provider='google' and workspace_id=$2::uuid and status='connected' limit 1",
    [user.id, workspaceId],
  );
  const integration = rows[0];
  if (!integration) return json({ error: "gmail_not_connected", message: "Сначала подключи Gmail в настройках." }, 409);

  const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
  if (!clientId || !clientSecret) return json({ error: "google_oauth_not_configured" }, 503);

  let tokenResult:{accessToken:string,integration:any}|null;
  try {
    tokenResult=await getAccessToken(integration,user.id,workspaceId,clientId,clientSecret);
  } catch(error) {
    if(error instanceof Error&&error.message==="workspace_access_revoked")return json({error:"workspace_access_denied"},403);
    if(error instanceof Error&&error.message==="google_token_refresh_failed")return json({error:"google_token_refresh_failed",message:"Google временно не смог обновить доступ. Попробуй позже."},502);
    throw error;
  }
  if(!tokenResult)return json({error:"gmail_reauthorization_required"},409);
  const accessToken=tokenResult.accessToken;
  Object.assign(integration,tokenResult.integration);

  const listResponse = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages?q=newer_than%3A30d&maxResults=25", {
    headers: { Authorization: "Bearer " + accessToken },
    signal: AbortSignal.timeout(15000),
  });
  if (listResponse.status === 401) {
    try {
      await sql.begin(async (tx: any) => {
        const currentMembership = await tx.unsafe(
          "select 1 from public.business_workspace_members where user_id=$1::uuid and workspace_id=$2::uuid and role in ('owner','admin','member') for share",
          [user.id, workspaceId],
        );
        if (!currentMembership.length) throw new Error("workspace_access_revoked");
        await tx.unsafe(
          "update private.gmail_integrations set status='needs_reauth', last_error='gmail_api_unauthorized', updated_at=now() " +
          "where id=$1::uuid and user_id=$2::uuid and workspace_id=$3::uuid and provider='google' and status='connected' and access_token_secret_id=$4::uuid",
          [String(integration.id), user.id, workspaceId, String(integration.access_token_secret_id)],
        );
      });
    } catch (error) {
      if (error instanceof Error && error.message === "workspace_access_revoked") {
        return json({ error: "workspace_access_denied" }, 403);
      }
      throw error;
    }
    return json({ error: "gmail_reauthorization_required" }, 409);
  }
  const listData = await listResponse.json();
  if (!listResponse.ok) return json({ error: "gmail_api_error", message: "Google не смог вернуть список писем. Попробуй позже." }, 502);
  const ids = (listData.messages ?? []).map((m: any) => String(m.id)).filter(Boolean).slice(0, 25);
  const messages = await Promise.all(ids.map(async (id: string) => {
    const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/" + encodeURIComponent(id) + "?format=full", {
      headers: { Authorization: "Bearer " + accessToken },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return null;
    const message = await response.json();
    const headers = message.payload?.headers ?? [];
    const text = collectText(message.payload);
    const labels = (message.labelIds ?? []).map((x: any) => String(x));
    return {
      id: String(message.id),
      thread: String(message.threadId ?? ""),
      date: message.internalDate ? new Date(Number(message.internalDate)).toISOString() : null,
      from: header(headers, "From"),
      to: addresses(header(headers, "To")),
      cc: addresses(header(headers, "Cc")),
      subject: header(headers, "Subject"),
      snippet: String(message.snippet ?? "").slice(0, 1000),
      body: text.plain,
      labels,
      isRead: !labels.includes("UNREAD"),
    };
  }));
  const valid = messages.filter(Boolean) as any[];
  try {
    await sql.begin(async (tx: any) => {
      // Hold membership stable through persistence; revocation before this point aborts the sync transaction.
      const currentMembership = await tx.unsafe(
        "select 1 from public.business_workspace_members where user_id=$1::uuid and workspace_id=$2::uuid and role in ('owner','admin','member') for share",
        [user.id, workspaceId],
      );
      if (!currentMembership.length) throw new Error("workspace_access_revoked");
      for (const m of valid) {
      await tx.unsafe(
        "insert into private.gmail_messages (integration_id, gmail_message_id, thread_id, internal_date, from_address, to_addresses, cc_addresses, subject, snippet, body_text, label_ids, is_read, synced_at) " +
        "values ($1::uuid,$2,$3,nullif($4,'')::timestamptz,$5,$6::text[],$7::text[],$8,$9,$10,$11::text[],$12,now()) " +
        "on conflict (integration_id,gmail_message_id) do update set thread_id=excluded.thread_id, internal_date=excluded.internal_date, from_address=excluded.from_address, to_addresses=excluded.to_addresses, cc_addresses=excluded.cc_addresses, subject=excluded.subject, snippet=excluded.snippet, body_text=excluded.body_text, label_ids=excluded.label_ids, is_read=excluded.is_read, synced_at=now()",
        [String(integration.id),m.id,m.thread,m.date ?? "",m.from,m.to,m.cc,m.subject,m.snippet,m.body,m.labels,m.isRead],
      );
    }
      await tx.unsafe("update private.gmail_integrations set last_sync_at=now(), last_error=null, updated_at=now() where id=$1::uuid", [String(integration.id)]);
    });
  } catch (error) {
    if (error instanceof Error && error.message === "workspace_access_revoked") {
      return json({ error: "workspace_access_denied" }, 403);
    }
    throw error;
  }
  return json({ ok: true, account: String(integration.account_email ?? ""), found: ids.length, synced: valid.length, window: "30 days", limit: 25 });
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    if (body?.action !== "sync") return json({ error: "unknown_action" }, 400);
    return await sync(req, body);
  } catch (error) {
    const message = error instanceof Error ? error.message : "internal_error";
    if (message === "database_configuration_missing") return json({ error: message }, 503);
    if (error instanceof DOMException && error.name === "TimeoutError") return json({ error: "upstream_timeout", message: "Google не ответил вовремя. Повтори синхронизацию позже." }, 504);
    return json({ error: "internal_error" }, 500);
  }
});