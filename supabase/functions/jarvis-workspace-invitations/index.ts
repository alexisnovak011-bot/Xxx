import postgres from "npm:postgres@3.4.5";
const URL = Deno.env.get("SUPABASE_URL") || "https://lyjmpimrdxcowqzflpbt.supabase.co";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
const CORS = {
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
  return new Response(JSON.stringify(data), { status, headers: CORS });
}
function clean(v: unknown, max = 200) {
  return String(v ?? "").trim().slice(0, max);
}
function uuid(v: unknown) {
  const s = clean(v, 64);
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s) ? s : null;
}
async function authenticate(req: Request) {
  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ") || !ANON_KEY) return null;
  const r = await fetch(URL + "/auth/v1/user", {
    headers: { apikey: ANON_KEY, Authorization: auth },
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) return null;
  const u = await r.json();
  return u?.id ? { id: String(u.id), email: String(u.email ?? "").trim().toLowerCase() } : null;
}
async function sha256(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes)).map(x => x.toString(16).padStart(2, "0")).join("");
}
function makeToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
async function membershipRole(sql: any, workspaceId: string, userId: string) {
  const rows = await sql.unsafe(
    "select role from public.business_workspace_members where workspace_id=$1::uuid and user_id=$2::uuid limit 1",
    [workspaceId, userId],
  );
  return rows[0]?.role ?? null;
}
async function requireManager(sql: any, workspaceId: string, userId: string) {
  const role = await membershipRole(sql, workspaceId, userId);
  if (!["owner", "admin"].includes(role)) throw new Error("workspace_admin_required");
  return role;
}
async function requireManagerTx(tx: any, workspaceId: string, userId: string) {
  const rows = await tx.unsafe(
    "select role from public.business_workspace_members where workspace_id=$1::uuid and user_id=$2::uuid and role in ('owner','admin') for share",
    [workspaceId, userId],
  );
  const role = rows[0]?.role ?? null;
  if (!["owner", "admin"].includes(role)) throw new Error("workspace_admin_required");
  return role;
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  try {
    const actor = await authenticate(req);
    if (!actor) return json({ error: "unauthorized" }, 401);
    const body = await req.json().catch(() => ({}));
    const action = clean(body.action || "list", 40);
    const workspaceId = uuid(body.workspace_id);
    const sql = database();

    if (action === "accept") {
      const token = clean(body.token, 200);
      if (token.length < 30) return json({ error: "invalid_invitation_token" }, 400);
      const tokenHash = await sha256(token);
      const result = await sql.begin(async (tx: any) => {
        const users = await tx.unsafe(
          "select email,email_confirmed_at,confirmed_at from auth.users where id=$1::uuid limit 1",
          [actor.id],
        );
        const accountEmail = String(users[0]?.email ?? "").trim().toLowerCase();
        if (!accountEmail || (!users[0]?.email_confirmed_at && !users[0]?.confirmed_at)) {
          throw new Error("confirmed_account_email_required");
        }
        const invites = await tx.unsafe(
          "select id,workspace_id,email,role,expires_at,accepted_at,revoked_at from private.business_workspace_invitations where token_hash=$1 for update",
          [tokenHash],
        );
        if (!invites.length) throw new Error("invitation_not_found");
        const invite = invites[0];
        if (invite.accepted_at) throw new Error("invitation_already_used");
        if (invite.revoked_at) throw new Error("invitation_revoked");
        if (new Date(invite.expires_at).getTime() <= Date.now()) throw new Error("invitation_expired");
        if (String(invite.email).toLowerCase() !== accountEmail) throw new Error("invitation_email_mismatch");
        const existing = await tx.unsafe(
          "select 1 from public.business_workspace_members where workspace_id=$1::uuid and user_id=$2::uuid limit 1",
          [invite.workspace_id, actor.id],
        );
        if (existing.length) throw new Error("already_workspace_member");
        await tx.unsafe(
          "insert into public.business_workspace_members(workspace_id,user_id,role) values($1::uuid,$2::uuid,$3)",
          [invite.workspace_id, actor.id, invite.role],
        );
        await tx.unsafe(
          "update private.business_workspace_invitations set accepted_at=now(),accepted_by=$1::uuid,updated_at=now() where id=$2::uuid",
          [actor.id, invite.id],
        );
        const workspaces = await tx.unsafe(
          "select id,name from public.business_workspaces where id=$1::uuid",
          [invite.workspace_id],
        );
        return { workspace_id: invite.workspace_id, workspace_name: workspaces[0]?.name ?? "Бизнес-пространство", role: invite.role };
      });
      return json({ ok: true, accepted: true, ...result });
    }

    if (!workspaceId) return json({ error: "workspace_id_required" }, 400);
    const actorRole = await requireManager(sql, workspaceId, actor.id);

    if (action === "list") {
      const result = await sql.begin(async (tx: any) => {
        await requireManagerTx(tx, workspaceId, actor.id);
        const members = await tx.unsafe(
          "select m.user_id,m.role,m.created_at,u.email,p.display_name from public.business_workspace_members m join auth.users u on u.id=m.user_id left join public.profiles p on p.id=m.user_id where m.workspace_id=$1::uuid order by case m.role when 'owner' then 0 when 'admin' then 1 when 'member' then 2 else 3 end,m.created_at asc",
          [workspaceId],
        );
        const invitations = await tx.unsafe(
          "select id,email,role,created_at,expires_at,accepted_at,revoked_at from private.business_workspace_invitations where workspace_id=$1::uuid order by created_at desc limit 100",
          [workspaceId],
        );
        const workspace = await tx.unsafe("select id,name from public.business_workspaces where id=$1::uuid", [workspaceId]);
        return { workspace: workspace[0] ?? null, members, invitations };
      });
      return json({ ok: true, ...result });
    }

    if (action === "create") {
      const email = clean(body.email, 320).toLowerCase();
      const role = clean(body.role, 20);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "invalid_email" }, 400);
      if (!["admin", "member", "viewer"].includes(role)) return json({ error: "invalid_role" }, 400);
      if (role === "admin" && actorRole !== "owner") return json({ error: "only_owner_can_invite_admin" }, 403);
      const existing = await sql.unsafe(
        "select m.user_id from public.business_workspace_members m join auth.users u on u.id=m.user_id where m.workspace_id=$1::uuid and lower(u.email)=lower($2) limit 1",
        [workspaceId, email],
      );
      if (existing.length) return json({ error: "already_workspace_member" }, 409);
      const token = makeToken();
      const tokenHash = await sha256(token);
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      try {
        const invitation = await sql.begin(async (tx: any) => {
          const lockedActorRole = await requireManagerTx(tx, workspaceId, actor.id);
          if (role === "admin" && lockedActorRole !== "owner") throw new Error("only_owner_can_invite_admin");
          await tx.unsafe(
            "select pg_advisory_xact_lock(hashtextextended($1,0))",
            ["user:" + actor.id],
          );
          await tx.unsafe(
            "select pg_advisory_xact_lock(hashtextextended($1,0))",
            ["workspace:" + workspaceId],
          );
          const recent = await tx.unsafe(
            "select count(*)::int as n from private.business_workspace_invitations where created_by=$1::uuid and created_at>now()-interval '1 hour'",
            [actor.id],
          );
          if (Number(recent[0]?.n ?? 0) >= 10) throw new Error("invitation_rate_limited");
          const active = await tx.unsafe(
            "select count(*)::int as n from private.business_workspace_invitations where workspace_id=$1::uuid and accepted_at is null and revoked_at is null and expires_at>now()",
            [workspaceId],
          );
          if (Number(active[0]?.n ?? 0) >= 100) throw new Error("workspace_invite_capacity_reached");
          await tx.unsafe(
            "update private.business_workspace_invitations set revoked_at=now(),updated_at=now() where workspace_id=$1::uuid and email=$2 and accepted_at is null and revoked_at is null and expires_at<=now()",
            [workspaceId, email],
          );
          const rows = await tx.unsafe(
            "insert into private.business_workspace_invitations(workspace_id,email,role,token_hash,created_by,expires_at) values($1::uuid,$2,$3,$4,$5::uuid,$6::timestamptz) returning id,email,role,created_at,expires_at",
            [workspaceId, email, role, tokenHash, actor.id, expiresAt],
          );
          return rows[0];
        });
        return json({ ok: true, invitation, invite_token: token, delivery: "manual_copy_required" });
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        if (message === "invitation_rate_limited") return json({ error: message }, 429);
        if (message === "workspace_invite_capacity_reached") return json({ error: message }, 429);
        if (message.includes("business_workspace_invites_active_email_idx") || message.includes("duplicate key")) {
          return json({ error: "active_invitation_already_exists" }, 409);
        }
        throw e;
      }
    }

    if (action === "revoke") {
      const invitationId = uuid(body.invitation_id);
      if (!invitationId) return json({ error: "invitation_id_required" }, 400);
      const rows = await sql.begin(async (tx: any) => {
        await requireManagerTx(tx, workspaceId, actor.id);
        return await tx.unsafe(
          "update private.business_workspace_invitations set revoked_at=now(),updated_at=now() where id=$1::uuid and workspace_id=$2::uuid and accepted_at is null and revoked_at is null returning id",
          [invitationId, workspaceId],
        );
      });
      return rows.length ? json({ ok: true, revoked: true }) : json({ error: "invitation_not_found_or_inactive" }, 404);
    }

    if (action === "set_role") {
      const targetId = uuid(body.user_id);
      const nextRole = clean(body.role, 20);
      if (!targetId || !["admin", "member", "viewer"].includes(nextRole)) return json({ error: "invalid_member_or_role" }, 400);
      if (nextRole === "admin" && actorRole !== "owner") return json({ error: "only_owner_can_assign_admin" }, 403);
      const result = await sql.begin(async (tx: any) => {
        const lockedActorRole = await requireManagerTx(tx, workspaceId, actor.id);
        if (nextRole === "admin" && lockedActorRole !== "owner") throw new Error("only_owner_can_assign_admin");
        const targets = await tx.unsafe(
          "select role from public.business_workspace_members where workspace_id=$1::uuid and user_id=$2::uuid for update",
          [workspaceId, targetId],
        );
        const current = targets[0]?.role ?? null;
        if (!current) throw new Error("member_not_found");
        if (current === "owner") throw new Error("owner_role_is_protected");
        if (lockedActorRole === "admin" && current === "admin") throw new Error("admin_cannot_change_another_admin");
        await tx.unsafe(
          "update public.business_workspace_members set role=$1 where workspace_id=$2::uuid and user_id=$3::uuid",
          [nextRole, workspaceId, targetId],
        );
        return { user_id: targetId, role: nextRole };
      });
      return json({ ok: true, ...result });
    }

    if (action === "remove_member") {
      const targetId = uuid(body.user_id);
      if (!targetId) return json({ error: "user_id_required" }, 400);
      const result = await sql.begin(async (tx: any) => {
        const lockedActorRole = await requireManagerTx(tx, workspaceId, actor.id);
        const targets = await tx.unsafe(
          "select role from public.business_workspace_members where workspace_id=$1::uuid and user_id=$2::uuid for update",
          [workspaceId, targetId],
        );
        const current = targets[0]?.role ?? null;
        if (!current) throw new Error("member_not_found");
        if (current === "owner") throw new Error("workspace_owner_cannot_be_removed");
        if (lockedActorRole === "admin" && current === "admin") throw new Error("admin_cannot_remove_another_admin");
        if (targetId === actor.id && lockedActorRole === "owner") throw new Error("owner_cannot_leave_workspace");
        await tx.unsafe(
          "delete from public.business_workspace_members where workspace_id=$1::uuid and user_id=$2::uuid",
          [workspaceId, targetId],
        );
        return true;
      });
      return json({ ok: true, removed: result });
    }

    return json({ error: "unknown_action" }, 400);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (e instanceof DOMException && e.name === "TimeoutError") return json({ error: "upstream_timeout" }, 504);
    const statuses: Record<string, number> = {
      workspace_admin_required: 403,
      invitation_rate_limited: 429,
      workspace_invite_capacity_reached: 429,
      invitation_not_found: 404,
      invitation_already_used: 409,
      invitation_revoked: 410,
      invitation_expired: 410,
      invitation_email_mismatch: 403,
      already_workspace_member: 409,
      confirmed_account_email_required: 403,
      only_owner_can_invite_admin: 403,
      only_owner_can_assign_admin: 403,
      member_not_found: 404,
      owner_role_is_protected: 403,
      admin_cannot_change_another_admin: 403,
      workspace_owner_cannot_be_removed: 403,
      admin_cannot_remove_another_admin: 403,
      owner_cannot_leave_workspace: 403,
    };
    return json({ error: statuses[message] ? message : "workspace_invitation_failed", details: statuses[message] ? undefined : message.slice(0, 250) }, statuses[message] || 500);
  }
});