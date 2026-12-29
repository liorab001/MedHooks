const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeTagKey } = require("../tag-normalization.js");

test("normalizes case, hashes, whitespace, and underscores", () => {
  assert.equal(normalizeTagKey("  ##Beta Blockers "), "beta-blocker");
  assert.equal(normalizeTagKey("BETA_blockers"), "beta-blocker");
  assert.equal(normalizeTagKey("Pharmacology"), "pharmacology");
});

test("normalizes common regular plurals conservatively", () => {
  assert.equal(normalizeTagKey("antibiotics"), "antibiotic");
  assert.equal(normalizeTagKey("diuretics"), "diuretic");
  assert.equal(normalizeTagKey("arteries"), "artery");
  assert.equal(normalizeTagKey("classes"), "class");
});

test("preserves words and medical terms that naturally end in s", () => {
  for (const term of [
    "stress", "sepsis", "cns", "ans", "diabetes",
    "lupus", "gastritis", "arthritis", "cirrhosis",
    "triceps", "biceps", "quadriceps", "aids",
    "ards", "sars", "mers", "pcos", "pots",
    "species", "news", "bias", "alias", "gas"
  ]) {
    assert.equal(normalizeTagKey(term), term, "unexpected normalization for " + term);
  }
});

test("is idempotent and returns an empty key for empty input", () => {
  const values = ["beta-blockers", "renal", "gastritis", "CNS", "antibiotics"];
  for (const value of values) {
    const once = normalizeTagKey(value);
    assert.equal(normalizeTagKey(once), once);
  }
  assert.equal(normalizeTagKey("   "), "");
  assert.equal(normalizeTagKey("###"), "");
  assert.equal(normalizeTagKey("x".repeat(81)), "");
});
