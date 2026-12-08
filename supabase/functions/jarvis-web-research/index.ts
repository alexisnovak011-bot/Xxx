import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.5";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const TAVILY_API_KEY = Deno.env.get("TAVILY_API_KEY") ?? "";
const MONTHLY_LOCAL_LIMIT = 950;
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}
function errorText(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}
async function adminRest(path: string, method = "GET", body?: unknown, prefer?: string) {
  const headers: Record<string, string> = {
    apikey: SERVICE_KEY,
    Authorization: `Bearer ${SERVICE_KEY}`,
    "Content-Type": "application/json",
  };
  if (prefer) headers.Prefer = prefer;
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  const raw = await response.text();
  if (!response.ok) throw new Error(`Database request failed (${response.status}): ${raw.slice(0, 500)}`);
  return raw ? JSON.parse(raw) : null;
}
let db: any;
function database() {
  const url = Deno.env.get("SUPABASE_DB_URL");
  if (!url) throw new Error("database_not_configured");
  return db ??= postgres(url, { max: 2, idle_timeout: 20, connect_timeout: 10 });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!SUPABASE_URL || !SERVICE_KEY) return json({ error: "Серверная конфигурация Supabase не завершена." }, 503);

  const bearer = req.headers.get("Authorization") ?? "";
  const token = bearer.replace(/^Bearer\s+/i, "");
  if (!token || token === bearer) return json({ error: "Требуется действующая авторизация." }, 401);

  let runId: string | null = null;
  try {
    const userResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${token}` },
    });
    if (!userResponse.ok) return json({ error: "Сессия недействительна или истекла." }, 401);
    const user = await userResponse.json();

    const body = await req.json().catch(() => ({}));
    const workspaceId = String(body.workspace_id ?? "");
    const projectId = body.project_id ? String(body.project_id) : null;
    const researchType = String(body.research_type ?? "other");
    const query = String(body.query ?? "").trim().slice(0, 2000);
    const allowedTypes = new Set(["market", "supplier", "product", "competitor", "pricing", "regulation", "other"]);
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(workspaceId)) return json({ error: "Укажи корректное бизнес-пространство." }, 400);
    if (projectId && !uuidPattern.test(projectId)) return json({ error: "Укажи корректный проект." }, 400);
    if (!allowedTypes.has(researchType)) return json({ error: "Неизвестный тип исследования." }, 400);
    if (query.length < 3) return json({ error: "Поисковый запрос слишком короткий." }, 400);
    const marketQuery = (query + " Российская Федерация, российский рынок, только российские площадки и поставщики; актуальные условия для работы в России.").slice(0, 2000);

    // Membership check, project validation and run creation are one transaction.
    // The FOR SHARE lock prevents a concurrent membership revocation from racing this insert.
    const started: any = await database().begin(async (tx: any) => {
      const memberships = await tx.unsafe(
        "select role from public.business_workspace_members where workspace_id=$1::uuid and user_id=$2::uuid and role in ('owner','admin','member') for share",
        [workspaceId, user.id]
      );
      if (!memberships.length) return { error: "membership" };

      if (projectId) {
        const projects = await tx.unsafe(
          "select 1 from public.business_projects where id=$1::uuid and workspace_id=$2::uuid",
          [projectId, workspaceId]
        );
        if (!projects.length) return { error: "project" };
      }

      const rows = await tx.unsafe(
        "insert into public.business_research_runs (workspace_id,project_id,requested_by,research_type,query,status,provider,started_at,error_message) values ($1::uuid,$2::uuid,$3::uuid,$4,$5,$6,'tavily',now(),$7) returning id",
        [
          workspaceId,
          projectId,
          user.id,
          researchType,
          marketQuery,
          TAVILY_API_KEY ? "running" : "needs_provider",
          TAVILY_API_KEY ? null : "Не настроен серверный секрет TAVILY_API_KEY.",
        ]
      );
      return { runId: rows[0]?.id ? String(rows[0].id) : null };
    });
    if (started.error === "membership") return json({ error: "Нет доступа к этому бизнес-пространству." }, 403);
    if (started.error === "project") return json({ error: "Проект не найден в выбранном бизнес-пространстве." }, 404);
    runId = started.runId;
    if (!runId) throw new Error("Не удалось создать запись исследования.");

    if (!TAVILY_API_KEY) {
      return json({
        ok: false,
        status: "needs_provider",
        run_id: runId,
        message: "Модуль поиска установлен, но серверный ключ Tavily ещё не добавлен. Платные запросы не выполнялись.",
      }, 202);
    }

    const quota: any = await database().begin(async (tx: any) => {
      const memberships = await tx.unsafe(
        "select 1 from public.business_workspace_members where user_id=$1::uuid and workspace_id=$2::uuid and role in ('owner','admin','member') for share",
        [user.id, workspaceId]
      );
      if (!memberships.length) {
        await tx.unsafe(
          "update public.business_research_runs set status='cancelled',error_message='workspace_access_revoked',completed_at=now() where id=$1::uuid and status='running'",
          [runId]
        );
        return { error: "membership" };
      }

      const activeRuns = await tx.unsafe(
        "select id from public.business_research_runs where id=$1::uuid and workspace_id=$2::uuid and requested_by=$3::uuid and status='running' for update",
        [runId, workspaceId, user.id]
      );
      if (!activeRuns.length) return { error: "run" };

      const monthStart = new Date().toISOString().slice(0, 7) + "-01";
      const creditRows = await tx.unsafe(
        "select private.reserve_provider_credit('tavily',$1::date,$2::integer) as reserved",
        [monthStart, MONTHLY_LOCAL_LIMIT]
      );
      const reserved = creditRows[0]?.reserved === true;
      if (!reserved) {
        await tx.unsafe(
          "update public.business_research_runs set status='failed',error_message='monthly_provider_quota_exhausted',completed_at=now() where id=$1::uuid",
          [runId]
        );
      }
      return { reserved };
    });
    if (quota.error === "membership") return json({ error: "Нет доступа к этому бизнес-пространству." }, 403);
    if (quota.error === "run") return json({ error: "Запуск исследования больше не активен." }, 409);
    if (!quota.reserved) {
      return json({ ok: false, status: "quota_exhausted", run_id: runId, message: "Месячный лимит поиска достигнут. Запрос остановлен без оплаты." }, 429);
    }

    const searchResponse = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${TAVILY_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: marketQuery,
        topic: "general",
        country: "russia",
        search_depth: "basic",
        max_results: 5,
        include_answer: false,
        include_raw_content: false,
        include_published_date: true,
      }),
    });
    const searchText = await searchResponse.text();
    if (!searchResponse.ok) throw new Error(`Tavily returned ${searchResponse.status}: ${searchText.slice(0, 500)}`);
    const searchData = JSON.parse(searchText);
    const results = Array.isArray(searchData.results) ? searchData.results.slice(0, 5) : [];
    const retrievedAt = new Date().toISOString();

    const evidence = results.flatMap((item: any) => {
      const sourceUrl = typeof item.url === "string" ? item.url : "";
      if (!/^https?:\/\//i.test(sourceUrl)) return [];
      let publisher = null;
      try { publisher = new URL(sourceUrl).hostname.replace(/^www\./, ""); } catch { /* ignore malformed host */ }
      const claim = String(item.content ?? "").trim().slice(0, 4000);
      if (!claim) return [];
      const publishedAt = item.published_date && !Number.isNaN(Date.parse(item.published_date))
        ? new Date(item.published_date).toISOString()
        : null;
      return [{
        workspace_id: workspaceId,
        project_id: projectId,
        run_id: runId,
        created_by: user.id,
        evidence_type: "web_search_result",
        entity_type: researchType,
        source_url: sourceUrl.slice(0, 2000),
        source_title: String(item.title ?? "").slice(0, 500) || null,
        source_publisher: publisher,
        published_at: publishedAt,
        retrieved_at: retrievedAt,
        claim: String(item.title ?? "Результат поиска").slice(0, 500),
        excerpt: claim,
        verification_status: "unverified",
        metadata: { provider: "tavily", target_market: "RU", country_bias: "russia", market_scope: "Russian platforms and counterparties only", score: typeof item.score === "number" ? item.score : null },
      }];
    });

    const persisted: any = await database().begin(async (tx: any) => {
      const memberships = await tx.unsafe(
        "select 1 from public.business_workspace_members where user_id=$1::uuid and workspace_id=$2::uuid and role in ('owner','admin','member') for share",
        [user.id, workspaceId]
      );
      if (!memberships.length) {
        await tx.unsafe(
          "update public.business_research_runs set status='cancelled',error_message='workspace_access_revoked',completed_at=now() where id=$1::uuid and status='running'",
          [runId]
        );
        return { error: "membership" };
      }

      const activeRuns = await tx.unsafe(
        "select id from public.business_research_runs where id=$1::uuid and workspace_id=$2::uuid and requested_by=$3::uuid and status='running' for update",
        [runId, workspaceId, user.id]
      );
      if (!activeRuns.length) return { error: "run" };

      if (evidence.length) {
        await tx.unsafe(
          `insert into public.business_research_evidence
            (workspace_id,project_id,run_id,created_by,evidence_type,entity_type,source_url,source_title,source_publisher,published_at,retrieved_at,claim,excerpt,verification_status,metadata)
           select workspace_id,project_id,run_id,created_by,evidence_type,entity_type,source_url,source_title,source_publisher,published_at,retrieved_at,claim,excerpt,verification_status,metadata
           from jsonb_to_recordset($1::jsonb) as e(
             workspace_id uuid,project_id uuid,run_id uuid,created_by uuid,evidence_type text,entity_type text,
             source_url text,source_title text,source_publisher text,published_at timestamptz,retrieved_at timestamptz,
             claim text,excerpt text,verification_status text,metadata jsonb
           )`,
          [evidence]
        );
      }
      await tx.unsafe(
        "update public.business_research_runs set status='completed',result_count=$2::integer,completed_at=now(),error_message=null where id=$1::uuid",
        [runId, evidence.length]
      );
      return { saved: true };
    });
    if (persisted.error === "membership") return json({ error: "Доступ к бизнес-пространству отозван; результаты не сохранены." }, 403);
    if (persisted.error === "run") return json({ error: "Запуск исследования больше не активен; результаты не сохранены." }, 409);

    return json({
      ok: true,
      status: "completed",
      run_id: runId,
      result_count: evidence.length,
      results: evidence.map((e: any) => ({
        title: e.source_title,
        url: e.source_url,
        publisher: e.source_publisher,
        published_at: e.published_at,
        excerpt: e.excerpt,
        verification_status: e.verification_status,
      })),
      note: "Все найденные материалы сохранены как непроверенные свидетельства. Проверка первоисточника и фактов остаётся отдельным этапом.",
    });
  } catch (e) {
    if (runId) {
      try {
        await adminRest(`business_research_runs?id=eq.${encodeURIComponent(runId)}`, "PATCH", {
          status: "failed", error_message: errorText(e).slice(0, 1000), completed_at: new Date().toISOString(),
        });
      } catch (updateError) {
        console.error("JARVIS_WEB_RESEARCH_STATUS_UPDATE_ERROR", errorText(updateError));
      }
    }
    console.error("JARVIS_WEB_RESEARCH_ERROR", errorText(e));
    return json({ error: "Не удалось выполнить исследование.", details: errorText(e).slice(0, 600) }, 500);
  }
});