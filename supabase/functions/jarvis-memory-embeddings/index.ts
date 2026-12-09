import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_KEY =
  Deno.env.get("SUPABASE_ANON_KEY") ??
  Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
  Deno.env.get("SUPABASE_KEY") ?? "";
const ADMIN_KEY = (() => {
  try {
    const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (legacy) return legacy;
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    return typeof keys.default === "string" ? keys.default : "";
  } catch { return ""; }
})();
const YANDEX_API_KEY = Deno.env.get("YANDEX_API_KEY") ?? "";
const YANDEX_FOLDER_ID = Deno.env.get("YANDEX_FOLDER_ID") ?? "";
const EMBEDDING_ENDPOINT =
  "https://ai.api.cloud.yandex.net/foundationModels/v1/textEmbedding";
const DOC_MODEL = "yandex:text-search-doc:latest:256";
const DOC_URI = `emb://${YANDEX_FOLDER_ID}/text-search-doc/latest`;
const QUERY_URI = `emb://${YANDEX_FOLDER_ID}/text-search-query/latest`;
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-jarvis-worker-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: CORS });
}

async function supabaseRequest(path: string, token: string, body?: unknown) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${path}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body ?? {}),
    signal: AbortSignal.timeout(20000),
  });
  const raw = await response.text();
  if (!response.ok) {
    throw new Error(`Database request failed (${response.status}): ${raw.slice(0, 500)}`);
  }
  return raw ? JSON.parse(raw) : null;
}

async function verifyUser(token: string) {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Authentication failed");
  return await response.json();
}

async function adminRequest(path: string, body: unknown) {
  if (!ADMIN_KEY) throw new Error("Server worker key is unavailable");
  const headers: Record<string, string> = {
    apikey: ADMIN_KEY,
    "Content-Type": "application/json",
  };
  if (!ADMIN_KEY.startsWith("sb_secret_")) headers.Authorization = `Bearer ${ADMIN_KEY}`;
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const raw = await response.text();
  if (!response.ok) throw new Error(`Worker database request failed (${response.status}): ${raw.slice(0, 400)}`);
  return raw ? JSON.parse(raw) : null;
}

async function embed(text: string, modelUri: string) {
  const response = await fetch(EMBEDDING_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${YANDEX_API_KEY}`,
      "x-folder-id": YANDEX_FOLDER_ID,
    },
    body: JSON.stringify({ modelUri, text }),
    signal: AbortSignal.timeout(30000),
  });
  const raw = await response.text();
  if (!response.ok) {
    throw new Error(`Yandex embedding API failed (${response.status}): ${raw.slice(0, 500)}`);
  }
  const data = JSON.parse(raw);
  const vector = Array.isArray(data.embedding)
    ? data.embedding.map((value: string | number) => Number(value))
    : [];
  if (vector.length !== 256 || vector.some((value: number) => !Number.isFinite(value))) {
    throw new Error(`Unexpected embedding dimensions: ${vector.length}`);
  }
  return { vector, numTokens: Number(data.numTokens ?? 0), modelVersion: String(data.modelVersion ?? "unknown") };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  try {
    if (!SUPABASE_URL || !SUPABASE_KEY || !YANDEX_API_KEY || !YANDEX_FOLDER_ID) {
      return reply({ error: "Required server configuration is missing" }, 503);
    }
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action ?? "");
    const workerToken = req.headers.get("x-jarvis-worker-token") ?? "";
    if (workerToken) {
      const limit = Math.min(Math.max(Number(body?.limit ?? 10), 1), 10);
      const chunks = await adminRequest("jarvis_list_unindexed_memory_chunks_for_worker", {
        p_token: workerToken,
        p_limit: limit,
      });
      let indexed = 0;
      let skipped = 0;
      let totalTokens = 0;
      const versions = new Set<string>();
      for (const chunk of (Array.isArray(chunks) ? chunks : [])) {
        const content = String(chunk.content ?? "").trim();
        if (!content) continue;
        const result = await embed(content, DOC_URI);
        const saved = await adminRequest("jarvis_save_memory_chunk_embedding_for_worker", {
          p_token: workerToken,
          p_user_id: chunk.user_id,
          p_memory_chunk_id: chunk.memory_chunk_id,
          p_model_id: DOC_MODEL,
          p_embedding: `[${result.vector.join(",")}]`,
        });
        if (saved !== true) {
          skipped++;
          continue;
        }
        indexed++;
        totalTokens += result.numTokens;
        versions.add(result.modelVersion);
      }
      return reply({
        ok: true,
        action: "index_worker",
        indexed,
        skipped,
        totalTokens,
        model: DOC_MODEL,
        modelVersions: [...versions],
        remainingBatchHint: indexed === limit,
      });
    }
    const authorization = req.headers.get("Authorization") ?? "";
    const token = authorization.replace(/^Bearer\s+/i, "").trim();
    if (!token || token === authorization) return reply({ error: "Unauthorized" }, 401);
    const user = await verifyUser(token);

    if (action === "index") {
      const limit = Math.min(Math.max(Number(body?.limit ?? 5), 1), 10);
      const chunks = await supabaseRequest("list_memory_chunks_for_embedding", token, { p_limit: limit });
      let indexed = 0;
      let skipped = 0;
      let totalTokens = 0;
      const versions = new Set<string>();
      for (const chunk of (Array.isArray(chunks) ? chunks : [])) {
        const content = String(chunk.content ?? "").trim();
        if (!content) continue;
        const result = await embed(content, DOC_URI);
        const saved = await supabaseRequest("save_memory_chunk_embedding", token, {
          p_memory_chunk_id: chunk.memory_chunk_id,
          p_model_id: DOC_MODEL,
          p_embedding: `[${result.vector.join(",")}]`,
        });
        if (saved !== true) {
          skipped++;
          continue;
        }
        indexed++;
        totalTokens += result.numTokens;
        versions.add(result.modelVersion);
      }
      return reply({
        ok: true, action, indexed, skipped, totalTokens,
        model: DOC_MODEL, modelVersions: [...versions],
        remainingBatchHint: indexed === limit,
        userId: user.id,
      });
    }

    if (action === "search") {
      const query = String(body?.query ?? "").trim().slice(0, 1500);
      if (query.length < 2) return reply({ error: "Search query is too short" }, 400);
      const result = await embed(query, QUERY_URI);
      const limit = Math.min(Math.max(Number(body?.limit ?? 8), 1), 20);
      const matches = await supabaseRequest("search_memory_chunks_semantic", token, {
        p_query_embedding: `[${result.vector.join(",")}]`,
        p_model_id: DOC_MODEL,
        p_limit: limit,
        p_workspace_id: typeof body?.workspace_id === "string" ? body.workspace_id : null,
      });
      return reply({
        ok: true, action, modelVersion: result.modelVersion,
        queryTokens: result.numTokens,
        matches: (Array.isArray(matches) ? matches : []).map((item: Record<string, unknown>) => ({
          memory_id: item.memory_id,
          memory_type: item.memory_type,
          chunk_index: item.chunk_index,
          content: item.content,
          similarity: item.similarity,
        })),
      });
    }
    return reply({ error: "Unsupported action" }, 400);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    console.error("jarvis-memory-embeddings:", message);
    return reply({ error: message.slice(0, 600) }, 500);
  }
});