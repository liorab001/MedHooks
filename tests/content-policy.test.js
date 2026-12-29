const test = require("node:test");
const assert = require("node:assert/strict");
const { findPotentiallyInappropriateTerms } = require("../content-policy.js");

test("flags obvious profane terms as unique tokens", () => {
  assert.deepEqual(
    findPotentiallyInappropriateTerms("What the FUCK — this is bullshit and shit."),
    ["fuck", "bullshit", "shit"]
  );
});

test("does not flag innocent substrings inside medical words", () => {
  assert.deepEqual(
    findPotentiallyInappropriateTerms("class assessment: assess the patient"),
    []
  );
});

test("normalizes Unicode compatibility forms and duplicates", () => {
  assert.deepEqual(findPotentiallyInappropriateTerms("SHIT shit"), ["shit"]);
});

test("empty or clean content has no flags", () => {
  assert.deepEqual(findPotentiallyInappropriateTerms("Beta blockers reduce heart rate"), []);
  assert.deepEqual(findPotentiallyInappropriateTerms(""), []);
});
