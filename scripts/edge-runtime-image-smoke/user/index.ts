import { Image } from "jsr:@matmen/imagescript@4.6.0";
// Heavy image runtimes are loaded only by the specific synthetic route that needs
// them. This keeps OCR-only probes isolated from face, QR and barcode modules.
async function inspectImagePerceptualFingerprint(bytes: Uint8Array, mime: string, options: any) {
  const { inspectImagePerceptualFingerprint: inspect } = await import(
    "../../../supabase/functions/_shared/image-perceptual-runtime.ts"
  );
  return await inspect(bytes, mime, options);
}
import { SYNTHETIC_OCR_PII_IMAGE } from "../../../tests/fixtures/synthetic-ocr-pii-image.mjs";
// Preload the small OCR module graph before per-request network guards are installed.
import { runTesseractPiiProbe } from "../tesseract-poc.ts";

const piiImageBytes = Uint8Array.from(
  atob(SYNTHETIC_OCR_PII_IMAGE.base64),
  (char) => char.charCodeAt(0),
);

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const pathname = new URL(request.url).pathname;
  if (pathname === "/image-runtime-tesseract-only-smoke") {
    const originalFetch = globalThis.fetch;
    let networkAttempts = 0;
    globalThis.fetch = (async () => {
      networkAttempts++;
      throw new Error("Outbound network is disabled during the local Tesseract OCR proof.");
    }) as typeof fetch;
    try {
      const result = await runTesseractPiiProbe();
      return Response.json({
        ...result,
        ok: result.ok && networkAttempts === 0,
        network_attempts: networkAttempts,
      }, { status: result.ok && networkAttempts === 0 ? 200 : 500 });
    } catch {
      return Response.json({
        ok: false,
        reason: "Local Tesseract OCR diagnostic did not complete.",
        network_attempts: networkAttempts,
        raw_text_retained: false,
        external_vision_allowed: false,
      }, { status: 500 });
    } finally {
      globalThis.fetch = originalFetch;
    }
  }

  if (new URL(request.url).pathname === "/image-runtime-ocr-only-smoke") {
    // Isolate OCR package/WASM initialization from ImageScript, ZXing, QR and face
    // detection. Only this worker's synthetic PII fixture is processed.
    const originalFetch = globalThis.fetch;
    const attemptedFetchTargets: string[] = [];
    globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
      const input = args[0];
      const rawUrl = input instanceof Request ? input.url : String(input);
      try {
        const parsed = new URL(rawUrl, "https://medhooks.invalid");
        const leaf = parsed.pathname.split("/").filter(Boolean).pop() || "/";
        attemptedFetchTargets.push(`${parsed.protocol}//${parsed.host}/${leaf}`);
      } catch {
        attemptedFetchTargets.push("unparseable-request");
      }
      throw new Error("Outbound network is disabled during OCR-only runtime diagnostics.");
    }) as typeof fetch;

    let moduleImportMs: number | null = null;
    let extractionWallMs: number | null = null;
    let moduleImportNetworkAttempts = 0;
    let extractionNetworkAttempts = 0;
    let extractionStatus = "not_run";
    let textPiiStatus = "incomplete";
    let rawTextRetained = true;

    try {
      const importStarted = performance.now();
      const { inspectImageOcr } = await import("../../../supabase/functions/_shared/image-ocr-runtime.ts");
      moduleImportMs = Math.round(performance.now() - importStarted);
      moduleImportNetworkAttempts = attemptedFetchTargets.length;

      const extractionStarted = performance.now();
      const ocr = await inspectImageOcr(
        piiImageBytes,
        SYNTHETIC_OCR_PII_IMAGE.mime,
        { width: SYNTHETIC_OCR_PII_IMAGE.width, height: SYNTHETIC_OCR_PII_IMAGE.height },
      );
      extractionWallMs = Math.round(performance.now() - extractionStarted);
      extractionNetworkAttempts = attemptedFetchTargets.length - moduleImportNetworkAttempts;
      extractionStatus = ocr.extraction_status;
      textPiiStatus = ocr.text_pii?.status ?? "incomplete";
      rawTextRetained = ocr.raw_text_retained !== false;

      const ok = moduleImportNetworkAttempts === 0 &&
        extractionNetworkAttempts === 0 &&
        extractionStatus === "complete" &&
        textPiiStatus === "blocked" &&
        rawTextRetained === false &&
        ocr.external_vision_allowed === false;

      return Response.json({
        ok,
        module_import_ms: moduleImportMs,
        extraction_wall_ms: extractionWallMs,
        module_import_network_attempts: moduleImportNetworkAttempts,
        extraction_network_attempts: extractionNetworkAttempts,
        network_attempts: attemptedFetchTargets.length,
        network_attempt_targets: attemptedFetchTargets,
        extraction_status: extractionStatus,
        text_pii_status: textPiiStatus,
        raw_text_retained: rawTextRetained,
        external_vision_allowed: ocr.external_vision_allowed === true,
      });
    } catch {
      if (moduleImportMs === null) {
        moduleImportNetworkAttempts = attemptedFetchTargets.length;
      } else {
        extractionNetworkAttempts = attemptedFetchTargets.length - moduleImportNetworkAttempts;
      }
      return Response.json({
        ok: false,
        reason: "OCR-only diagnostic did not complete.",
        module_import_ms: moduleImportMs,
        extraction_wall_ms: extractionWallMs,
        module_import_network_attempts: moduleImportNetworkAttempts,
        extraction_network_attempts: extractionNetworkAttempts,
        network_attempts: attemptedFetchTargets.length,
        network_attempt_targets: attemptedFetchTargets,
        extraction_status: extractionStatus,
        text_pii_status: textPiiStatus,
        raw_text_retained: rawTextRetained,
        external_vision_allowed: false,
      });
    } finally {
      globalThis.fetch = originalFetch;
    }
  }

  if (new URL(request.url).pathname === "/image-runtime-face-smoke") {
    const originalFetch = globalThis.fetch;
    let networkAttempts = 0;
    globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
      networkAttempts++;
      throw new Error("Outbound network is disabled during the offline face-model proof.");
    }) as typeof fetch;
    const requestStarted = performance.now();
    try {
      const importStarted = performance.now();
      const { BLAZEFACE_PORTRAIT_FIXTURE_BASE64 } = await import("../fixtures/portrait-base64.mjs");
      const { verifyOfflineFaceDetector, verifyKnownPortraitFixture } = await import("../../../supabase/functions/_shared/image-blazeface-runtime.ts");
      const moduleImportElapsedMs = Math.round(performance.now() - importStarted);
      const ready = await verifyOfflineFaceDetector();
      const portraitBinary = atob(BLAZEFACE_PORTRAIT_FIXTURE_BASE64.replace(/\s/g, ""));
      const portraitBytes = new Uint8Array(portraitBinary.length);
      for (let i = 0; i < portraitBinary.length; i++) portraitBytes[i] = portraitBinary.charCodeAt(i);
      const portrait = await Image.decode(portraitBytes);
      const positive = await verifyKnownPortraitFixture(
        new Uint8Array(portrait.bitmap), portrait.width, portrait.height,
      );
      const memoryReader = (Deno as unknown as {
        memoryUsage?: () => { rss: number; heapUsed: number; external: number; arrayBuffers: number };
      }).memoryUsage;
      const memory = memoryReader?.();
      return Response.json({
        ok: ready.status === "ready" && ready.backend === "cpu" &&
          ready.network_model_fetches === 0 && networkAttempts === 0 &&
          positive.status === "detected" && positive.expected_fixture_match === true &&
          positive.raw_face_data_retained === false,
        ready,
        positive_status: positive.status,
        positive_fixture_match: positive.expected_fixture_match,
        positive_raw_face_data_retained: positive.raw_face_data_retained,
        network_attempts: networkAttempts,
        timings_ms: {
          module_import: moduleImportElapsedMs,
          model_initialization: ready.elapsed_ms,
          positive_inference: positive.elapsed_ms,
          request_total: Math.round(performance.now() - requestStarted),
        },
        resource_limits: {
          cpu_soft_limit_ms: 1500,
          cpu_hard_limit_ms: 2000,
          memory_limit_mb: 256,
        },
        memory_snapshot: memory ? {
          rss_bytes: memory.rss,
          heap_used_bytes: memory.heapUsed,
          external_bytes: memory.external,
          array_buffers_bytes: memory.arrayBuffers,
        } : null,
        external_vision_allowed: false,
      }, { status: ready.status === "ready" && positive.status === "detected" &&
        positive.expected_fixture_match === true && networkAttempts === 0 ? 200 : 500 });
    } finally {
      globalThis.fetch = originalFetch;
    }
  }

  if (new URL(request.url).pathname === "/image-runtime-face-astronaut-smoke") {
    const originalFetch = globalThis.fetch;
    let networkAttempts = 0;
    globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
      networkAttempts++;
      throw new Error("Outbound network is disabled during the offline face-model proof.");
    }) as typeof fetch;
    try {
      const { BLAZEFACE_ASTRONAUT_FIXTURE_BASE64 } = await import("../fixtures/astronaut-base64.mjs");
      const { inspectImageFacePresence } = await import("../../../supabase/functions/_shared/image-blazeface-runtime.ts");
      const binary = atob(BLAZEFACE_ASTRONAUT_FIXTURE_BASE64.replace(/\s/g, ""));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const astronaut = await Image.decode(bytes);
      const positive = await inspectImageFacePresence(
        new Uint8Array(astronaut.bitmap), astronaut.width, astronaut.height,
      );
      return Response.json({
        ok: positive.status === "detected" && positive.raw_face_data_retained === false && networkAttempts === 0,
        positive_status: positive.status,
        raw_face_data_retained: positive.raw_face_data_retained,
        elapsed_ms: positive.elapsed_ms,
        network_attempts: networkAttempts,
        external_vision_allowed: false,
      }, { status: positive.status === "detected" && networkAttempts === 0 ? 200 : 500 });
    } finally {
      globalThis.fetch = originalFetch;
    }
  }

  if (new URL(request.url).pathname === "/image-runtime-face-negative-smoke") {
    const originalFetch = globalThis.fetch;
    let networkAttempts = 0;
    globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
      networkAttempts++;
      throw new Error("Outbound network is disabled during the offline face-model proof.");
    }) as typeof fetch;
    try {
      const { inspectImageFacePresence } = await import("../../../supabase/functions/_shared/image-blazeface-runtime.ts");
      // Exercise the exact 1024×1024 square boundary used by the production downscale.
      const neutral = new Image(1024, 1024);
      neutral.fill(0xffffffff);
      const negative = await inspectImageFacePresence(
        new Uint8Array(neutral.bitmap), neutral.width, neutral.height,
      );
      return Response.json({
        ok: negative.status === "no_match_unverified" &&
          negative.raw_face_data_retained === false && networkAttempts === 0,
        negative_status: negative.status,
        negative_raw_face_data_retained: negative.raw_face_data_retained,
        network_attempts: networkAttempts,
        external_vision_allowed: false,
      }, { status: negative.status === "no_match_unverified" &&
        negative.raw_face_data_retained === false && networkAttempts === 0 ? 200 : 500 });
    } finally {
      globalThis.fetch = originalFetch;
    }
  }

  if (new URL(request.url).pathname === "/image-runtime-combined-face-smoke") {
    const originalFetch = globalThis.fetch;
    let networkAttempts = 0;
    globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
      networkAttempts++;
      throw new Error("Outbound network is disabled during combined local image evaluation.");
    }) as typeof fetch;
    try {
      const url = new URL(request.url);
      const sourceId = url.searchParams.get("source");
      if (!["portrait", "astronaut"].includes(sourceId || "")) {
        return Response.json({ ok: false, reason: "Unsupported combined-pipeline fixture." }, { status: 400 });
      }
      let encoded: string;
      if (sourceId === "portrait") {
        const fixtureModule = await import("../fixtures/portrait-base64.mjs");
        encoded = fixtureModule.BLAZEFACE_PORTRAIT_FIXTURE_BASE64;
      } else {
        const fixtureModule = await import("../fixtures/astronaut-base64.mjs");
        encoded = fixtureModule.BLAZEFACE_ASTRONAUT_FIXTURE_BASE64;
      }
      const binary = atob(encoded.replace(/\s/g, ""));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const dimensions = sourceId === "astronaut"
        ? { width: 512, height: 512 }
        : { width: 820, height: 1024 };
      const mime = sourceId === "astronaut" ? "image/png" : "image/jpeg";
      const started = performance.now();
      const ocrStarted = performance.now();
      const { inspectImageOcr } = await import("../../../supabase/functions/_shared/image-ocr-runtime.ts");
      const ocr = await inspectImageOcr(bytes, mime, dimensions);
      const ocrWallMs = Math.round(performance.now() - ocrStarted);
      const visualStarted = performance.now();
      const visual = await inspectImagePerceptualFingerprint(bytes, mime, {
        dimensions,
        layoutMetrics: ocr.layout_metrics,
        textPiiStatus: ocr.text_pii?.status ?? "incomplete",
        skipFaceDetection: true,
      });
      const visualWallMs = Math.round(performance.now() - visualStarted);
      const memoryReader = (Deno as unknown as {
        memoryUsage?: () => { rss: number; heapUsed: number; external: number; arrayBuffers: number };
      }).memoryUsage;
      const memory = memoryReader?.();
      const safe = ocr.raw_text_retained === false &&
        visual.raw_pixels_retained === false &&
        visual.visual_pii?.raw_payload_retained === false &&
        visual.visual_pii?.raw_face_data_retained === false &&
        ocr.external_vision_allowed === false &&
        visual.visual_pii?.external_vision_allowed === false &&
        networkAttempts === 0;
      const faceStatus = visual.visual_pii?.detectors?.face_detection ?? "incomplete";
      const completed = faceStatus === "not_configured";
      return Response.json({
        ok: safe && completed,
        source: sourceId,
        dimensions,
        ocr_extraction_status: ocr.extraction_status,
        text_pii_status: ocr.text_pii?.status ?? "incomplete",
        face_status: faceStatus,
        face_detector_deferred: faceStatus === "not_configured",
        face_detection_clearance: false,
        human_review_required: true,
        barcode_status: visual.visual_pii?.detectors?.barcode_detection ?? "incomplete",
        qr_status: visual.visual_pii?.detectors?.qr_code ?? "incomplete",
        ocr_wall_ms: ocrWallMs,
        visual_wall_ms: visualWallMs,
        total_wall_ms: Math.round(performance.now() - started),
        memory_snapshot: memory ? {
          rss_bytes: memory.rss,
          heap_used_bytes: memory.heapUsed,
          external_bytes: memory.external,
          array_buffers_bytes: memory.arrayBuffers,
        } : null,
        network_attempts: networkAttempts,
        raw_text_retained: ocr.raw_text_retained,
        raw_pixels_retained: visual.raw_pixels_retained,
        raw_payload_retained: visual.visual_pii?.raw_payload_retained ?? null,
        raw_face_data_retained: visual.visual_pii?.raw_face_data_retained ?? null,
        external_vision_allowed: false,
        resource_limits: { cpu_soft_limit_ms: 1500, cpu_hard_limit_ms: 2000, memory_limit_mb: 256 },
      }, { status: safe && completed ? 200 : 500 });
    } finally {
      globalThis.fetch = originalFetch;
    }
  }

  if (new URL(request.url).pathname === "/image-runtime-face-variant") {
    const originalFetch = globalThis.fetch;
    let networkAttempts = 0;
    globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
      networkAttempts++;
      throw new Error("Outbound network is disabled during offline face evaluation.");
    }) as typeof fetch;
    try {
      const url = new URL(request.url);
      const sourceId = url.searchParams.get("source");
      const variant = url.searchParams.get("variant");
      if (!["portrait", "astronaut"].includes(sourceId || "") ||
          !["rotate-15", "rotate-45", "rotate-90", "small-50", "small-25", "occlude-central"].includes(variant || "")) {
        return Response.json({ ok: false, reason: "Unsupported face fixture or transformation." }, { status: 400 });
      }
      let encoded: string;
      if (sourceId === "portrait") {
        const fixtureModule = await import("../fixtures/portrait-base64.mjs");
        encoded = fixtureModule.BLAZEFACE_PORTRAIT_FIXTURE_BASE64;
      } else {
        const fixtureModule = await import("../fixtures/astronaut-base64.mjs");
        encoded = fixtureModule.BLAZEFACE_ASTRONAUT_FIXTURE_BASE64;
      }
      const binary = atob(encoded.replace(/\s/g, ""));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const original = await Image.decode(bytes);
      let candidate = original.clone();

      if (variant === "rotate-15") candidate.rotate(15);
      else if (variant === "rotate-45") candidate.rotate(45);
      else if (variant === "rotate-90") candidate.rotate(90);
      else if (variant === "small-50" || variant === "small-25") {
        candidate.scale(variant === "small-50" ? 0.5 : 0.25);
        const canvas = new Image(1024, 1024);
        canvas.fill(0xd8d8d8ff);
        canvas.composite(candidate, {
          x: Math.floor((canvas.width - candidate.width) / 2),
          y: Math.floor((canvas.height - candidate.height) / 2),
        });
        candidate = canvas;
      } else if (variant === "occlude-central") {
        // A deterministic central horizontal occluder. This is a stress
        // transform, not a claim that every real-world occlusion is similar.
        const cover = new Image(Math.max(1, Math.floor(candidate.width * 0.42)),
          Math.max(1, Math.floor(candidate.height * 0.16)));
        cover.fill(0x333333ff);
        candidate.composite(cover, {
          x: Math.floor((candidate.width - cover.width) / 2),
          y: Math.floor(candidate.height * 0.36),
        });
      }

      if (candidate.width * candidate.height > 1024 * 1024) {
        candidate.resize({ width: 1024, height: 1024, fit: "contain" });
      }
      const { inspectImageFacePresence } = await import("../../../supabase/functions/_shared/image-blazeface-runtime.ts");
      const result = await inspectImageFacePresence(
        new Uint8Array(candidate.bitmap), candidate.width, candidate.height,
      );
      return Response.json({
        ok: result.status !== "incomplete" && networkAttempts === 0 &&
          result.raw_face_data_retained === false,
        source: sourceId,
        variant,
        status: result.status,
        elapsed_ms: result.elapsed_ms,
        dimensions: { width: candidate.width, height: candidate.height },
        raw_face_data_retained: result.raw_face_data_retained,
        network_attempts: networkAttempts,
        external_vision_allowed: false,
        derived_from_existing_fixture: true,
      }, { status: result.status !== "incomplete" && networkAttempts === 0 ? 200 : 500 });
    } finally {
      globalThis.fetch = originalFetch;
    }
  }

  if (new URL(request.url).pathname === "/image-runtime-barcode-matrix") {
    const formatName = new URL(request.url).searchParams.get("format") || "";
    const allowedFormats = [
      "UPC_A", "UPC_E", "EAN_8", "EAN_13", "CODE_39", "CODE_93",
      "CODE_128", "CODABAR", "ITF", "DATA_MATRIX", "AZTEC", "PDF_417",
    ];
    if (!allowedFormats.includes(formatName)) {
      return Response.json({ ok: false, reason: "Unsupported barcode matrix format." }, { status: 400 });
    }
    const originalFetch = globalThis.fetch;
    let networkAttempts = 0;
    globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
      networkAttempts++;
      throw new Error("Outbound network is disabled during local barcode evaluation.");
    }) as typeof fetch;
    try {
      const fixtureModule = await import("../fixtures/barcode-matrix-png.mjs");
      const barcodePngBase64 = (fixtureModule.BARCODE_MATRIX_PNG_BASE64 as unknown as Record<string, string>)[formatName];
      if (!barcodePngBase64) {
        return Response.json({ ok: false, reason: "Synthetic barcode fixture was not generated." }, { status: 503 });
      }
      const binary = atob(barcodePngBase64);
      const encodedImage = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) encodedImage[i] = binary.charCodeAt(i);
      if (encodedImage.length < 24 || encodedImage[0] !== 0x89 ||
          encodedImage[1] !== 0x50 || encodedImage[2] !== 0x4e || encodedImage[3] !== 0x47) {
        return Response.json({ ok: false, reason: "Generated barcode fixture is not a valid PNG." }, { status: 500 });
      }
      const width = (encodedImage[16] << 24) | (encodedImage[17] << 16) | (encodedImage[18] << 8) | encodedImage[19];
      const height = (encodedImage[20] << 24) | (encodedImage[21] << 16) | (encodedImage[22] << 8) | encodedImage[23];
      const result = await inspectImagePerceptualFingerprint(encodedImage, "image/png", {
        dimensions: { width, height },
        layoutMetrics: { page_like_candidate: false },
        textPiiStatus: "complete",
        skipFaceDetection: true,
      });
      const detected = result.visual_pii?.signals?.some(
        (signal: { category?: string }) => signal.category === "barcode_present",
      ) === true;
      const payloadNotRetained = result.visual_pii?.raw_payload_retained === false;
      const externalVisionDisabled = result.visual_pii?.external_vision_allowed === false;
      const ok = detected && result.visual_pii?.status === "blocked" &&
        payloadNotRetained && externalVisionDisabled && networkAttempts === 0;
      return Response.json({
        ok,
        format: formatName,
        status: result.visual_pii?.detectors?.barcode_detection ?? "incomplete",
        signal_present: detected,
        payload_absent: payloadNotRetained,
        raw_payload_retained: result.visual_pii?.raw_payload_retained ?? null,
        network_attempts: networkAttempts,
        external_vision_disabled: externalVisionDisabled,
        dimensions: { width, height },
      }, { status: ok ? 200 : 500 });
    } finally {
      globalThis.fetch = originalFetch;
    }
  }

  if (new URL(request.url).pathname === "/image-runtime-timeout") {
    // Deliberately exceed the worker CPU budget. The main adapter must catch
    // the isolated-worker termination and return only a fail-closed status.
    const started = performance.now();
    while (performance.now() - started < 2_500) {
      // Intentional CPU burn, isolated to this CI-only synthetic worker route.
    }
    return Response.json({
      ok: false,
      timeout_blocked: false,
      reason: "Worker unexpectedly completed beyond the configured CPU budget.",
      external_vision_allowed: false,
    }, { status: 500 });
  }

  if (new URL(request.url).pathname === "/image-runtime-stress") {
    const body = await request.json().catch(() => ({}));
    const width = Number(body.width);
    const height = Number(body.height);
    const mime = String(body.mime || "");
    const base64 = typeof body.base64 === "string" ? body.base64 : "";
    if (!Number.isInteger(width) || !Number.isInteger(height) ||
        width < 1 || height < 1 || width * height > 6_000_000 ||
        !["image/png", "image/jpeg", "image/webp"].includes(mime) ||
        !base64 || base64.length > 4_800_000) {
      return Response.json({ ok: false, reason: "Invalid bounded stress fixture." }, { status: 400 });
    }
    const imageBytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const kind = body.kind === "ocr" ? "ocr" : "visual";
    const started = performance.now();
    let ocrElapsedMs = 0;
    let fingerprintElapsedMs = 0;
    let stressOcr: any = null;
    let stressFingerprint: Awaited<ReturnType<typeof inspectImagePerceptualFingerprint>> | null = null;
    let expectedResult = false;

    // Keep OCR and visual work in separate requests so the 2s CPU budget is
    // attributable to one operation instead of an opaque combined workload.
    if (kind === "ocr") {
      const { inspectImageOcr } = await import("../../../supabase/functions/_shared/image-ocr-runtime.ts");
      stressOcr = await inspectImageOcr(imageBytes, mime, { width, height });
      ocrElapsedMs = Math.round(performance.now() - started);
      expectedResult = stressOcr.extraction_status === "complete" &&
        stressOcr.text_pii?.status === "blocked" &&
        stressOcr.raw_text_retained === false &&
        stressOcr.external_vision_allowed === false;
    } else {
      stressFingerprint = await inspectImagePerceptualFingerprint(imageBytes, mime, {
        dimensions: { width, height },
        layoutMetrics: null,
        textPiiStatus: "incomplete",
      skipFaceDetection: true,
      });
      fingerprintElapsedMs = Math.round(performance.now() - started);
      expectedResult = stressFingerprint.status === "complete" &&
        Array.isArray(stressFingerprint.fingerprint?.hashes) &&
        stressFingerprint.raw_pixels_retained === false &&
        stressFingerprint.visual_pii?.raw_payload_retained === false &&
        stressFingerprint.visual_pii?.external_vision_allowed === false;
    }

    const totalElapsedMs = Math.round(performance.now() - started);
    const memoryReader = (Deno as unknown as {
      memoryUsage?: () => { rss: number; heapUsed: number; external: number; arrayBuffers: number };
    }).memoryUsage;
    let memory: { rss: number; heapUsed: number; external: number; arrayBuffers: number } | null = null;
    try {
      memory = typeof memoryReader === "function" ? memoryReader() : null;
    } catch {
      memory = null;
    }
    const ok = expectedResult && totalElapsedMs <= 1500;
    return Response.json({
      ok,
      kind,
      image_width: width,
      image_height: height,
      image_pixels: width * height,
      image_bytes: imageBytes.length,
      ocr_status: stressOcr?.extraction_status ?? "not_run",
      text_pii_status: stressOcr?.text_pii?.status ?? "not_run",
      ocr_text_characters: stressOcr?.text_characters ?? 0,
      ocr_reason: stressOcr?.reason ?? null,
      fingerprint_status: stressFingerprint?.status ?? "not_run",
      fingerprint_regions: stressFingerprint?.fingerprint?.hashes?.length ?? 0,
      visual_pii_status: stressFingerprint?.visual_pii?.status ?? "not_run",
      ocr_elapsed_ms: ocrElapsedMs,
      fingerprint_elapsed_ms: fingerprintElapsedMs,
      total_elapsed_ms: totalElapsedMs,
      memory_rss_bytes: memory?.rss ?? null,
      memory_heap_used_bytes: memory?.heapUsed ?? null,
      memory_external_bytes: memory?.external ?? null,
      memory_array_buffers_bytes: memory?.arrayBuffers ?? null,
      external_vision_allowed: false,
      raw_text_retained: stressOcr?.raw_text_retained ?? false,
      raw_pixels_retained: stressFingerprint?.raw_pixels_retained ?? false,
      raw_qr_payload_retained: stressFingerprint?.visual_pii?.raw_payload_retained ?? false,
    }, { status: ok ? 200 : 500 });
  }

  const { inspectImageOcr } = await import("../../../supabase/functions/_shared/image-ocr-runtime.ts");
  const ocr = await inspectImageOcr(piiImageBytes, SYNTHETIC_OCR_PII_IMAGE.mime, {
    width: SYNTHETIC_OCR_PII_IMAGE.width,
    height: SYNTHETIC_OCR_PII_IMAGE.height,
  });
  const fingerprintSkippedForPii = await inspectImagePerceptualFingerprint(
    piiImageBytes,
    SYNTHETIC_OCR_PII_IMAGE.mime,
    {
      dimensions: {
        width: SYNTHETIC_OCR_PII_IMAGE.width,
        height: SYNTHETIC_OCR_PII_IMAGE.height,
      },
      layoutMetrics: { page_like_candidate: false },
      textPiiStatus: ocr.text_pii?.status ?? null,
      skipFaceDetection: true,
    },
  );

  // Exercise ImageScript's real local decoder on a generated, non-sensitive image.
  const neutralImage = new Image(160, 120);
  neutralImage.fill(0xffffffff);
  for (let y = 18; y < 102; y += 14) {
    for (let x = 16; x < 144; x++) {
      neutralImage.setPixelAt(x, y, 0x111827ff);
      neutralImage.setPixelAt(x, y + 1, 0x111827ff);
    }
  }
  const neutralPng = await neutralImage.encodePNG();
  const neutralFingerprint = await inspectImagePerceptualFingerprint(
    neutralPng,
    "image/png",
    {
      dimensions: { width: 160, height: 120 },
      layoutMetrics: { page_like_candidate: false },
      textPiiStatus: "complete",
      skipFaceDetection: true,
    },
  );

  const qrcodeModule = await import("npm:qrcode-generator@2.0.4");
  const qrcode = ((qrcodeModule as any).default || qrcodeModule) as (typeNumber: number, errorCorrectionLevel: string) => any;
  const qr = qrcode(0, "M");
  qr.addData("DEMO-CODE-12345");
  qr.make();
  const qrScale = 8;
  const qrMargin = 4;
  const qrSize = (qr.getModuleCount() + qrMargin * 2) * qrScale;
  const qrImage = new Image(qrSize, qrSize);
  qrImage.fill(0xffffffff);
  for (let row = 0; row < qr.getModuleCount(); row++) {
    for (let col = 0; col < qr.getModuleCount(); col++) {
      if (!qr.isDark(row, col)) continue;
      for (let y = 0; y < qrScale; y++) {
        for (let x = 0; x < qrScale; x++) {
          qrImage.setPixelAt((col + qrMargin) * qrScale + x, (row + qrMargin) * qrScale + y, 0x000000ff);
        }
      }
    }
  }
  const qrBytes = await qrImage.encodePNG();
  const qrScan = await inspectImagePerceptualFingerprint(qrBytes, "image/png", {
    dimensions: { width: qrSize, height: qrSize },
    layoutMetrics: { page_like_candidate: false },
    textPiiStatus: "incomplete",
      skipFaceDetection: true,
  });

  // Synthetic Code 128 barcode; only presence may escape the detector.
  const barcodeText = "MEDHOOKS-BARCODE-TEST-123";
  const code128Patterns = ["BaAbAd", "AaCaBc", "AcBaAc", "AaBcAc", "BcAaAc", "AcCaBa", "AcCaBa", "AaBcCa", "BaCaAc", "AbBaCb", "AcAaBc", "AaAcBc", "BcAaCa", "AcAcBa", "AcCaBa", "AaBcAc", "AcBaAc", "AbBaCb", "BaCcAa", "AcBaAc", "BaCaAc", "BaCcAa", "AbBaCb", "AbCbBa", "BbCbAa", "BbAaCb", "BbAbCa", "BcCaAaB"];
  const barcodeImage = new Image(990, 120);
  barcodeImage.fill(0xffffffff);
  let barcodeX = 30;
  for (const pattern of code128Patterns) {
    for (const segment of pattern) {
      const units = segment === segment.toUpperCase() ? segment.charCodeAt(0) - 64 : segment.charCodeAt(0) - 96;
      const segmentWidth = units * 3;
      if (segment === segment.toUpperCase()) {
        for (let y = 10; y < 110; y++) {
          for (let x = barcodeX; x < barcodeX + segmentWidth; x++) barcodeImage.setPixelAt(x, y, 0x000000ff);
        }
      }
      barcodeX += segmentWidth;
    }
  }
  const barcodeBytes = await barcodeImage.encodePNG();
  const barcodeScan = await inspectImagePerceptualFingerprint(barcodeBytes, "image/png", {
    dimensions: { width: 990, height: 120 },
    layoutMetrics: { page_like_candidate: false },
    textPiiStatus: "incomplete",
      skipFaceDetection: true,
  });

  // Explicit fail-closed regression fixtures. These are deliberately malformed,
  // unsupported-format, or over-limit synthetic bytes; none contains user data.
  const malformedPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0x00, 0x00, 0x00]);
  const failureDimensions = { width: 160, height: 120 };
  const corruptOcr = await inspectImageOcr(malformedPng, "image/png", failureDimensions);
  const corruptVisual = await inspectImagePerceptualFingerprint(malformedPng, "image/png", {
    dimensions: failureDimensions,
    layoutMetrics: null,
    textPiiStatus: "incomplete",
      skipFaceDetection: true,
  });

  // GIF/animated files are intentionally unsupported by the current bounded
  // pipeline. The MIME gate must abstain before trying to decode or fingerprint.
  const gifHeader = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
  const gifOcr = await inspectImageOcr(gifHeader, "image/gif", failureDimensions);
  const gifVisual = await inspectImagePerceptualFingerprint(gifHeader, "image/gif", {
    dimensions: failureDimensions,
    layoutMetrics: null,
    textPiiStatus: "incomplete",
      skipFaceDetection: true,
  });

  // This deliberately exceeds the configured 3.6 MB byte bound. It must be
  // rejected before any decoder or OCR engine sees the content.
  const oversizedBytes = new Uint8Array(3_600_001);
  const oversizedOcr = await inspectImageOcr(oversizedBytes, "image/png", failureDimensions);
  const oversizedVisual = await inspectImagePerceptualFingerprint(oversizedBytes, "image/png", {
    dimensions: failureDimensions,
    layoutMetrics: null,
    textPiiStatus: "incomplete",
      skipFaceDetection: true,
  });

  const failClosedChecks = {
    corrupt_png_ocr_abstains:
      corruptOcr.extraction_status === "incomplete" &&
      corruptOcr.raw_text_retained === false &&
      corruptOcr.external_vision_allowed === false,
    corrupt_png_visual_abstains:
      corruptVisual.status === "incomplete" &&
      corruptVisual.fingerprint === null &&
      corruptVisual.raw_pixels_retained === false &&
      corruptVisual.visual_pii?.external_vision_allowed === false,
    unsupported_gif_ocr_abstains:
      gifOcr.extraction_status === "incomplete" &&
      gifOcr.raw_text_retained === false &&
      gifOcr.external_vision_allowed === false,
    unsupported_gif_visual_abstains:
      gifVisual.status === "incomplete" &&
      gifVisual.fingerprint === null &&
      gifVisual.raw_pixels_retained === false &&
      gifVisual.visual_pii?.external_vision_allowed === false,
    oversized_ocr_abstains:
      oversizedOcr.extraction_status === "incomplete" &&
      oversizedOcr.raw_text_retained === false &&
      oversizedOcr.external_vision_allowed === false,
    oversized_visual_abstains:
      oversizedVisual.status === "incomplete" &&
      oversizedVisual.fingerprint === null &&
      oversizedVisual.raw_pixels_retained === false &&
      oversizedVisual.visual_pii?.external_vision_allowed === false,
  };
  const failClosedChecksPassed = Object.values(failClosedChecks).every(Boolean);

  const containsRawFixtureValues =
    /TEST123456|1985-04-12/.test(JSON.stringify(ocr));
  const ok =
    ocr.extraction_status === "complete" &&
    ocr.status === "blocked" &&
    ocr.text_pii?.status === "blocked" &&
    ocr.layout_status === "complete" &&
    ocr.raw_text_retained === false &&
    ocr.external_vision_allowed === false &&
    ocr.non_text_pii?.status === "not_configured" &&
    !containsRawFixtureValues &&
    fingerprintSkippedForPii.status === "incomplete" &&
    fingerprintSkippedForPii.fingerprint === null &&
    neutralFingerprint.status === "complete" &&
    neutralFingerprint.raw_pixels_retained === false &&
    Array.isArray(neutralFingerprint.fingerprint?.hashes) &&
    neutralFingerprint.fingerprint.hashes.length > 0 &&
    qrScan.visual_pii?.status === "blocked" &&
    qrScan.visual_pii.signals.some((signal: { category?: string }) => signal.category === "qr_code_present") &&
    !JSON.stringify(qrScan).includes("DEMO-CODE-12345") &&
    barcodeScan.visual_pii.status === "blocked" &&
    barcodeScan.visual_pii.signals.some((signal: { category?: string }) => signal.category === "barcode_present") &&
    !JSON.stringify(barcodeScan).includes(barcodeText) &&
    failClosedChecksPassed;

  // Return only aggregate statuses and signal categories; never OCR text or raw hashes.
  const safeResult = {
    ok,
    ocr_engine: ocr.engine,
    ocr_extraction_status: ocr.extraction_status,
    ocr_text_pii_status: ocr.text_pii?.status ?? "incomplete",
    ocr_text_pii_categories: Array.isArray(ocr.text_pii?.signals)
      ? ocr.text_pii.signals.map((signal: { category?: string }) => signal.category ?? "unknown")
      : [],
    ocr_layout_status: ocr.layout_status,
    ocr_raw_text_retained: ocr.raw_text_retained,
    non_text_pii_status: qrScan.visual_pii?.status ?? "incomplete",
    face_detection_status: neutralFingerprint.visual_pii?.detectors?.face_detection ?? "incomplete",
    barcode_detection_status: qrScan.visual_pii.detectors.barcode_detection,
    synthetic_barcode_detected: barcodeScan.visual_pii.signals.some((signal: { category?: string }) => signal.category === "barcode_present"),
    barcode_payload_absent: !JSON.stringify(barcodeScan).includes(barcodeText),
    external_vision_allowed: ocr.external_vision_allowed,
    pii_positive_fingerprint_skipped:
      fingerprintSkippedForPii.status === "incomplete" &&
      fingerprintSkippedForPii.fingerprint === null,
    perceptual_engine: neutralFingerprint.engine,
    neutral_image_decoded: neutralFingerprint.status === "complete",
    neutral_image_hash_regions: neutralFingerprint.fingerprint?.hashes?.length ?? 0,
    qr_detector_status: qrScan.visual_pii?.detectors?.qr_code ?? "incomplete",
    qr_detected: qrScan.visual_pii?.status === "blocked",
    qr_payload_absent: !JSON.stringify(qrScan).includes("DEMO-CODE-12345"),
    raw_fixture_values_absent: !containsRawFixtureValues,
    fail_closed_checks_passed: failClosedChecksPassed,
    fail_closed_checks: failClosedChecks,
  };
  return Response.json(safeResult, { status: 200 });
});
