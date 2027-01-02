import { Image } from "jsr:@matmen/imagescript@4.6.0";
import {
  createOCREngine,
  supportsFastBuild,
} from "npm:tesseract-wasm@0.11.0";
import { inspectOcrTextForImagePii, summarizeOcrWordConfidence } from "../../supabase/functions/_shared/image-ocr-screening.mjs";
import { SYNTHETIC_OCR_PII_IMAGE } from "../../tests/fixtures/synthetic-ocr-pii-image.mjs";
import { TESSERACT_ENG_TRAINEDDATA_GZ_BASE64 } from "../../supabase/functions/_shared/models/tesseract/eng-traineddata-base64.mjs";

async function readResolvedAsset(specifier: string) {
  const resolved = import.meta.resolve(specifier);
  if (!resolved.startsWith("file:")) {
    throw new Error("OCR assets must resolve to local package files.");
  }
  return Deno.readFile(new URL(resolved));
}

function errorClass(error: unknown) {
  return error && typeof error === "object" && "name" in error
    ? String((error as { name?: unknown }).name || "Error")
    : "UnknownError";
}

export async function runTesseractPiiProbe() {
  const started = performance.now();
  let stage = "decode_synthetic_fixture";
  let wasmBytes: Uint8Array | null = null;
  let modelBytes: Uint8Array | null = null;
  let engine: Awaited<ReturnType<typeof createOCREngine>> | null = null;
  let recognizedText = "";

  try {
    const png = Uint8Array.from(
      atob(SYNTHETIC_OCR_PII_IMAGE.base64),
      (char) => char.charCodeAt(0),
    );
    const image = await Image.decode(png);

    stage = "resolve_local_tesseract_module";
    const packageEntry = import.meta.resolve("npm:tesseract-wasm@0.11.0");
    if (!packageEntry.startsWith("file:")) {
      throw new Error("Tesseract package did not resolve locally.");
    }

    stage = "read_local_tesseract_wasm";
    const wasmName = supportsFastBuild()
      ? "tesseract-core.wasm"
      : "tesseract-core-fallback.wasm";
    wasmBytes = await Deno.readFile(new URL(wasmName, packageEntry));

    stage = "decode_bundled_english_model";
    const compressedBinary = atob(TESSERACT_ENG_TRAINEDDATA_GZ_BASE64);
    const compressedModel = new Uint8Array(compressedBinary.length);
    for (let i = 0; i < compressedBinary.length; i++) {
      compressedModel[i] = compressedBinary.charCodeAt(i);
    }
    if (compressedModel.byteLength > 6 * 1024 * 1024) {
      throw new Error("Bundled English OCR model exceeds its compressed size bound.");
    }

    stage = "decompress_english_model";
    const decompressedModel = await new Response(
      new Blob([compressedModel]).stream().pipeThrough(new DecompressionStream("gzip")),
    ).arrayBuffer();
    modelBytes = new Uint8Array(decompressedModel);
    if (modelBytes.byteLength > 24 * 1024 * 1024) {
      throw new Error("English OCR model exceeds its decompressed size bound.");
    }

    stage = "initialize_tesseract_wasm";
    engine = await createOCREngine({ wasmBinary: wasmBytes });

    stage = "load_english_model";
    engine.loadModel(modelBytes);

    stage = "load_synthetic_image";
    engine.loadImage({
      data: new Uint8ClampedArray(image.bitmap),
      width: image.width,
      height: image.height,
    } as ImageData);

    stage = "recognize_synthetic_text";
    recognizedText = engine.getText();

    // v0.11.0 TextItem contract: { rect, flags, confidence: 0..1, text }.
    // Keep only numeric aggregates; never return the word text or rectangles.
    stage = "inspect_documented_word_confidence";
    const wordItems = engine.getTextBoxes("word");
    const confidenceApiShapeValid = wordItems.every((item) =>
      item !== null &&
      typeof item === "object" &&
      typeof item.text === "string" &&
      typeof item.flags === "number" &&
      item.rect !== null &&
      typeof item.rect === "object" &&
      Number.isFinite(item.confidence) &&
      item.confidence >= 0 &&
      item.confidence <= 1
    );
    const confidenceSamples = wordItems
      .filter((item) => typeof item.text === "string" && item.text.trim() &&
        Number.isFinite(item.confidence) && item.confidence >= 0 && item.confidence <= 1)
      .map((item) => item.confidence * 100)
      .sort((a, b) => a - b);
    const confidenceSummary = summarizeOcrWordConfidence(wordItems);
    const medianConfidence = confidenceSamples.length
      ? confidenceSamples[Math.floor(confidenceSamples.length / 2)]
      : null;
    const confidenceDiagnostics = {
      confidence_api_shape_valid: confidenceApiShapeValid,
      word_count: wordItems.length,
      confidence_sample_count: confidenceSamples.length,
      zero_confidence_word_count: confidenceSamples.filter((score) => score === 0).length,
      min_confidence_percent: confidenceSamples.length ? confidenceSamples[0] : null,
      median_confidence_percent: medianConfidence === null ? null : Math.round(medianConfidence * 10) / 10,
      lower_decile_confidence_percent: confidenceSummary,
      max_confidence_percent: confidenceSamples.length
        ? confidenceSamples[confidenceSamples.length - 1]
        : null,
    };
    // Discard the per-word records immediately. Only numeric aggregate diagnostics survive.
    wordItems.length = 0;

    stage = "classify_redacted_pii_signals";
    const pii = inspectOcrTextForImagePii({
      status: "complete",
      text: recognizedText,
      confidence: confidenceSummary,
      maxCharacters: 12000,
    });

    return {
      ok: pii.status === "blocked",
      engine: "tesseract-wasm@0.11.0",
      model: "tessdata_fast eng 4.0.0_best_int",
      wasm_variant: wasmName,
      wasm_bytes: wasmBytes.byteLength,
      compressed_model_bytes: compressedModel.byteLength,
      model_bytes: modelBytes.byteLength,
      image_width: image.width,
      image_height: image.height,
      text_characters: recognizedText.length,
      ocr_confidence_percent: confidenceSummary,
      ...confidenceDiagnostics,
      pii_status: pii.status,
      pii_signal_count: pii.signals.length,
      raw_text_retained: false,
      external_vision_allowed: false,
      network_required: false,
      elapsed_ms: Math.round(performance.now() - started),
    };
  } catch (error) {
    return {
      ok: false,
      engine: "tesseract-wasm@0.11.0",
      failed_stage: stage,
      error_class: errorClass(error),
      wasm_bytes: wasmBytes?.byteLength ?? null,
      model_bytes: modelBytes?.byteLength ?? null,
      raw_text_retained: false,
      external_vision_allowed: false,
      network_required: false,
      elapsed_ms: Math.round(performance.now() - started),
    };
  } finally {
    recognizedText = "";
    engine?.destroy();
  }
}
