import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildModerationEnvelope } from "../_shared/moderation-engine.mjs";
import {
  buildModerationInputs,
  validateModerationResults,
  getJwtRoleFromVerifiedToken,
} from "./moderation-utils.mjs";
import {
  SCREENING_VERSION,
  detectImageMime,
  evaluateCopyrightScreening,
  readImageDimensions,
  reconcileWithHumanReview,
  selectPatrolBatch,
} from "../_shared/copyright-screening.mjs";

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

  let requestOptions: { force?: unknown; limit?: unknown } = {};
  try {
    const parsed = await req.json();
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      requestOptions = parsed as { force?: unknown; limit?: unknown };
    }
  } catch {
    // Empty body is valid for scheduled runs.
  }
  const forceRescreen = requestOptions.force === true;
  const requestedLimit = Number(requestOptions.limit);
  const batchLimit = Number.isInteger(requestedLimit) && requestedLimit >= 1 && requestedLimit <= 100
    ? requestedLimit
    : 60;

  // Order deterministically by created_at ASC so every post in the library can be reached,
  // avoiding the updated_at DESC loop where patrol updates perpetually re-sorted the same batch.
  const { data: allPosts, error: postsError } = await admin.from("mnemonics")
    .select("id,author_id,title,hook,explanation,tags,image_path,status,ai_moderation_flagged,ai_moderation_categories,copyright_risk_flagged,copyright_risk_reason,moderation_reviewed_at,created_at,updated_at")
    .eq("status", "published")
    .order("created_at", { ascending: true })
    .limit(500);
  if (postsError) return json({ error: "Could not load published mnemonics" }, 503, headers);
  if (!allPosts?.length) {
    return json({
      checked: 0,
      totalPublished: 0,
      safetyFlags: 0,
      copyrightFlags: 0,
      similarityFlags: 0,
      sampledForQa: 0,
      screeningVersion: SCREENING_VERSION,
      note: "No published posts to patrol.",
    }, 200, headers);
  }

  const selectedEntries = selectPatrolBatch(allPosts, { limit: batchLimit, force: forceRescreen });
  if (!selectedEntries.length) {
    return json({
      checked: 0,
      totalPublished: allPosts.length,
      upToDate: allPosts.length,
      safetyFlags: 0,
      copyrightFlags: 0,
      similarityFlags: 0,
      sampledForQa: 0,
      screeningVersion: SCREENING_VERSION,
      note: "All published posts are already screened with the current screening version.",
    }, 200, headers);
  }

  const posts = selectedEntries.map((entry) => entry.post);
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

  const samplingSalt = new Date().toISOString().slice(0, 7);
  const safetyFlags: string[] = [];
  const copyrightFlags: string[] = [];
  const similarityFlags: string[] = [];
  const sampledIds: string[] = [];
  const imageInspectionFailures: string[] = [];
  const writeFailures: Array<{ id: string; stage: string; message: string }> = [];
  let updatedCount = 0;
  let deduplicatedAlerts = 0;

  for (let i = 0; i < posts.length; i += 1) {
    const post = posts[i];
    const result = moderationResults[i] || {};
    const flags = Boolean(result.flagged);
    const categories = result.categories || {};
    const scores = result.category_scores || {};

    let imageStatus = "no_image";
    let imageMime: string | null = null;
    let imageDimensions: { width: number; height: number } | null = null;
    let imageBytesLength: number | null = null;
    if (post.image_path) {
      const download = await admin.storage.from("medhooks-images").download(post.image_path);
      if (download.error || !download.data) {
        imageStatus = "unavailable";
        imageInspectionFailures.push(post.id);
      } else {
        const bytes = new Uint8Array(await download.data.arrayBuffer());
        imageBytesLength = bytes.byteLength;
        imageMime = detectImageMime(bytes);
        imageDimensions = imageMime ? readImageDimensions(bytes, imageMime) : null;
        imageStatus = imageDimensions ? "geometry_checked" : "unreadable_headers";
      }
    }

    const copyrightScreening = evaluateCopyrightScreening({
      postId: post.id,
      authorId: post.author_id,
      title: post.title,
      hook: post.hook,
      explanation: post.explanation,
      tags: post.tags,
      imagePath: post.image_path,
      imageDimensions,
      imageBytesLength,
      imageMime,
      candidates: allPosts,
      enableUnflaggedSampling: true,
      alreadyHumanReviewed: Boolean(post.moderation_reviewed_at),
      samplingSalt,
    });

    const reconciliation = reconcileWithHumanReview(post, copyrightScreening);
    const effectiveCopyrightFlag = reconciliation.effectiveCopyrightFlag;
    const hasSimilaritySignal = copyrightScreening.signals.some((signal) => signal.category === "cross_post_similarity");
    const patrolStatus = ["unavailable", "unreadable_headers"].includes(imageStatus)
      ? "incomplete_image_retry_needed"
      : "patrol_complete";
    const patrolAt = new Date().toISOString();
    const safetySignals = flags
      ? Object.entries(categories).filter(([, active]) => Boolean(active)).map(([category]) => ({
          category: `safety_${category}`,
          priority: "human_review",
          explanation: `OpenAI Moderations returned a positive ${category} safety signal.`,
          evidence: `Moderation category: ${category}; score: ${Number(scores[category] || 0).toFixed(4)}`,
          uncertainty: "Automated safety triage only; a human moderator must assess context.",
        }))
      : [];
    if (flags && safetySignals.length === 0) {
      safetySignals.push({
        category: "safety_unspecified",
        priority: "human_review",
        explanation: "OpenAI Moderations flagged the content without a named category.",
        evidence: "Provider returned flagged=true without a true category field.",
        uncertainty: "Automated safety triage only; a human moderator must assess context.",
      });
    }
    const policyScreening = buildModerationEnvelope({
      contentFingerprint: copyrightScreening.content_fingerprint,
      screenedAt: patrolAt,
      modules: [
        {
          id: "safety",
          status: "complete",
          required: true,
          version: "omni-moderation-latest",
          signals: safetySignals,
        },
        {
          id: "image_safety",
          status: post.image_path ? "not_configured" : "not_applicable",
          required: false,
          summary: post.image_path ? "Patrol currently screens text only with OpenAI Moderations." : null,
        },
        {
          id: "copyright",
          status: "complete",
          required: true,
          version: SCREENING_VERSION,
          signals: effectiveCopyrightFlag ? copyrightScreening.signals : [],
          summary: effectiveCopyrightFlag ? copyrightScreening.summary : null,
        },
        {
          id: "image_geometry",
          status: !post.image_path ? "not_applicable" : imageStatus === "geometry_checked" ? "complete" : "incomplete",
          required: Boolean(post.image_path),
          version: "image-header-geometry-v1",
          failureReason: post.image_path && imageStatus !== "geometry_checked" ? `Image inspection status: ${imageStatus}` : null,
        },
        {
          id: "image_content",
          status: post.image_path ? "not_configured" : "not_applicable",
          required: false,
          summary: post.image_path ? "OCR and semantic image-content inspection are not configured." : null,
        },
      ],
    });

    const reasons: string[] = [];
    if (flags) reasons.push("OpenAI safety moderation flagged this published mnemonic; moderator review recommended.");
    if (effectiveCopyrightFlag && copyrightScreening.summary) reasons.push(copyrightScreening.summary);

    const { error: updateError } = await admin.from("mnemonics").update({
      ai_moderation_flagged: flags,
      ai_moderation_categories: {
        status: patrolStatus,
        model: "omni-moderation-latest",
        screening_version: SCREENING_VERSION,
        categories,
        scores,
        image_status: imageStatus,
        image_dimensions: imageDimensions,
        patrol_at: patrolAt,
        copyright_screening: {
          ...copyrightScreening,
          suppressed_by_prior_human_clearance: reconciliation.suppressedByHumanClearance,
        },
        policy_screening: policyScreening,
      },
      copyright_risk_flagged: effectiveCopyrightFlag,
      copyright_risk_reason: effectiveCopyrightFlag ? copyrightScreening.summary : null,
    }).eq("id", post.id).eq("status", "published");

    if (updateError) {
      console.error("Patrol update failed for", post.id, updateError.message);
      writeFailures.push({ id: post.id, stage: "mnemonic_update", message: updateError.message });
      continue;
    }

    updatedCount += 1;
    if (flags) safetyFlags.push(post.id);
    if (effectiveCopyrightFlag) copyrightFlags.push(post.id);
    if (effectiveCopyrightFlag && hasSimilaritySignal) similarityFlags.push(post.id);
    if (copyrightScreening.sampled_unflagged) sampledIds.push(post.id);

    const safetyNewlyFlagged = flags && !post.ai_moderation_flagged;
    const shouldWriteAudit = safetyNewlyFlagged || reconciliation.shouldEmitAuditAlert;
    if ((flags || effectiveCopyrightFlag) && !shouldWriteAudit) {
      deduplicatedAlerts += 1;
    }

    // DEC-024 / DEC-026: write a deduplicated screening audit signal without manufacturing
    // a fake community report row or synthetic reporter email in public.reports.
    if (shouldWriteAudit) {
      const { error: actionError } = await admin.from("moderation_actions").insert({
        mnemonic_id: post.id,
        actor_id: patrolActorId,
        action_type: "ai_patrol_flag",
        reason: reasons.join(" ") || "Automated patrol flagged item for human review.",
        after_state: {
          safety_flagged: flags,
          copyright_risk_flagged: effectiveCopyrightFlag,
          screening_version: SCREENING_VERSION,
          review_priority: copyrightScreening.review_priority,
          signals: copyrightScreening.signals,
        },
      });
      if (actionError) {
        console.error("Patrol moderation action insert failed for", post.id, actionError.message);
        writeFailures.push({ id: post.id, stage: "moderation_action", message: actionError.message });
      }
    }
  }

  const summary = {
    checked: posts.length,
    totalPublished: allPosts.length,
    updated: updatedCount,
    screeningVersion: SCREENING_VERSION,
    safetyFlags: safetyFlags.length,
    copyrightFlags: copyrightFlags.length,
    similarityFlags: similarityFlags.length,
    sampledForQa: sampledIds.length,
    deduplicatedAlerts,
    imageInspectionFailures: imageInspectionFailures.length,
    safetyFlaggedIds: safetyFlags,
    copyrightFlaggedIds: copyrightFlags,
    similarityFlaggedIds: similarityFlags,
    sampledPostIds: sampledIds,
  };

  if (writeFailures.length) {
    return json({
      ...summary,
      error: "Patrol completed with database write failures; some records may already have been updated.",
      failedWrites: writeFailures.length,
      writeFailures,
      note: "A retry is safe for the mnemonic screening fields; inspect failed audit writes before retrying.",
    }, 503, headers);
  }

  return json({
    ...summary,
    note: "Patrol results are explainable triage signals only. Human moderators retain all publication and copyright decisions.",
  }, 200, headers);
});
