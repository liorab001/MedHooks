// Contract for separately bounded, local-only image detector jobs.
// Results deliberately contain only status and redacted signal categories.
export const IMAGE_DETECTOR_JOB_CONTRACT_VERSION = "image-detector-job-contract-v1.0.0";

export const REQUIRED_IMAGE_DETECTOR_IDS = Object.freeze([
  "ocr",
  "face",
  "qr_barcode",
  "fingerprint",
]);

const DETECTOR_IDS = new Set(REQUIRED_IMAGE_DETECTOR_IDS);
const JOB_STATUSES = new Set([
  "complete",
  "blocked",
  "detected",
  "no_match",
  "no_match_unverified",
  "incomplete",
  "unavailable",
  "failed",
  "skipped",
]);
const VERSION_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,80}$/;
const SHA256_PATTERN = /^[a-f0-9]{64}$/i;
const SIGNAL_PATTERN = /^[a-z0-9][a-z0-9_]{0,80}$/;

function normalizedSha256(value) {
  const sha256 = typeof value === "string" ? value.toLowerCase() : "";
  if (!SHA256_PATTERN.test(sha256)) {
    throw new TypeError("An image SHA-256 is required for an idempotent detector job.");
  }
  return sha256;
}

function validVersion(value, label) {
  if (typeof value !== "string" || !VERSION_PATTERN.test(value)) {
    throw new TypeError(`A valid ${label} is required for an idempotent detector job.`);
  }
  return value;
}

function validDetectorId(value) {
  if (typeof value !== "string" || !DETECTOR_IDS.has(value)) {
    throw new TypeError("Unsupported image detector ID.");
  }
  return value;
}

export function createImageDetectorResultKey({
  imageSha256,
  detectorId,
  detectorVersion,
  configVersion,
}) {
  const sha256 = normalizedSha256(imageSha256);
  const id = validDetectorId(detectorId);
  const version = validVersion(detectorVersion, "detector version");
  const config = validVersion(configVersion, "detector config version");
  return `${sha256}:${id}:${version}:${config}`;
}

export function buildImageDetectorJobResult({
  imageSha256,
  detectorId,
  detectorVersion,
  configVersion,
  status,
  signalCategories = [],
  elapsedMs = null,
}) {
  const sha256 = normalizedSha256(imageSha256);
  const id = validDetectorId(detectorId);
  const version = validVersion(detectorVersion, "detector version");
  const config = validVersion(configVersion, "detector config version");
  if (!JOB_STATUSES.has(status)) {
    throw new TypeError("Unsupported image detector job status.");
  }

  const categories = Array.isArray(signalCategories)
    ? [...new Set(signalCategories
      .filter((category) => typeof category === "string" && SIGNAL_PATTERN.test(category))
      .slice(0, 32))]
    : [];
  const elapsed = Number.isFinite(elapsedMs) && elapsedMs >= 0
    ? Math.min(120_000, Math.round(elapsedMs))
    : null;

  return {
    result_key: createImageDetectorResultKey({
      imageSha256: sha256,
      detectorId: id,
      detectorVersion: version,
      configVersion: config,
    }),
    image_sha256: sha256,
    detector_id: id,
    detector_version: version,
    config_version: config,
    status,
    signal_categories: categories,
    elapsed_ms: elapsed,
    raw_data_retained: false,
    external_vision_allowed: false,
  };
}

// Reuse every result for an identical detector/config/input tuple, including an
// incomplete result. A failed job must not re-run forever on every patrol tick;
// explicit retry or a version/config/hash change is required to reopen it.
export function shouldReuseImageDetectorJobResult(existing, identity, force = false) {
  if (force || !existing || existing.raw_data_retained !== false ||
      existing.external_vision_allowed !== false) {
    return false;
  }
  try {
    const expectedKey = createImageDetectorResultKey(identity);
    return existing.result_key === expectedKey &&
      existing.image_sha256 === String(identity.imageSha256).toLowerCase();
  } catch {
    return false;
  }
}

export function aggregateImageDetectorJobResults({ imageSha256, results = [] }) {
  const sha256 = normalizedSha256(imageSha256);
  if (!Array.isArray(results)) {
    throw new TypeError("Image detector results must be an array.");
  }

  const matching = results.filter((result) =>
    result && result.image_sha256 === sha256 &&
    DETECTOR_IDS.has(result.detector_id) &&
    JOB_STATUSES.has(result.status)
  );
  const matchesById = new Map();
  for (const result of matching) {
    const list = matchesById.get(result.detector_id) || [];
    list.push(result);
    matchesById.set(result.detector_id, list);
  }

  const detectorStatuses = {};
  const missingOrDuplicate = [];
  const incomplete = [];
  const positiveSignalCategories = new Set();
  for (const detectorId of REQUIRED_IMAGE_DETECTOR_IDS) {
    const matches = matchesById.get(detectorId) || [];
    if (matches.length !== 1) {
      detectorStatuses[detectorId] = matches.length ? "duplicate_result" : "missing";
      missingOrDuplicate.push(detectorId);
      incomplete.push(detectorId);
      continue;
    }

    const result = matches[0];
    detectorStatuses[detectorId] = result.status;
    if (result.status === "incomplete" || result.status === "unavailable" ||
        result.status === "failed" || result.status === "skipped" ||
        result.status === "no_match" || result.status === "no_match_unverified") {
      incomplete.push(detectorId);
    }
    for (const category of Array.isArray(result.signal_categories) ? result.signal_categories : []) {
      if (typeof category === "string" && SIGNAL_PATTERN.test(category)) {
        positiveSignalCategories.add(category);
      }
    }
    if (result.status === "detected" || result.status === "blocked") {
      positiveSignalCategories.add(`${detectorId}_positive`);
    }
  }

  const positive = positiveSignalCategories.size > 0;
  // There is intentionally no "clear" outcome. A no-match, even from all four
  // jobs, remains incomplete until separately validated privacy criteria exist.
  return {
    contract_version: IMAGE_DETECTOR_JOB_CONTRACT_VERSION,
    image_sha256: sha256,
    status: positive ? "review_required" : "incomplete",
    detector_statuses: detectorStatuses,
    missing_or_duplicate_detector_ids: missingOrDuplicate,
    incomplete_detector_ids: incomplete,
    signal_categories: [...positiveSignalCategories].sort(),
    required_detector_count: REQUIRED_IMAGE_DETECTOR_IDS.length,
    received_detector_count: REQUIRED_IMAGE_DETECTOR_IDS.length - missingOrDuplicate.length,
    raw_data_retained: false,
    external_vision_allowed: false,
    auto_publish_allowed: false,
  };
}
