import init, {
  WasmExtractInput,
  WasmExtractionConfig,
  WasmOcrConfig,
  extract,
} from "npm:@xberg-io/xberg-wasm@1.5.5";
import {
  inspectOcrTextForCopyright,
  inspectOcrTextForImagePii,
  inspectOcrTextForLayout,
} from "./image-ocr-screening.mjs";

export const IMAGE_OCR_RUNTIME_VERSION = "image-ocr-runtime-v1.1.0";
export const IMAGE_OCR_ENGINE = "@xberg-io/xberg-wasm@1.5.5";

const MAX_IMAGE_BYTES = 3_600_000;
const MAX_IMAGE_PIXELS = 6_000_000;
const MAX_OCR_CHARACTERS = 12_000;
const MAX_OCR_ELAPSED_MS = 8_000;

let wasmInitialization: Promise<unknown> | null = null;
let extractionQueue: Promise<void> = Promise.resolve();

function incomplete(reason: string, elapsedMs: number | null = null) {
  return {
    status: "incomplete",
    extraction_status: "incomplete",
    version: IMAGE_OCR_RUNTIME_VERSION,
    engine: IMAGE_OCR_ENGINE,
    text_characters: 0,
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

async function ensureWasmInitialized() {
  if (!wasmInitialization) {
    wasmInitialization = (async () => {
      // wasm-bindgen's default initializer fetches a file:// URL in Deno,
      // which Edge Runtime does not support. Resolve the pinned package entry,
      // read its sibling WASM asset through Deno's module filesystem, and pass
      // the bytes explicitly. No network fallback is permitted.
      const wasmGlueUrl = import.meta.resolve("npm:@xberg-io/xberg-wasm@1.5.5");
      if (!wasmGlueUrl.startsWith("file:")) {
        throw new Error("The pinned OCR WASM package did not resolve to a local file.");
      }
      const wasmAssetUrl = new URL("./xberg_wasm_bg.wasm", wasmGlueUrl);
      const wasmAssetInfo = await Deno.stat(wasmAssetUrl);
      if (!wasmAssetInfo.isFile || wasmAssetInfo.size <= 0 || wasmAssetInfo.size > 64 * 1024 * 1024) {
        throw new Error("The pinned OCR WASM asset is missing or outside the expected size bound.");
      }
      const wasmBytes = await Deno.readFile(wasmAssetUrl);
      await init({ module_or_path: wasmBytes });
    })().catch((error) => {
      wasmInitialization = null;
      throw error;
    });
  }
  return wasmInitialization;
}

async function runExtraction(bytes: Uint8Array, mime: string) {
  const previous = extractionQueue;
  let release!: () => void;
  extractionQueue = new Promise<void>((resolve) => { release = resolve; });
  await previous;
  try {
    await ensureWasmInitialized();
    const ocr = WasmOcrConfig.default();
    ocr.enabled = true;
    ocr.backend = "tesseract";
    ocr.language = ["eng"];

    const config = WasmExtractionConfig.default();
    config.ocr = ocr;

    return await extract(
      WasmExtractInput.fromBytes(bytes, mime, "medhooks-upload-image"),
      config,
    );
  } finally {
    release();
  }
}

// All processing is local to the Edge Function WASM runtime. Recognized text
// is consumed in memory only; this function returns redacted signals, never OCR text.
export async function inspectImageOcr(
  bytes: Uint8Array,
  mime: string | null,
  dimensions: { width: number; height: number } | null,
) {
  if (!(bytes instanceof Uint8Array) || !bytes.byteLength) return incomplete("Image bytes are unavailable.");
  if (!["image/png", "image/jpeg", "image/webp"].includes(String(mime))) {
    return incomplete("OCR format is unsupported.");
  }
  if (bytes.byteLength > MAX_IMAGE_BYTES) return incomplete("Image exceeds the local OCR byte limit.");
  if (!dimensions || !Number.isInteger(dimensions.width) || !Number.isInteger(dimensions.height) ||
      dimensions.width < 1 || dimensions.height < 1) {
    return incomplete("Verified image dimensions are unavailable.");
  }
  if (dimensions.width * dimensions.height > MAX_IMAGE_PIXELS) {
    return incomplete("Image exceeds the local OCR pixel limit.");
  }

  const started = performance.now();
  try {
    const output = await runExtraction(bytes, mime as string);
    const elapsedMs = Math.round(performance.now() - started);
    const recognizedText = String(output?.results?.[0]?.content ?? "");
    if (!recognizedText.trim()) return incomplete("OCR returned no usable text.", elapsedMs);
    if (recognizedText.length > MAX_OCR_CHARACTERS) {
      return incomplete("OCR output exceeds the configured text bound.", elapsedMs);
    }

    // Xberg's current WASM output does not expose a usable OCR confidence score.
    // Positive PII matches are still surfaced; a clean result remains incomplete.
    const textPii = inspectOcrTextForImagePii({
      status: "complete",
      text: recognizedText,
      confidence: null,
      maxCharacters: MAX_OCR_CHARACTERS,
    });
    const copyright = inspectOcrTextForCopyright({
      status: "complete",
      text: recognizedText,
    });
    const layout = inspectOcrTextForLayout({
      status: "complete",
      text: recognizedText,
      dimensions,
    });

    return {
      status: textPii.status === "blocked" ? "blocked" : "incomplete",
      extraction_status: elapsedMs <= MAX_OCR_ELAPSED_MS ? "complete" : "incomplete",
      version: IMAGE_OCR_RUNTIME_VERSION,
      engine: IMAGE_OCR_ENGINE,
      text_characters: recognizedText.length,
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
        : "OCR confidence and non-text image PII coverage are unavailable; external image processing remains blocked.",
    };
  } catch {
    return incomplete("Local OCR extraction failed; no external image processing was attempted.", Math.round(performance.now() - started));
  }
}
