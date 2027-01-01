import test from "node:test";
import assert from "node:assert/strict";
import {
  IMAGE_PERCEPTUAL_FINGERPRINT_VERSION,
  compareImagePerceptualFingerprints,
} from "../supabase/functions/_shared/image-perceptual-fingerprint.mjs";
import { findPerceptualDuplicateSignals } from "../supabase/functions/_shared/copyright-screening.mjs";

function fingerprint(phash = "0000000000000000", dhash = "0".repeat(1024)) {
  return {
    status: "complete",
    version: IMAGE_PERCEPTUAL_FINGERPRINT_VERSION,
    hashes: [{ region: "full", phash, dhash }],
  };
}

test("perceptual comparator accepts a near match inside both strict thresholds", () => {
  const a = fingerprint();
  const b = fingerprint("0000000000000001", "0".repeat(1023) + "1");
  const result = compareImagePerceptualFingerprints(a, b);
  assert.equal(result.match, true);
  assert.equal(result.best.p_hash_distance, 1);
  assert.equal(result.best.d_hash_distance, 1);
});

test("perceptual comparator rejects a same-layout-like pHash collision when dHash differs too much", () => {
  const a = fingerprint();
  const b = fingerprint("0000000000000001", "f".repeat(1024));
  const result = compareImagePerceptualFingerprints(a, b);
  assert.equal(result.match, false);
});

test("perceptual comparator fails closed on unknown versions or incomplete fingerprints", () => {
  const a = fingerprint();
  assert.equal(compareImagePerceptualFingerprints(a, { ...fingerprint(), version: "future" }).status, "incomplete");
  assert.equal(compareImagePerceptualFingerprints({ status: "incomplete" }, a).match, false);
});

test("perceptual duplicate signals are cross-contributor only and skip text-dense pages", () => {
  const current = fingerprint();
  const candidate = {
    id: "prior-post",
    author_id: "other-author",
    ai_moderation_categories: {
      image_perceptual_fingerprint: { status: "complete", fingerprint: current },
      copyright_screening: { image_sha256: "b".repeat(64) },
      image_ocr_screening: { layout_metrics: { page_like_candidate: false } },
    },
  };
  const args = {
    fingerprint: current,
    imageSha256: "a".repeat(64),
    authorId: "current-author",
    postId: "current-post",
    candidates: [candidate],
  };
  const signals = findPerceptualDuplicateSignals(args);
  assert.equal(signals.length, 1);
  assert.equal(signals[0].category, "cross_post_perceptual_image_similarity");
  assert.equal(signals[0].matching_post_id, "prior-post");
  assert.deepEqual(findPerceptualDuplicateSignals({ ...args, authorId: "other-author" }), []);
  assert.deepEqual(findPerceptualDuplicateSignals({ ...args, currentLayoutMetrics: { page_like_candidate: true } }), []);
  const priorPage = {
    ...candidate,
    ai_moderation_categories: {
      ...candidate.ai_moderation_categories,
      image_ocr_screening: { layout_metrics: { page_like_candidate: true } },
    },
  };
  assert.deepEqual(findPerceptualDuplicateSignals({ ...args, candidates: [priorPage] }), []);
});

test("exact SHA-256 matches are left to the existing exact-byte signal", () => {
  const current = fingerprint();
  const candidate = {
    id: "prior-exact",
    author_id: "other-author",
    ai_moderation_categories: {
      image_perceptual_fingerprint: { status: "complete", fingerprint: current },
      copyright_screening: { image_sha256: "a".repeat(64) },
    },
  };
  assert.deepEqual(findPerceptualDuplicateSignals({
    fingerprint: current,
    imageSha256: "a".repeat(64),
    authorId: "current-author",
    candidates: [candidate],
  }), []);
});
