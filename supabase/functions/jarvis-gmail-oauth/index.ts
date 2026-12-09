import postgres from "npm:postgres@3.4.5";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "https://lyjmpimrdxcowqzflpbt.supabase.co";
const REDIRECT_URI = "https://lyjmpimrdxcowqzflpbt.supabase.co/functions/v1/jarvis-gmail-oauth/callback";
const APP_URL = "https://lyjmpimrdxcowqzflpbt.supabase.co/functions/v1/business-jarvis-app";
const SCOPES = ["openid", "email", "profile", "https://www.googleapis.com/auth/gmail.readonly", "https://www.googleapis.com/auth/calendar.readonly"];
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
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
function html(title: string, message: string, ok: boolean) {
  const color = ok ? "#16865b" : "#b54747";
  const page = '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    title + '</title><body style="font:16px system-ui;background:#101722;color:#edf2f7;display:grid;place-items:center;min-height:90vh;margin:0;padding:24px"><main style="max-width:520px;background:#1a2635;border-radius:18px;padding:28px"><div style="font-size:13px;color:' +
    color + ';font-weight:700">BUSINESS JARVIS</div><h2>' + title + '</h2><p>' + message +
    '</p><a style="color:#8fc5ff" href="' + APP_URL + '">Вернуться в Business Jarvis</a></main></body></html>';
  return new Response(page, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
function base64url(bytes: Uint8Array) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
async function sha256(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function googleConfig() {
  const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
  if (!clientId || !clientSecret) throw new Error("google_oauth_not_configured");
  return { clientId, clientSecret };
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
  return user?.id ? { id: String(user.id), email: String(user.email ?? "") } : null;
}
async function createVaultSecret(tx: any, value: string, label: string) {
  const rows = await tx.unsafe("select vault.create_secret($1, $2, $3) as id", [value, "gmail-" + crypto.randomUUID(), label]);
  return String(rows[0].id);
}
async function removeVaultSecret(tx: any, id: string | null | undefined) {
  if (id) await tx.unsafe("delete from vault.secrets where id = $1::uuid", [id]);
}
async function start(req: Request, body: any) {
  const user = await authenticatedUser(req);
  if (!user) return json({ error: "unauthorized" }, 401);
  const workspaceId = String(body?.workspace_id ?? "");
  if (!workspaceId) return json({ error: "workspace_id_required" }, 400);
  const membership = await database().unsafe(
    "select workspace_id from public.business_workspace_members where user_id=$1::uuid and workspace_id=$2::uuid and role in ('owner','admin','member') limit 1",
    [user.id, workspaceId],
  );
  if (!membership.length) return json({ error: "workspace_access_denied" }, 403);
  let cfg;
  try { cfg = googleConfig(); } catch { return json({ error: "google_oauth_not_configured", message: "OAuth-клиент Google ещё не добавлен в секреты Supabase." }, 503); }
  const state = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const stateHash = await sha256(state);
  await database().unsafe(
    "insert into private.gmail_oauth_states (state_hash, user_id, workspace_id, expires_at) values ($1, $2::uuid, $3::uuid, now() + interval '10 minutes')",
    [stateHash, user.id, workspaceId],
  );
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", cfg.clientId);
  url.searchParams.set("redirect_uri", REDIRECT_URI);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", SCOPES.join(" "));
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("state", state);
  return json({ authorization_url: url.toString(), scopes: SCOPES });
}
async function callback(req: Request) {
  const url = new URL(req.url);
  if (url.searchParams.get("error")) return html("Подключение не завершено", "Google не завершил авторизацию. Вернитесь в Jarvis и попробуйте ещё раз.", false);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) return html("Ошибка авторизации", "В ответе Google не хватает обязательных параметров. Начните подключение заново.", false);
  let cfg;
  try { cfg = googleConfig(); } catch { return html("Настройка не завершена", "OAuth-клиент Google ещё не настроен в Supabase. Подключение пока невозможно.", false); }

  const stateHash = await sha256(state);
  const consumed = await database().begin(async (tx: any) => {
    const rows = await tx.unsafe(
      "update private.gmail_oauth_states set consumed_at = now() where state_hash = $1 and consumed_at is null and expires_at > now() returning user_id, workspace_id",
      [stateHash],
    );
    return rows[0]?.user_id && rows[0]?.workspace_id
      ? { userId: String(rows[0].user_id), workspaceId: String(rows[0].workspace_id) }
      : null;
  });
  if (!consumed) return html("Ссылка устарела", "Состояние авторизации недействительно или уже использовано. Начните подключение заново в Jarvis.", false);

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, client_id: cfg.clientId, client_secret: cfg.clientSecret,
      redirect_uri: REDIRECT_URI, grant_type: "authorization_code",
    }),
    signal: AbortSignal.timeout(15000),
  });
  const tokenData = await tokenResponse.json();
  if (!tokenResponse.ok || !tokenData.access_token) {
    return html("Не удалось получить доступ", "Google отклонил обмен кода авторизации. Проверьте настройки OAuth-клиента и URI перенаправления.", false);
  }
  const userInfoResponse = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: "Bearer " + tokenData.access_token },
    signal: AbortSignal.timeout(10000),
  });
  const userInfo = userInfoResponse.ok ? await userInfoResponse.json() : {};
  const email = String(userInfo.email ?? "");
  if (!email || userInfo.email_verified !== true) {
    return html("Не удалось подтвердить аккаунт", "Google не вернул подтверждённый адрес Gmail. Попробуйте подключить аккаунт ещё раз.", false);
  }
  try {
    await database().begin(async (tx: any) => {
      // Re-check membership at commit time: the user may have been removed while Google consent was open.
      const membership = await tx.unsafe(
        "select 1 from public.business_workspace_members where user_id=$1::uuid and workspace_id=$2::uuid and role in ('owner','admin','member') for share",
        [consumed.userId, consumed.workspaceId],
      );
      if (!membership.length) throw new Error("workspace_access_revoked");
      const existing = await tx.unsafe(
        "select id, refresh_token_secret_id, access_token_secret_id from private.gmail_integrations where user_id = $1::uuid and provider = 'google' and workspace_id = $2::uuid for update",
        [consumed.userId, consumed.workspaceId],
      );
      const old = existing[0];
      let refreshId = old?.refresh_token_secret_id ? String(old.refresh_token_secret_id) : null;
      if (tokenData.refresh_token) {
        const newId = await createVaultSecret(tx, String(tokenData.refresh_token), "Google Gmail refresh token for " + email);
        await removeVaultSecret(tx, refreshId);
        refreshId = newId;
      }
      if (!refreshId) throw new Error("refresh_token_missing");
      const accessId = await createVaultSecret(tx, String(tokenData.access_token), "Google Gmail access token for " + email);
      if (old?.access_token_secret_id) await removeVaultSecret(tx, String(old.access_token_secret_id));
      const scopes = String(tokenData.scope ?? SCOPES.join(" ")).split(/\s+/).filter(Boolean);
      await tx.unsafe(
        "insert into private.gmail_integrations (user_id, workspace_id, provider, account_email, refresh_token_secret_id, access_token_secret_id, access_token_expires_at, granted_scopes, status, last_error, updated_at) " +
        "values ($1::uuid, $2::uuid, 'google', $3, $4::uuid, $5::uuid, now() + ($6::int * interval '1 second'), $7::text[], 'connected', null, now()) " +
        "on conflict (user_id, provider, workspace_id) do update set account_email=excluded.account_email, refresh_token_secret_id=excluded.refresh_token_secret_id, access_token_secret_id=excluded.access_token_secret_id, access_token_expires_at=excluded.access_token_expires_at, granted_scopes=excluded.granted_scopes, status='connected', last_error=null, updated_at=now()",
        [consumed.userId, consumed.workspaceId, email, refreshId, accessId, Number(tokenData.expires_in ?? 3600), scopes],
      );
    });
  } catch (error) {
    if (error instanceof Error && error.message === "workspace_access_revoked") {
      return html("Доступ к рабочему пространству закрыт", "Пока вы находились на странице Google, доступ к этому рабочему пространству был отозван. Gmail не подключён.", false);
    }
    return html("Не удалось сохранить подключение", "Авторизация Google прошла, но сохранить защищённые данные не удалось. Повторите попытку позже.", false);
  }
  return html("Gmail подключён", "Аккаунт " + email + " успешно связан с Business Jarvis. Доступ разрешён только для чтения почты.", true);
}
async function status(req: Request, body: any) {
  const user = await authenticatedUser(req);
  if (!user) return json({ error: "unauthorized" }, 401);
  const workspaceId = String(body?.workspace_id ?? "");
  if (!workspaceId) return json({ error: "workspace_id_required" }, 400);
  const result = await database().begin(async (tx: any) => {
    // Read access is available to every current workspace member, including viewers.
    // Keep membership stable while reading the private integration status.
    const membership = await tx.unsafe(
      "select 1 from public.business_workspace_members where user_id=$1::uuid and workspace_id=$2::uuid and role in ('owner','admin','member','viewer') for share",
      [user.id, workspaceId],
    );
    if (!membership.length) return { denied: true, integration: null };
    const rows = await tx.unsafe(
      "select account_email, status, granted_scopes, last_sync_at, last_error, created_at from private.gmail_integrations where user_id = $1::uuid and provider = 'google' and workspace_id=$2::uuid limit 1",
      [user.id, workspaceId],
    );
    return { denied: false, integration: rows[0] ?? null };
  });
  if (result.denied) return json({ error: "workspace_access_denied" }, 403);
  const integration = result.integration;
  return json({ connected: !!integration && integration.status === "connected", integration });
}
async function disconnect(req: Request, body: any) {
  const user = await authenticatedUser(req);
  if (!user) return json({ error: "unauthorized" }, 401);
  const workspaceId = String(body?.workspace_id ?? "");
  if (!workspaceId) return json({ error: "workspace_id_required" }, 400);
  const allowed = await database().begin(async (tx: any) => {
    // Use the shared global lock order: workspace membership before integration.
    const membership = await tx.unsafe(
      "select 1 from public.business_workspace_members where user_id=$1::uuid and workspace_id=$2::uuid and role in ('owner','admin','member') for share",
      [user.id, workspaceId],
    );
    if (!membership.length) return false;
    const rows = await tx.unsafe(
      "select refresh_token_secret_id, access_token_secret_id from private.gmail_integrations where user_id = $1::uuid and provider = 'google' and workspace_id=$2::uuid for update",
      [user.id, workspaceId],
    );
    for (const row of rows) {
      await removeVaultSecret(tx, row.refresh_token_secret_id ? String(row.refresh_token_secret_id) : null);
      await removeVaultSecret(tx, row.access_token_secret_id ? String(row.access_token_secret_id) : null);
    }
    await tx.unsafe("delete from private.gmail_integrations where user_id = $1::uuid and provider = 'google' and workspace_id=$2::uuid", [user.id, workspaceId]);
    return true;
  });
  if (!allowed) return json({ error: "workspace_access_denied" }, 403);
  return json({ disconnected: true });
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const path = new URL(req.url).pathname;
  try {
    if (path.endsWith("/callback") && req.method === "GET") return await callback(req);
    if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    const body = await req.json().catch(() => ({}));
    switch (body?.action) {
      case "start": return await start(req, body);
      case "status": return await status(req, body);
      case "disconnect": return await disconnect(req, body);
      default: return json({ error: "unknown_action" }, 400);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "internal_error";
    if (message === "google_oauth_not_configured" || message === "database_configuration_missing") {
      return json({ error: message }, 503);
    }
    return json({ error: "internal_error" }, 500);
  }
});