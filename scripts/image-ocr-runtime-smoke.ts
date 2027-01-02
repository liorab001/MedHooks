import { inspectImageOcr } from "../supabase/functions/_shared/image-ocr-runtime.ts";
import { SYNTHETIC_OCR_PII_IMAGE } from "../tests/fixtures/synthetic-ocr-pii-image.mjs";

// Experimental Deno proof only. This synthetic fixture contains fake MRN/DOB values;
// it is never sourced from a user upload or a live patient record.
const png = Uint8Array.from(
  atob(SYNTHETIC_OCR_PII_IMAGE.base64),
  (char) => char.charCodeAt(0),
);
const result = await inspectImageOcr(png, SYNTHETIC_OCR_PII_IMAGE.mime, {
  width: SYNTHETIC_OCR_PII_IMAGE.width,
  height: SYNTHETIC_OCR_PII_IMAGE.height,
});
if (result.extraction_status !== "complete") {
  throw new Error("Local OCR extraction did not complete.");
}
if (result.status !== "blocked" || result.text_pii?.status !== "blocked") {
  throw new Error("OCR-derived PII preflight did not block the synthetic MRN/DOB fixture.");
}
if (result.layout_status !== "complete" || !result.layout_metrics) {
  throw new Error("OCR-derived layout metrics were not returned.");
}
const serialized = JSON.stringify(result);
if (/TEST123456|1985-04-12/.test(serialized)) {
  throw new Error("OCR-derived PII values leaked into the returned preflight result.");
}
if (!Number.isFinite(result.ocr_confidence_percent) ||
    result.ocr_confidence_percent < 0 || result.ocr_confidence_percent > 100) {
  throw new Error("Local OCR did not return a bounded word-confidence aggregate.");
}
if (result.external_vision_allowed !== false || result.raw_text_retained !== false) {
  throw new Error("OCR must not authorize external vision or retain recognized text.");
}

console.log("Synthetic OCR runtime POC passed: MRN/DOB markers recognized, confidence measured, and sensitive values redacted.");
