import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../MedHooks - Community Mnemonics Hub Prototype.html", import.meta.url), "utf8");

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
