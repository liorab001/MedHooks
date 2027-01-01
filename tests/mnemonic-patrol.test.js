const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");

const patrolSource = readFileSync(path.join(__dirname, "../supabase/functions/mnemonic-patrol/index.ts"), "utf8");

const helpersPromise = import("../supabase/functions/mnemonic-patrol/moderation-utils.mjs");

function testWithHelpers(name, callback) {
  test(name, async () => callback(await helpersPromise));
}

testWithHelpers("builds one plain-text moderation input per mnemonic", ({ buildModerationInputs }) => {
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

testWithHelpers("preserves one-to-one mapping when optional tags are absent", ({ buildModerationInputs }) => {
  assert.deepEqual(
    buildModerationInputs([{ title: "A", hook: "B", explanation: "C" }]),
    ["A\n\nB\n\nC"],
  );
});

testWithHelpers("rejects a single combined result for a multi-post batch", ({ validateModerationResults }) => {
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

testWithHelpers("accepts exactly one well-formed result per input", ({ validateModerationResults }) => {
  const result = { flagged: false, categories: { harassment: false }, category_scores: { harassment: 0.001 } };
  const validation = validateModerationResults({ results: [result, result] }, 2);

  assert.equal(validation.ok, true);
  assert.equal(validation.results.length, 2);
});

testWithHelpers("rejects malformed result objects instead of treating them as safe", ({ validateModerationResults }) => {
  const validation = validateModerationResults(
    { results: [{ flagged: "false", categories: {}, category_scores: {} }] },
    1,
  );

  assert.equal(validation.ok, false);
  assert.equal(validation.reason, "malformed_result");
  assert.equal(validation.invalidIndex, 0);
});

testWithHelpers("rejects missing response results", ({ validateModerationResults }) => {
  const validation = validateModerationResults({}, 3);

  assert.equal(validation.ok, false);
  assert.equal(validation.expected, 3);
  assert.equal(validation.received, 0);
});

testWithHelpers("recognizes the service_role claim from a JWT after gateway verification", ({ getJwtRoleFromVerifiedToken }) => {
  const payload = Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url");
  const token = "header." + payload + ".signature";

  assert.equal(getJwtRoleFromVerifiedToken(token), "service_role");
  assert.equal(getJwtRoleFromVerifiedToken("not-a-jwt"), "");
  assert.equal(getJwtRoleFromVerifiedToken("header.e30.signature"), "");
});

testWithHelpers("uses the verified service-role claim in the patrol handler", () => {
  assert.match(patrolSource, /getJwtRoleFromVerifiedToken\(bearerToken\) === "service_role"/);
});


test("patrol reuses one Storage image download for geometry, hashing, and vision", () => {
  assert.equal((patrolSource.match(/\.storage\.from\("medhooks-images"\)\.download\(post\.image_path\)/g) || []).length, 1);
  assert.match(patrolSource, /bytesToBase64\(imageBytes\)/);
});


test("supports authenticated, bounded targeted patrol retries", () => {
  assert.match(patrolSource, /postIds must contain 1–10 distinct valid mnemonic UUIDs/);
  assert.match(patrolSource, /requestOptions\.postIds\.length > 10/);
  assert.match(patrolSource, /targetSet\.has\(post\.id\)/);
  assert.match(patrolSource, /targeted_retry/);
  assert.match(patrolSource, /One or more targeted mnemonics are not currently published/);
});


test("quota-exhausted image result is reused unless an explicit targeted retry or force is requested", () => {
  assert.match(patrolSource, /isImageVisionQuotaBlocked\(previousImageVision\)/);
  assert.match(patrolSource, /if \(quotaBlockedForSameImage && !explicitImageRetry\)/);
  assert.match(patrolSource, /explicitImageRetry = forceRescreen \|\| \(Array\.isArray\(requestOptions\.postIds\)/);
});
