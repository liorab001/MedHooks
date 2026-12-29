const test = require("node:test");
const assert = require("node:assert/strict");
const { matchesMnemonic, getSearchSuggestions } = require("../search-utils.js");
const { normalizeTagKey } = require("../tag-normalization.js");

const sample = [
  {
    id: "MH-201",
    title: "Renal physiology",
    hook: "Remember the cucumber trick for collecting a sample",
    explanation: "A cucumber appears in the mnemonic story, but it is not the medical topic.",
    tags: ["nephrology", "urinalysis"]
  },
  {
    id: "MH-202",
    title: "Autonomic pharmacology",
    hook: "Beta blockers slow the heart",
    explanation: "A separate explanation about receptors.",
    tags: ["pharmacology", "cardiology"]
  }
];

test("content search finds a word that is not one of the post tags", () => {
  assert.equal(matchesMnemonic(sample[0], "cucumber", true, normalizeTagKey), true);
  assert.equal(matchesMnemonic(sample[0], "cucumber", false, normalizeTagKey), false);
});

test("multi-word content searches match terms across a post", () => {
  assert.equal(matchesMnemonic(sample[0], "renal cucumber", true, normalizeTagKey), true);
  assert.equal(matchesMnemonic(sample[0], "renal cucumber", false, normalizeTagKey), false);
});

test("tag search remains available when content search is disabled", () => {
  assert.equal(matchesMnemonic(sample[1], "pharma", false, normalizeTagKey), true);
  assert.equal(matchesMnemonic(sample[1], "receptors", false, normalizeTagKey), false);
});

test("overlong search input does not match every tag", () => {
  assert.equal(matchesMnemonic(sample[1], "x".repeat(90), false, normalizeTagKey), false);
});

test("prefix autocomplete suggests words from post content and tags", () => {
  const suggestions = getSearchSuggestions(sample, "cuc", true);
  assert.equal(suggestions[0].term, "cucumber");
  assert.equal(suggestions[0].postCount, 1);
});

test("tag-only autocomplete excludes words found only in post content", () => {
  const suggestions = getSearchSuggestions(sample, "cuc", false);
  assert.equal(suggestions.some(item => item.term === "cucumber"), false);
});

test("autocomplete completes the final word after a multi-word query", () => {
  const suggestions = getSearchSuggestions(sample, "remember the cuc", true);
  assert.equal(suggestions[0].term, "cucumber");
});

test("autocomplete returns no suggestion for an exact whole word or trailing space", () => {
  assert.deepEqual(getSearchSuggestions(sample, "cucumber", true), []);
  assert.deepEqual(getSearchSuggestions(sample, "cuc ", true), []);
});
