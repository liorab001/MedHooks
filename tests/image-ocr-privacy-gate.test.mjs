import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const submission = readFileSync(new URL("../supabase/functions/submit-mnemonic/index.ts", import.meta.url), "utf8");
const patrol = readFileSync(new URL("../supabase/functions/mnemonic-patrol/index.ts", import.meta.url), "utf8");

test("submission sends text only to external moderation while image PII clearance is incomplete", () => {
  assert.doesNotMatch(submission, /type:\s*["']image_url["']/);
  assert.match(submission, /imageStatus = "privacy_preflight_incomplete"/);
  assert.match(submission, /id: "image_text_pii"[\s\S]*required: Boolean\(imagePath\)/);
});

test("patrol requires the full fail-closed image privacy gate before external vision", () => {
  assert.match(patrol, /!isExternalImageVisionAllowed\(imageOcrScreening\)/);
  assert.match(patrol, /blocked_by_privacy_gate:\s*true/);
});
