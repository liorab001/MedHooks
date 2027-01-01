import test from "node:test";
import assert from "node:assert/strict";
import {
  REQUIRED_IMAGE_DETECTOR_IDS,
  buildImageDetectorJobResult,
  createImageDetectorResultKey,
  aggregateImageDetectorJobResults,
  shouldReuseImageDetectorJobResult,
} from "../supabase/functions/_shared/image-detector-job-contract.mjs";

const imageSha256 = "a".repeat(64);
const identities = Object.fromEntries(REQUIRED_IMAGE_DETECTOR_IDS.map((detectorId) => [
  detectorId,
  { imageSha256, detectorId, detectorVersion: `${detectorId}-v1.0.0`, configVersion: "default-v1" },
]));

function result(detectorId, status = "complete", signalCategories = []) {
  return buildImageDetectorJobResult({
    ...identities[detectorId],
    status,
    signalCategories,
    elapsedMs: 42,
  });
}

test("detector result keys are stable and include image, detector, detector version and config version", () => {
  const identity = identities.ocr;
  const original = createImageDetectorResultKey(identity);
  assert.equal(createImageDetectorResultKey({ ...identity }), original);
  assert.notEqual(createImageDetectorResultKey({ ...identity, imageSha256: "b".repeat(64) }), original);
  assert.notEqual(createImageDetectorResultKey({ ...identity, detectorVersion: "ocr-v1.0.1" }), original);
  assert.notEqual(createImageDetectorResultKey({ ...identity, configVersion: "strict-v2" }), original);
  assert.notEqual(createImageDetectorResultKey({ ...identity, detectorId: "face" }), original);
});

test("detector result keys reject malformed hashes, unknown detectors and unversioned configuration", () => {
  assert.throws(() => createImageDetectorResultKey({ ...identities.ocr, imageSha256: "not-a-hash" }), /SHA-256/);
  assert.throws(() => createImageDetectorResultKey({ ...identities.ocr, detectorId: "semantic_vision" }), /detector ID/);
  assert.throws(() => createImageDetectorResultKey({ ...identities.ocr, detectorVersion: "" }), /detector version/);
  assert.throws(() => createImageDetectorResultKey({ ...identities.ocr, configVersion: "../latest" }), /config version/);
});

test("job results retain only bounded status metadata and redacted signal categories", () => {
  const built = buildImageDetectorJobResult({
    ...identities.ocr,
    status: "blocked",
    signalCategories: ["possible_patient_identifier", "possible_patient_identifier", "Patient Name", "raw-email@example.invalid", 12],
    elapsedMs: 2_500.4,
  });
  assert.deepEqual(built.signal_categories, ["possible_patient_identifier"]);
  assert.equal(built.elapsed_ms, 2500);
  assert.equal(built.raw_data_retained, false);
  assert.equal(built.external_vision_allowed, false);
  assert.equal("recognized_text" in built, false);
  assert.equal("pixels" in built, false);
  assert.equal("payload" in built, false);
});

test("unchanged incomplete jobs are reused until explicit retry or a version/input change", () => {
  const identity = identities.ocr;
  const stored = result("ocr", "incomplete");
  assert.equal(shouldReuseImageDetectorJobResult(stored, identity), true);
  assert.equal(shouldReuseImageDetectorJobResult(stored, identity, true), false);
  assert.equal(shouldReuseImageDetectorJobResult(stored, { ...identity, detectorVersion: "ocr-v2" }), false);
  assert.equal(shouldReuseImageDetectorJobResult(stored, { ...identity, imageSha256: "c".repeat(64) }), false);
  assert.equal(shouldReuseImageDetectorJobResult({ ...stored, raw_data_retained: true }, identity), false);
  assert.equal(shouldReuseImageDetectorJobResult({ ...stored, external_vision_allowed: true }, identity), false);
});

test("a positive detector signal routes the image to human review without retaining raw data", () => {
  const aggregated = aggregateImageDetectorJobResults({
    imageSha256,
    results: [
      result("ocr", "blocked", ["possible_patient_identifier"]),
      result("face", "no_match_unverified"),
      result("qr_barcode", "complete"),
      result("fingerprint", "complete"),
    ],
  });
  assert.equal(aggregated.status, "review_required");
  assert.ok(aggregated.signal_categories.includes("possible_patient_identifier"));
  assert.equal(aggregated.raw_data_retained, false);
  assert.equal(aggregated.external_vision_allowed, false);
  assert.equal(aggregated.auto_publish_allowed, false);
});

test("all no-match or completed jobs never produce an automatic clearance state", () => {
  const aggregated = aggregateImageDetectorJobResults({
    imageSha256,
    results: [
      result("ocr", "complete"),
      result("face", "no_match_unverified"),
      result("qr_barcode", "no_match"),
      result("fingerprint", "complete"),
    ],
  });
  assert.equal(aggregated.status, "incomplete");
  assert.equal("clear" in aggregated, false);
  assert.equal(aggregated.auto_publish_allowed, false);
  assert.equal(aggregated.incomplete_detector_ids.includes("face"), true);
  assert.equal(aggregated.incomplete_detector_ids.includes("qr_barcode"), true);
});

test("missing, duplicate or wrong-image results keep the aggregate incomplete", () => {
  const aggregated = aggregateImageDetectorJobResults({
    imageSha256,
    results: [
      result("ocr", "complete"),
      result("face", "no_match_unverified"),
      result("qr_barcode", "no_match"),
      result("ocr", "complete"),
      { ...result("fingerprint", "complete"), image_sha256: "d".repeat(64) },
    ],
  });
  assert.equal(aggregated.status, "incomplete");
  assert.ok(aggregated.missing_or_duplicate_detector_ids.includes("ocr"));
  assert.ok(aggregated.missing_or_duplicate_detector_ids.includes("fingerprint"));
});
