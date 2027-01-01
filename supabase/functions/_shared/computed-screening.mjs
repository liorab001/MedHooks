// Deterministic checks for content that does not require model reasoning.
// Never use these signals for automatic sanctions or visibility changes.
export const COMPUTED_SCREENING_VERSION = "computed-screening-v1.0.0";

const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/ig;
const PHONE = /(?:\+?\d[\d .()\-]{7,}\d)/g;
const SECRET = /\b(?:api[_ -]?key|secret|password|access[_ -]?token)\s*[:=]\s*[^\s,;]{8,}/ig;
const PROMO = /\b(?:buy now|discount code|use my referral|sign up with my link|crypto giveaway|casino bonus)\b/i;

export function detectTextPii(text) {
  const value = String(text ?? "");
  const signals = [];
  if (EMAIL.test(value)) signals.push({ category: "possible_email_address", priority: "human_review", explanation: "Text appears to contain an email address.", evidence: "An email-like pattern was detected; the value is intentionally redacted.", uncertainty: "Pattern-based detection can match harmless examples." });
  EMAIL.lastIndex = 0;
  if (PHONE.test(value)) signals.push({ category: "possible_phone_number", priority: "human_review", explanation: "Text appears to contain a phone number.", evidence: "A phone-like numeric pattern was detected; the value is intentionally redacted.", uncertainty: "Pattern-based detection can match medical values or identifiers." });
  PHONE.lastIndex = 0;
  if (SECRET.test(value)) signals.push({ category: "possible_secret_or_credential", priority: "high", explanation: "Text may contain a credential or secret.", evidence: "A credential-label pattern was detected; the value is intentionally redacted.", uncertainty: "Human review is required to distinguish examples from real secrets." });
  SECRET.lastIndex = 0;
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
