import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildModerationInputs, validateModerationResults, getJwtRoleFromVerifiedToken } from "./moderation-utils.mjs";

const allowedOrigins = new Set(["https://medhooks.netlify.app", "https://liorab001.github.io", "https://medhooks.app", "https://www.medhooks.app", "http://127.0.0.1:8000", "http://localhost:8000"]);
function cors(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin", "Content-Type": "application/json",
  };
  if (allowedOrigins.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}
function json(value: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(value), { status, headers });
}
function normalize(text: string) {
  return text.toLowerCase().replace(/<[^>]*>/g, " ").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}
function shingles(text: string, size = 5) {
  const words = normalize(text).split(" ").filter(Boolean);
  const out = new Set<string>();
  for (let i = 0; i + size <= words.length; i++) out.add(words.slice(i, i + size).join(" "));
  return out;
}
function similarity(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return 0;
  let overlap = 0;
  for (const item of a) if (b.has(item)) overlap++;
  return overlap / Math.min(a.size, b.size);
}

async function requestModerationBatch(inputs: string[], batchNumber: number) {
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let response: Response;

    try {
      response = await fetch("https://api.openai.com/v1/moderations", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + Deno.env.get("OPENAI_API_KEY"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ model: "omni-moderation-latest", input: inputs }),
        signal: AbortSignal.timeout(45_000),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("OpenAI moderation network error", { batchNumber, attempt, message });

      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 800));
        continue;
      }

      return {
        ok: false,
        error: "OpenAI moderation request could not be completed after retries.",
        upstreamStatus: null,
        upstreamErrorCode: null,
        requestId: null,
        expectedResults: inputs.length,
        receivedResults: null,
      };
    }

    const requestId = response.headers.get("x-request-id");
    const responseText = await response.text();
    let payload: any = null;

    try {
      payload = JSON.parse(responseText);
    } catch {
      console.error("OpenAI moderation returned non-JSON response", {
        batchNumber,
        attempt,
        status: response.status,
        requestId,
      });

      if (response.status === 429 || response.status >= 500) {
        if (attempt < maxAttempts) {
          const retryAfter = Number(response.headers.get("retry-after"));
          const waitMs = Number.isFinite(retryAfter) && retryAfter > 0
            ? Math.min(retryAfter * 1000, 10_000)
            : attempt * 1000;
          await new Promise((resolve) => setTimeout(resolve, waitMs));
          continue;
        }
      }

      return {
        ok: false,
        error: "OpenAI moderation returned an unreadable response.",
        upstreamStatus: response.status,
        upstreamErrorCode: null,
        requestId,
        expectedResults: inputs.length,
        receivedResults: null,
      };
    }

    if (!response.ok) {
      const providerError = payload?.error ?? {};
      const errorCode = typeof providerError.code === "string" ? providerError.code : null;
      const errorType = typeof providerError.type === "string" ? providerError.type : null;
      const errorMessage = typeof providerError.message === "string" ? providerError.message : null;

      console.error("OpenAI moderation HTTP error", {
        batchNumber,
        attempt,
        status: response.status,
        requestId,
        errorCode,
        errorType,
        errorMessage,
      });

      if ((response.status === 429 || response.status >= 500) && attempt < maxAttempts) {
        const retryAfter = Number(response.headers.get("retry-after"));
        const waitMs = Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(retryAfter * 1000, 10_000)
          : attempt * 1000;
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        continue;
      }

      return {
        ok: false,
        error: "OpenAI moderation request failed.",
        upstreamStatus: response.status,
        upstreamErrorCode: errorCode,
        requestId,
        expectedResults: inputs.length,
        receivedResults: null,
      };
    }

    const validation: any = validateModerationResults(payload, inputs.length);
    if (!validation.ok) {
      console.error("OpenAI moderation response validation failed", {
        batchNumber,
        attempt,
        requestId,
        responseId: payload?.id ?? null,
        model: payload?.model ?? null,
        expectedResults: validation.expected,
        receivedResults: validation.received,
        reason: validation.reason,
        invalidIndex: validation.invalidIndex ?? null,
      });

      return {
        ok: false,
        error: "OpenAI returned an incomplete or malformed moderation response.",
        upstreamStatus: 502,
        upstreamErrorCode: validation.reason,
        requestId,
        expectedResults: validation.expected,
        receivedResults: validation.received,
      };
    }

    return {
      ok: true,
      results: validation.results,
      requestId,
      model: payload?.model ?? null,
    };
  }

  return {
    ok: false,
    error: "OpenAI moderation request failed after retries.",
    upstreamStatus: null,
    upstreamErrorCode: null,
    requestId: null,
    expectedResults: inputs.length,
    receivedResults: null,
  };
}

