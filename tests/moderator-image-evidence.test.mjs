import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  getImagePreviewSignedUrlTtlSeconds,
  PUBLISHED_IMAGE_SIGNED_URL_TTL_SECONDS,
  PRIVATE_IMAGE_SIGNED_URL_TTL_SECONDS,
} from "../backend/image-preview-policy.mjs";

const html = readFileSync(new URL("../MedHooks - Community Mnemonics Hub Prototype.html", import.meta.url), "utf8");
const cloudAdapter = readFileSync(new URL("../backend/supabase-client.js", import.meta.url), "utf8");

test("moderator image evidence uses short-lived secure previews and redacted screening metadata", () => {
  assert.match(html, /function renderCopyrightScreeningMarkup/);
  assert.match(html, /post\.imageData/);
  assert.match(html, /referrerpolicy="no-referrer"/);
  assert.match(html, /Open exact-match post/);
  assert.match(html, /imageOcr\.text_characters/);
  assert.match(html, /imageOcr\.layout_metrics/);
  assert.doesNotMatch(html, /imageOcr\.recognizedText|imageOcr\.rawText/);
});

test("image-bearing rights-holder reports are hydrated through moderator-only lookup", () => {
  assert.match(html, /linkedImagePath = report\.mnemonics\?\.image_path/);
  assert.match(html, /cloudApi\.getModeratorMnemonic\(report\.mnemonic_id\)/);
  assert.match(html, /renderCopyrightScreeningMarkup\(reportedPost\)/);
});


test("private image previews expire after five minutes while published images retain the browse TTL", () => {
  assert.equal(PUBLISHED_IMAGE_SIGNED_URL_TTL_SECONDS, 3600);
  assert.equal(PRIVATE_IMAGE_SIGNED_URL_TTL_SECONDS, 300);
  assert.equal(getImagePreviewSignedUrlTtlSeconds("published"), 3600);

  for (const status of ["pending_review", "hidden", "removed", "draft", null, undefined]) {
    assert.equal(getImagePreviewSignedUrlTtlSeconds(status), 300, `status ${String(status)} must use the private preview TTL`);
  }

  assert.match(cloudAdapter, /const rawStatus = row\.status \|\| 'published';/);
  assert.match(
    cloudAdapter,
    /createSignedUrl\(\s*row\.image_path,\s*getImagePreviewSignedUrlTtlSeconds\(rawStatus\)\s*\)/
  );
  assert.doesNotMatch(cloudAdapter, /createSignedUrl\(row\.image_path,\s*3600\s*\)/);
});


test("stale saved OCR evidence does not block a targeted local retry", () => {
  assert.match(html, /function getPostRetryableLocalImageModules\(post\)/);
  assert.match(html, /new Set\(\['image_ocr', 'image_text_pii', 'image_geometry', 'image_perceptual_duplicate'\]\)/);
  assert.doesNotMatch(html, /currentOcrRuntime/);
  assert.match(html, /Saved OCR evidence predates the confidence runtime\. Use Retry local checks to refresh it\./);
  assert.match(html, /postIds: \[postId\]/);
});
