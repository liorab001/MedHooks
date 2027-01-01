import { Image } from "jsr:@matmen/imagescript@4.6.0";
import { SYNTHETIC_OCR_PII_IMAGE } from "../tests/fixtures/synthetic-ocr-pii-image.mjs";

const baseUrl = (Deno.args[0] || "http://127.0.0.1:19000").replace(/\/$/, "");
const endpoint = baseUrl + "/image-runtime-stress";

function encodeBase64(bytes: Uint8Array) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(bytes.length, offset + chunkSize)));
  }
  return btoa(binary);
}

async function runCase(kind: "ocr" | "visual", bytes: Uint8Array, mime: string, width: number, height: number, forceCreate = false) {
  const started = performance.now();
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-medhooks-force-create": forceCreate ? "true" : "false",
      },
      body: JSON.stringify({ kind, base64: encodeBase64(bytes), mime, width, height }),
    });
    const result = await response.json().catch(() => ({}));
    return {
      http_status: response.status,
      request_elapsed_ms: Math.round(performance.now() - started),
      ...result,
    };
  } catch {
    return {
      http_status: 0,
      request_elapsed_ms: Math.round(performance.now() - started),
      failure: "Request ended before a benchmark result was returned (possible worker resource limit).",
    };
  }
}

function makeSyntheticImage(width: number, height: number) {
  const image = new Image(width, height);
  image.fill(0xffffffff);
  const left = Math.floor(width * 0.06);
  const right = Math.floor(width * 0.94);
  for (let row = 0; row < 24; row++) {
    const y = Math.floor(height * (0.08 + row * 0.035));
    const lineWidth = Math.floor((right - left) * (0.45 + ((row * 17) % 50) / 100));
    for (let x = left; x < left + lineWidth; x++) {
      image.setPixelAt(x, y, 0x111827ff);
      image.setPixelAt(x, Math.min(height - 1, y + 1), 0x111827ff);
    }
  }
  const boxLeft = Math.floor(width * 0.62);
  const boxTop = Math.floor(height * 0.68);
  const boxRight = Math.floor(width * 0.92);
  const boxBottom = Math.floor(height * 0.92);
  for (let y = boxTop; y < boxBottom; y++) {
    for (let x = boxLeft; x < boxRight; x++) {
      if (x < boxLeft + 3 || x >= boxRight - 3 || y < boxTop + 3 || y >= boxBottom - 3) {
        image.setPixelAt(x, y, 0x1d4ed8ff);
      }
    }
  }
  return image;
}

const results: Record<string, unknown>[] = [];
let baselineFailed = false;

// Repeating the same synthetic OCR/PII fixture measures first-use and warmed WASM paths.
for (const label of ["ocr-cold", "ocr-warm"]) {
  const bytes = Uint8Array.from(
    atob(SYNTHETIC_OCR_PII_IMAGE.base64),
    (char) => char.charCodeAt(0),
  );
  const result = await runCase(
    "ocr",
    bytes,
    SYNTHETIC_OCR_PII_IMAGE.mime,
    SYNTHETIC_OCR_PII_IMAGE.width,
    SYNTHETIC_OCR_PII_IMAGE.height,
    label === "ocr-cold",
  );
  results.push({ case: label, ...result });
  if (result.http_status !== 200 || result.ok !== true ||
      result.external_vision_allowed !== false || result.raw_text_retained !== false) {
    baselineFailed = true;
  }
}

// Visual work is isolated from OCR so timings describe decode/QR/fingerprint rather than both.
for (const [width, height] of [
  [320, 240],
  [640, 480],
  [1280, 720],
  [1920, 1080],
  [3000, 2000],
] as const) {
  const bytes = await makeSyntheticImage(width, height).encodeJPEG({ quality: 65 });
  const result = await runCase("visual", bytes, "image/jpeg", width, height, true);
  results.push({ case: "visual", ...result });
  if (width <= 640 && (
    result.http_status !== 200 || result.ok !== true ||
    result.external_vision_allowed !== false || result.raw_qr_payload_retained !== false
  )) {
    baselineFailed = true;
  }
}

console.log(JSON.stringify({
  benchmark: "synthetic-only-supabase-edge-image-resource-v1",
  runtime_endpoint: endpoint,
  baseline_passed: !baselineFailed,
  note: "Large tiers are observational. A bounded incomplete/over-budget result is recorded, not treated as image clearance. No live uploads or external providers are used.",
  results,
}, null, 2));

if (baselineFailed) Deno.exit(1);
