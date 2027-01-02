import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getLocalHandlerServeOptions, resolveOpenAIModerationsEndpoint } from "../_shared/moderation-test-config.mjs";
import { buildModerationEnvelope, deterministicAuditUuid, imagePiiPolicyModuleStatus } from "../_shared/moderation-engine.mjs";
import { buildComputedScreening } from "../_shared/computed-screening.mjs";
import { isExternalImageVisionAllowed } from "../_shared/image-ocr-screening.mjs";
import { inspectImageOcr, IMAGE_OCR_RUNTIME_VERSION } from "../_shared/image-ocr-runtime.ts";
import { inspectImagePerceptualFingerprint, IMAGE_PERCEPTUAL_RUNTIME_VERSION, IMAGE_VISUAL_PII_VERSION } from "../_shared/image-perceptual-runtime.ts";
import { inspectImageForCopyright, IMAGE_COPYRIGHT_SCREENING_VERSION, isImageVisionQuotaBlocked } from "../_shared/image-copyright-vision.mjs";
import {
  buildModerationInputs,
  validateModerationResults,
  getJwtRoleFromVerifiedToken,
} from "./moderation-utils.mjs";
import {
  SCREENING_VERSION,
  IMAGE_MANUAL_REVIEW_RETRY_STATE,
  IMAGE_PRIVACY_GATE_VERSION,
  detectImageMime,
  evaluateCopyrightScreening,
  findPerceptualDuplicateSignals,
  inspectImageCopyrightMetadata,
  readImageDimensions,
  reconcileWithHumanReview,
  selectPatrolBatch,
  sha256Hex,
} from "../_shared/copyright-screening.mjs";

const moderationEndpoint = resolveOpenAIModerationsEndpoint({
  supabaseUrl: Deno.env.get("SUPABASE_URL") || "",
  override: Deno.env.get("OPENAI_MODERATIONS_URL"),
});

const allowedOrigins = new Set([
  "https://medhooks.netlify.app",
  "https://liorab001.github.io",
  "https://medhooks.app",
  "https://www.medhooks.app",
  "http://127.0.0.1:8000",
  "http://localhost:8000",
]);

// DEC-031 manual-review MVP: no user image is sent to any external vision provider.
// Re-enabling requires a new owner-approved decision and a separately validated privacy gate.
const EXTERNAL_IMAGE_VISION_ENABLED = false;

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

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

function json(value: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(value), { status, headers });
}

