// Server-authoritative MedHooks submission pipeline.
// The browser may upload only to an identity-independent random image key; Storage ownership is verified server-side.
// The browser cannot decide whether a mnemonic is published or claim that screening passed.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getLocalHandlerServeOptions, resolveOpenAIModerationsEndpoint } from "../_shared/moderation-test-config.mjs";
import { buildModerationEnvelope, imagePiiPolicyModuleStatus, shouldAutoPublishSubmission } from "../_shared/moderation-engine.mjs";
import { buildComputedScreening } from "../_shared/computed-screening.mjs";
import { inspectImageOcr, IMAGE_OCR_RUNTIME_VERSION } from "../_shared/image-ocr-runtime.ts";
import { inspectImagePerceptualFingerprint, IMAGE_PERCEPTUAL_RUNTIME_VERSION, IMAGE_VISUAL_PII_VERSION } from "../_shared/image-perceptual-runtime.ts";
import {
  SCREENING_VERSION,
  detectImageMime,
  evaluateCopyrightScreening,
  findPerceptualDuplicateSignals,
  inspectImageCopyrightMetadata,
  readImageDimensions,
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

Deno.serve(getLocalHandlerServeOptions({
  supabaseUrl: Deno.env.get("SUPABASE_URL") || "",
  testPort: Deno.env.get("MEDHOOKS_LOCAL_TEST_PORT"),
}), async (req) => {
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
      return json({ error: "Only your own active submissions can be edited" }, 403, corsHeaders);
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
  if (imagePath) {
    const isExistingImageOnOwnPost = Boolean(existing?.image_path && imagePath === existing.image_path);
    const safeNewUploadPath = /^images\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:webp|png|jpe?g)$/i.test(imagePath);
    if (imagePath.startsWith("/") || imagePath.includes("..") || imagePath.length > 512) {
      return json({ error: "Image path is not valid" }, 403, corsHeaders);
    }
    if (!isExistingImageOnOwnPost) {
      if (!safeNewUploadPath) {
        return json({ error: "New image paths must be identity-independent" }, 403, corsHeaders);
      }
      const ownedObject = await admin.schema("storage").from("objects")
        .select("name")
        .eq("bucket_id", "medhooks-images")
        .eq("name", imagePath)
        .eq("owner_id", user.id)
        .maybeSingle();
      if (ownedObject.error || !ownedObject.data) {
        return json({ error: "Image path is not owned by this account" }, 403, corsHeaders);
      }
    }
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
  const computedScreening = buildComputedScreening({ title, hook, explanation, tags });
  const inputs: Array<Record<string, unknown>> = [{ type: "text", text: moderationText }];
  let imageStatus = "no_image";
  let imageMime: string | null = null;
  let imageDimensions: { width: number; height: number } | null = null;
  let imageBytesLength: number | null = null;
  let imageSha256: string | null = null;
  let imageOcrScreening: any = {
    status: imagePath ? "incomplete" : "not_applicable",
    extraction_status: imagePath ? "incomplete" : "not_applicable",
    version: IMAGE_OCR_RUNTIME_VERSION,
    reason: imagePath ? "OCR is deferred from the invite-only manual-review release; human inspection is required." : null,
    text_pii: {
      status: imagePath ? "incomplete" : "not_applicable",
      version: IMAGE_OCR_RUNTIME_VERSION,
      reason: imagePath ? "Image text PII screening is not active in this release cut." : null,
      signals: [],
      external_vision_allowed: false,
    },
    layout_status: imagePath ? "incomplete" : "not_applicable",
    layout_signals: [],
    copyright_signals: [],
    raw_text_retained: false,
    external_vision_allowed: false,
  };
  let imagePerceptualScreening: any = {
    status: imagePath ? "incomplete" : "not_applicable",
    version: IMAGE_PERCEPTUAL_RUNTIME_VERSION,
    fingerprint: null,
    raw_pixels_retained: false,
    visual_pii: {
      status: imagePath ? "incomplete" : "not_applicable",
      version: IMAGE_VISUAL_PII_VERSION,
      reason: imagePath ? "Local visual checks are advisory and cannot clear an image for publication." : null,
      signals: [],
      raw_face_data_retained: false,
      raw_payload_retained: false,
      external_vision_allowed: false,
    },
  };
  let imagePerceptualSignals: any[] = [];
  let imageMetadataScreening: any = { status: imagePath ? "incomplete" : "not_applicable", version: "image-metadata-copyright-v1.0.0", signals: [], ...(imagePath ? { reason: "Image bytes were unavailable for metadata inspection." } : {}) };
  if (imagePath) {
    const download = await admin.storage.from("medhooks-images").download(imagePath);
    if (download.error || !download.data) {
      imageStatus = "unavailable";
    } else {
      const fileBytes = new Uint8Array(await download.data.arrayBuffer());
      imageBytesLength = fileBytes.byteLength;
      imageSha256 = await sha256Hex(fileBytes);
      imageMime = detectImageMime(fileBytes);
      if (!imageMime) {
        return json({ error: "The uploaded image is not a valid PNG, JPEG or WebP file." }, 400, corsHeaders);
      } else {
        imageDimensions = readImageDimensions(fileBytes, imageMime);
        imageMetadataScreening = inspectImageCopyrightMetadata(fileBytes, imageMime);
        if (!imageDimensions) {
          return json({ error: "The image dimensions could not be verified. Please re-save the image and upload it again." }, 400, corsHeaders);
        }
        if (imageDimensions.width * imageDimensions.height > 12_000_000) {
          return json({ error: "Images must be 12 megapixels or smaller. Resize the image and upload it again." }, 413, corsHeaders);
        }
        imageOcrScreening = await inspectImageOcr(fileBytes, imageMime, imageDimensions);
        imagePerceptualScreening = await inspectImagePerceptualFingerprint(fileBytes, imageMime, {
          layoutMetrics: imageOcrScreening.layout_metrics,
          dimensions: imageDimensions,
          textPiiStatus: imageOcrScreening.text_pii?.status,
          // Face inference is deferred from the launch request path after failing
          // its isolated CPU proof. not_configured never counts as image clearance.
          skipFaceDetection: true,
        });
        imageOcrScreening.non_text_pii = imagePerceptualScreening.visual_pii;
      }
      // Privacy-first boundary: image bytes are not sent to OpenAI Moderations or
      // any external vision provider until a complete image-derived PII exclusion
      // strategy is available. OCR currently detects positives but cannot clear.
      imageStatus = imageBytesLength !== null && imageBytesLength > 3_600_000
        ? "skipped_size_limit"
        : imageOcrScreening.text_pii?.status === "blocked" || imagePerceptualScreening.visual_pii?.status === "blocked"
          ? "pii_detected_local"
          : "privacy_preflight_incomplete";
    }
  }

  // Load recent community mnemonics for zero-cost cross-contributor phrase-overlap triage.
  const candidateLookup = await admin.from("mnemonics")
    .select("id,author_id,title,hook,explanation,image_path,ai_moderation_categories")
    .in("status", ["published", "pending_review"])
    .order("created_at", { ascending: false })
    .limit(150);
  const similarityCandidates = !candidateLookup.error && Array.isArray(candidateLookup.data)
    ? candidateLookup.data
    : [];

  imagePerceptualSignals = findPerceptualDuplicateSignals({
    fingerprint: imagePerceptualScreening.fingerprint,
    imageSha256,
    authorId: user.id,
    postId: editingId,
    candidates: similarityCandidates,
    currentLayoutMetrics: imageOcrScreening.layout_metrics,
  });

  const copyrightScreening = await evaluateCopyrightScreening({
    postId: editingId,
    authorId: user.id,
    title,
    hook,
    explanation,
    tags,
    imagePath,
    imageSha256,
    imageDimensions,
    imageBytesLength,
    imageMime,
    imageMetadataSignals: imageMetadataScreening.signals,
    imageOcrSignals: [...(imageOcrScreening.copyright_signals || []), ...(imageOcrScreening.layout_signals || [])],
    imagePerceptualSignals,
    candidates: similarityCandidates,
    enableUnflaggedSampling: false,
  });

  let moderationStatus = "unavailable";
  let flagged = false;
  const categories: Record<string, boolean> = {};
  const scores: Record<string, number> = {};
  let resultsProcessed = 0;
  try {
    const response = await fetch(moderationEndpoint, {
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

  // DEC-031: automatic publication is limited to fully screened text-only posts.
  // Every image-bearing post stays pending until an authenticated human moderator
  // inspects the signed image preview and approves it through the audited workflow.
  const autoPublishEnabled = true;
  const imageSafeToPublish = imageStatus === "no_image" || imageStatus === "screened";
  const safetyClear = moderationStatus === "complete" && !flagged && imageSafeToPublish;
  const safetySignals = flagged
    ? Object.entries(categories).filter(([, active]) => Boolean(active)).map(([category]) => ({
        category: `safety_${category}`,
        priority: "human_review",
        explanation: `OpenAI Moderations returned a positive ${category} safety signal.`,
        evidence: `Moderation category: ${category}; score: ${Number(scores[category] || 0).toFixed(4)}`,
        uncertainty: "Automated safety triage only; a human moderator must assess context.",
      }))
    : [];
  if (flagged && safetySignals.length === 0) {
    safetySignals.push({
      category: "safety_unspecified",
      priority: "human_review",
      explanation: "OpenAI Moderations flagged the submission without a named category.",
      evidence: "Provider returned flagged=true without a true category field.",
      uncertainty: "Automated safety triage only; a human moderator must assess context.",
    });
  }
  const policyScreening = buildModerationEnvelope({
    contentFingerprint: copyrightScreening.content_fingerprint,
    modules: [
      {
        id: "safety",
        status: moderationStatus === "complete" ? "complete" : "failed",
        required: true,
        version: "omni-moderation-latest",
        signals: safetySignals,
      },
      {
        id: "image_safety",
        status: !imagePath ? "not_applicable" : "incomplete",
        required: Boolean(imagePath),
        version: "image-safety-privacy-gate-v1",
        failureReason: imagePath ? "Image was not sent to an external safety/vision provider because image-derived PII exclusion is not complete." : null,
      },
      {
        id: "image_ocr",
        status: !imagePath ? "not_applicable" : imageOcrScreening.extraction_status || "incomplete",
        required: false,
        version: IMAGE_OCR_RUNTIME_VERSION,
        summary: imagePath ? "Text is screened locally; raw OCR text is not retained. A human must still inspect the original image." : null,
      },
      {
        id: "image_text_pii",
        status: !imagePath ? "not_applicable" : imagePiiPolicyModuleStatus(imageOcrScreening.text_pii?.status) || "incomplete",
        required: Boolean(imagePath),
        version: imageOcrScreening.text_pii?.version || "image-ocr-text-pii-v1.1.0",
        signals: imageOcrScreening.text_pii?.signals || [],
        failureReason: imagePath ? imageOcrScreening.text_pii?.reason || "Image-derived PII screening is incomplete." : null,
      },
      {
        id: "image_nontext_pii",
        status: !imagePath ? "not_applicable" : imagePiiPolicyModuleStatus(imagePerceptualScreening.visual_pii?.status) || "incomplete",
        required: Boolean(imagePath),
        version: IMAGE_VISUAL_PII_VERSION,
        signals: imagePerceptualScreening.visual_pii?.signals || [],
        failureReason: imagePath ? imagePerceptualScreening.visual_pii?.reason || "Non-text PII screening is incomplete." : null,
      },
      {
        id: "image_layout",
        status: !imagePath ? "not_applicable" : imageOcrScreening.layout_status || "incomplete",
        required: false,
        version: "image-ocr-layout-v1.0.0",
        signals: imageOcrScreening.layout_signals || [],
        summary: imagePath ? "Page-like layout is assessed with local OCR; face detection is deferred and the image remains pending for human inspection." : null,
      },
      {
        id: "image_perceptual_duplicate",
        status: !imagePath ? "not_applicable" : imagePerceptualScreening.status || "incomplete",
        required: false,
        version: IMAGE_PERCEPTUAL_RUNTIME_VERSION,
        signals: imagePerceptualSignals,
        summary: imagePath ? "Local multi-crop perceptual fingerprints compare non-page-like images across contributors; similarity is advisory." : null,
      },
      {
        id: "copyright",
        status: "complete",
        required: true,
        version: SCREENING_VERSION,
        signals: copyrightScreening.signals,
        summary: copyrightScreening.summary,
      },
      {
        id: "image_geometry",
        status: !imagePath ? "not_applicable" : imageDimensions ? "complete" : "incomplete",
        required: Boolean(imagePath),
        version: "image-header-geometry-v1",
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
        status: imagePath ? "incomplete" : "not_applicable",
        required: false,
        version: IMAGE_OCR_RUNTIME_VERSION,
        signals: [...(imageOcrScreening.copyright_signals || []), ...(imageOcrScreening.layout_signals || []), ...imagePerceptualSignals],
        summary: imagePath ? "Local OCR and non-text checks are advisory only; external image-content inspection is disabled and human inspection is mandatory." : null,
      },
    ],
  });
  const autoPublish = autoPublishEnabled && shouldAutoPublishSubmission({ imagePath, safetyClear, policyScreening });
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
    copyright_risk_flagged: copyrightScreening.flagged,
    copyright_risk_reason: copyrightScreening.flagged ? copyrightScreening.summary : null,
    ai_moderation_categories: {
      status: moderationStatus,
      model: moderationStatus === "complete" ? "omni-moderation-latest" : null,
      screening_version: SCREENING_VERSION,
      categories,
      scores,
      results_processed: resultsProcessed,
      image_status: imageStatus,
      image_dimensions: imageDimensions,
      image_metadata_screening: imageMetadataScreening,
      image_ocr_screening: imageOcrScreening,
      image_perceptual_fingerprint: imagePerceptualScreening,
      image_visual_pii: imagePerceptualScreening.visual_pii,
      copyright_screening: copyrightScreening,
      policy_screening: policyScreening,
      computed_screening: computedScreening,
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
      .in("status", ["pending_review", "published"])
      .select("id,status")
      .single();
    if (update.error) {
      console.error("Submission update failed", update.error.message);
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

  const auditReason = moderationStatus !== "complete"
    ? "AI safety screening unavailable; held for human review"
    : flagged && copyrightScreening.flagged
      ? "AI safety and copyright triage signals; held for human review"
      : flagged
        ? "AI safety flag; held for human review"
        : copyrightScreening.flagged
          ? `Copyright triage signal (${copyrightScreening.review_priority} priority); held for human review`
          : !imageSafeToPublish
            ? `Image check incomplete (${imageStatus}); held for human review`
            : `AI safety and copyright triage clear; image status: ${imageStatus}`;

  await admin.from("moderation_actions").insert({
    mnemonic_id: saved.id,
    actor_id: null,
    action_type: autoPublish ? "mnemonic_ai_auto_published" : "mnemonic_ai_screened",
    reason: auditReason,
    after_state: {
      status,
      ai_moderation_flagged: flagged,
      copyright_risk_flagged: copyrightScreening.flagged,
      ai_moderation_categories: values.ai_moderation_categories,
    },
  });

  return json({
    id: saved.id,
    status: saved.status,
    aiModerationFlagged: flagged,
    copyrightRiskFlagged: copyrightScreening.flagged,
    aiModerationCategories: values.ai_moderation_categories,
    policyScreening,
    // DEC-025 / Plan §4.4: neutral, non-accusatory contributor review explanation.
    note: autoPublish
      ? "Published automatically after successful safety screening."
      : "This upload needs a quick review before it can be published.",
  }, 200, corsHeaders);
});
