import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://medhooks.netlify.app",
  "https://liorab001.github.io",
  "https://medhooks.app",
  "https://www.medhooks.app",
  "http://127.0.0.1:8000",
  "http://localhost:8000",
]);

function cors(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
  if (allowedOrigins.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}
function json(value: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(value), { status, headers });
}

Deno.serve(async (req) => {
  const headers = cors(req);
  const origin = req.headers.get("Origin") || "";
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) return json({ error: "Origin not allowed" }, 403, headers);
    return new Response("ok", { headers });
  }
  if (origin && !allowedOrigins.has(origin)) return json({ error: "Origin not allowed" }, 403, headers);
  if (req.method !== "POST") return json({ error: "POST required" }, 405, headers);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Sign in required" }, 401, headers);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return json({ error: "Server is not configured" }, 503, headers);

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return json({ error: "Invalid session" }, 401, headers);

  let body: { id?: unknown };
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400, headers); }
  if (typeof body.id !== "string" || !body.id) return json({ error: "Mnemonic ID is required" }, 400, headers);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: post, error: lookupError } = await admin.from("mnemonics")
    .select("id,author_id,status,image_path")
    .eq("id", body.id)
    .maybeSingle();
  if (lookupError) return json({ error: "Could not load mnemonic" }, 503, headers);
  if (!post || post.author_id !== userData.user.id) return json({ error: "You can only delete your own mnemonics" }, 403, headers);
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const now = new Date().toISOString();
  if (post.status !== "removed") {
    if (!["published", "pending_review", "hidden"].includes(post.status)) {
      return json({ error: "Mnemonic is unavailable" }, 409, headers);
    }
    const { error: updateError } = await admin.from("mnemonics")
      .update({ status: "removed", removed_at: now })
      .eq("id", post.id)
      .eq("author_id", userData.user.id);
    if (updateError) {
      console.error("Mnemonic removal failed", updateError.message);
      return json({ error: "Could not remove mnemonic" }, 500, headers);
    }
    const audit = await admin.from("moderation_actions").insert({
      mnemonic_id: post.id,
      actor_id: userData.user.id,
      action_type: "author_deleted_mnemonic",
      reason: "Author removed their own mnemonic from public/pending content",
      before_state: { status: post.status },
      after_state: { status: "removed", removed_at: now },
    });
    if (audit.error) console.error("Delete audit log failed", audit.error.message);
  }

  // Image cleanup is retriable: leave image_path until Storage confirms removal.
  if (post.image_path) {
    const { error: storageError } = await admin.storage.from("medhooks-images").remove([post.image_path]);
    if (storageError) {
      console.error("Mnemonic image cleanup failed", storageError.message);
      return json({ error: "The mnemonic was removed, but its private image could not be cleaned up yet. Retry deletion to finish." }, 503, headers);
    }
    const { error: clearPathError } = await admin.from("mnemonics")
      .update({ image_path: null })
      .eq("id", post.id)
      .eq("author_id", userData.user.id);
    if (clearPathError) {
      console.error("Mnemonic image reference cleanup failed", clearPathError.message);
      return json({ error: "The image was removed, but its database reference could not be cleared yet. Retry deletion to finish." }, 503, headers);
    }
  }
  return json({ id: post.id, status: "removed" }, 200, headers);
});