async function requestModerationBatch(inputs: string[], batchNumber: number) {
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let response: Response;

    try {
      response = await fetch(moderationEndpoint, {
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

Deno.serve(getLocalHandlerServeOptions({
  supabaseUrl: Deno.env.get("SUPABASE_URL") || "",
  testPort: Deno.env.get("MEDHOOKS_LOCAL_TEST_PORT"),
}), async (req) => {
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

  let requestOptions: { force?: unknown; limit?: unknown; postIds?: unknown } = {};
  try {
    const parsed = await req.json();
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      requestOptions = parsed as { force?: unknown; limit?: unknown; postIds?: unknown };
    }
  } catch {
    // Empty body is valid for scheduled runs.
  }
  const forceRescreen = requestOptions.force === true;
  const explicitImageRetry = forceRescreen || (Array.isArray(requestOptions.postIds) && requestOptions.postIds.length > 0);
  if (explicitImageRetry && (scheduledService || !patrolActorId)) {
    return json({ error: "An explicit image retry requires an authenticated moderator or admin." }, 403, headers);
  }
  const requestedLimit = Number(requestOptions.limit);
  const batchLimit = Number.isInteger(requestedLimit) && requestedLimit >= 1 && requestedLimit <= 100
    ? requestedLimit
    : 60;
  let targetedPostIds: string[] | null = null;
  if (requestOptions.postIds !== undefined) {
    if (!Array.isArray(requestOptions.postIds) || requestOptions.postIds.length < 1 ||
        requestOptions.postIds.length > 10 ||
        !requestOptions.postIds.every((id) => typeof id === "string" &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) ||
        new Set(requestOptions.postIds).size !== requestOptions.postIds.length) {
      return json({ error: "postIds must contain 1–10 distinct valid mnemonic UUIDs." }, 400, headers);
    }
    targetedPostIds = requestOptions.postIds as string[];
  }

  // Read every published row in bounded pages. The previous single .limit(500)
  // silently excluded the remainder of larger libraries from patrol and similarity checks.
  const allPosts: any[] = [];
  const scanPageSize = 500;
  for (let offset = 0; ; offset += scanPageSize) {
    const page = await admin.from("mnemonics")
      .select("id,author_id,title,hook,explanation,tags,image_path,status,ai_moderation_flagged,ai_moderation_categories,copyright_risk_flagged,copyright_risk_reason,moderation_reviewed_at,created_at,updated_at")
      .eq("status", "published")
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + scanPageSize - 1);
    if (page.error) {
      console.error("Could not load published mnemonic patrol page", { offset, message: page.error.message });
      return json({ error: "Could not load all published mnemonics for patrol." }, 503, headers);
    }
    const pageRows = Array.isArray(page.data) ? page.data : [];
    allPosts.push(...pageRows);
    if (pageRows.length < scanPageSize) break;
  }
  if (!allPosts.length) {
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

  let selectedEntries: Array<{ post: any; reason: string }>;
  if (targetedPostIds) {
    const targetSet = new Set(targetedPostIds);
    const selectedPosts = allPosts.filter((post) => targetSet.has(post.id));
    if (selectedPosts.length !== targetedPostIds.length) {
      return json({ error: "One or more targeted mnemonics are not currently published." }, 404, headers);
    }
    selectedEntries = selectedPosts.map((post) => ({ post, reason: "targeted_retry" }));
  } else {
    selectedEntries = await selectPatrolBatch(allPosts, { limit: batchLimit, force: forceRescreen });
  }
  if (!selectedEntries.length) {
    // A zero-work patrol can mean either genuinely current records or images
    // intentionally held for human review / provider quota recovery. Do not
    // report every published post as up-to-date when some are held.
    const manualReviewHeld = allPosts.filter((post) => {
      const categories = post?.ai_moderation_categories && typeof post.ai_moderation_categories === "object"
        ? post.ai_moderation_categories
        : {};
      const imageScreen = categories.image_content_screening;
      const previous = categories.copyright_screening;
      return Boolean(post.image_path &&
        imageScreen?.status === "incomplete" &&
        imageScreen?.blocked_by_privacy_gate === true &&
        imageScreen?.retry_state === IMAGE_MANUAL_REVIEW_RETRY_STATE &&
        imageScreen?.privacy_gate_version === IMAGE_PRIVACY_GATE_VERSION &&
        typeof imageScreen?.image_sha256 === "string" &&
        imageScreen.image_sha256.length === 64 &&
        imageScreen.image_sha256 === previous?.image_sha256);
    }).length;
    const quotaBlocked = allPosts.filter((post) => {
      const categories = post?.ai_moderation_categories && typeof post.ai_moderation_categories === "object"
        ? post.ai_moderation_categories
        : {};
      const imageScreen = categories.image_content_screening;
      const previous = categories.copyright_screening;
      return Boolean(post.image_path && isImageVisionQuotaBlocked(imageScreen) &&
        imageScreen?.image_sha256 && imageScreen.image_sha256 === previous?.image_sha256);
    }).length;
    const deferred = manualReviewHeld + quotaBlocked;
    const upToDate = Math.max(0, allPosts.length - deferred);
    return json({
      checked: 0,
      totalPublished: allPosts.length,
      upToDate,
      deferredForManualReview: manualReviewHeld,
      deferredForProviderQuota: quotaBlocked,
      safetyFlags: 0,
      copyrightFlags: 0,
      similarityFlags: 0,
      sampledForQa: 0,
      screeningVersion: SCREENING_VERSION,
      note: deferred
        ? "No posts were selected for this patrol. Some image checks are intentionally deferred; the remaining posts are current for this screening version."
        : "All published posts are already screened with the current screening version.",
    }, 200, headers);
  }

  const explicitImageRetryEntries = explicitImageRetry
    ? selectedEntries.filter((entry) => Boolean(entry.post.image_path))
    : [];
  if (explicitImageRetryEntries.length) {
    const retryRequestedAt = new Date().toISOString();
    const retryReason = targetedPostIds
      ? "Moderator requested a targeted retry of local image privacy screening."
      : "Moderator requested a forced retry of local image privacy screening.";
    const retryAudit = await admin.from("moderation_actions").insert(explicitImageRetryEntries.map(({ post }) => ({
      mnemonic_id: post.id,
      actor_id: patrolActorId,
      action_type: "image_privacy_retry_requested",
      reason: retryReason,
      before_state: {
        image_sha256: post.ai_moderation_categories?.image_content_screening?.image_sha256 || null,
        privacy_gate_version: post.ai_moderation_categories?.image_content_screening?.privacy_gate_version || null,
        retry_state: post.ai_moderation_categories?.image_content_screening?.retry_state || null,
      },
      after_state: {
        retry_requested_at: retryRequestedAt,
        retry_kind: targetedPostIds ? "targeted" : "force",
        privacy_gate_version: IMAGE_PRIVACY_GATE_VERSION,
      },
    })));
    if (retryAudit.error) {
      console.error("Could not audit explicit image retry request", retryAudit.error.message);
      return json({ error: "Could not record the explicit image retry; no patrol work was started." }, 503, headers);
    }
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
  let imageVisionCalls = 0;
  const maxImageVisionCallsPerPatrol = 10;

  for (let i = 0; i < posts.length; i += 1) {
    const post = posts[i];
    const result = moderationResults[i] || {};
    const flags = Boolean(result.flagged);
    const categories = result.categories || {};
    const scores = result.category_scores || {};

    let imageStatus = "no_image";
    let imageMime: string | null = null;
    let imageDimensions: { width: number; height: number } | null = null;
    let imageBytes: Uint8Array | null = null;
    let imageBytesLength: number | null = null;
    let imageSha256: string | null = null;
    let imageVisionResult: any = null;
    let imageOcrScreening: any = {
      status: post.image_path ? "incomplete" : "not_applicable",
      extraction_status: post.image_path ? "incomplete" : "not_applicable",
      version: IMAGE_OCR_RUNTIME_VERSION,
      reason: post.image_path ? "OCR is deferred from the invite-only manual-review release; human inspection is required." : null,
      text_pii: {
        status: post.image_path ? "incomplete" : "not_applicable",
        version: IMAGE_OCR_RUNTIME_VERSION,
        reason: post.image_path ? "Image text PII screening is not active in this release cut." : null,
        signals: [],
        external_vision_allowed: false,
      },
      layout_status: post.image_path ? "incomplete" : "not_applicable",
      layout_signals: [],
      copyright_signals: [],
      raw_text_retained: false,
      external_vision_allowed: false,
    };
    let imagePerceptualScreening: any = {
      status: post.image_path ? "incomplete" : "not_applicable",
      version: IMAGE_PERCEPTUAL_RUNTIME_VERSION,
      fingerprint: null,
      raw_pixels_retained: false,
      visual_pii: {
        status: post.image_path ? "incomplete" : "not_applicable",
        version: IMAGE_VISUAL_PII_VERSION,
        reason: post.image_path ? "Local visual checks are advisory and cannot clear an image for publication." : null,
        signals: [],
        raw_face_data_retained: false,
        raw_payload_retained: false,
        external_vision_allowed: false,
      },
    };
    let imagePerceptualSignals: any[] = [];
    let imageMetadataScreening: any = { status: post.image_path ? "incomplete" : "not_applicable", version: "image-metadata-copyright-v1.0.0", signals: [], ...(post.image_path ? { reason: "Image bytes were unavailable for metadata inspection." } : {}) };
    if (post.image_path) {
      const download = await admin.storage.from("medhooks-images").download(post.image_path);
      if (download.error || !download.data) {
        imageStatus = "unavailable";
        imageInspectionFailures.push(post.id);
      } else {
        imageBytes = new Uint8Array(await download.data.arrayBuffer());
        imageBytesLength = imageBytes.byteLength;
        imageSha256 = await sha256Hex(imageBytes);
        imageMime = detectImageMime(imageBytes);
        imageDimensions = imageMime ? readImageDimensions(imageBytes, imageMime) : null;
        imageMetadataScreening = imageMime ? inspectImageCopyrightMetadata(imageBytes, imageMime) : { status: "incomplete", version: "image-metadata-copyright-v1.0.0", signals: [], reason: "Image MIME type is unsupported." };
        imageStatus = imageDimensions ? "geometry_checked" : "unreadable_headers";
        if (imageBytes && imageMime && imageDimensions) {
          imageOcrScreening = await inspectImageOcr(imageBytes, imageMime, imageDimensions);
          imagePerceptualScreening = await inspectImagePerceptualFingerprint(imageBytes, imageMime, {
            layoutMetrics: imageOcrScreening.layout_metrics,
            dimensions: imageDimensions,
            textPiiStatus: imageOcrScreening.text_pii?.status,
            // Face inference is deferred from the launch request path after failing
            // its isolated CPU proof. not_configured never counts as image clearance.
            skipFaceDetection: true,
          });
          imageOcrScreening.non_text_pii = imagePerceptualScreening.visual_pii;
          imagePerceptualSignals = findPerceptualDuplicateSignals({
            fingerprint: imagePerceptualScreening.fingerprint,
            imageSha256,
            authorId: post.author_id,
            postId: post.id,
            candidates: allPosts,
            currentLayoutMetrics: imageOcrScreening.layout_metrics,
          });
        }
      }
    }

    const computedScreening = buildComputedScreening(post);
    const previousImageVision = post.ai_moderation_categories?.image_content_screening;
    const quotaBlockedForSameImage = post.image_path &&
      previousImageVision?.image_sha256 === imageSha256 &&
      isImageVisionQuotaBlocked(previousImageVision);
    if (post.image_path && (!EXTERNAL_IMAGE_VISION_ENABLED || !isExternalImageVisionAllowed(imageOcrScreening))) {
      // DEC-031: never send user images to OpenAI, Cloudflare or another external
      // vision provider in the local-first, human-reviewed MVP.
      imageVisionResult = {
        status: "incomplete",
        version: IMAGE_COPYRIGHT_SCREENING_VERSION,
        image_sha256: imageSha256,
        error: !EXTERNAL_IMAGE_VISION_ENABLED
          ? "External image vision is disabled by the local-first manual-review policy."
          : "External image vision withheld: image-derived PII exclusion is incomplete.",
        blocked_by_privacy_gate: true,
        retry_state: IMAGE_MANUAL_REVIEW_RETRY_STATE,
        privacy_gate_version: IMAGE_PRIVACY_GATE_VERSION,
      };
    } else if (quotaBlockedForSameImage && !explicitImageRetry) {
      imageVisionResult = previousImageVision;
    } else if (post.image_path && imageSha256 && previousImageVision?.image_sha256 === imageSha256 &&
        previousImageVision?.version === IMAGE_COPYRIGHT_SCREENING_VERSION &&
        previousImageVision?.status === "complete") {
      imageVisionResult = previousImageVision;
    } else if (post.image_path && imageBytes && imageMime && imageBytesLength !== null && imageBytesLength <= 3_600_000 &&
        imageVisionCalls < maxImageVisionCallsPerPatrol) {
      imageVisionCalls += 1;
      imageVisionResult = await inspectImageForCopyright({
        apiKey: openai,
        imageDataUrl: `data:${imageMime};base64,${bytesToBase64(imageBytes)}`,
      });
      imageVisionResult.image_sha256 = imageSha256;
    } else if (post.image_path) {
      const incompleteReason = !imageBytes
        ? "Image bytes were unavailable for vision inspection."
        : !imageMime
          ? "Image format is not supported for vision inspection."
          : imageBytesLength !== null && imageBytesLength > 3_600_000
            ? "Image exceeds the configured vision-screening size limit."
            : "Vision patrol budget exhausted; retry in a later bounded patrol.";
      imageVisionResult = {
        status: "incomplete",
        version: IMAGE_COPYRIGHT_SCREENING_VERSION,
        image_sha256: imageSha256,
        error: incompleteReason,
      };
    } else {
      imageVisionResult = { status: "not_applicable", version: IMAGE_COPYRIGHT_SCREENING_VERSION, signals: [] };
    }
    const copyrightScreening = await evaluateCopyrightScreening({
      postId: post.id,
      authorId: post.author_id,
      title: post.title,
      hook: post.hook,
      explanation: post.explanation,
      tags: post.tags,
      imagePath: post.image_path,
      imageSha256,
      imageDimensions,
      imageBytesLength,
      imageMime,
      imageMetadataSignals: imageMetadataScreening.signals,
      imageOcrSignals: [...(imageOcrScreening.copyright_signals || []), ...(imageOcrScreening.layout_signals || [])],
      imagePerceptualSignals,
      candidates: allPosts,
      enableUnflaggedSampling: true,
      alreadyHumanReviewed: Boolean(post.moderation_reviewed_at),
      samplingSalt,
    });

    const reconciliation = reconcileWithHumanReview(post, copyrightScreening);
    const imageCopyrightSignals = Array.isArray(imageVisionResult?.signals) ? imageVisionResult.signals : [];
    const imageOcrCopyrightSignals = Array.isArray(imageOcrScreening.copyright_signals) ? imageOcrScreening.copyright_signals : [];
    const effectiveCopyrightFlag = reconciliation.effectiveCopyrightFlag || imageCopyrightSignals.length > 0;
    const hasSimilaritySignal = copyrightScreening.signals.some((signal) =>
      ["cross_post_similarity", "cross_post_perceptual_image_similarity"].includes(signal.category)
    );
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
          summary: post.image_path ? "Image safety provider is not called while image-derived PII exclusion remains incomplete." : null,
        },
        {
          id: "image_ocr",
          status: !post.image_path ? "not_applicable" : imageOcrScreening.extraction_status || "incomplete",
          required: false,
          version: IMAGE_OCR_RUNTIME_VERSION,
          summary: post.image_path ? "Text is screened locally; raw OCR text is not retained. A human must still inspect the original image." : null,
        },
        {
          id: "image_text_pii",
          status: !post.image_path ? "not_applicable" : imagePiiPolicyModuleStatus(imageOcrScreening.text_pii?.status) || "incomplete",
          required: Boolean(post.image_path),
          version: imageOcrScreening.text_pii?.version || "image-ocr-text-pii-v1.1.0",
          signals: imageOcrScreening.text_pii?.signals || [],
          failureReason: post.image_path ? imageOcrScreening.text_pii?.reason || "Image-derived PII screening is incomplete." : null,
        },
        {
          id: "image_nontext_pii",
          status: !post.image_path ? "not_applicable" : imagePiiPolicyModuleStatus(imagePerceptualScreening.visual_pii?.status) || "incomplete",
          required: Boolean(post.image_path),
          version: IMAGE_VISUAL_PII_VERSION,
          signals: imagePerceptualScreening.visual_pii?.signals || [],
          failureReason: post.image_path ? imagePerceptualScreening.visual_pii?.reason || "Non-text PII screening is incomplete." : null,
        },
        {
          id: "image_layout",
          status: !post.image_path ? "not_applicable" : imageOcrScreening.layout_status || "incomplete",
          required: false,
          version: "image-ocr-layout-v1.0.0",
          signals: imageOcrScreening.layout_signals || [],
          summary: post.image_path ? "Page-like layout is assessed with local OCR; face detection is deferred and the image remains pending for human inspection." : null,
        },
        {
          id: "image_perceptual_duplicate",
          status: !post.image_path ? "not_applicable" : imagePerceptualScreening.status || "incomplete",
          required: false,
          version: IMAGE_PERCEPTUAL_RUNTIME_VERSION,
          signals: imagePerceptualSignals,
          summary: post.image_path ? "Local multi-crop perceptual fingerprints compare non-page-like images across contributors; similarity is advisory." : null,
        },
        {
          id: "copyright",
          status: "complete",
          required: true,
          version: SCREENING_VERSION,
          signals: [...(effectiveCopyrightFlag ? copyrightScreening.signals : []), ...imageCopyrightSignals],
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
          id: "privacy_pii",
          status: "complete",
          required: false,
          version: computedScreening.version,
          signals: computedScreening.privacy_pii.signals,
        },
        {
          id: "spam_abuse",
          status: "complete",
          required: false,
          version: computedScreening.version,
          signals: computedScreening.spam_abuse.signals,
        },
        {
          id: "image_content",
          status: !post.image_path ? "not_applicable" : imageVisionResult?.status === "complete" ? "complete" : "incomplete",
          required: false,
          version: IMAGE_COPYRIGHT_SCREENING_VERSION,
          signals: [...imageOcrCopyrightSignals, ...(imageOcrScreening.layout_signals || []), ...imagePerceptualSignals, ...imageCopyrightSignals],
          failureReason: post.image_path && imageVisionResult?.status !== "complete" ? imageVisionResult?.error || "Vision screening incomplete." : null,
        },
      ],
    });

    const reasons: string[] = [];
    if (flags) reasons.push("OpenAI safety moderation flagged this published mnemonic; moderator review recommended.");
    if (effectiveCopyrightFlag && copyrightScreening.summary) reasons.push(copyrightScreening.summary);

    const existingCategories = post.ai_moderation_categories && typeof post.ai_moderation_categories === "object"
      ? post.ai_moderation_categories
      : {};
    const previousPendingAudit = existingCategories.pending_ai_audit_signal;
    const safetyNewlyFlagged = flags && !post.ai_moderation_flagged;
    const shouldWriteAudit = Boolean(previousPendingAudit?.id) ||
      safetyNewlyFlagged ||
      reconciliation.shouldEmitAuditAlert;
    const auditReason = typeof previousPendingAudit?.reason === "string"
      ? previousPendingAudit.reason
      : (reasons.join(" ") || "Automated patrol flagged item for human review.");
    const auditAfterState = previousPendingAudit?.after_state || {
      safety_flagged: flags,
      copyright_risk_flagged: effectiveCopyrightFlag,
      screening_version: SCREENING_VERSION,
      review_priority: copyrightScreening.review_priority,
      signals: copyrightScreening.signals,
    };
    const auditId = shouldWriteAudit
      ? (typeof previousPendingAudit?.id === "string"
          ? previousPendingAudit.id
          : await deterministicAuditUuid([
              post.id,
              copyrightScreening.content_fingerprint,
              "ai_patrol_flag",
              copyrightScreening.signals.map((signal) => signal.category).sort(),
              flags,
            ]))
      : null;
    const pendingAuditSignal = shouldWriteAudit
      ? {
          id: auditId,
          action_type: "ai_patrol_flag",
          reason: auditReason,
          after_state: auditAfterState,
          content_fingerprint: copyrightScreening.content_fingerprint,
        }
      : null;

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
        image_metadata_screening: imageMetadataScreening,
        image_ocr_screening: imageOcrScreening,
        image_perceptual_fingerprint: imagePerceptualScreening,
        image_visual_pii: imagePerceptualScreening.visual_pii,
        patrol_at: patrolAt,
        copyright_screening: {
          ...copyrightScreening,
          suppressed_by_prior_human_clearance: reconciliation.suppressedByHumanClearance,
        },
        policy_screening: policyScreening,
        computed_screening: computedScreening,
        image_content_screening: imageVisionResult,
        pending_ai_audit_signal: pendingAuditSignal,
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

    if ((flags || effectiveCopyrightFlag) && !shouldWriteAudit) {
      deduplicatedAlerts += 1;
    }

    // Persist the human-review signal with a deterministic ID. If this succeeds but
    // clearing the retry marker fails, the next patrol sees the same ID and treats the
    // duplicate insert as already persisted rather than creating duplicate audit rows.
    if (shouldWriteAudit && auditId) {
      const action = await admin.from("moderation_actions").insert({
        id: auditId,
        mnemonic_id: post.id,
        actor_id: patrolActorId,
        action_type: "ai_patrol_flag",
        reason: auditReason,
        after_state: auditAfterState,
      });
      let auditPersisted = !action.error;
      if (action.error?.code === "23505") {
        const existingAction = await admin.from("moderation_actions")
          .select("id")
          .eq("id", auditId)
          .maybeSingle();
        auditPersisted = !existingAction.error && existingAction.data?.id === auditId;
      }

      if (!auditPersisted) {
        console.error("Patrol moderation action insert failed for", post.id, action.error?.message || "unknown error");
        writeFailures.push({ id: post.id, stage: "moderation_action", message: action.error?.message || "Could not persist AI audit signal." });
      } else {
        const current = await admin.from("mnemonics")
          .select("ai_moderation_categories")
          .eq("id", post.id)
          .eq("status", "published")
          .maybeSingle();
        if (current.error || !current.data) {
          writeFailures.push({ id: post.id, stage: "clear_audit_retry_marker_lookup", message: current.error?.message || "Post no longer available." });
        } else {
          const latestCategories = current.data.ai_moderation_categories && typeof current.data.ai_moderation_categories === "object"
            ? { ...current.data.ai_moderation_categories }
            : {};
          if (latestCategories.pending_ai_audit_signal?.id === auditId) {
            delete latestCategories.pending_ai_audit_signal;
            const clearMarker = await admin.from("mnemonics")
              .update({ ai_moderation_categories: latestCategories })
              .eq("id", post.id)
              .eq("status", "published");
            if (clearMarker.error) {
              writeFailures.push({ id: post.id, stage: "clear_audit_retry_marker", message: clearMarker.error.message });
            }
          }
        }
      }
    }
  }

  const summary = {
    checked: posts.length,
    imageVisionCalls,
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
