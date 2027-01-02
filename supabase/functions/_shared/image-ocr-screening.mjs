import { detectTextPii } from "./computed-screening.mjs";

export const IMAGE_OCR_SCREENING_VERSION = "image-ocr-text-pii-v1.2.0";

// Conservative aggregate of Tesseract's per-word confidence values.
// Uses the lower decile rather than the mean so a few uncertain words cannot
// be hidden by many easy words. Values are returned as a 0..100 percentage.
// At least three usable words are required; otherwise confidence is unknown.
export function summarizeOcrWordConfidence(items) {
  if (!Array.isArray(items)) return null;
  const scores = items
    .filter((item) => typeof item?.text === "string" && item.text.trim() &&
      Number.isFinite(item.confidence) && item.confidence >= 0 && item.confidence <= 1)
    .map((item) => item.confidence * 100)
    .sort((a, b) => a - b);
  if (scores.length < 3) return null;
  const lowerDecileIndex = Math.floor((scores.length - 1) * 0.1);
  return Math.round(scores[lowerDecileIndex] * 10) / 10;
}


// This adapter deliberately accepts OCR output rather than performing OCR itself.
// It never returns or stores recognized text. OCR is a lossy sensor: low-confidence,
// truncated, empty, unsupported, or failed extraction must remain incomplete.
/** @param {{ status?: string, text?: string, confidence?: number | null, maxCharacters?: number, minimumConfidence?: number }} [options] */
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
  const signals = detectTextPii(text);
  // Positive identifier patterns are actionable even when OCR confidence is low:
  // a possible leak must be sent to a human, not dismissed because the OCR is noisy.
  if (signals.length) {
    return {
      status: "blocked",
      version: IMAGE_OCR_SCREENING_VERSION,
      scope: "recognized_text_only",
      text_characters: text.length,
      confidence: Number.isFinite(confidence) && confidence >= minimumConfidence && confidence <= 100 ? "high" : "unknown_or_low",
      signals,
      external_vision_allowed: false,
      raw_text_retained: false,
      reason: "Potential sensitive information was detected in OCR text.",
    };
  }
  if (!Number.isFinite(confidence) || confidence < minimumConfidence || confidence > 100) {
    return incomplete("OCR confidence is missing or below the conservative preflight threshold.");
  }

  return {
    status: "complete",
    version: IMAGE_OCR_SCREENING_VERSION,
    scope: "recognized_text_only",
    text_characters: text.length,
    confidence: "high",
    signals,
    external_vision_allowed: false,
    raw_text_retained: false,
  };
}

export const IMAGE_OCR_COPYRIGHT_VERSION = "image-ocr-copyright-v1.0.0";

