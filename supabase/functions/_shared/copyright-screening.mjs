import { MODERATION_ENGINE_VERSION } from "./moderation-engine.mjs";
import { COMPUTED_SCREENING_VERSION } from "./computed-screening.mjs";
import { isImageVisionQuotaBlocked } from "./image-copyright-vision.mjs";
import { compareImagePerceptualFingerprints, IMAGE_PERCEPTUAL_FINGERPRINT_VERSION } from "./image-perceptual-fingerprint.mjs";

// Shared zero-cost copyright and content-risk screening engine for MedHooks.
// Governing direction: DEC-025, DEC-026, and docs/copyright-governance-plan.md.
//
// Authority boundary (mandatory):
// - Signals returned here are explainable human-review triage aids ONLY.
// - Never treat these signals as final copyright findings, strikes, bans, or automatic deletions.
// - Mere mention of a textbook or commercial study resource in an independently written
//   mnemonic is NOT itself a copyright risk signal.

export const SCREENING_VERSION = "copyright-triage-v1.2.0";
export const IMAGE_METADATA_SCREENING_VERSION = "image-metadata-copyright-v1.0.0";
// Composite version for the local image-derived PII gate. Bump this whenever any
// OCR, face, QR/barcode, model, preprocessing, threshold or privacy-policy input changes.
export const IMAGE_PRIVACY_GATE_VERSION = "image-derived-pii-gate-v1.0.0";
export const IMAGE_MANUAL_REVIEW_RETRY_STATE = "held_for_manual_image_review";

const COMMERCIAL_RESOURCES = [
  { name: "Sketchy", pattern: /\bsketchy(?:\s*(?:micro|pharm|path|medical))?\b/i, visual: true },
  { name: "First Aid", pattern: /\bfirst\s+aid\s+(?:for\s+the\s+usmle|step\s*[123]|team)\b|\bfirst\s+aid\b(?=[\s\S]{0,60}\b(?:usmle|step\s*[12]|page|diagram|table|edition)\b)/i, visual: true },
  { name: "UWorld", pattern: /\buworld\b/i, visual: true },
  { name: "AMBOSS", pattern: /\bamboss\b/i, visual: true },
  { name: "Pathoma", pattern: /\bpathoma\b/i, visual: true },
  { name: "Boards and Beyond", pattern: /\bboards\s*(?:&|and)\s*beyond\b/i, visual: true },
  { name: "Pixorize", pattern: /\bpixorize\b/i, visual: true },
  { name: "Osmosis", pattern: /\bosmosis\.org\b|\bosmosis\s+video\b/i, visual: true },
  { name: "Netter", pattern: /\bnetter(?:'s)?\s+(?:atlas|plate|illustration|diagram)\b|\bnetter(?:'s)?\b(?=[\s\S]{0,40}\b(?:plate|atlas|figure|diagram)\b)/i, visual: true },
  { name: "Robbins", pattern: /\brobbins\s+(?:&|and)?\s*(?:cotran|basic\s+pathology|pathology)\b/i, visual: false },
];

const OPEN_LICENSE_PATTERN =
  /\b(?:cc[\s-]*by(?:[\s-]*sa)?(?:\s*[1-4]\.\d)?|cc0|creative\s+commons|public\s+domain|wikimedia\s+commons)\b/i;

const STRICT_PROPRIETARY_PATTERN =
  /\b(?:all\s+rights\s+reserved|do\s+not\s+(?:distribute|reproduce|copy)|proprietary\s+and\s+confidential|unauthorized\s+reproduction)\b/i;

