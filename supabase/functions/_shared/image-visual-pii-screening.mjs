export const IMAGE_VISUAL_PII_VERSION = "image-visual-pii-v1.2.0";

const DETECTORS = ["qr_code", "barcode_detection", "face_detection"];
const LABELS = {
  qr_code: { category: "qr_code_present", explanation: "A QR code was detected in the image.", evidence: "QR code presence detected locally; encoded payload was discarded." },
  barcode_detection: { category: "barcode_present", explanation: "A non-QR 1D or 2D barcode was detected in the image.", evidence: "Barcode presence detected locally; decoded value was discarded." },
  face_detection: { category: "face_detected", explanation: "A face-like region was detected in the image.", evidence: "Face presence detected locally; no face image, embedding or identity was retained." },
};

export function buildImageVisualPiiScreening({
  qr_code = "incomplete",
  barcode_detection = "not_configured",
  face_detection = "not_configured",
} = {}) {
  const detectors = { qr_code, barcode_detection, face_detection };
  const signals = DETECTORS
    .filter((name) => detectors[name] === "detected")
    .map((name) => ({
      category: LABELS[name].category,
      priority: "high",
      explanation: LABELS[name].explanation,
      evidence: LABELS[name].evidence,
      uncertainty: "Presence is a privacy-review trigger, not proof of identity or misuse. Human review is required.",
      evidence_source: "local_" + name + "_detector",
    }));

  const status = signals.length
    ? "blocked"
    : DETECTORS.every((name) => detectors[name] === "no_match")
      ? "complete"
      : "incomplete";

  return {
    status,
    version: IMAGE_VISUAL_PII_VERSION,
    signals,
    detectors,
    raw_payload_retained: false,
    raw_face_data_retained: false,
    external_vision_allowed: false,
    reason: status === "blocked"
      ? "A possible visual identifier was detected; inspect manually."
      : status === "complete"
        ? "All configured visual-identifier detectors completed without a match."
        : "One or more visual-identifier detectors are unavailable, incomplete or unconfigured; this is not privacy clearance.",
  };
}
