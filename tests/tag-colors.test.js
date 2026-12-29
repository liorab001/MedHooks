const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeTagKey } = require("../tag-normalization.js");
const {
  PALETTE_KEYS,
  getTagColorFamily,
  getPrimaryTagForPost,
  getPostColorFamily
} = require("../tag-colors.js");

test("known medical domain tags map to consistent calm color families", () => {
  assert.equal(getTagColorFamily("pharmacology", normalizeTagKey), "indigo");
  assert.equal(getTagColorFamily("renal", normalizeTagKey), "sky");
  assert.equal(getTagColorFamily("cardiology", normalizeTagKey), "rose");
  assert.equal(getTagColorFamily("microbiology", normalizeTagKey), "emerald");
  assert.equal(getTagColorFamily("neurology", normalizeTagKey), "violet");
  assert.equal(getTagColorFamily("endocrine", normalizeTagKey), "amber");
});

test("unknown rare tags deterministically fall back to a valid palette color", () => {
  const c1 = getTagColorFamily("my-rare-mnemonic-tag", normalizeTagKey);
  const c2 = getTagColorFamily("my-rare-mnemonic-tag", normalizeTagKey);
  assert.equal(c1, c2);
  assert.ok(PALETTE_KEYS.includes(c1));
});

test("compound tags inherit nearby domain color non-strictly", () => {
  assert.equal(getTagColorFamily("renal-tubule", normalizeTagKey), "sky");
  assert.equal(getTagColorFamily("beta-blocker-overdose", normalizeTagKey), "indigo");
});

test("getPrimaryTagForPost selects the highest-frequency tag and colors the post accordingly", () => {
  const counts = new Map([
    ["pharmacology", 6],
    ["renal", 4],
    ["rare-custom-tag", 1]
  ]);
  const primary = getPrimaryTagForPost(["rare-custom-tag", "renal", "pharmacology"], counts, normalizeTagKey);
  assert.equal(primary, "pharmacology");
  assert.equal(getPostColorFamily(["rare-custom-tag", "renal", "pharmacology"], counts, normalizeTagKey), "indigo");

  const primary2 = getPrimaryTagForPost(["rare-custom-tag", "renal"], counts, normalizeTagKey);
  assert.equal(primary2, "renal");
  assert.equal(getPostColorFamily(["rare-custom-tag", "renal"], counts, normalizeTagKey), "sky");
});
