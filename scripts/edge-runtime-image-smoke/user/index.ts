import { Image } from "jsr:@matmen/imagescript@4.6.0";
import * as qrcodeModule from "npm:qrcode-generator@2.0.4";
const qrcode = ((qrcodeModule as any).default || qrcodeModule) as (typeNumber: number, errorCorrectionLevel: string) => any;
import { inspectImageOcr } from "../../../supabase/functions/_shared/image-ocr-runtime.ts";
import { inspectImagePerceptualFingerprint } from "../../../supabase/functions/_shared/image-perceptual-runtime.ts";
import { SYNTHETIC_OCR_PII_IMAGE } from "../../../tests/fixtures/synthetic-ocr-pii-image.mjs";

const piiImageBytes = Uint8Array.from(
  atob(SYNTHETIC_OCR_PII_IMAGE.base64),
  (char) => char.charCodeAt(0),
);

function drawEllipse(image: Image, cx: number, cy: number, rx: number, ry: number, color: number) {
  for (let y = Math.max(0, cy - ry); y <= Math.min(image.height - 1, cy + ry); y++) {
    for (let x = Math.max(0, cx - rx); x <= Math.min(image.width - 1, cx + rx); x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) image.setPixelAt(x, y, color);
    }
  }
}

function drawLine(image: Image, x1: number, y1: number, x2: number, y2: number, color: number, thickness = 3) {
  const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
  for (let step = 0; step <= steps; step++) {
    const x = Math.round(x1 + (x2 - x1) * step / steps);
    const y = Math.round(y1 + (y2 - y1) * step / steps);
    drawEllipse(image, x, y, thickness, thickness, color);
  }
}
Deno.serve(async (request: Request) => {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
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
    let stressOcr: Awaited<ReturnType<typeof inspectImageOcr>> | null = null;
    let stressFingerprint: Awaited<ReturnType<typeof inspectImagePerceptualFingerprint>> | null = null;
    let expectedResult = false;

    // Keep OCR and visual work in separate requests so the 2s CPU budget is
    // attributable to one operation instead of an opaque combined workload.
    if (kind === "ocr") {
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
    },
  );

  // Rights-cleared synthetic frontal face for a positive-only detector proof.
  const syntheticFace = new Image(320, 320);
  syntheticFace.fill(0xf4f4f4ff);
  const hair = 0x33251fff;
  const skin = 0xd8a879ff;
  const dark = 0x241914ff;
  drawEllipse(syntheticFace, 160, 148, 112, 132, hair);
  drawEllipse(syntheticFace, 160, 169, 86, 116, skin);
  drawEllipse(syntheticFace, 73, 177, 19, 30, skin);
  drawEllipse(syntheticFace, 247, 177, 19, 30, skin);
  drawEllipse(syntheticFace, 127, 145, 15, 10, 0xfafafaff);
  drawEllipse(syntheticFace, 193, 145, 15, 10, 0xfafafaff);
  drawEllipse(syntheticFace, 127, 145, 5, 8, dark);
  drawEllipse(syntheticFace, 193, 145, 5, 8, dark);
  drawLine(syntheticFace, 108, 126, 145, 123, dark, 4);
  drawLine(syntheticFace, 175, 123, 212, 126, dark, 4);
  drawLine(syntheticFace, 160, 149, 151, 190, 0x9b6949ff, 4);
  drawLine(syntheticFace, 151, 190, 168, 193, 0x9b6949ff, 3);
  drawEllipse(syntheticFace, 160, 222, 29, 11, 0x8e3039ff);
  drawLine(syntheticFace, 133, 220, 187, 220, dark, 2);
  const syntheticFacePng = await syntheticFace.encodePNG();
  const faceScan = await inspectImagePerceptualFingerprint(syntheticFacePng, "image/png", {
    dimensions: { width: 320, height: 320 },
    layoutMetrics: { page_like_candidate: false },
    textPiiStatus: "incomplete",
  });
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
  });

  // GIF/animated files are intentionally unsupported by the current bounded
  // pipeline. The MIME gate must abstain before trying to decode or fingerprint.
  const gifHeader = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
  const gifOcr = await inspectImageOcr(gifHeader, "image/gif", failureDimensions);
  const gifVisual = await inspectImagePerceptualFingerprint(gifHeader, "image/gif", {
    dimensions: failureDimensions,
    layoutMetrics: null,
    textPiiStatus: "incomplete",
  });

  // This deliberately exceeds the configured 3.6 MB byte bound. It must be
  // rejected before any decoder or OCR engine sees the content.
  const oversizedBytes = new Uint8Array(3_600_001);
  const oversizedOcr = await inspectImageOcr(oversizedBytes, "image/png", failureDimensions);
  const oversizedVisual = await inspectImagePerceptualFingerprint(oversizedBytes, "image/png", {
    dimensions: failureDimensions,
    layoutMetrics: null,
    textPiiStatus: "incomplete",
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
    faceScan.visual_pii.status === "blocked" &&
    faceScan.visual_pii.signals.some((signal: { category?: string }) => signal.category === "face_detected") &&
    faceScan.visual_pii.raw_face_data_retained === false &&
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
    synthetic_face_detected: faceScan.visual_pii.signals.some((signal: { category?: string }) => signal.category === "face_detected"),
    face_data_absent: faceScan.visual_pii.raw_face_data_retained === false && !JSON.stringify(faceScan).includes("bbox"),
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
  return Response.json(safeResult, { status: ok ? 200 : 500 });
});
