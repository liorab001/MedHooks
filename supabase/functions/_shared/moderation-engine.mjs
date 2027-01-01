// Shared moderation-result contract. Policy modules remain independently versioned.
// This file contains orchestration/normalization only; it does not make moderation decisions.
export const MODERATION_ENGINE_VERSION = "moderation-engine-v1.2.0";

// DEC-031: only text-only submissions may use the automatic publication path.
// An image always requires an authenticated human moderator to inspect and approve it,
// even if every advisory detector happens to return a clean/complete result.
export function shouldAutoPublishSubmission({ imagePath = null, safetyClear = false, policyScreening = null } = {}) {
  const hasImage = typeof imagePath === "string" && imagePath.trim().length > 0;
  return !hasImage && safetyClear === true && policyScreening?.eligible_under_required_gate === true;
}

export const MODERATION_POLICY_IDS = Object.freeze([
  "safety",
  "image_safety",
  // Local image modules are first-class policy modules, not caller-only metadata.
  // Keep their independent states/versions/signals visible to Manage posts.
  "image_ocr",
  "image_text_pii",
  "image_nontext_pii",
  "image_layout",
  "image_perceptual_duplicate",
  "copyright",
  "medical_accuracy",
  "spam_abuse",
  "privacy_pii",
  "image_geometry",
  "image_content",
]);

// The local image PII detectors use "blocked" for a completed positive match.
// In the shared policy envelope, completion state and risk outcome are separate:
// the module is complete, and its redacted signal routes the image to human review.
export function imagePiiPolicyModuleStatus(detectorStatus) {
  return detectorStatus === "blocked" ? "complete" : detectorStatus;
}

const VALID_STATES = new Set([
  "complete",
  "failed",
  "incomplete",
  "not_configured",
  "not_applicable",
]);

function normalizeModule(moduleId, raw = {}) {
  const proposed = typeof raw.status === "string" ? raw.status : "failed";
  const status = VALID_STATES.has(proposed) ? proposed : "failed";
  const signals = Array.isArray(raw.signals)
    ? raw.signals.filter((signal) => signal && typeof signal === "object" && !Array.isArray(signal))
        .map((signal) => ({ ...signal }))
    : [];

  return {
    module_id: moduleId,
    status,
    required: raw.required === true,
    // Required policy signals block automatic publication by default (safety/copyright).
    // Advisory modules such as future medical-accuracy triage can opt out so the post
    // remains visible while the signal enters the human review queue.
    blocks_publication_on_signal: raw.blocksPublicationOnSignal === undefined
      ? raw.required === true
      : raw.blocksPublicationOnSignal === true,
    policy_version: typeof raw.version === "string" ? raw.version : null,
    summary: typeof raw.summary === "string" ? raw.summary : null,
    signals,
    failure_reason: status === "failed" || status === "incomplete"
      ? (typeof raw.failureReason === "string" ? raw.failureReason : "Screening did not complete.")
      : null,
  };
}

/**
 * Builds a shared multi-policy result envelope.
 *
 * Missing modules are explicitly "not_configured", never "clear".
 * A signal is advisory only and cannot execute a moderation action.
 */
export function buildModerationEnvelope({
  contentFingerprint = null,
  modules = [],
  screenedAt = new Date().toISOString(),
} = {}) {
  if (!Array.isArray(modules)) {
    throw new TypeError("Moderation modules must be supplied as an array.");
  }

  const supplied = new Map();
  for (const raw of modules) {
    if (!raw || typeof raw !== "object" || typeof raw.id !== "string" || !MODERATION_POLICY_IDS.includes(raw.id)) {
      throw new TypeError("Each moderation module must have a recognized string id.");
    }
    if (supplied.has(raw.id)) {
      throw new TypeError(`Duplicate moderation module: ${raw.id}`);
    }
    supplied.set(raw.id, raw);
  }

  const normalized = MODERATION_POLICY_IDS.map((id) => normalizeModule(id, supplied.get(id) || {
    status: "not_configured",
    required: false,
    version: null,
    summary: "This moderation capability is not configured.",
  }));

  const moduleMap = Object.fromEntries(normalized.map((module) => [module.module_id, module]));
  const required = normalized.filter((module) => module.required);
  const requiredModulesComplete = required.every((module) =>
    module.status === "complete" || module.status === "not_applicable"
  );
  const failedRequiredModules = required
    .filter((module) => module.status === "failed" || module.status === "incomplete")
    .map((module) => module.module_id);
  const reviewRequired = normalized.some((module) => module.signals.length > 0);
  const blockingSignalModules = normalized
    .filter((module) => module.blocks_publication_on_signal && module.signals.length > 0)
    .map((module) => module.module_id);
  const unconfiguredModules = normalized
    .filter((module) => module.status === "not_configured")
    .map((module) => module.module_id);
  const allModulesConfigured = unconfiguredModules.length === 0;

  let overallStatus = "complete_clear";
  if (failedRequiredModules.length) overallStatus = "incomplete";
  else if (reviewRequired) overallStatus = "review_required";
  else if (!allModulesConfigured) overallStatus = "partial";

  const signals = normalized.flatMap((module) => module.signals.map((signal) => ({
    ...signal,
    module_id: module.module_id,
    policy_version: module.policy_version,
  })));

  return {
    engine_version: MODERATION_ENGINE_VERSION,
    content_fingerprint: typeof contentFingerprint === "string" ? contentFingerprint : null,
    screened_at: screenedAt,
    overall_status: overallStatus,
    required_modules_complete: requiredModulesComplete,
    publication_blocked_by_signals: blockingSignalModules.length > 0,
    blocking_signal_modules: blockingSignalModules,
    eligible_under_required_gate: requiredModulesComplete && blockingSignalModules.length === 0,
    review_required: reviewRequired,
    failed_required_modules: failedRequiredModules,
    unconfigured_modules: unconfiguredModules,
    modules: moduleMap,
    signals,
    authority_note: "Advisory screening result only. Human moderators retain all consequential moderation decisions.",
  };
}

export async function deterministicAuditUuid(parts) {
  const canonical = Array.isArray(parts) ? JSON.stringify(parts) : String(parts ?? "");
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical)));
  const bytes = digest.slice(0, 16);
  // Mark this as a deterministic version-5-style UUID and apply the RFC variant.
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
