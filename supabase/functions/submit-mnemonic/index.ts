// Server-authoritative MedHooks submission pipeline.
// The browser may upload an image to its own user folder, but it cannot decide
// whether a mnemonic is published or claim that AI screening passed.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://medhooks.netlify.app",
  "https://liorab001.github.io",
  "https://medhooks.app",
  "https://www.medhooks.app",
  "http://127.0.0.1:8000",
  "http://localhost:8000",
]);

function corsHeadersFor(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (allowedOrigins.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(value: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function detectImageMime(bytes: Uint8Array): string | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP"
  ) return "image/webp";
  return null;
}

function readImageDimensions(bytes: Uint8Array, mime: string): { width: number; height: number } | null {
  if (mime === "image/png") {
    if (bytes.length < 24) return null;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = view.getUint32(16, false);
    const height = view.getUint32(20, false);
    return width > 0 && height > 0 ? { width, height } : null;
  }

  if (mime === "image/jpeg") {
    const sofMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
    let offset = 2;
    while (offset + 4 < bytes.length) {
      if (bytes[offset] !== 0xff) { offset++; continue; }
      while (offset < bytes.length && bytes[offset] === 0xff) offset++;
      const marker = bytes[offset++];
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (offset + 2 > bytes.length) return null;
      const segmentLength = (bytes[offset] << 8) | bytes[offset + 1];
      if (segmentLength < 2 || offset + segmentLength > bytes.length) return null;
      if (sofMarkers.has(marker)) {
        if (segmentLength < 7) return null;
        const height = (bytes[offset + 3] << 8) | bytes[offset + 4];
        const width = (bytes[offset + 5] << 8) | bytes[offset + 6];
        return width > 0 && height > 0 ? { width, height } : null;
      }
      offset += segmentLength;
    }
    return null;
  }

  if (mime === "image/webp") {
    if (bytes.length < 30) return null;
    const chunk = String.fromCharCode(...bytes.subarray(12, 16));
    if (chunk === "VP8X") {
      const width = 1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16);
      const height = 1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16);
      return width > 0 && height > 0 ? { width, height } : null;
    }
    if (chunk === "VP8L" && bytes[20] === 0x2f) {
      const width = 1 + bytes[21] + ((bytes[22] & 0x3f) << 8);
      const height = 1 + ((bytes[22] & 0xc0) >> 6) + (bytes[23] << 2) + ((bytes[24] & 0x0f) << 10);
      return width > 0 && height > 0 ? { width, height } : null;
    }
    if (
      chunk === "VP8 " &&
      bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a
    ) {
      const width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
      const height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;
      return width > 0 && height > 0 ? { width, height } : null;
    }
  }

  return null;
}

type SubmissionBody = {
  title?: unknown;
  hook?: unknown;
  explanation?: unknown;
  tags?: unknown;
  isAnonymous?: unknown;
  editingId?: unknown;
  imagePath?: unknown;
  removeImage?: unknown;
  licenseAccepted?: unknown;
};

