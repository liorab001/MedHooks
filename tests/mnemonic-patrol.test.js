const test = require("node:test");
const assert = require("node:assert/strict");

const {
  buildModerationInputs,
  validateModerationResults,
} = await import("../supabase/functions/mnemonic-patrol/moderation-utils.mjs");

test("builds one plain-text moderation input per mnemonic", () => {
  const inputs = buildModerationInputs([
    {
      title: "First mnemonic",
      hook: "A useful hook",
      explanation: "The explanation",
      tags: ["cardiology", "physiology"],
    },
    {
      title: "Second mnemonic",
      hook: "Another hook",
      explanation: "Another explanation",
      tags: [],
    },
  ]);

  assert.equal(inputs.length, 2);
  assert.deepEqual(inputs, [
    "First mnemonic\n\nA useful hook\n\nThe explanation\n\ncardiology\n\nphysiology",
    "Second mnemonic\n\nAnother hook\n\nAnother explanation",
  ]);
  assert.ok(inputs.every((input) => typeof input === "string"));
});

test("preserves one-to-one mapping when optional tags are absent", () => {
  assert.deepEqual(
    buildModerationInputs([{ title: "A", hook: "B", explanation: "C" }]),
    ["A\n\nB\n\nC"],
  );
});

test("rejects a single combined result for a multi-post batch", () => {
  const validation = validateModerationResults(
    { results: [{ flagged: false, categories: {}, category_scores: {} }] },
    20,
  );

  assert.deepEqual(validation, {
    ok: false,
    expected: 20,
    received: 1,
    reason: "result_count_mismatch",
  });
});

test("accepts exactly one well-formed result per input", () => {
  const result = { flagged: false, categories: { harassment: false }, category_scores: { harassment: 0.001 } };
  const validation = validateModerationResults({ results: [result, result] }, 2);

  assert.equal(validation.ok, true);
  assert.equal(validation.results.length, 2);
});

test("rejects malformed result objects instead of treating them as safe", () => {
  const validation = validateModerationResults(
    { results: [{ flagged: "false", categories: {}, category_scores: {} }] },
    1,
  );

  assert.equal(validation.ok, false);
  assert.equal(validation.reason, "malformed_result");
  assert.equal(validation.invalidIndex, 0);
});

test("rejects missing response results", () => {
  const validation = validateModerationResults({}, 3);

  assert.equal(validation.ok, false);
  assert.equal(validation.expected, 3);
  assert.equal(validation.received, 0);
});