// OCR text is a lossy signal. Only explicit visible rights markers create positive
// review clues; absence of a match never clears an image.
export function inspectOcrTextForCopyright({ status = "incomplete", text = "" } = {}) {
  const value = typeof text === "string" ? text : "";
  if (status !== "complete" || !value.trim() || value.length > 12000) {
    return {
      status: "incomplete",
      version: IMAGE_OCR_COPYRIGHT_VERSION,
      signals: [],
      raw_text_retained: false,
      reason: "OCR text was unavailable, empty, or outside the configured bound.",
    };
  }

  const compatibleOpenLicense = /\bcc[\s-]*by[\s-]*sa\s*4\.0\b|\bcc0\b|\bpublic\s+domain\b/i.test(value);
  const strictRestriction = /\ball\s+rights\s+reserved\b|\bno\s+part\s+of\s+this\s+(?:publication|book|work)\b|\bdo\s+not\s+(?:copy|reproduce|distribute)\b/i.test(value);
  if (compatibleOpenLicense && !strictRestriction) {
    return { status: "incomplete", version: IMAGE_OCR_COPYRIGHT_VERSION, signals: [], raw_text_retained: false, reason: "Compatible open-licence wording detected; OCR absence of other restrictions is not a clearance." };
  }

  const markers = [
    { pattern: /(?:©|\bcopyright\b)\s*(?:(?:19|20)\d{2})?/i, category: "visible_copyright_notice", priority: "high", label: "copyright notice" },
    { pattern: /\ball\s+rights\s+reserved\b/i, category: "visible_all_rights_reserved", priority: "high", label: "all-rights-reserved notice" },
    { pattern: /\bISBN(?:-1[03])?\s*[:#-]?\s*(?:97[89][\s-]?)?[0-9X][0-9X\s-]{8,20}/i, category: "visible_isbn", priority: "medium", label: "ISBN identifier" },
    { pattern: /\b(?:reprinted|reproduced|adapted)\s+from\b|\bused\s+with\s+permission\s+from\b/i, category: "visible_reproduction_credit", priority: "medium", label: "reproduction or permission credit" },
    { pattern: /\bpublished\s+by\s+(?:elsevier|pearson|springer(?:\s+nature)?|mcgraw[- ]hill|wolters\s+kluwer|lippincott|thieme|oxford\s+university\s+press|cambridge\s+university\s+press|f\.?\s*a\.?\s*davis)\b/i, category: "visible_publisher_credit", priority: "medium", label: "publisher credit" },
  ];
  const signals = [];
  for (const marker of markers) {
    if (!marker.pattern.test(value)) continue;
    signals.push({
      category: marker.category,
      priority: marker.priority,
      explanation: "OCR detected a visible rights, publication, ISBN, or reproduction marker in the attached image.",
      evidence: marker.label + " detected in OCR text; exact text withheld.",
      uncertainty: "OCR can misread characters and a rights marker does not establish infringement. A human moderator must inspect the image and verify licence/permission.",
      evidence_source: "local_ocr_text",
    });
  }
  return {
    status: signals.length ? "flagged" : "incomplete",
    version: IMAGE_OCR_COPYRIGHT_VERSION,
    signals: signals.slice(0, 5),
    raw_text_retained: false,
    reason: signals.length ? "Visible publication or rights markers need human review." : "No explicit marker was found; OCR is not a copyright clearance.",
  };
}


// External vision requires all privacy and provider gates, not merely a clean OCR result.
export function isExternalImageVisionAllowed(screening) {
  return screening?.status === "complete" &&
    screening?.external_vision_allowed === true &&
    screening?.text_pii?.status === "complete" &&
    screening?.non_text_pii?.status === "complete" &&
    Array.isArray(screening?.non_text_pii?.signals) &&
    screening.non_text_pii.signals.length === 0 &&
    screening?.provider_approved === true &&
    screening?.image_transfer_approved === true;
}


export const IMAGE_OCR_LAYOUT_VERSION = "image-ocr-layout-v1.0.0";

// Conservative text/geometry heuristic for page-like educational material.
// This does not inspect pixels or illustrations and a negative result is not clearance.
/** @param {{ status?: string, text?: string, dimensions?: { width: number, height: number } | null }} [options] */
export function inspectOcrTextForLayout({ status = "incomplete", text = "", dimensions = null } = {}) {
  if (status !== "complete" || typeof text !== "string" || !text.trim() ||
      text.length > 12000 || !dimensions ||
      !Number.isFinite(dimensions.width) || !Number.isFinite(dimensions.height) ||
      dimensions.width <= 0 || dimensions.height <= 0) {
    return {
      status: "incomplete",
      version: IMAGE_OCR_LAYOUT_VERSION,
      metrics: null,
      signals: [],
      raw_text_retained: false,
      reason: "OCR text or verified image geometry was unavailable.",
    };
  }

  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || [];
  const structuralPatterns = [
    /\bchapter\s+\d+/i,
    /\b(?:fig(?:ure)?|table)\s*\d+(?:[.\-]\d+)?/i,
    /\b(?:references|bibliography|further reading)\b/i,
    /\b(?:learning objectives|key points|clinical features|case study)\b/i,
    /\bISBN(?:-1[03])?\b/i,
    /(?:©|\bcopyright\b)/i,
    /\b(?:published by|all rights reserved)\b/i,
  ];
  const structuralMarkerCount = structuralPatterns.filter(pattern => pattern.test(text)).length;
  const resourcePatterns = [
    /\bsketchy(?:medical|micro|pharm|path)?\b/i,
    /\bfirst aid(?: for the usmle)?\b/i,
    /\bpathoma\b/i,
    /\bboards?\s*(?:&|and)\s*beyond\b/i,
    /\bamboss\b/i,
    /\bosmosis\b/i,
    /\buworld\b/i,
    /\bkaplan\b/i,
    /\blecturio\b/i,
    /\bpicmonic\b/i,
    /\bnetter\b/i,
  ];
  const resourceLabelCount = resourcePatterns.filter(pattern => pattern.test(text)).length;
  const aspectRatio = dimensions.width / dimensions.height;
  const portraitPageGeometry = aspectRatio >= 0.48 && aspectRatio <= 0.88;
  const pageLike = portraitPageGeometry && words.length >= 120 && lines.length >= 10 && structuralMarkerCount >= 2;

  const signals = [];
  if (pageLike) {
    signals.push({
      category: "image_textbook_page_structure",
      priority: "medium",
      explanation: "OCR and image geometry indicate a dense, portrait-oriented page with multiple textbook-style structural markers.",
      evidence: "Page-like text density and structural-marker pattern detected; exact text withheld.",
      uncertainty: "This may be an original study sheet, licensed material, or a legitimate excerpt. The heuristic is not proof of copying or infringement.",
      evidence_source: "local_ocr_layout_heuristic",
    });
  }
  if (pageLike && resourceLabelCount > 0) {
    signals.push({
      category: "commercial_educational_resource_page_candidate",
      priority: "medium",
      explanation: "A known commercial educational-resource label appears within a page-like, text-dense image.",
      evidence: "Commercial-resource label plus page-like structure detected; exact label and text withheld.",
      uncertainty: "A resource name alone is not infringement. Human review must inspect the actual image, licence and permission context.",
      evidence_source: "local_ocr_layout_heuristic",
    });
  }

  return {
    status: "complete",
    version: IMAGE_OCR_LAYOUT_VERSION,
    metrics: {
      text_characters: text.length,
      word_count: words.length,
      line_count: lines.length,
      structural_marker_count: structuralMarkerCount,
      resource_label_count: resourceLabelCount,
      aspect_ratio: Number(aspectRatio.toFixed(3)),
      portrait_page_geometry: portraitPageGeometry,
      page_like_candidate: pageLike,
    },
    signals,
    raw_text_retained: false,
    reason: signals.length ? "Page-like structure needs human review." : "No page-like OCR pattern was detected; absence is not a clearance.",
  };
}
