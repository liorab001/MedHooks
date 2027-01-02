import { Image } from "jsr:@matmen/imagescript@4.6.0";
import {
  createOCREngine,
  supportsFastBuild,
} from "npm:tesseract-wasm@0.11.0";
import {
  inspectOcrTextForCopyright,
  inspectOcrTextForImagePii,
  inspectOcrTextForLayout,
  summarizeOcrWordConfidence,
} from "./image-ocr-screening.mjs";
import { TESSERACT_ENG_TRAINEDDATA_GZ_BASE64 } from "./models/tesseract/eng-traineddata-base64.mjs";

export const IMAGE_OCR_RUNTIME_VERSION = "image-ocr-runtime-v2.1.0";
export const IMAGE_OCR_ENGINE = "tesseract-wasm@0.11.0 (eng 4.0.0_best_int)";

const MAX_IMAGE_BYTES = 3_600_000;
const MAX_IMAGE_PIXELS = 6_000_000;
const MAX_OCR_INPUT_EDGE = 1024;
const MAX_OCR_CHARACTERS = 12_000;
const MAX_OCR_ELAPSED_MS = 1_500;
const MAX_MODEL_COMPRESSED_BYTES = 6 * 1024 * 1024;
const MAX_MODEL_BYTES = 24 * 1024 * 1024;

type OCREngine = Awaited<ReturnType<typeof createOCREngine>>;

let enginePromise: Promise<OCREngine> | null = null;
let extractionQueue: Promise<void> = Promise.resolve();

function incomplete(reason: string, elapsedMs: number | null = null) {
  return {
    status: "incomplete",
    extraction_status: "incomplete",
    version: IMAGE_OCR_RUNTIME_VERSION,
    engine: IMAGE_OCR_ENGINE,
    text_characters: 0,
    ocr_confidence_percent: null,
    elapsed_ms: elapsedMs,
    text_pii: inspectOcrTextForImagePii({ status: "incomplete" }),
    copyright_status: "incomplete",
    copyright_signals: [],
    layout_status: "incomplete",
    layout_metrics: null,
    layout_signals: [],
    raw_text_retained: false,
    non_text_pii: { status: "not_configured", signals: [] },
    provider_approved: false,
    image_transfer_approved: false,
    external_vision_allowed: false,
    reason,
  };
}

function bytesFromBase64(value: string) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function ensureEngine() {
  if (!enginePromise) {
    enginePromise = (async () => {
      const packageEntry = import.meta.resolve("npm:tesseract-wasm@0.11.0");
      if (!packageEntry.startsWith("file:")) {
        throw new Error("Pinned Tesseract engine did not resolve locally.");
      }

      const wasmName = supportsFastBuild()
        ? "tesseract-core.wasm"
        : "tesseract-core-fallback.wasm";
      const wasmBytes = await Deno.readFile(new URL(wasmName, packageEntry));
      if (!wasmBytes.byteLength || wasmBytes.byteLength > 10 * 1024 * 1024) {
        throw new Error("Pinned Tesseract WASM is outside the configured size bound.");
      }

      const compressedModel = bytesFromBase64(TESSERACT_ENG_TRAINEDDATA_GZ_BASE64);
      if (!compressedModel.byteLength ||
          compressedModel.byteLength > MAX_MODEL_COMPRESSED_BYTES) {
        throw new Error("Bundled English OCR model is outside its compressed size bound.");
      }
      const decompressedModel = await new Response(
        new Blob([compressedModel]).stream().pipeThrough(new DecompressionStream("gzip")),
      ).arrayBuffer();
      if (!decompressedModel.byteLength || decompressedModel.byteLength > MAX_MODEL_BYTES) {
        throw new Error("Bundled English OCR model is outside its expanded size bound.");
      }

      const engine = await createOCREngine({ wasmBinary: wasmBytes });
      try {
        engine.loadModel(new Uint8Array(decompressedModel));
        return engine;
      } catch (error) {
        engine.destroy();
        throw error;
      }
    })().catch((error) => {
      enginePromise = null;
      throw error;
    });
  }
  return await enginePromise;
}

