import test from "node:test";
import assert from "node:assert/strict";
import { evaluateCopyrightScreening } from "../supabase/functions/_shared/copyright-screening.mjs";

test("OCR copyright markers enter advisory copyright triage without persisting OCR text", async () => {
  const result = await evaluateCopyrightScreening({
    postId: "ocr-test-post",
    authorId: "ocr-test-author",
    title: "Original mnemonic",
    hook: "A simple memory hook",
    explanation: "A short original explanation.",
    imagePath: "synthetic/test.png",
    imageDimensions: { width: 520, height: 120 },
    imageOcrSignals: [{
      category: "visible_copyright_notice",
      priority: "high",
      explanation: "OCR detected a copyright notice.",
      evidence: "copyright notice detected in OCR text; exact text withheld.",
      uncertainty: "OCR can misread characters; human review required.",
      evidence_source: "local_ocr_text",
    }],
    candidates: [],
  });
  assert.equal(result.flagged, true);
  assert.ok(result.signals.some(signal => signal.category === "visible_copyright_notice"));
  assert.doesNotMatch(JSON.stringify(result), /actual OCR text|patient@example|ISBN 978/);
});

test("perceptual image similarity enters advisory copyright triage", async () => {
  const result = await evaluateCopyrightScreening({
    postId: "perceptual-test-post",
    authorId: "perceptual-test-author",
    title: "Original mnemonic",
    hook: "A short hook",
    explanation: "A short explanation.",
    imagePath: "synthetic/diagram.png",
    imagePerceptualSignals: [{
      category: "cross_post_perceptual_image_similarity",
      priority: "medium",
      matching_post_id: "prior-image-post",
      evidence: "Multi-crop pHash/dHash similarity detected; raw fingerprints withheld.",
    }],
    candidates: [],
  });
  assert.equal(result.flagged, true);
  assert.ok(result.signals.some(signal => signal.category === "cross_post_perceptual_image_similarity"));
  assert.doesNotMatch(JSON.stringify(result), /[0-9a-f]{1024,}/i);
});
