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

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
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
    !JSON.stringify(qrScan).includes("DEMO-CODE-12345");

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
    face_detection_status: qrScan.visual_pii?.detectors?.face_detection ?? "not_configured",
    barcode_detection_status: qrScan.visual_pii?.detectors?.barcode_detection ?? "not_configured",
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
  };
  return Response.json(safeResult, { status: ok ? 200 : 500 });
});
