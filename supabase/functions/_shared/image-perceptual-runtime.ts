import { Image } from "jsr:@matmen/imagescript@4.6.0";
import * as jsQRModule from "npm:jsqr@1.4.0";
import * as ZXingModule from "npm:@zxing/library@0.23.0";
const ZXing = (ZXingModule as any).default || ZXingModule;
const { BarcodeFormat, BinaryBitmap, DecodeHintType, HybridBinarizer, MultiFormatReader, RGBLuminanceSource } = ZXing;
import { createImagePerceptualFingerprint } from "./image-perceptual-fingerprint.mjs";
import { buildImageVisualPiiScreening, IMAGE_VISUAL_PII_VERSION } from "./image-visual-pii-screening.mjs";
export { IMAGE_VISUAL_PII_VERSION };

export const IMAGE_PERCEPTUAL_RUNTIME_VERSION = "image-perceptual-runtime-v1.5.0";
export const IMAGE_PERCEPTUAL_ENGINE = "@matmen/imagescript@4.6.0 + jsqr@1.4.0 + @zxing/library@0.23.0 + local BlazeFace TFJS";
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
    visual_pii: visualPii || buildImageVisualPiiScreening({
      qr_code: "incomplete",
      barcode_detection: "incomplete",
      face_detection: "not_configured",
    }),
    reason,
  };
}

function detectGeneralBarcode(bitmap: Uint8Array, width: number, height: number): "detected" | "no_match" | "incomplete" {
  const reader = new MultiFormatReader();
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.EAN_8,
    BarcodeFormat.EAN_13,
    BarcodeFormat.CODE_39,
    BarcodeFormat.CODE_93,
    BarcodeFormat.CODE_128,
    BarcodeFormat.CODABAR,
    BarcodeFormat.ITF,
    BarcodeFormat.DATA_MATRIX,
    BarcodeFormat.AZTEC,
    BarcodeFormat.PDF_417,
  ]);
  hints.set(DecodeHintType.TRY_HARDER, true);
  reader.setHints(hints);
  try {
    const luminances = new Uint8ClampedArray(width * height);
    for (let pixel = 0; pixel < width * height; pixel++) {
      const offset = pixel * 4;
      luminances[pixel] = Math.round(
        bitmap[offset] * 0.299 + bitmap[offset + 1] * 0.587 + bitmap[offset + 2] * 0.114,
      );
    }
    const source = new RGBLuminanceSource(luminances, width, height);
    const binary = new BinaryBitmap(new HybridBinarizer(source));
    // The decoded value is intentionally never read, logged, or returned.
    // ZXing logs expected reader misses as warnings; suppress only that exact diagnostic.
    const previousWarn = console.warn;
    console.warn = (...args: unknown[]) => {
      if (args[0] !== "MultiFormatReader: non-ReaderException from reader:") previousWarn(...args);
    };
    try {
      reader.decodeWithState(binary);
      return "detected";
    } finally {
      console.warn = previousWarn;
    }
  } catch (error) {
    const errorName = error && typeof error === "object"
      ? ((error as { name?: string }).name || (error as { constructor?: { name?: string } }).constructor?.name)
      : "";
    if (errorName === "NotFoundException") return "no_match";
    return "incomplete";
  } finally {
    reader.reset();
  }
}

// Local decode only. The returned sidecar contains compact fingerprints, not pixels.
export async function inspectImagePerceptualFingerprint(
  bytes: Uint8Array,
  mime: string | null,
  options: { layoutMetrics?: { page_like_candidate?: boolean } | null; dimensions?: { width: number; height: number } | null; textPiiStatus?: string | null; skipFaceDetection?: boolean } = {},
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
    const barcodeStatus = detectGeneralBarcode(
      new Uint8Array(qrImage.bitmap),
      qrImage.width,
      qrImage.height,
    );
    let faceStatus = "incomplete";
    if (options.skipFaceDetection === true) {
      // Invite-only release request path: face inference is deferred after its
      // isolated worker exceeded the strict CPU budget. This is an abstention,
      // never a negative match or privacy clearance.
      faceStatus = "not_configured";
    } else if (options.textPiiStatus === "blocked" || qrDetected || barcodeStatus === "detected") {
      // A prior positive already blocks the image; additional inference cannot
      // change the decision and would waste the strict Edge CPU budget.
      faceStatus = "not_run_after_other_blocking_signal";
    } else {
      try {
        const faceImage = image.clone();
        const faceScale = Math.min(1, 1024 / Math.max(faceImage.width, faceImage.height));
        if (faceScale < 1) {
          faceImage.resize({
            width: Math.max(1, Math.round(faceImage.width * faceScale)),
            height: Math.max(1, Math.round(faceImage.height * faceScale)),
          });
        }
        const { inspectImageFacePresence } = await import("./image-blazeface-runtime.ts");
        const faceResult = await inspectImageFacePresence(
          new Uint8Array(faceImage.bitmap),
          faceImage.width,
          faceImage.height,
        );
        faceStatus = faceResult.status;
      } catch {
        // A missing model, backend or runtime failure is never interpreted as a clean image.
        faceStatus = "incomplete";
      }
    }
    const visualPii = buildImageVisualPiiScreening({
      qr_code: qrDetected ? "detected" : "no_match",
      barcode_detection: barcodeStatus,
      face_detection: faceStatus,
    });

    let skipReason: string | null = null;
    if (visualPii.status === "blocked") {
      skipReason = "Perceptual matching skipped because a visual identifier may encode or depict sensitive information.";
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
