import { Image } from "jsr:@matmen/imagescript@4.6.0";
import { createImagePerceptualFingerprint } from "./image-perceptual-fingerprint.mjs";

export const IMAGE_PERCEPTUAL_RUNTIME_VERSION = "image-perceptual-runtime-v1.0.0";
export const IMAGE_PERCEPTUAL_ENGINE = "@matmen/imagescript@4.6.0";

const MAX_IMAGE_BYTES = 3_600_000;
const MAX_IMAGE_PIXELS = 6_000_000;
const MAX_DECODE_MS = 5_000;

function incomplete(reason: string, elapsedMs: number | null = null) {
  return {
    status: "incomplete",
    version: IMAGE_PERCEPTUAL_RUNTIME_VERSION,
    engine: IMAGE_PERCEPTUAL_ENGINE,
    elapsed_ms: elapsedMs,
    raw_pixels_retained: false,
    fingerprint: null,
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
  if (options.textPiiStatus === "blocked") {
    return incomplete("Perceptual matching skipped because OCR detected possible sensitive text in the image.");
  }
  if (options.layoutMetrics?.page_like_candidate === true) {
    return incomplete("Perceptual matching skipped for OCR-detected text-dense page layouts; use the page-structure review signal instead.");
  }
  if (!options.layoutMetrics && options.dimensions) {
    const ratio = options.dimensions.width / options.dimensions.height;
    if (ratio >= 0.48 && ratio <= 0.88) {
      return incomplete("Perceptual matching skipped for portrait images without usable OCR layout metrics.");
    }
  }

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
    const fingerprint = createImagePerceptualFingerprint({
      bitmap: image.bitmap,
      width: image.width,
      height: image.height,
    });
    const elapsedMs = Math.round(performance.now() - started);
    if (elapsedMs > MAX_DECODE_MS) {
      return incomplete("Image decode and fingerprint computation exceeded the soft time budget.", elapsedMs);
    }
    if (fingerprint.status !== "complete") {
      return incomplete(fingerprint.reason || "Perceptual fingerprint computation was incomplete.", elapsedMs);
    }
    return {
      status: "complete",
      version: IMAGE_PERCEPTUAL_RUNTIME_VERSION,
      engine: IMAGE_PERCEPTUAL_ENGINE,
      elapsed_ms: elapsedMs,
      raw_pixels_retained: false,
      fingerprint,
      reason: "Local pHash/dHash fingerprints computed; similarity is advisory and not proof of copying.",
    };
  } catch {
    return incomplete("Local image decode or fingerprint computation failed.", Math.round(performance.now() - started));
  }
}
