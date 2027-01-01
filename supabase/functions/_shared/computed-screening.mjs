// Deterministic checks for content that does not require model reasoning.
// Never use these signals for automatic sanctions or visibility changes.
export const COMPUTED_SCREENING_VERSION = "computed-screening-v1.1.0";

const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/ig;
const PHONE = /(?:\+?\d[\d .()\-]{7,}\d)/g;
const SECRET = /\b(?:api[_ -]?key|secret|password|access[_ -]?token)\s*[:=]\s*[^\s,;]{8,}/ig;
// Strongly labelled clinical identifiers only. Do not infer identity from ordinary names,
// ages, diagnoses, or dates in a medical vignette.
const PATIENT_IDENTIFIER = /\b(?:MRN|medical\s+record\s+(?:number|no\.?)|patient\s+(?:ID|identifier|number|no\.?))\s*[:#=]\s*[A-Z0-9][A-Z0-9-]{3,23}\b/ig;
const DATE_OF_BIRTH = /\b(?:DOB|date\s+of\s+birth|birth\s+date)\s*[:#=]\s*(?:(?:19|20)\d{2}[-/.](?:0?[1-9]|1[0-2])[-/.](?:0?[1-9]|[12]\d|3[01])|(?:0?[1-9]|1[0-2])[-/.](?:0?[1-9]|[12]\d|3[01])[-/.](?:19|20)\d{2})\b/ig;
const PATIENT_NAME = /\b(?:patient\s+name|name\s+of\s+patient)\s*[:=]\s*[A-Z][A-Z'’-]*(?:[-'][A-Z][A-Z'’-]*)?(?:\s+[A-Z][A-Z'’-]*(?:[-'][A-Z][A-Z'’-]*)?){1,2}\b/ig;
const PROMO = /\b(?:buy now|discount code|use my referral|sign up with my link|crypto giveaway|casino bonus)\b/i;

function hasPattern(pattern, value) {
  pattern.lastIndex = 0;
  const found = pattern.test(value);
  pattern.lastIndex = 0;
  return found;
}

function redactLabelledClinicalValues(value) {
  return value
    .replace(new RegExp(PATIENT_IDENTIFIER.source, PATIENT_IDENTIFIER.flags), " ")
    .replace(new RegExp(DATE_OF_BIRTH.source, DATE_OF_BIRTH.flags), " ")
    .replace(new RegExp(PATIENT_NAME.source, PATIENT_NAME.flags), " ");
}

export function detectTextPii(text) {
  const value = String(text ?? "");
  const signals = [];
  if (hasPattern(EMAIL, value)) signals.push({ category: "possible_email_address", priority: "human_review", explanation: "Text appears to contain an email address.", evidence: "An email-like pattern was detected; the value is intentionally redacted.", uncertainty: "Pattern-based detection can match harmless examples." });
  if (hasPattern(PHONE, redactLabelledClinicalValues(value))) signals.push({ category: "possible_phone_number", priority: "human_review", explanation: "Text appears to contain a phone number.", evidence: "A phone-like numeric pattern was detected; the value is intentionally redacted.", uncertainty: "Pattern-based detection can match medical values or identifiers." });
  if (hasPattern(SECRET, value)) signals.push({ category: "possible_secret_or_credential", priority: "high", explanation: "Text may contain a credential or secret.", evidence: "A credential-label pattern was detected; the value is intentionally redacted.", uncertainty: "Human review is required to distinguish examples from real secrets." });
  if (hasPattern(PATIENT_IDENTIFIER, value)) signals.push({ category: "possible_patient_identifier", priority: "high", explanation: "Text appears to contain a labelled patient or medical-record identifier.", evidence: "An explicit patient-ID/MRN label and identifier-like value were detected; both are intentionally redacted.", uncertainty: "Only explicit label-plus-value patterns are detected; human review is required." });
  if (hasPattern(DATE_OF_BIRTH, value)) signals.push({ category: "possible_patient_date_of_birth", priority: "high", explanation: "Text appears to contain a date of birth after an explicit label.", evidence: "A labelled date-of-birth pattern was detected; the date is intentionally redacted.", uncertainty: "A synthetic example may also match; human review is required." });
  if (hasPattern(PATIENT_NAME, value)) signals.push({ category: "possible_patient_name", priority: "high", explanation: "Text appears to contain a patient name after an explicit label.", evidence: "A patient-name label followed by a name-like value was detected; the value is intentionally redacted.", uncertainty: "Only explicit patient-name labels are detected; human review is required." });
  return signals;
}

export function detectSpamSignals({ title = "", hook = "", explanation = "", tags = [] } = {}) {
  const text = [title, hook, explanation, ...(Array.isArray(tags) ? tags : [])].join("\n");
  const signals = [];
  if (PROMO.test(text)) signals.push({ category: "promotional_spam_pattern", priority: "normal", explanation: "Content contains a common promotional or referral phrase.", evidence: "Matched a deterministic promotional phrase rule.", uncertainty: "A phrase can appear in an educational example; human context is required." });
  const urls = text.match(/https?:\/\/[^\s)]+/ig) || [];
  if (urls.length >= 3) signals.push({ category: "excessive_external_links", priority: "normal", explanation: "Content contains multiple external links.", evidence: `${urls.length} URL patterns detected.`, uncertainty: "Some legitimate references may contain multiple links." });
  return signals;
}

export function buildComputedScreening(post) {
  const pii = detectTextPii([post?.title, post?.hook, post?.explanation, ...(Array.isArray(post?.tags) ? post.tags : [])].join("\n"));
  const spam = detectSpamSignals(post);
  return {
    version: COMPUTED_SCREENING_VERSION,
    privacy_pii: { status: "complete", signals: pii },
    spam_abuse: { status: "complete", signals: spam },
  };
}
