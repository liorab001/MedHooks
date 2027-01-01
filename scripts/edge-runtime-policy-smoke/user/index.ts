import { SYNTHETIC_OCR_PII_IMAGE } from "../../../tests/fixtures/synthetic-ocr-pii-image.mjs";

const positiveBytes = Uint8Array.from(
  atob(SYNTHETIC_OCR_PII_IMAGE.base64),
  (character) => character.charCodeAt(0),
);

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const originalFetch = globalThis.fetch;
  let externalNetworkAttempts = 0;
  globalThis.fetch = (async () => {
    externalNetworkAttempts++;
    throw new Error("Network is disabled during the local image-policy smoke test.");
  }) as typeof fetch;

  try {
    // Dynamic imports keep package initialization inside the isolated Edge Runtime worker.
    const [
      engine,
      ocrRuntime,
      visualRuntime,
      copyright,
      computed,
    ] = await Promise.all([
      import("../../../supabase/functions/_shared/moderation-engine.mjs"),
      import("../../../supabase/functions/_shared/image-ocr-runtime.ts"),
      import("../../../supabase/functions/_shared/image-perceptual-runtime.ts"),
      import("../../../supabase/functions/_shared/copyright-screening.mjs"),
      import("../../../supabase/functions/_shared/computed-screening.mjs"),
    ]) as [any, any, any, any, any];

    const imageMime = copyright.detectImageMime(positiveBytes);
    const dimensions = copyright.readImageDimensions(positiveBytes, imageMime);
    const imageSha256 = await copyright.sha256Hex(positiveBytes);
    const metadata = copyright.inspectImageCopyrightMetadata(positiveBytes, imageMime);
    const ocr = await ocrRuntime.inspectImageOcr(positiveBytes, imageMime, dimensions);
    const perceptual = await visualRuntime.inspectImagePerceptualFingerprint(positiveBytes, imageMime, {
      layoutMetrics: ocr.layout_metrics,
      dimensions,
      textPiiStatus: ocr.text_pii?.status,
    });

    const duplicateSignals = copyright.findPerceptualDuplicateSignals({
      fingerprint: perceptual.fingerprint,
      imageSha256,
      authorId: "synthetic-edge-runtime-author",
      postId: "synthetic-edge-runtime-post",
      candidates: [],
      currentLayoutMetrics: ocr.layout_metrics,
    });
    const copyrightResult = await copyright.evaluateCopyrightScreening({
      postId: "synthetic-edge-runtime-post",
      authorId: "synthetic-edge-runtime-author",
      title: "Synthetic local image-policy test",
      hook: "Synthetic positive privacy fixture",
      explanation: "This fixture contains fake test identifiers only.",
      tags: [],
      imagePath: "synthetic/positive.png",
      imageSha256,
      imageDimensions: dimensions,
      imageBytesLength: positiveBytes.byteLength,
      imageMime,
      imageMetadataSignals: metadata.signals || [],
      imageOcrSignals: [
        ...(ocr.copyright_signals || []),
        ...(ocr.layout_signals || []),
      ],
      imagePerceptualSignals: duplicateSignals,
      candidates: [],
      enableUnflaggedSampling: false,
    });
    const computedResult = computed.buildComputedScreening({
      title: "Synthetic local image-policy test",
      hook: "Synthetic positive privacy fixture",
      explanation: "This fixture contains fake test identifiers only.",
      tags: [],
    });

    // This is the same module contract used by submit-mnemonic and mnemonic-patrol.
    const policy = engine.buildModerationEnvelope({
      contentFingerprint: copyrightResult.content_fingerprint,
      modules: [
        { id: "safety", status: "complete", required: true, version: "synthetic-safety-v1", signals: [] },
        {
          id: "image_safety",
          status: "incomplete",
          required: true,
          version: "image-safety-privacy-gate-v1",
          failureReason: "External image safety/vision is withheld in the local-first MVP.",
        },
        {
          id: "image_ocr",
          status: ocr.extraction_status || "incomplete",
          required: false,
          version: ocrRuntime.IMAGE_OCR_RUNTIME_VERSION,
          summary: "Local OCR; raw recognized text is not retained.",
        },
        {
          id: "image_text_pii",
          status: engine.imagePiiPolicyModuleStatus(ocr.text_pii?.status) || "incomplete",
          required: true,
          version: ocr.text_pii?.version || "image-ocr-text-pii-unavailable",
          signals: ocr.text_pii?.signals || [],
          failureReason: ocr.text_pii?.reason || null,
        },
        {
          id: "image_nontext_pii",
          status: engine.imagePiiPolicyModuleStatus(perceptual.visual_pii?.status) || "incomplete",
          required: true,
          version: visualRuntime.IMAGE_VISUAL_PII_VERSION,
          signals: perceptual.visual_pii?.signals || [],
          failureReason: perceptual.visual_pii?.reason || null,
        },
        {
          id: "image_layout",
          status: ocr.layout_status || "incomplete",
          required: false,
          version: "image-ocr-layout-v1.0.0",
          signals: ocr.layout_signals || [],
        },
        {
          id: "image_perceptual_duplicate",
          status: perceptual.status || "incomplete",
          required: false,
          version: visualRuntime.IMAGE_PERCEPTUAL_RUNTIME_VERSION,
          signals: duplicateSignals,
        },
        {
          id: "copyright",
          status: "complete",
          required: true,
          version: copyright.SCREENING_VERSION,
          signals: copyrightResult.signals || [],
        },
        {
          id: "image_geometry",
          status: dimensions ? "complete" : "incomplete",
          required: true,
          version: "image-header-geometry-v1",
        },
        {
          id: "privacy_pii",
          status: "complete",
          required: false,
          version: computedResult.version,
          signals: computedResult.privacy_pii.signals,
        },
        {
          id: "spam_abuse",
          status: "complete",
          required: false,
          version: computedResult.version,
          signals: computedResult.spam_abuse.signals,
        },
        {
          id: "image_content",
          status: "incomplete",
          required: false,
          version: ocrRuntime.IMAGE_OCR_RUNTIME_VERSION,
          signals: [
            ...(ocr.copyright_signals || []),
            ...(ocr.layout_signals || []),
            ...duplicateSignals,
          ],
          failureReason: "Semantic image vision is intentionally not part of this local-first baseline.",
        },
      ],
    });

    // Unsupported formats must abstain locally; they must never become "clear".
    const unsupportedBytes = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
    const unsupportedOcr = await ocrRuntime.inspectImageOcr(
      unsupportedBytes,
      "image/gif",
      { width: 1, height: 1 },
    );
    const unsupportedVisual = await visualRuntime.inspectImagePerceptualFingerprint(
      unsupportedBytes,
      "image/gif",
      {
        dimensions: { width: 1, height: 1 },
        layoutMetrics: null,
        textPiiStatus: "incomplete",
      },
    );

    const textOnlyPolicy = engine.buildModerationEnvelope({
      modules: [
        { id: "safety", status: "complete", required: true, version: "synthetic-safety-v1", signals: [] },
        { id: "copyright", status: "complete", required: true, version: copyright.SCREENING_VERSION, signals: [] },
      ],
    });
    const positiveSerialized = JSON.stringify({ ocr, perceptual, metadata, copyrightResult, policy });
    const checks = {
      supported_png_signature_detected: imageMime === "image/png",
      image_dimensions_validated: dimensions?.width === SYNTHETIC_OCR_PII_IMAGE.width &&
        dimensions?.height === SYNTHETIC_OCR_PII_IMAGE.height,
      local_ocr_completed: ocr.extraction_status === "complete",
      synthetic_text_pii_positive_detected: ocr.text_pii?.status === "blocked",
      positive_pii_maps_to_completed_policy_module: policy.modules.image_text_pii.status === "complete",
      positive_pii_signal_preserved_for_human_review:
        policy.modules.image_text_pii.signals.length > 0 &&
        policy.signals.some((signal: { module_id?: string }) => signal.module_id === "image_text_pii"),
      positive_pii_blocks_publication: policy.publication_blocked_by_signals === true,
      image_bearing_submission_never_auto_publishes: engine.shouldAutoPublishSubmission({
        imagePath: "synthetic/positive.png",
        safetyClear: true,
        policyScreening: policy,
      }) === false,
      all_five_local_image_modules_in_shared_registry: [
        "image_ocr",
        "image_text_pii",
        "image_nontext_pii",
        "image_layout",
        "image_perceptual_duplicate",
      ].every((id) => engine.MODERATION_POLICY_IDS.includes(id)),
      unsupported_ocr_abstains: unsupportedOcr.extraction_status === "incomplete",
      unsupported_visual_scan_abstains: unsupportedVisual.status === "incomplete",
      no_raw_ocr_or_synthetic_identifier_retained:
        ocr.raw_text_retained === false &&
        perceptual.raw_pixels_retained === false &&
        !/TEST123456|1985-04-12/.test(positiveSerialized),
      no_outbound_network_attempts: externalNetworkAttempts === 0,
      external_image_vision_remains_disabled:
        ocr.external_vision_allowed === false &&
        perceptual.visual_pii?.external_vision_allowed === false,
      text_only_auto_publish_path_unchanged: engine.shouldAutoPublishSubmission({
        imagePath: null,
        safetyClear: true,
        policyScreening: textOnlyPolicy,
      }) === true,
    };
    const ok = Object.values(checks).every(Boolean);

    return Response.json({
      ok,
      checks,
      safe_summary: {
        image_mime: imageMime,
        dimensions_verified: Boolean(dimensions),
        ocr_status: ocr.extraction_status,
        text_pii_status: ocr.text_pii?.status || "incomplete",
        policy_text_pii_status: policy.modules.image_text_pii.status,
        nontext_pii_status: perceptual.visual_pii?.status || "incomplete",
        policy_nontext_pii_status: policy.modules.image_nontext_pii.status,
        image_layout_status: policy.modules.image_layout.status,
        perceptual_status: policy.modules.image_perceptual_duplicate.status,
        copyright_signal_count: copyrightResult.signals?.length || 0,
        policy_overall_status: policy.overall_status,
        review_required: policy.review_required,
        publication_blocked_by_signals: policy.publication_blocked_by_signals,
        unsupported_ocr_status: unsupportedOcr.extraction_status,
        unsupported_visual_status: unsupportedVisual.status,
        external_network_attempts: externalNetworkAttempts,
        external_vision_allowed: ocr.external_vision_allowed,
      },
    });
  } catch {
    return Response.json({
      ok: false,
      error: "Synthetic local image-policy pipeline did not complete.",
      external_network_attempts: externalNetworkAttempts,
    }, { status: 500 });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
