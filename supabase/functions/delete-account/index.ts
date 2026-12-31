import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://medhooks.netlify.app",
  "https://liorab001.github.io",
  "https://medhooks.app",
  "https://www.medhooks.app",
  "http://127.0.0.1:8000",
  "http://localhost:8000",
]);
const BUCKET = "medhooks-images";
const PAGE_SIZE = 100;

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

async function listOwnedObjects(
  admin: ReturnType<typeof createClient>,
  prefix: string,
  depth = 0,
): Promise<string[]> {
  if (depth > 8) throw new Error("Storage folder nesting is unexpectedly deep.");
  const found: string[] = [];
  let offset = 0;
  while (true) {
    const { data, error } = await admin.storage.from(BUCKET).list(prefix, {
      limit: PAGE_SIZE,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw new Error("Could not inspect account image storage.");
    const entries = Array.isArray(data) ? data : [];
    for (const entry of entries) {
      if (!entry?.name || entry.name === "." || entry.name === "..") continue;
      const path = prefix + "/" + entry.name;
      // Supabase Storage returns folders with no object id. Traverse them;
      // actual object paths are collected for batch removal.
      if (entry.id) found.push(path);
      else found.push(...await listOwnedObjects(admin, path, depth + 1));
      if (found.length > 10000) throw new Error("Too many stored objects to safely process in one request.");
    }
    if (entries.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }
  return found;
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
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: "Account deletion is not configured" }, 503, headers);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return json({ error: "Your sign-in session is invalid or expired." }, 401, headers);

  let body: { confirmDelete?: unknown; keepPublishedPosts?: unknown };
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400, headers); }
  if (!body || body.confirmDelete !== true || typeof body.keepPublishedPosts !== "boolean") {
    return json({ error: "Confirm account deletion and choose whether eligible published posts should be retained." }, 400, headers);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Inspect user-owned images before changing content. If listing fails, stop
  // without partially anonymizing or deleting any account data.
  let ownedObjects: string[];
  try {
    ownedObjects = await listOwnedObjects(admin, userData.user.id);
  } catch (error) {
    console.error("Account storage inspection failed", error instanceof Error ? error.message : "unknown error");
    return json({ error: "Could not safely inspect your stored images. No account data was changed; please retry." }, 503, headers);
  }

  // The UI's explicit choice is authoritative: the default is to delete all
  // published posts. Only inspect and retain eligible licensed posts when the
  // contributor actively opted into anonymous retention.
  const keepPublishedPostIds: string[] = [];
  if (body.keepPublishedPosts === true) {
    let postOffset = 0;
    while (true) {
      const { data: rows, error: postsError } = await admin.from("mnemonics")
        .select("id,license_accepted_at,legacy_rights_reconfirmed_at")
        .eq("author_id", userData.user.id)
        .eq("status", "published")
        .eq("content_license", "CC-BY-SA-4.0")
        .eq("ai_moderation_flagged", false)
        .eq("copyright_risk_flagged", false)
        .order("id", { ascending: true })
        .range(postOffset, postOffset + PAGE_SIZE - 1);
      if (postsError) {
        console.error("Account post inspection failed", postsError.message);
        return json({ error: "Could not safely inspect your published posts. No account data was changed; please retry." }, 503, headers);
      }
      const page = Array.isArray(rows) ? rows : [];
      for (const post of page) {
        if (post.license_accepted_at || post.legacy_rights_reconfirmed_at) keepPublishedPostIds.push(post.id);
      }
      if (page.length < PAGE_SIZE) break;
      postOffset += PAGE_SIZE;
      if (postOffset >= 1000) return json({ error: "This account has more than 1,000 published posts. Please contact the project operator so every contribution can be reviewed safely." }, 400, headers);
    }
  }

  // Remove every object under the account's private folder. If a batch fails,
  // keep the Auth identity so the user can retry; the database preparation is idempotent.
  for (let offset = 0; offset < ownedObjects.length; offset += 100) {
    const batch = ownedObjects.slice(offset, offset + 100);
    const { error } = await admin.storage.from(BUCKET).remove(batch);
    if (error) {
      console.error("Account image cleanup failed", error.message);
      return json({ error: "Your published cards have been anonymized and private account data prepared, but image cleanup did not finish. Your account is still active; use Delete account again to retry safely." }, 503, headers);
    }
  }

  let recoveryCode = "";
  let recoveryEmailSent = false;
  if (keepPublishedPostIds.length > 0) {
    // 12 uniformly random Crockford-style Base32 characters (60 bits), grouped for readability.
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const randomBytes = crypto.getRandomValues(new Uint8Array(12));
    const compactCode = Array.from(randomBytes, b => alphabet[b & 31]).join("");
    recoveryCode = "MH-" + compactCode.match(/.{4}/g).join("-");
    const codeHashBytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(recoveryCode)));
    const codeHash = Array.from(codeHashBytes, b => b.toString(16).padStart(2, "0")).join("");
    const { data: tokenId, error: recoveryError } = await admin.rpc("store_anonymous_post_recovery", {
      p_user_id: userData.user.id,
      p_code_hash: codeHash,
      p_post_ids: keepPublishedPostIds,
    });
    if (recoveryError || typeof tokenId !== "string") {
      console.error("Recovery-code preparation failed", recoveryError?.message || "missing token id");
      return json({ error: "Could not securely prepare the post-recovery code. No account deletion was completed; please retry." }, 503, headers);
    }
  }

  const { data: prepared, error: prepareError } = await admin.rpc("prepare_medhooks_account_deletion", {
    p_user_id: userData.user.id,
    p_keep_post_ids: keepPublishedPostIds,
    p_confirm_legacy_post_ids: [],
  });
  if (prepareError) {
    const message = String(prepareError.message || "");
    if (message.toLowerCase().includes("administrator accounts")) {
      return json({ error: "Administrator accounts cannot be deleted from the public account screen. Transfer administrator responsibility and contact the project operator to arrange this safely." }, 403, headers);
    }
    console.error("Account deletion preparation failed", message.slice(0, 300));
    return json({ error: "Could not prepare account deletion. Your account is still active; please retry or contact the operator." }, 503, headers);
  }

  // Auth deletion removes refresh-token sessions. Already-issued access-token
  // JWTs remain valid until expiry, so sensitive endpoints must continue to
  // validate the user against Auth/session state.
  const { error: deleteError } = await admin.auth.admin.deleteUser(userData.user.id);
  if (deleteError) {
    console.error("Auth account deletion failed", deleteError.message);
    return json({ error: "Account data was prepared, but the sign-in identity could not be removed yet. Your account is still active; save the recovery code below, then retry deletion.", recoveryCode: recoveryCode || null }, 503, headers);
  }

  if (userData.user.email) {
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const from = Deno.env.get("MODERATION_FROM_EMAIL") || "MedHooks <notices@medhooks.app>";
    const replyTo = Deno.env.get("MODERATION_REPLY_TO_EMAIL") || "abk6.yt@gmail.com";
    if (resendKey) {
      try {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { "Authorization": "Bearer " + resendKey, "Content-Type": "application/json" },
          body: JSON.stringify({
            from,
            to: [userData.user.email],
            reply_to: replyTo,
            subject: "Your MedHooks account has been deleted",
            text: "Your MedHooks account has been deleted. Thank you for contributing to the community. You can continue browsing as a guest at https://medhooks.app." + (recoveryCode ? "\n\nYour anonymous-post recovery code is: " + recoveryCode + "\n\nKeep this code private. It lets you request removal of retained anonymous posts through Report a Post. A human moderator reviews each request." : "\n\nNo eligible published posts were retained, so no recovery code was needed."),
            html: `<!doctype html><html><body style="margin:0;background:#f8fafc;font-family:Arial,sans-serif;color:#172033"><div style="max-width:560px;margin:32px auto;padding:32px 28px;background:#fff;border:1px solid #e2e8f0;border-radius:20px"><div style="font-size:13px;font-weight:700;letter-spacing:2px;color:#0f766e">MEDHOOKS</div><h1 style="font-size:24px;margin:22px 0 12px">Your account has been deleted</h1><p style="line-height:1.65;color:#475569">Your MedHooks account has been deleted. Thank you for contributing to the community. You can continue browsing and learning as a guest.</p>${recoveryCode ? `<div style="margin:24px 0;padding:20px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:14px"><div style="font-size:12px;font-weight:700;color:#0f766e;text-transform:uppercase;letter-spacing:1px">Your anonymous-post recovery code</div><div style="margin:12px 0;font-size:23px;font-weight:700;letter-spacing:2px;color:#134e4a;font-family:monospace">${recoveryCode}</div><p style="margin:0;font-size:13px;line-height:1.6;color:#475569">Keep this code private. It lets you request removal of retained anonymous posts through Report a Post. A human moderator reviews each request.</p></div>` : ""}<p style="margin-top:24px"><a href="https://medhooks.app" style="display:inline-block;padding:12px 18px;background:#0f766e;color:#fff;text-decoration:none;border-radius:10px;font-weight:700">Visit MedHooks</a></p><p style="font-size:12px;color:#94a3b8;margin-top:28px">A student-run library of quick medical mnemonics.</p></div></body></html>`,
          }),
        });
        recoveryEmailSent = response.ok;
        if (!response.ok) {
          const providerError = (await response.text()).slice(0, 500);
          console.error("Account deletion email provider rejected the request", response.status, providerError);
        }
      } catch (error) {
        console.error("Account deletion email delivery failed", error instanceof Error ? error.message : "unknown error");
      }
    }
  }

  return json({
    deleted: true,
    retainedPublishedPosts: Number(prepared?.retained_published_posts) || 0,
    removedPosts: Number(prepared?.removed_posts) || 0,
    redactedReports: Number(prepared?.redacted_reports) || 0,
    deletedImages: ownedObjects.length,
    recoveryCode: recoveryCode || null,
    recoveryEmailSent,
    note: "The sign-in identity and profile were deleted. Eligible published text with a recorded licence grant remains without contributor attribution under its existing licence. Copies previously redistributed by others may still exist.",
  }, 200, headers);
});
