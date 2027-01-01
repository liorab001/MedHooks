import { Image } from "jsr:@matmen/imagescript@4.6.0";
import * as jsQRModule from "npm:jsqr@1.4.0";
import { createImagePerceptualFingerprint } from "./image-perceptual-fingerprint.mjs";

export const IMAGE_PERCEPTUAL_RUNTIME_VERSION = "image-perceptual-runtime-v1.1.0";
export const IMAGE_PERCEPTUAL_ENGINE = "@matmen/imagescript@4.6.0";
export const IMAGE_VISUAL_PII_VERSION = "image-visual-pii-qr-v1.0.0";
const decodeQr = ((jsQRModule as any).default || jsQRModule) as (data: Uint8ClampedArray, width: number, height: number, options?: { inversionAttempts?: "dontInvert" | "onlyInvert" | "attemptBoth" | "invertFirst" }) => unknown;

const MAX_IMAGE_BYTES = 3_600_000;
const MAX_IMAGE_PIXELS = 6_000_000;
const MAX_DECODE_MS = 5_000;

function incomplete(reason: string, elapsedMs: number | null = null, visualPii: any = null) {
  return {
    status: "incomplete",
    version: IMAGE_PERCEPTUAL_RUNTIME_VERSION,
    engine: IMAGE_PERCEPTUAL_ENGINE,
    elapsed_ms: elapsedMs,
    raw_pixels_retained: false,
    fingerprint: null,
    visual_pii: visualPii || {
      status: "incomplete",
      version: IMAGE_VISUAL_PII_VERSION,
      signals: [],
      detectors: { qr_code: "incomplete", face_detection: "not_configured", barcode_detection: "not_configured" },
      raw_payload_retained: false,
      external_vision_allowed: false,
      reason: "Local visual-identifier scan did not complete; no-match is not clearance.",
    },
    reason,
  };
}

// Local decode only. The returned sidecar contains compact fingerprints, not pixels.
export async function inspectImagePerceptualFingerprint(
  bytes: Uint8Array,
  mime: string | null,
  options: { layoutMetrics?: { page_like_candidate?: boolean } | null; dimensions?: { width: number; height: number } | null; textPiiStatus?: string | null } = {},
) {
  if (!(bytes instanceof Uint8Array) || !bytes.byteLength) return incomplete("Image bytes are unavailable.");
  if (!["image/png", "image/jpeg", "image/webp"].includes(String(mime))) {
    return incomplete("Perceptual fingerprint format is unsupported.");
  }
  if (bytes.byteLength > MAX_IMAGE_BYTES) return incomplete("Image exceeds the perceptual fingerprint byte limit.");

  const started = performance.now();
  try {
    const decoded = await Image.decode(bytes, { maxPixels: MAX_IMAGE_PIXELS });
    const decodeElapsedMs = Math.round(performance.now() - started);
    if (!(decoded instanceof Image)) {
      return incomplete("Animated image frames are not supported by this fingerprint version.", decodeElapsedMs);
    }
    const image = decoded;
    if (image.width * image.height > MAX_IMAGE_PIXELS) {
      return incomplete("Decoded image exceeds the perceptual fingerprint pixel limit.", decodeElapsedMs);
    }
    if (decodeElapsedMs > MAX_DECODE_MS) {
      return incomplete("Image decoding exceeded the soft time budget.", decodeElapsedMs);
    }

    // Scan for QR patterns locally. Only presence is retained; decoded payload is discarded.
    const qrImage = image.clone();
    const scale = Math.min(1, 1024 / Math.max(image.width, image.height));
    if (scale < 1) {
      qrImage.resize({
        width: Math.max(1, Math.round(image.width * scale)),
        height: Math.max(1, Math.round(image.height * scale)),
      });
    }
    const qrDetected = Boolean(decodeQr(
      new Uint8ClampedArray(qrImage.bitmap),
      qrImage.width,
      qrImage.height,
      { inversionAttempts: "attemptBoth" },
    ));
    const visualPii = {
      status: qrDetected ? "blocked" : "incomplete",
      version: IMAGE_VISUAL_PII_VERSION,
      signals: qrDetected ? [{
        category: "qr_code_present",
        priority: "high",
        explanation: "A QR code pattern was detected in the image.",
        evidence: "QR code presence detected locally; encoded payload was discarded and is not retained.",
        uncertainty: "A QR code may be harmless, but it can encode a patient identifier, URL or other sensitive information. Human review is required.",
        evidence_source: "local_qr_detector",
      }] : [],
      detectors: {
        qr_code: qrDetected ? "detected" : "no_match",
        face_detection: "not_configured",
        barcode_detection: "not_configured",
      },
      raw_payload_retained: false,
      external_vision_allowed: false,
      reason: qrDetected
        ? "Potential encoded identifier detected; inspect manually."
        : "No QR code detected. Face and barcode detection remain unavailable, so this is not a privacy clearance.",
    };

    let skipReason: string | null = null;
    if (qrDetected) {
      skipReason = "Perceptual matching skipped because a QR code may encode sensitive identifiers.";
    } else if (options.textPiiStatus === "blocked") {
      skipReason = "Perceptual matching skipped because OCR detected possible sensitive text in the image.";
    } else if (options.layoutMetrics?.page_like_candidate === true) {
      skipReason = "Perceptual matching skipped for OCR-detected text-dense page layouts; use the page-structure review signal instead.";
    } else if (!options.layoutMetrics && options.dimensions) {
      const ratio = options.dimensions.width / options.dimensions.height;
      if (ratio >= 0.48 && ratio <= 0.88) {
        skipReason = "Perceptual matching skipped for portrait images without usable OCR layout metrics.";
      }
    }

    if (skipReason) {
      return {
        ...incomplete(skipReason, Math.round(performance.now() - started), visualPii),
        visual_pii: visualPii,
      };
    }

    const fingerprint = createImagePerceptualFingerprint({
      bitmap: image.bitmap,
      width: image.width,
      height: image.height,
    });
    const elapsedMs = Math.round(performance.now() - started);
    if (elapsedMs > MAX_DECODE_MS) {
      return incomplete("Image decode and fingerprint computation exceeded the soft time budget.", elapsedMs, visualPii);
    }
    if (fingerprint.status !== "complete") {
      return incomplete(fingerprint.reason || "Perceptual fingerprint computation was incomplete.", elapsedMs, visualPii);
    }
    return {
      status: "complete",
      version: IMAGE_PERCEPTUAL_RUNTIME_VERSION,
      engine: IMAGE_PERCEPTUAL_ENGINE,
      elapsed_ms: elapsedMs,
      raw_pixels_retained: false,
      fingerprint,
      visual_pii: visualPii,
      reason: "Local pHash/dHash fingerprints computed; similarity is advisory and not proof of copying.",
    };
  } catch {
    return incomplete("Local image decode, QR scan or fingerprint computation failed.", Math.round(performance.now() - started));
  }
}