Deno.serve(async (req) => {
  const corsHeaders = corsHeadersFor(req);
  const origin = req.headers.get("Origin") || "";
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) return new Response("Origin not allowed", { status: 403, headers: corsHeaders });
    return new Response("ok", { headers: corsHeaders });
  }
  if (origin && !allowedOrigins.has(origin)) return json({ error: "Origin not allowed" }, 403, corsHeaders);
  if (req.method !== "POST") return json({ error: "POST required" }, 405, corsHeaders);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Sign in required" }, 401, corsHeaders);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const openAiKey = Deno.env.get("OPENAI_API_KEY");
  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey || !openAiKey) {
    return json({ error: "Server submission secrets are not configured" }, 503, corsHeaders);
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return json({ error: "Invalid session" }, 401, corsHeaders);
  const user = userData.user;

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let body: SubmissionBody;
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400, corsHeaders); }
  if (typeof body.title !== "string" || typeof body.hook !== "string" || typeof body.explanation !== "string") {
    return json({ error: "Title, hook, and explanation are required text fields" }, 400, corsHeaders);
  }
  const title = body.title.trim();
  const hook = body.hook.trim();
  const explanation = body.explanation.trim();
  if (title.length < 3 || title.length > 180) return json({ error: "Title must be 3–180 characters" }, 400, corsHeaders);
  if (hook.length < 1 || hook.length > 600) return json({ error: "Hook must be 1–600 characters" }, 400, corsHeaders);
  if (explanation.length < 1 || explanation.length > 1600) return json({ error: "Explanation must be 1–1600 characters" }, 400, corsHeaders);
  if (!Array.isArray(body.tags) || body.tags.length < 1 || body.tags.length > 20 ||
      body.tags.some(tag => typeof tag !== "string" || !tag.trim() || tag.trim().length > 40)) {
    return json({ error: "Choose 1–20 valid tags (maximum 40 characters each)" }, 400, corsHeaders);
  }
  const tags = [...new Set(body.tags.map(tag => (tag as string).trim()))];
  const isAnonymous = body.isAnonymous === true;
  const editingId = typeof body.editingId === "string" && body.editingId ? body.editingId : null;
  const removeImage = body.removeImage === true;
  if (body.licenseAccepted !== true) {
    return json({ error: "Confirm that you have the right to share this contribution under CC BY-SA 4.0." }, 400, corsHeaders);
  }

  const { data: role, error: roleError } = await admin
    .from("user_roles")
    .select("role,is_suspended,posting_blocked")
    .eq("user_id", user.id)
    .maybeSingle();
  if (roleError) {
    console.error("Could not verify member posting state", roleError.message);
    return json({ error: "Could not verify posting permissions" }, 503, corsHeaders);
  }
  if (role?.is_suspended || role?.posting_blocked) {
    return json({ error: "This account is currently unable to submit mnemonics" }, 403, corsHeaders);
  }

  let existing: { id: string; author_id: string; status: string; image_path: string | null } | null = null;
  if (editingId) {
    const lookup = await admin.from("mnemonics")
      .select("id,author_id,status,image_path")
      .eq("id", editingId)
      .maybeSingle();
    if (lookup.error || !lookup.data || lookup.data.author_id !== user.id || !["pending_review", "published"].includes(lookup.data.status)) {
      return json({ error: "Only your own submissions awaiting review can be edited" }, 403, corsHeaders);
    }
    existing = lookup.data;
  }

  // The key stays in this server runtime. Never accept AI flags/status from the browser.
  let imagePath: string | null = null;
  if (typeof body.imagePath === "string" && body.imagePath.trim()) {
    imagePath = body.imagePath.trim();
  } else if (!removeImage) {
    imagePath = existing?.image_path || null;
  }
  if (imagePath && (!imagePath.startsWith(user.id + "/") || imagePath.includes("..") || imagePath.length > 512)) {
    return json({ error: "Image path is not owned by this account" }, 403, corsHeaders);
  }

  // Basic per-account throttle: no more than 5 submission attempts per minute.
  // The audit row is written before provider work, so repeated failed attempts count too.
  const since = new Date(Date.now() - 60_000).toISOString();
  const recent = await admin.from("moderation_actions")
    .select("id", { count: "exact", head: true })
    .eq("actor_id", user.id)
    .eq("action_type", "mnemonic_submission_attempt")
    .gte("created_at", since);
  if (recent.error) {
    console.error("Submission throttle lookup failed", recent.error.message);
    return json({ error: "Could not verify submission rate limit" }, 503, corsHeaders);
  }
  if ((recent.count || 0) >= 5) return json({ error: "Too many submissions. Please try again in a minute." }, 429, corsHeaders);
  const attemptLog = await admin.from("moderation_actions").insert({
    actor_id: user.id,
    mnemonic_id: editingId,
    action_type: "mnemonic_submission_attempt",
    reason: "Server-side submission rate-limit marker"
  });
  if (attemptLog.error) {
    console.error("Submission audit marker failed", attemptLog.error.message);
    return json({ error: "Could not record submission attempt" }, 503, corsHeaders);
  }

  const moderationText = [title, hook, explanation].join("\n\n");
  const inputs: Array<Record<string, unknown>> = [{ type: "text", text: moderationText }];
  let imageStatus = "no_image";
  if (imagePath) {
    const download = await admin.storage.from("medhooks-images").download(imagePath);
    if (download.error || !download.data) {
      imageStatus = "unavailable";
    } else {
      const fileBytes = new Uint8Array(await download.data.arrayBuffer());
      const imageMime = detectImageMime(fileBytes);
      if (!imageMime) {
        return json({ error: "The uploaded image is not a valid PNG, JPEG or WebP file." }, 400, corsHeaders);
      } else {
        const dimensions = readImageDimensions(fileBytes, imageMime);
        if (!dimensions) {
          return json({ error: "The image dimensions could not be verified. Please re-save the image and upload it again." }, 400, corsHeaders);
        }
        if (dimensions.width * dimensions.height > 12_000_000) {
          return json({ error: "Images must be 12 megapixels or smaller. Resize the image and upload it again." }, 413, corsHeaders);
        }
      }
      if (imageMime && fileBytes.byteLength > 3_600_000) {
        imageStatus = "skipped_size_limit";
      } else if (imageMime) {
        inputs.push({
          type: "image_url",
          image_url: { url: `data:${imageMime};base64,${bytesToBase64(fileBytes)}` }
        });
        imageStatus = "screened";
      }
    }
  }

  let moderationStatus = "unavailable";
  let flagged = false;
  const categories: Record<string, boolean> = {};
  const scores: Record<string, number> = {};
  let resultsProcessed = 0;
  try {
    const response = await fetch("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: { Authorization: `Bearer ${openAiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "omni-moderation-latest", input: inputs }),
    });
    if (response.ok) {
      const result = await response.json();
      const items = Array.isArray(result.results) ? result.results : [];
      if (items.length) {
        moderationStatus = "complete";
        resultsProcessed = items.length;
        flagged = items.some(item => Boolean(item.flagged));
        const names = new Set<string>();
        for (const item of items) for (const name of Object.keys(item.categories || {})) names.add(name);
        for (const name of names) {
          categories[name] = items.some(item => Boolean(item.categories?.[name]));
          scores[name] = Math.max(...items.map(item => Number(item.category_scores?.[name]) || 0));
        }
      }
    } else {
      const detail = await response.text();
      console.error("OpenAI moderation request failed", response.status, detail.slice(0, 300));
    }
  } catch (error) {
    console.error("OpenAI moderation request failed", error instanceof Error ? error.message : "unknown error");
  }

  // User-approved automatic publication policy: publish only after a complete,
  // unflagged safety screen and a successful screen of every attached image.
  // This is server-side code; the browser cannot override the decision.
  const autoPublishEnabled = true;
  const imageSafeToPublish = imageStatus === "no_image" || imageStatus === "screened";
  const autoPublish = autoPublishEnabled && moderationStatus === "complete" && !flagged && imageSafeToPublish;
  const status = autoPublish ? "published" : "pending_review";
  const now = new Date().toISOString();
  const values = {
    author_id: user.id,
    is_anonymous: isAnonymous,
    is_demo: false,
    title,
    hook,
    explanation,
    tags,
    image_path: imagePath,
    status,
    content_license: "CC-BY-SA-4.0",
    license_accepted_at: now,
    ai_moderation_flagged: flagged,
    ai_moderation_categories: {
      status: moderationStatus,
      model: moderationStatus === "complete" ? "omni-moderation-latest" : null,
      categories,
      scores,
      results_processed: resultsProcessed,
      image_status: imageStatus,
    },
    published_at: autoPublish ? now : null,
    moderation_reviewed_at: null,
    moderation_reviewed_by: null,
  };

  let saved: { id: string; status: string } | null = null;
  if (existing) {
    const update = await admin.from("mnemonics").update(values)
      .eq("id", existing.id)
      .eq("author_id", user.id)
      .eq("status", "pending_review")
      .select("id,status")
      .single();
    if (update.error) {
      console.error("Pending submission update failed", update.error.message);
      return json({ error: "Could not save submission" }, 500, corsHeaders);
    }
    saved = update.data;
  } else {
    const insert = await admin.from("mnemonics").insert(values).select("id,status").single();
    if (insert.error) {
      console.error("Submission insert failed", insert.error.message);
      return json({ error: "Could not save submission" }, 500, corsHeaders);
    }
    saved = insert.data;
  }

  if (existing?.image_path && existing.image_path !== imagePath) {
    await admin.storage.from("medhooks-images").remove([existing.image_path]);
  }
  await admin.from("moderation_actions").insert({
    mnemonic_id: saved.id,
    actor_id: null,
    action_type: autoPublish ? "mnemonic_ai_auto_published" : "mnemonic_ai_screened",
    reason: moderationStatus === "complete"
      ? (flagged ? "AI safety flag; held for human review" : `AI safety clear; image status: ${imageStatus}`)
      : "AI safety screening unavailable; held for human review",
    after_state: { status, ai_moderation_flagged: flagged, ai_moderation_categories: values.ai_moderation_categories }
  });

  return json({
    id: saved.id,
    status: saved.status,
    aiModerationFlagged: flagged,
    aiModerationCategories: values.ai_moderation_categories,
    note: autoPublish
      ? "Published automatically after successful safety screening."
      : "Saved for human moderation review.",
  }, 200, corsHeaders);
});
