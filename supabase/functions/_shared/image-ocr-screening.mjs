import { detectTextPii } from "./computed-screening.mjs";

export const IMAGE_OCR_SCREENING_VERSION = "image-ocr-text-pii-v1.0.0";

// This adapter deliberately accepts OCR output rather than performing OCR itself.
// It never returns or stores recognized text. OCR is a lossy sensor: low-confidence,
// truncated, empty, unsupported, or failed extraction must remain incomplete.
export function inspectOcrTextForImagePii({
  status = "incomplete",
  text = "",
  confidence = null,
  maxCharacters = 12000,
  minimumConfidence = 80,
} = {}) {
  const incomplete = (reason) => ({
    status: "incomplete",
    version: IMAGE_OCR_SCREENING_VERSION,
    scope: "recognized_text_only",
    text_characters: 0,
    confidence: null,
    signals: [],
    external_vision_allowed: false,
    raw_text_retained: false,
    reason,
  });

  if (status !== "complete") return incomplete("OCR extraction did not complete.");
  if (typeof text !== "string" || !text.trim()) {
    return incomplete("OCR returned no usable text; absence of text cannot be inferred.");
  }
  if (!Number.isInteger(maxCharacters) || maxCharacters < 1 || text.length > maxCharacters) {
    return incomplete("OCR output is outside the configured text-length bound.");
  }
  if (!Number.isFinite(confidence) || confidence < minimumConfidence || confidence > 100) {
    return incomplete("OCR confidence is missing or below the conservative preflight threshold.");
  }

  const signals = detectTextPii(text);
  return {
    status: signals.length ? "blocked" : "complete",
    version: IMAGE_OCR_SCREENING_VERSION,
    scope: "recognized_text_only",
    text_characters: text.length,
    confidence: "high",
    signals,
    external_vision_allowed: false,
    raw_text_retained: false,
    ...(signals.length ? { reason: "Potential sensitive information was detected in OCR text." } : {}),
  };
}
