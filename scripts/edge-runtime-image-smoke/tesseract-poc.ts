import { Image } from "jsr:@matmen/imagescript@4.6.0";
import {
  createOCREngine,
  supportsFastBuild,
} from "npm:tesseract-wasm@0.11.0";
import { inspectOcrTextForImagePii } from "../../supabase/functions/_shared/image-ocr-screening.mjs";
import { SYNTHETIC_OCR_PII_IMAGE } from "../../tests/fixtures/synthetic-ocr-pii-image.mjs";

async function readResolvedAsset(specifier: string) {
  const resolved = import.meta.resolve(specifier);
  if (!resolved.startsWith("file:")) {
    throw new Error("OCR assets must resolve to local package files.");
  }
  return Deno.readFile(new URL(resolved));
}

export async function runTesseractPiiProbe() {
  const started = performance.now();
  const png = Uint8Array.from(
    atob(SYNTHETIC_OCR_PII_IMAGE.base64),
    (char) => char.charCodeAt(0),
  );
  const image = await Image.decode(png);
  const packageEntry = import.meta.resolve("npm:tesseract-wasm@0.11.0");
  if (!packageEntry.startsWith("file:")) {
    throw new Error("Tesseract package did not resolve locally.");
  }

  const wasmName = supportsFastBuild()
    ? "tesseract-core.wasm"
    : "tesseract-core-fallback.wasm";
  const wasmBytes = await Deno.readFile(new URL(wasmName, packageEntry));
  const compressedModel = await readResolvedAsset(
    "npm:@tesseract.js-data/eng@1.0.0/4.0.0_best_int/eng.traineddata.gz",
  );
  if (wasmBytes.byteLength > 10 * 1024 * 1024 || compressedModel.byteLength > 6 * 1024 * 1024) {
    throw new Error("Local OCR engine/model assets exceed the bounded diagnostic size.");
  }
  const decompressedModel = await new Response(
    new Blob([compressedModel]).stream().pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
  if (decompressedModel.byteLength > 24 * 1024 * 1024) {
    throw new Error("Local OCR language model exceeds the configured memory bound.");
  }

  const engine = await createOCREngine({ wasmBinary: wasmBytes });
  let recognizedText = "";
  try {
    engine.loadModel(new Uint8Array(decompressedModel));
    engine.loadImage({
      data: new Uint8ClampedArray(image.bitmap),
      width: image.width,
      height: image.height,
    } as ImageData);
    recognizedText = engine.getText();
    const pii = inspectOcrTextForImagePii({
      status: "complete",
      text: recognizedText,
      confidence: null,
      maxCharacters: 12000,
    });

    return {
      ok: pii.status === "blocked",
      engine: "tesseract-wasm@0.11.0",
      model: "tessdata_fast eng 4.0.0_best_int",
      wasm_variant: wasmName,
      wasm_bytes: wasmBytes.byteLength,
      model_bytes: decompressedModel.byteLength,
      image_width: image.width,
      image_height: image.height,
      text_characters: recognizedText.length,
      pii_status: pii.status,
      pii_signal_count: pii.signals.length,
      raw_text_retained: false,
      external_vision_allowed: false,
      network_required: false,
      elapsed_ms: Math.round(performance.now() - started),
    };
  } finally {
    // Drop the raw OCR string before returning; it is never logged or persisted.
    recognizedText = "";
    engine.destroy();
  }
}