Deno.serve(async (req) => {
  const headers = cors(req), origin = req.headers.get("Origin") || "";
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) return json({ error: "Origin not allowed" }, 403, headers);
    return new Response("ok", { headers });
  }
  if (origin && !allowedOrigins.has(origin)) return json({ error: "Origin not allowed" }, 403, headers);
  if (req.method !== "POST") return json({ error: "POST required" }, 405, headers);
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Moderator or scheduled service authentication required" }, 401, headers);

  const url = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), openai = Deno.env.get("OPENAI_API_KEY");
  if (!url || !anon || !service || !openai) return json({ error: "Patrol secrets are not configured" }, 503, headers);
  // Supabase's gateway verifies the JWT signature before this handler (verify_jwt=true).
  // Read its role claim only after that verification to recognize the scheduled service caller.
  const bearerToken = authHeader.slice("Bearer ".length).trim();
  const scheduledService = getJwtRoleFromVerifiedToken(bearerToken) === "service_role";
  let patrolActorId: string | null = null;
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  if (!scheduledService) {
    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false, autoRefreshToken: false } });
    const { data: userData, error: authError } = await userClient.auth.getUser();
    if (authError || !userData.user) return json({ error: "Invalid session" }, 401, headers);
    const { data: role, error: roleError } = await admin.from("user_roles").select("role,is_suspended").eq("user_id", userData.user.id).maybeSingle();
    if (roleError || !role || !["moderator", "admin"].includes(role.role) || role.is_suspended) return json({ error: "Moderator permission required" }, 403, headers);
    patrolActorId = userData.user.id;
  }

  const { data: posts, error: postsError } = await admin.from("mnemonics")
    .select("id,author_id,title,hook,explanation,tags,status,ai_moderation_flagged,ai_moderation_categories,copyright_risk_flagged,copyright_risk_reason")
    .eq("status", "published").order("updated_at", { ascending: false }).limit(100);
  if (postsError) return json({ error: "Could not load published mnemonics" }, 503, headers);
  if (!posts?.length) return json({ checked: 0, safetyFlags: 0, similarityFlags: 0, note: "No published posts to patrol." });

  const moderationResults: any[] = [];
  for (let start = 0; start < posts.length; start += 20) {
    const batch = posts.slice(start, start + 20);
    const batchNumber = Math.floor(start / 20) + 1;
    const textInputs = buildModerationInputs(batch);
    const moderationBatch: any = await requestModerationBatch(textInputs, batchNumber);

    if (!moderationBatch.ok) {
      return json({
        error: moderationBatch.error,
        batch: batchNumber,
        expectedResults: moderationBatch.expectedResults ?? batch.length,
        receivedResults: moderationBatch.receivedResults ?? null,
        upstreamStatus: moderationBatch.upstreamStatus ?? null,
        upstreamErrorCode: moderationBatch.upstreamErrorCode ?? null,
        upstreamRequestId: moderationBatch.requestId ?? null,
      }, 503, headers);
    }

    moderationResults.push(...moderationBatch.results);
  }

  const shinglesById = new Map(posts.map(p => [p.id, shingles([p.title, p.hook, p.explanation].join(" "))]));
  const safetyFlags: string[] = [], similarityFlags: string[] = [];
  const writeFailures: Array<{ id: string; stage: string; message: string }> = [];
  let updatedCount = 0;
  for (let i = 0; i < posts.length; i++) {
    const post = posts[i], result = moderationResults[i] || {};
    const flags = Boolean(result.flagged);
    const categories = result.categories || {};
    const scores = result.category_scores || {};
    let similarityMatch: { id: string; score: number } | null = null;
    const sourceShingles = shinglesById.get(post.id)!;
    for (const candidate of posts) {
      if (candidate.id === post.id || candidate.author_id === post.author_id) continue;
      const score = similarity(sourceShingles, shinglesById.get(candidate.id)!);
      if (score >= 0.72 && (!similarityMatch || score > similarityMatch.score)) similarityMatch = { id: candidate.id, score };
    }
    const copyrightFlag = Boolean(similarityMatch);
    const reasons = [];
    if (flags) reasons.push("OpenAI safety moderation flagged this published mnemonic; moderator review recommended.");
    if (copyrightFlag) reasons.push("High phrase-shingle overlap with another contributor's mnemonic (possible copying; similarity is a signal, not a copyright determination).");
    const { error: updateError } = await admin.from("mnemonics").update({
      ai_moderation_flagged: flags,
      ai_moderation_categories: { status: "patrol_complete", model: "omni-moderation-latest", categories, scores, patrol_at: new Date().toISOString() },
      copyright_risk_flagged: copyrightFlag,
      copyright_risk_reason: copyrightFlag ? reasons[reasons.length - 1] : null,
    }).eq("id", post.id).eq("status", "published");
    if (updateError) {
      console.error("Patrol update failed for", post.id, updateError.message);
      writeFailures.push({ id: post.id, stage: "mnemonic_update", message: updateError.message });
      continue;
    }

    updatedCount += 1;
    if (flags) safetyFlags.push(post.id);
    if (copyrightFlag) similarityFlags.push(post.id);

    if (flags || copyrightFlag) {
      const { error: actionError } = await admin.from("moderation_actions").insert({
        mnemonic_id: post.id, actor_id: patrolActorId, action_type: "ai_patrol_flag",
        reason: reasons.join(" "),
        after_state: { safety_flagged: flags, copyright_similarity_flagged: copyrightFlag, similar_post_id: similarityMatch?.id || null, similarity: similarityMatch?.score || null },
      });
      if (actionError) {
        console.error("Patrol moderation action insert failed for", post.id, actionError.message);
        writeFailures.push({ id: post.id, stage: "moderation_action", message: actionError.message });
      }

      // Route flagged published posts into the existing moderator report queue,
      // but never remove a post automatically based on a similarity signal.
      const existingReport = await admin.from("reports").select("id")
        .eq("mnemonic_id", post.id).eq("reason_code", "ai_patrol").eq("status", "pending").limit(1);

      if (existingReport.error) {
        console.error("Patrol report lookup failed for", post.id, existingReport.error.message);
        writeFailures.push({ id: post.id, stage: "report_lookup", message: existingReport.error.message });
      } else if (!(existingReport.data || []).length) {
        const { error: reportError } = await admin.from("reports").insert({
          mnemonic_id: post.id, post_reference: post.id, reason_code: "ai_patrol",
          explanation: reasons.join(" "),
          reporter_name: "MedHooks AI Patrol", reporter_email: "abk6.yt@gmail.com",
          good_faith_confirmed: true, status: "pending",
        });
        if (reportError) {
          console.error("Patrol report insert failed for", post.id, reportError.message);
          writeFailures.push({ id: post.id, stage: "report_insert", message: reportError.message });
        }
      }
    }
  }

  const summary = {
    checked: posts.length,
    updated: updatedCount,
    safetyFlags: safetyFlags.length,
    similarityFlags: similarityFlags.length,
    safetyFlaggedIds: safetyFlags,
    similarityFlaggedIds: similarityFlags,
  };

  if (writeFailures.length) {
    return json({
      ...summary,
      error: "Patrol completed with database write failures; some records may already have been updated.",
      failedWrites: writeFailures.length,
      writeFailures,
      note: "A retry is safe for the mnemonic flag fields; inspect failed audit/report writes before retrying.",
    }, 503, headers);
  }

  return json({
    ...summary,
    note: "Patrol results are risk signals only. It does not remove posts or make a legal copyright determination.",
  });
});