const COPYRIGHT_MARKER_PATTERNS = [
  { label: "copyright symbol/assertion", regex: /(?:©|\(c\)\s*\d{4}|\bcopyright\s+(?:©|\(c\)\s*)?(?:19|20)\d{2}\b)/i },
  { label: "all-rights-reserved notice", regex: STRICT_PROPRIETARY_PATTERN },
  { label: "book ISBN identifier", regex: /\bISBN(?:-1[03])?\s*[:#]?\s*[0-9X-]{10,17}\b/i },
  {
    label: "publisher reproduction credit",
    regex: /\b(?:reprinted\s+(?:with\s+permission\s+)?from|reproduced\s+from|courtesy\s+of\s+(?:uptodate|elsevier|wolters\s+kluwer|mcgraw[- ]hill|springer|wiley|nejm|amboss|uworld|sketchy))\b/i,
  },
];

const DIRECT_REPRODUCTION_ADMISSION_PATTERN =
  /\b(?:screenshot(?:ted)?\s+(?:from|of)|scanned?\s+(?:from|page)|photo(?:graph)?\s+of\s+(?:my\s+|the\s+)?(?:textbook|book|page|slide|screen)|copied\s+(?:verbatim\s+|directly\s+)?from|taken\s+directly\s+from)\b/i;

const QBANK_METADATA_PATTERN =
  /\b(?:question\s*id\s*[:#]?\s*\d{3,}|educational\s+objective\s*:|correct\s+answer\s*:\s*[A-G]\b|\d{1,2}%\s+answered\s+correctly)\b/i;

const CLINICAL_STEM_QUESTION_PATTERN =
  /\b(?:which\s+of\s+the\s+following\s+is\s+the\s+most\s+(?:likely|appropriate|common)|most\s+appropriate\s+next\s+step\s+in\s+(?:management|diagnosis)|(?:\d{1,2}-year-old|\d{1,2}\s*yo)\s+(?:man|woman|boy|girl|patient|infant)\s+(?:presents|comes|is\s+brought))\b[\s\S]{10,900}\?/i;

const MCQ_CHOICE_LINE_PATTERN =
  /(?:^|\n)\s*(?:\([A-G]\)|[A-G][.)])\s+[A-Za-z0-9][^\n]{2,140}/g;

const TEXTBOOK_CITATION_MARKER_PATTERN =
  /\b(?:fig(?:ure)?\.?\s*\d+[.-]\d+|table\s+\d+[.-]\d+|chapter\s+\d+\s*,\s*pp?\.?\s*\d+)\b/i;

export function stripPlainText(value) {
  return String(value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeScreeningText(value) {
  return stripPlainText(value)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function sha256Hex(value) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  if (!(bytes instanceof Uint8Array)) throw new TypeError("SHA-256 input must be a string or Uint8Array.");
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function computeContentFingerprint({
  title = "",
  hook = "",
  explanation = "",
  tags = [],
  imagePath = null,
  imageSha256 = null,
} = {}) {
  const normalizedTags = Array.isArray(tags)
    ? [...tags].map((tag) => normalizeScreeningText(tag)).filter(Boolean).sort()
    : [];
  // Prefer a digest of the actual image bytes. The path is retained only as a
  // fallback identity for legacy callers that have not downloaded media yet.
  const mediaIdentity = typeof imageSha256 === "string" && /^[a-f0-9]{64}$/i.test(imageSha256)
    ? `sha256:${imageSha256.toLowerCase()}`
    : (typeof imagePath === "string" ? `legacy-path:${imagePath.trim()}` : "");
  const canonical = JSON.stringify([
    normalizeScreeningText(title),
    normalizeScreeningText(hook),
    normalizeScreeningText(explanation),
    normalizedTags,
    mediaIdentity,
  ]);
  return `sha256:${await sha256Hex(canonical)}`;
}

function fnv1a32(input, seed = 0x811c9dc5) {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

// A deterministic bucket selector for opt-in QA sampling only. This is not a
// security primitive and is never used for content or media fingerprints.
export function buildShingles(text, size = 5) {
  const words = normalizeScreeningText(text).split(" ").filter(Boolean);
  const out = new Set();
  for (let i = 0; i + size <= words.length; i += 1) {
    out.add(words.slice(i, i + size).join(" "));
  }
  return out;
}

export function computeShingleSimilarity(a, b) {
  if (!a?.size || !b?.size) return 0;
  // Require at least 3 five-word shingles so short factual titles/acronyms do not collide.
  if (Math.min(a.size, b.size) < 3) return 0;
  let overlap = 0;
  for (const item of a) {
    if (b.has(item)) overlap += 1;
  }
  return overlap / Math.min(a.size, b.size);
}

export function detectImageMime(bytes) {
  if (!(bytes instanceof Uint8Array)) return null;
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP"
  ) return "image/webp";
  return null;
}

export function readImageDimensions(bytes, mime) {
  if (!(bytes instanceof Uint8Array) || !mime) return null;
  if (mime === "image/png") {
    if (bytes.length < 24) return null;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = view.getUint32(16, false);
    const height = view.getUint32(20, false);
    return width > 0 && height > 0 ? { width, height } : null;
  }

  if (mime === "image/jpeg") {
    const sofMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
    let offset = 2;
    while (offset + 4 < bytes.length) {
      if (bytes[offset] !== 0xff) { offset += 1; continue; }
      while (offset < bytes.length && bytes[offset] === 0xff) offset += 1;
      const marker = bytes[offset++];
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (offset + 2 > bytes.length) return null;
      const segmentLength = (bytes[offset] << 8) | bytes[offset + 1];
      if (segmentLength < 2 || offset + segmentLength > bytes.length) return null;
      if (sofMarkers.has(marker)) {
        if (segmentLength < 7) return null;
        const height = (bytes[offset + 3] << 8) | bytes[offset + 4];
        const width = (bytes[offset + 5] << 8) | bytes[offset + 6];
        return width > 0 && height > 0 ? { width, height } : null;
      }
      offset += segmentLength;
    }
    return null;
  }

  if (mime === "image/webp") {
    if (bytes.length < 30) return null;
    const chunk = String.fromCharCode(...bytes.subarray(12, 16));
    if (chunk === "VP8X") {
      const width = 1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16);
      const height = 1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16);
      return width > 0 && height > 0 ? { width, height } : null;
    }
    if (chunk === "VP8L" && bytes[20] === 0x2f) {
      const width = 1 + bytes[21] + ((bytes[22] & 0x3f) << 8);
      const height = 1 + ((bytes[22] & 0xc0) >> 6) + (bytes[23] << 2) + ((bytes[24] & 0x0f) << 10);
      return width > 0 && height > 0 ? { width, height } : null;
    }
    if (chunk === "VP8 " && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      const width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
      const height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;
      return width > 0 && height > 0 ? { width, height } : null;
    }
  }

  return null;
}


export function inspectImageCopyrightMetadata(bytes, mime) {
  const incomplete = (reason) => ({ status: "incomplete", version: IMAGE_METADATA_SCREENING_VERSION, format: mime || null, fields_read: 0, signals: [], reason });
  if (!(bytes instanceof Uint8Array) || !mime) return incomplete("Image bytes or supported MIME type unavailable.");
  const limit = Math.min(bytes.length, 12 * 1024 * 1024);
  let metadataBytesRead = 0;
  const fields = [];
  const decode = (value) => new TextDecoder("utf-8", { fatal: false }).decode(value)
    .replace(/\u0000/g, " ").replace(/[\u0001-\u0008\u000b\u000c\u000e-\u001f]/g, " ")
    .replace(/\s+/g, " ").trim().slice(0, 2048);
  const addField = (label, value) => { const text = decode(value); if (text) fields.push({ label, text }); };

  if (mime === "image/png") {
    if (limit < 8 || String.fromCharCode(...bytes.subarray(0, 8)) !== "\x89PNG\r\n\x1a\n") return incomplete("PNG signature is invalid.");
    let offset = 8;
    let metadataBoundaryReached = false;
    let malformedChunk = false;
    while (offset + 12 <= limit && fields.length < 64) {
      const length = new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getUint32(0, false);
      const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
      if (length > limit - offset - 12) { malformedChunk = true; break; }
      if (type === "tEXt") {
        metadataBytesRead += length;
        if (metadataBytesRead > 256 * 1024) return incomplete("PNG metadata exceeds the local inspection budget.");
        const data = bytes.subarray(offset + 8, offset + 8 + length);
        const separator = data.indexOf(0);
        if (separator > 0) {
          const key = decode(data.subarray(0, separator)).toLowerCase();
          if (["copyright", "author", "description", "source", "title", "comment", "license", "creator"].includes(key)) addField("PNG " + key, data.subarray(separator + 1));
        }
      }
      offset += length + 12;
      if (type === "IEND") { metadataBoundaryReached = true; break; }
    }
    if (malformedChunk || !metadataBoundaryReached) return incomplete("PNG metadata chunks are truncated or exceed the local inspection bound.");
  } else if (mime === "image/jpeg") {
    if (limit < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return incomplete("JPEG signature is invalid.");
    let offset = 2;
    let jpegImageDataReached = false;
    while (offset + 4 <= limit && fields.length < 64) {
      if (bytes[offset] !== 0xff) { offset += 1; continue; }
      while (offset < limit && bytes[offset] === 0xff) offset += 1;
      const marker = bytes[offset++];
      if (marker === 0xda || marker === 0xd9) { jpegImageDataReached = true; break; }
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (offset + 2 > limit) break;
      const length = (bytes[offset] << 8) | bytes[offset + 1];
      if (length < 2 || offset + length > limit) break;
      const data = bytes.subarray(offset + 2, offset + length);
      if (marker === 0xfe) addField("JPEG comment", data);
      if (marker === 0xe1 && data.length > 14 && String.fromCharCode(...data.subarray(0, 6)) === "Exif\u0000\u0000") {
        const tiff = data.subarray(6);
        const endian = String.fromCharCode(tiff[0], tiff[1]);
        if ((endian === "II" || endian === "MM") && tiff.length >= 8) {
          const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
          const little = endian === "II";
          const u16 = (p) => p + 2 <= tiff.length ? view.getUint16(p, little) : 0;
          const u32 = (p) => p + 4 <= tiff.length ? view.getUint32(p, little) : 0;
          const ifd = u32(4);
          if (ifd + 2 <= tiff.length) {
            const count = Math.min(u16(ifd), 128);
            for (let i = 0; i < count; i += 1) {
              const entry = ifd + 2 + i * 12;
              if (entry + 12 > tiff.length) break;
              const tag = u16(entry), type = u16(entry + 2), items = u32(entry + 4);
              if (![0x010e, 0x013b, 0x8298].includes(tag) || type !== 2 || items < 1 || items > 2048) continue;
              const valueOffset = items <= 4 ? entry + 8 : u32(entry + 8);
              if (valueOffset + items <= tiff.length) {
                const label = tag === 0x8298 ? "EXIF Copyright" : tag === 0x013b ? "EXIF Artist" : "EXIF ImageDescription";
                addField(label, tiff.subarray(valueOffset, valueOffset + items));
              }
            }
          }
        }
      }
      offset += length;
    }
    if (!jpegImageDataReached) return incomplete("JPEG metadata segments are truncated or exceed the local inspection bound.");
  } else {
    return incomplete("Metadata parser supports PNG and JPEG only; WebP metadata is not inspected.");
  }

  const markers = [
    { label: "copyright notice", pattern: /(?:©|\(c\)\s*(?:19|20)\d{2}|\bcopyright\b)/i },
    { label: "all-rights-reserved notice", pattern: /\ball\s+rights\s+reserved\b|\bdo\s+not\s+(?:copy|reproduce|distribute)\b/i },
    { label: "publisher or source credit", pattern: /\b(?:reproduced?\s+from|courtesy\s+of|published\s+by|isbn\s*[:#-]?)/i },
    { label: "proprietary watermark", pattern: /\bproprietary\s+(?:material|content|illustration)\b/i },
  ];
  const signals = [];
  for (const field of fields) {
    const compatibleLicenseNote = /\bcc[\s-]*by[\s-]*sa\s*4\.0\b|\bcc0\b|\bpublic\s+domain\b/i.test(field.text);
    const strictRestriction = /\ball\s+rights\s+reserved\b|\bdo\s+not\s+(?:copy|reproduce|distribute)\b/i.test(field.text);
    if (compatibleLicenseNote && !strictRestriction) continue;
    const marker = markers.find((candidate) => candidate.pattern.test(field.text));
    if (!marker) continue;
    signals.push({
      category: "image_embedded_copyright_metadata",
      priority: "medium",
      explanation: "Embedded image metadata contains an explicit copyright, rights-reservation, publisher-credit, or proprietary-material marker.",
      evidence: field.label + ": " + marker.label + " detected; raw metadata value withheld.",
      uncertainty: "Metadata can be stale, user-added, or unrelated to the visible pixels. Verify the image and licence manually; this is not a copyright finding.",
      evidence_source: "embedded_image_metadata",
    });
    break;
  }
  return { status: "complete", version: IMAGE_METADATA_SCREENING_VERSION, format: mime, fields_read: fields.length, signals };
}

function excerptAround(text, matchIndex, matchLength, radius = 48) {
  const clean = stripPlainText(text);
  const start = Math.max(0, matchIndex - radius);
  const end = Math.min(clean.length, matchIndex + matchLength + radius);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < clean.length ? "…" : "";
  return `${prefix}${clean.slice(start, end).trim()}${suffix}`.slice(0, 180);
}

export function isDeterministicQualitySample(postId, salt = "2027-01", sampleRatePercent = 10) {
  if (!postId || sampleRatePercent <= 0) return false;
  const bucket = fnv1a32(`qa-sample:${salt}:${postId}`) % 100;
  return bucket < Math.min(100, Math.max(1, Math.floor(sampleRatePercent)));
}

function highestPriority(signals) {
  if (signals.some((signal) => signal.priority === "high")) return "high";
  if (signals.some((signal) => signal.priority === "medium")) return "medium";
  if (signals.some((signal) => signal.priority === "low")) return "low";
  return "none";
}


export function findPerceptualDuplicateSignals({
  fingerprint = null,
  imageSha256 = null,
  authorId = null,
  postId = null,
  candidates = [],
  currentLayoutMetrics = null,
} = {}) {
  if (fingerprint?.status !== "complete" ||
      fingerprint?.version !== IMAGE_PERCEPTUAL_FINGERPRINT_VERSION ||
      currentLayoutMetrics?.page_like_candidate === true ||
      !Array.isArray(candidates)) return [];

  const signals = [];
  for (const candidate of candidates.slice(0, 150)) {
    if (!candidate?.id || candidate.id === postId || !candidate.author_id || candidate.author_id === authorId) continue;
    const categories = candidate.ai_moderation_categories || {};
    const previousSidecar = categories.image_perceptual_fingerprint;
    const previousFingerprint = previousSidecar?.fingerprint;
    if (previousSidecar?.status !== "complete" || previousFingerprint?.status !== "complete") continue;
    if (categories.image_ocr_screening?.layout_metrics?.page_like_candidate === true) continue;

    const previousSha = categories.copyright_screening?.image_sha256 || categories.image_content_screening?.image_sha256 || null;
    if (imageSha256 && previousSha && imageSha256 === previousSha) continue;

    const comparison = compareImagePerceptualFingerprints(fingerprint, previousFingerprint);
    if (!comparison.match) continue;
    signals.push({
      category: "cross_post_perceptual_image_similarity",
      priority: "medium",
      matching_post_id: candidate.id,
      explanation: "Local perceptual fingerprints suggest a resized, cropped, or re-encoded image may reuse visual material from another contributor.",
      evidence: `Multi-crop pHash/dHash similarity: pHash distance ${comparison.best.p_hash_distance}/64; dHash distance ${comparison.best.d_hash_distance}/4096; matched ${comparison.best.source_region} against ${comparison.best.candidate_region}.`,
      uncertainty: "Perceptual similarity is not proof of copying. Similar diagrams, templates, page layouts, openly licensed images or permissioned reuse can match. A human moderator must inspect both images and verify rights.",
      evidence_source: "local_perceptual_fingerprint",
      fingerprint_version: IMAGE_PERCEPTUAL_FINGERPRINT_VERSION,
    });
    if (signals.length >= 3) break;
  }
  return signals;
}

export async function evaluateCopyrightScreening({
  postId = null,
  authorId = null,
  title = "",
  hook = "",
  explanation = "",
  tags = [],
  imagePath = null,
  imageSha256 = null,
  imageDimensions = null,
  imageBytesLength = null,
  imageMime = null,
  imageMetadataSignals = [],
  imageOcrSignals = [],
  imagePerceptualSignals = [],
  candidates = [],
  enableUnflaggedSampling = false,
  alreadyHumanReviewed = false,
  samplingSalt = "2027-01",
  sampleRatePercent = 10,
} = {}) {
  const plainTitle = stripPlainText(title);
  const plainHook = stripPlainText(hook);
  const plainExplanation = stripPlainText(explanation);
  const rawCombined = [String(title ?? ""), String(hook ?? ""), String(explanation ?? "")]
    .map((part) => part.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(?:p|div|li)>/gi, "\n").replace(/<[^>]*>/g, " "))
    .join("\n\n");
  const plainCombined = [plainTitle, plainHook, plainExplanation].filter(Boolean).join("\n\n");
  const hasImage = Boolean((typeof imagePath === "string" && imagePath.trim()) || imageDimensions);
  const hasCompatibleOpenLicenseNote = OPEN_LICENSE_PATTERN.test(plainCombined);
  const hasStrictProprietaryMarker = STRICT_PROPRIETARY_PATTERN.test(plainCombined);

  const signals = [];
  const contextNotes = [];

  // 1. Copyright notices, ISBNs, publisher credits, or proprietary watermarks in text.
  for (const marker of COPYRIGHT_MARKER_PATTERNS) {
    const match = marker.regex.exec(plainCombined);
    if (!match) continue;
    if (hasCompatibleOpenLicenseNote && !hasStrictProprietaryMarker) {
      contextNotes.push(
        `Compatible open-license attribution noted (${excerptAround(plainCombined, match.index, match[0].length)}).`,
      );
      continue;
    }
    signals.push({
      category: "copyright_or_watermark_marker",
      priority: "high",
      explanation: `Contains a ${marker.label} suggesting copied third-party text or publisher material.`,
      evidence: excerptAround(plainCombined, match.index, match[0].length),
      uncertainty: "Medium — verify whether the material has documented CC BY-SA 4.0-compatible permission.",
    });
    break;
  }

  // 2. Question-bank stem + multiple-choice options or proprietary Q-bank objective markers.
  const qbankMetaMatch = QBANK_METADATA_PATTERN.exec(plainCombined);
  const choiceMatches = rawCombined.match(MCQ_CHOICE_LINE_PATTERN) || [];
  const stemQuestionMatch = CLINICAL_STEM_QUESTION_PATTERN.exec(plainCombined);
  if (qbankMetaMatch || (choiceMatches.length >= 4 && stemQuestionMatch)) {
    const evidenceText = qbankMetaMatch
      ? excerptAround(plainCombined, qbankMetaMatch.index, qbankMetaMatch[0].length)
      : `${choiceMatches.length} multiple-choice options following clinical question stem`;
    signals.push({
      category: "question_bank_reproduction",
      priority: "high",
      explanation: "Resembles a copied question-bank vignette, multiple-choice answer block, or educational objective.",
      evidence: evidenceText,
      uncertainty: "Medium — could be an author-written practice question, but commercial question-bank text is not permitted.",
    });
  }

  // 3. Unusually long, dense textbook-like prose with textbook figure/table citations or lacking mnemonic structure.
  const sentences = plainExplanation
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 25);
  const wordCount = plainExplanation.split(/\s+/).filter(Boolean).length;
  const avgWordsPerSentence = sentences.length > 0 ? wordCount / sentences.length : 0;
  const citationMatch = TEXTBOOK_CITATION_MARKER_PATTERN.exec(plainCombined);
  if (
    (plainExplanation.length >= 950 && citationMatch && sentences.length >= 5) ||
    (plainExplanation.length >= 1350 && sentences.length >= 7 && avgWordsPerSentence >= 20)
  ) {
    signals.push({
      category: "long_verbatim_textbook_prose",
      priority: "medium",
      explanation: "Unusually long, dense academic prose that may be copied verbatim from a textbook or course handout.",
      evidence: citationMatch
        ? `Length ${plainExplanation.length} chars with figure/table reference (${citationMatch[0]})`
        : `Length ${plainExplanation.length} chars across ${sentences.length} dense formal sentences`,
      uncertainty: "High — thorough original student explanations are welcome; human reviewer should check whether the phrasing is original.",
    });
  }

  // 4. Known commercial study resources: contextual signal ONLY, never a blanket ban on mentions.
  const mentionedResources = COMMERCIAL_RESOURCES.filter((resource) => resource.pattern.test(plainCombined));
  const reproductionAdmission = DIRECT_REPRODUCTION_ADMISSION_PATTERN.exec(plainCombined);
  if (reproductionAdmission) {
    const namedList = mentionedResources.map((r) => r.name).join(", ");
    signals.push({
      category: "commercial_resource_reproduction_context",
      priority: "high",
      explanation: namedList
        ? `Text describes a screenshot, scan, or direct copy involving ${namedList}.`
        : "Text describes a screenshot, textbook scan, or direct copy of external study material.",
      evidence: excerptAround(plainCombined, reproductionAdmission.index, reproductionAdmission[0].length),
      uncertainty: "Medium — confirm whether the uploaded expression/media is original or compatibly licensed.",
    });
  } else if (hasImage && mentionedResources.some((resource) => resource.visual)) {
    const visualNames = mentionedResources.filter((r) => r.visual).map((r) => r.name).join(", ");
    signals.push({
      category: "commercial_resource_reproduction_context",
      priority: "medium",
      explanation: `References commercial visual resource (${visualNames}) alongside an attached image.`,
      evidence: `Resource context: ${visualNames}; attached image present`,
      uncertainty: "High — mentioning a resource is permitted; human reviewer should simply verify the attached image is an original diagram rather than a screenshot.",
    });
  } else if (mentionedResources.length > 0) {
    // Explicit DEC-025 / Plan §5 rule: a mere mention in an independently written mnemonic is NOT flagged.
    contextNotes.push(
      `Mentions study resource (${mentionedResources.map((r) => r.name).join(", ")}) without copying indicators — permitted context, not flagged.`,
    );
  }

  // 5. Image page-scan or full-screen/scrolling capture geometry heuristics.
  if (imageDimensions && imageDimensions.width > 0 && imageDimensions.height > 0) {
    const { width, height } = imageDimensions;
    const minSide = Math.min(width, height);
    const maxSide = Math.max(width, height);
    const pageRatio = maxSide / minSide;
    const verticalRatio = height / width;
    const pixels = width * height;

    const looksLikeDocumentPage =
      minSide >= 1000 &&
      maxSide >= 1350 &&
      pixels >= 1_400_000 &&
      pageRatio >= 1.26 &&
      pageRatio <= 1.46;

    const looksLikeTallScrollingCapture =
      height >= 1450 &&
      width >= 450 &&
      verticalRatio >= 1.95;

    if (looksLikeDocumentPage || looksLikeTallScrollingCapture) {
      const sizeKb = Number.isFinite(imageBytesLength) && imageBytesLength > 0
        ? `, ${Math.round(imageBytesLength / 1024)} KB`
        : "";
      signals.push({
        category: "page_scan_or_screenshot_geometry",
        priority: "medium",
        explanation: looksLikeDocumentPage
          ? "Attached image dimensions match full-page document/textbook scan proportions."
          : "Attached image dimensions match a tall scrolling screen capture.",
        evidence: `${width}×${height}px (aspect ratio ${pageRatio.toFixed(2)}${imageMime ? `, ${imageMime}` : ""}${sizeKb})`,
        uncertainty: "High — exported tablet notes and original full-page diagrams can share these dimensions; human visual check required.",
      });
    }
  }

  // 6. Local embedded metadata markers; raw metadata is never persisted.
  if (Array.isArray(imageMetadataSignals)) {
    for (const signal of imageMetadataSignals.slice(0, 4)) {
      if (signal && signal.category === "image_embedded_copyright_metadata") signals.push({ ...signal });
    }
  }

  // 6b. OCR-derived visible rights markers. Copy only fixed, redacted fields.
  const allowedOcrCategories = new Set([
    "visible_copyright_notice",
    "visible_all_rights_reserved",
    "visible_isbn",
    "visible_reproduction_credit",
    "visible_publisher_credit",
    "image_textbook_page_structure",
    "commercial_educational_resource_page_candidate",
  ]);
  if (Array.isArray(imageOcrSignals)) {
    for (const signal of imageOcrSignals.slice(0, 5)) {
      if (!signal || !allowedOcrCategories.has(signal.category)) continue;
      signals.push({
        category: signal.category,
        priority: ["high", "medium", "low"].includes(signal.priority) ? signal.priority : "medium",
        explanation: "OCR detected a visible publication or rights marker in the attached image.",
        evidence: "A redacted OCR rights-marker category was detected; recognized text is not retained.",
        uncertainty: "OCR may misread text and a rights marker does not establish infringement. A human moderator must inspect the image and verify licence/permission.",
        evidence_source: "local_ocr_text",
      });
    }
  }

  // 6c. Local perceptual similarity. This is a conservative clue, not proof.
  if (Array.isArray(imagePerceptualSignals)) {
    for (const signal of imagePerceptualSignals.slice(0, 3)) {
      if (!signal || signal.category !== "cross_post_perceptual_image_similarity" || !signal.matching_post_id) continue;
      signals.push({
        category: signal.category,
        priority: "medium",
        matching_post_id: signal.matching_post_id,
        explanation: "Local perceptual fingerprints suggest a transformed image may reuse visual material from another contributor.",
        evidence: typeof signal.evidence === "string" ? signal.evidence : "Perceptual image similarity detected; exact image hashes are withheld.",
        uncertainty: "Similarity is not proof of copying. Human moderator must inspect both images and verify licence/permission.",
        evidence_source: "local_perceptual_fingerprint",
      });
    }
  }

  // 7. Exact cross-contributor image-byte reuse. A match is a duplicate clue,
  // not a copyright conclusion; lawful shared/licensed images are possible.
  if (typeof imageSha256 === "string" && /^[a-f0-9]{64}$/i.test(imageSha256) && Array.isArray(candidates)) {
    const duplicate = candidates.find((candidate) =>
      candidate &&
      (!postId || candidate.id !== postId) &&
      (!authorId || !candidate.author_id || candidate.author_id !== authorId) &&
      candidate.image_path &&
      candidate.ai_moderation_categories?.copyright_screening?.image_sha256 === imageSha256
    );
    if (duplicate) {
      signals.push({
        category: "cross_post_exact_image_duplicate",
        priority: "medium",
        explanation: "The attached image bytes exactly match an image already used in another contributor's post.",
        evidence: "SHA-256 exact image-byte match with post " + duplicate.id,
        uncertainty: "Exact byte equality proves reuse, not infringement. The image may be openly licensed, permissioned, or legitimately shared; inspect both posts and their licensing context.",
        similar_post_id: duplicate.id,
        evidence_source: "local_sha256_exact_match",
      });
    }
  }

  // 8. Cross-contributor phrase-shingle overlap.
  if (Array.isArray(candidates) && candidates.length > 0) {
    const sourceShingles = buildShingles(plainCombined);
    let bestMatch = null;
    for (const candidate of candidates) {
      if (!candidate || (postId && candidate.id === postId)) continue;
      if (authorId && candidate.author_id && candidate.author_id === authorId) continue;
      const candidateText = [candidate.title, candidate.hook, candidate.explanation]
        .map((value) => stripPlainText(value))
        .filter(Boolean)
        .join(" ");
      const score = computeShingleSimilarity(sourceShingles, buildShingles(candidateText));
      if (score >= 0.72 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: candidate.id, score };
      }
    }
    if (bestMatch) {
      signals.push({
        category: "cross_post_similarity",
        priority: "medium",
        explanation: "High five-word phrase overlap with another contributor's mnemonic.",
        evidence: `Overlap ${(bestMatch.score * 100).toFixed(0)}% with post ${bestMatch.id}`,
        uncertainty: "Medium — overlap can reflect standard medical lists or copied expression; compare both posts before acting.",
        similar_post_id: bestMatch.id,
        similarity_score: Number(bestMatch.score.toFixed(3)),
      });
    }
  }

  const flagged = signals.length > 0;
  const sampledUnflagged =
    !flagged &&
    enableUnflaggedSampling === true &&
    !alreadyHumanReviewed &&
    isDeterministicQualitySample(postId, samplingSalt, sampleRatePercent);

  const reviewPriority = flagged
    ? highestPriority(signals)
    : (sampledUnflagged ? "sample" : "none");

  const summary = flagged
    ? signals.map((signal) => signal.explanation).join(" ")
    : (sampledUnflagged
        ? "Unflagged post selected for periodic human quality-assurance spot check (no risk signal detected)."
        : null);

  const contentFingerprint = await computeContentFingerprint({
    title,
    hook,
    explanation,
    tags,
    imagePath,
    imageSha256,
  });

  return {
    screening_version: SCREENING_VERSION,
    screened_at: new Date().toISOString(),
    content_fingerprint: contentFingerprint,
    image_sha256: typeof imageSha256 === "string" ? imageSha256 : null,
    flagged,
    review_priority: reviewPriority,
    summary,
    signals,
    context_notes: contextNotes,
    sampled_unflagged: sampledUnflagged,
    authority_note: "Advisory triage signal only — human moderators retain all publication and copyright decisions.",
  };
}

export async function shouldRescreenPost(post, {
  currentVersion = SCREENING_VERSION,
  force = false,
} = {}) {
  if (force) return { rescreen: true, reason: "forced" };
  const existingCategories = post?.ai_moderation_categories && typeof post.ai_moderation_categories === "object"
    ? post.ai_moderation_categories
    : {};
  if (existingCategories.pending_ai_audit_signal?.id) {
    return { rescreen: true, reason: "pending_audit_signal_retry" };
  }
  const categories = existingCategories;
  const safetyStatus = categories.status || "";
  if (!["complete", "patrol_complete"].includes(safetyStatus)) {
    return { rescreen: true, reason: "prior_safety_screen_incomplete" };
  }
  const policyScreening = categories.policy_screening;
  if (!policyScreening || policyScreening.engine_version !== MODERATION_ENGINE_VERSION) {
    return { rescreen: true, reason: "moderation_engine_version_updated" };
  }
  const computedScreening = categories.computed_screening;
  if (!computedScreening || computedScreening.version !== COMPUTED_SCREENING_VERSION) {
    return { rescreen: true, reason: "computed_screening_version_updated" };
  }
  const previous = categories.copyright_screening;
  const imageScreen = categories.image_content_screening;
  const quotaBlockedForSameImage = post?.image_path &&
    isImageVisionQuotaBlocked(imageScreen) &&
    imageScreen?.image_sha256 &&
    imageScreen.image_sha256 === previous?.image_sha256;
  const imageMediaChanged = Boolean(post?.image_path && imageScreen?.image_sha256 &&
    previous?.image_sha256 && imageScreen.image_sha256 !== previous.image_sha256);
  if (imageMediaChanged) {
    return { rescreen: true, reason: "image_media_changed" };
  }
  const privacyHeldForSameImage = Boolean(
    post?.image_path &&
    imageScreen?.status === "incomplete" &&
    imageScreen?.blocked_by_privacy_gate === true &&
    imageScreen?.retry_state === IMAGE_MANUAL_REVIEW_RETRY_STATE &&
    imageScreen?.privacy_gate_version === IMAGE_PRIVACY_GATE_VERSION &&
    typeof imageScreen?.image_sha256 === "string" && imageScreen.image_sha256.length === 64 &&
    imageScreen.image_sha256 === previous?.image_sha256
  );
  if (post?.image_path && !quotaBlockedForSameImage && !privacyHeldForSameImage &&
      (!imageScreen || imageScreen.version !== "image-copyright-vision-v1.0.0" || imageScreen.status !== "complete")) {
    return { rescreen: true, reason: "image_vision_incomplete_or_outdated" };
  }
  if (!previous || typeof previous !== "object") {
    return { rescreen: true, reason: "missing_copyright_screen" };
  }
  const currentFingerprint = await computeContentFingerprint({
    title: post?.title,
    hook: post?.hook,
    explanation: post?.explanation,
    tags: post?.tags,
    imagePath: post?.image_path,
    imageSha256: previous.image_sha256,
  });
  if (previous.content_fingerprint !== currentFingerprint) {
    return { rescreen: true, reason: "content_changed" };
  }
  if (previous.screening_version !== currentVersion) {
    return { rescreen: true, reason: "screening_version_updated" };
  }
  if (privacyHeldForSameImage) {
    return { rescreen: false, reason: "image_privacy_held_for_manual_review", contentFingerprint: currentFingerprint };
  }
  if (quotaBlockedForSameImage) {
    return { rescreen: false, reason: "image_vision_quota_blocked", contentFingerprint: currentFingerprint };
  }
  return { rescreen: false, reason: "up_to_date", contentFingerprint: currentFingerprint };
}

export function reconcileWithHumanReview(post, newScreening) {
  const categories = post?.ai_moderation_categories && typeof post.ai_moderation_categories === "object"
    ? post.ai_moderation_categories
    : {};
  const previous = categories.copyright_screening;
  const hadHumanClearance =
    Boolean(post?.moderation_reviewed_at) &&
    post?.copyright_risk_flagged === false;

  if (!newScreening.flagged) {
    return {
      effectiveCopyrightFlag: false,
      shouldEmitAuditAlert: false,
      suppressedByHumanClearance: false,
    };
  }

  const prevCategories = new Set(
    Array.isArray(previous?.signals) ? previous.signals.map((signal) => signal.category) : [],
  );
  const newCategories = newScreening.signals.map((signal) => signal.category);
  const hasMateriallyNewCategory = newCategories.some((category) => !prevCategories.has(category));
  const sameContentAsPrevious = previous?.content_fingerprint === newScreening.content_fingerprint;

  // Respect prior human clearance on unchanged content unless a materially new signal category emerged.
  if (hadHumanClearance && sameContentAsPrevious && !hasMateriallyNewCategory) {
    return {
      effectiveCopyrightFlag: false,
      shouldEmitAuditAlert: false,
      suppressedByHumanClearance: true,
    };
  }

  // Deduplicate repeated patrol alerts when the post is already flagged for the same content & categories.
  const alreadyFlaggedSameSignals =
    post?.copyright_risk_flagged === true &&
    sameContentAsPrevious &&
    !hasMateriallyNewCategory;

  return {
    effectiveCopyrightFlag: true,
    shouldEmitAuditAlert: !alreadyFlaggedSameSignals,
    suppressedByHumanClearance: false,
  };
}

export async function selectPatrolBatch(posts, {
  limit = 60,
  refreshAfterMs = 14 * 24 * 60 * 60 * 1000,
  nowMs = Date.now(),
  force = false,
} = {}) {
  if (!Array.isArray(posts) || limit <= 0) return [];
  const needsImmediate = [];
  const needsPeriodicRefresh = [];

  for (const post of posts) {
    const decision = await shouldRescreenPost(post, { force });
    const categories = post?.ai_moderation_categories && typeof post.ai_moderation_categories === "object"
      ? post.ai_moderation_categories
      : {};
    const lastScreenedIso =
      categories.copyright_screening?.screened_at ||
      categories.patrol_at ||
      null;
    const lastScreenedMs = lastScreenedIso ? Date.parse(lastScreenedIso) : 0;
    const sortTime = Number.isFinite(lastScreenedMs) ? lastScreenedMs : 0;

    if (decision.rescreen) {
      needsImmediate.push({ post, sortTime, reason: decision.reason });
    } else if (decision.reason === "image_vision_quota_blocked") {
      // Do not turn an exhausted provider quota into a recurring scheduled API call.
      // An explicit targeted retry or force=true is required after quota is restored.
      continue;
    } else if (decision.reason === "image_privacy_held_for_manual_review") {
      // The exact same image is already waiting for a human moderator. Do not spend
      // another patrol cycle on it, even when the periodic refresh interval expires.
      // A new image/detector-policy version or an authorized explicit retry reopens it.
      continue;
    } else if (!lastScreenedMs || nowMs - lastScreenedMs >= refreshAfterMs) {
      needsPeriodicRefresh.push({ post, sortTime, reason: "periodic_refresh" });
    }
  }

  needsImmediate.sort((a, b) => a.sortTime - b.sortTime);
  needsPeriodicRefresh.sort((a, b) => a.sortTime - b.sortTime);

  return [...needsImmediate, ...needsPeriodicRefresh]
    .slice(0, limit)
    .map((entry) => ({ post: entry.post, reason: entry.reason }));
}