async function runExtraction(bytes: Uint8Array, mime: string) {
  const previous = extractionQueue;
  let release!: () => void;
  extractionQueue = new Promise<void>((resolve) => { release = resolve; });
  await previous;

  let engine: OCREngine | null = null;
  let recognizedText = "";
  try {
    engine = await ensureEngine();
    const decoded = await Image.decode(bytes, { maxPixels: MAX_IMAGE_PIXELS });
    if (!(decoded instanceof Image)) {
      throw new Error("Animated image OCR is unsupported.");
    }
    if (decoded.width * decoded.height > MAX_IMAGE_PIXELS) {
      throw new Error("Decoded OCR image exceeds the configured pixel bound.");
    }

    const image = decoded.clone();
    const scale = Math.min(1, MAX_OCR_INPUT_EDGE / Math.max(image.width, image.height));
    if (scale < 1) {
      image.resize({
        width: Math.max(1, Math.round(image.width * scale)),
        height: Math.max(1, Math.round(image.height * scale)),
      });
    }

    engine.clearImage();
    engine.loadImage({
      data: new Uint8ClampedArray(image.bitmap),
      width: image.width,
      height: image.height,
    } as ImageData);
    recognizedText = engine.getText();
    // tesseract-wasm exposes per-word confidence in [0, 1] through getTextBoxes.
    // The helper returns only a conservative aggregate; word text/boxes are not persisted.
    const wordItems = engine.getTextBoxes("word");
    const confidence = summarizeOcrWordConfidence(wordItems);
    return {
      text: recognizedText,
      confidence,
      width: image.width,
      height: image.height,
    };
  } finally {
    recognizedText = "";
    try {
      engine?.clearImage();
    } catch {
      // A failed OCR worker remains incomplete; cleanup must not mask that outcome.
    }
    release();
  }
}

// All processing is local to the Edge Function WASM runtime. Recognized text
// is consumed in memory only; the returned object contains redacted signals, never OCR text.
export async function inspectImageOcr(
  bytes: Uint8Array,
  mime: string | null,
  dimensions: { width: number; height: number } | null,
) {
  if (!(bytes instanceof Uint8Array) || !bytes.byteLength) {
    return incomplete("Image bytes are unavailable.");
  }
  if (!["image/png", "image/jpeg", "image/webp"].includes(String(mime))) {
    return incomplete("OCR format is unsupported.");
  }
  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    return incomplete("Image exceeds the local OCR byte limit.");
  }
  if (!dimensions || !Number.isInteger(dimensions.width) ||
      !Number.isInteger(dimensions.height) || dimensions.width < 1 ||
      dimensions.height < 1) {
    return incomplete("Verified image dimensions are unavailable.");
  }
  if (dimensions.width * dimensions.height > MAX_IMAGE_PIXELS) {
    return incomplete("Image exceeds the local OCR pixel limit.");
  }

  const started = performance.now();
  try {
    const output = await runExtraction(bytes, mime as string);
    const elapsedMs = Math.round(performance.now() - started);
    const recognizedText = String(output.text ?? "");
    if (!recognizedText.trim()) {
      return incomplete("OCR returned no usable text; absence of text is not clearance.", elapsedMs);
    }
    if (recognizedText.length > MAX_OCR_CHARACTERS) {
      return incomplete("OCR output exceeds the configured text bound.", elapsedMs);
    }

    // Confidence is the conservative lower-decile aggregate of Tesseract word boxes.
    // Positive identifier matches still require human review; low/missing confidence keeps no-match incomplete.
    const textPii = inspectOcrTextForImagePii({
      status: "complete",
      text: recognizedText,
      confidence: output.confidence,
      maxCharacters: MAX_OCR_CHARACTERS,
    });
    const copyright = inspectOcrTextForCopyright({
      status: "complete",
      text: recognizedText,
    });
    const layout = inspectOcrTextForLayout({
      status: "complete",
      text: recognizedText,
      dimensions: { width: output.width, height: output.height },
    });

    return {
      status: textPii.status === "blocked" ? "blocked" : "incomplete",
      extraction_status: elapsedMs <= MAX_OCR_ELAPSED_MS ? "complete" : "incomplete",
      version: IMAGE_OCR_RUNTIME_VERSION,
      engine: IMAGE_OCR_ENGINE,
      text_characters: recognizedText.length,
      ocr_confidence_percent: output.confidence,
      elapsed_ms: elapsedMs,
      text_pii: textPii,
      copyright_status: copyright.status,
      copyright_signals: copyright.signals,
      layout_status: layout.status,
      layout_metrics: layout.metrics,
      layout_signals: layout.signals,
      raw_text_retained: false,
      non_text_pii: { status: "not_configured", signals: [] },
      provider_approved: false,
      image_transfer_approved: false,
      external_vision_allowed: false,
      reason: elapsedMs > MAX_OCR_ELAPSED_MS
        ? "OCR exceeded the soft time budget; result remains incomplete."
        : output.confidence === null || output.confidence < 80
          ? "OCR completed, but its conservative lower-decile word confidence is missing or below threshold; image text-PII coverage remains incomplete."
          : "OCR text confidence is adequate for text-derived PII triage only; non-text image PII coverage remains incomplete, so external image processing is blocked.",
    };
  } catch {
    return incomplete(
      "Local Tesseract OCR extraction failed; no external image processing was attempted.",
      Math.round(performance.now() - started),
    );
  }
}
