import test from "node:test";
import assert from "node:assert/strict";
import { buildImageVisualPiiScreening } from "../supabase/functions/_shared/image-visual-pii-screening.mjs";

test("visual PII clearance requires a completed no-match from every detector", () => {
  const result = buildImageVisualPiiScreening({ qr_code: "no_match", barcode_detection: "no_match", face_detection: "not_configured" });
  assert.equal(result.status, "incomplete");
  assert.equal(result.external_vision_allowed, false);
  assert.equal(result.detectors.face_detection, "not_configured");
});

test("a positive barcode match blocks and retains no decoded value", () => {
  const result = buildImageVisualPiiScreening({ qr_code: "no_match", barcode_detection: "detected", face_detection: "not_configured" });
  assert.equal(result.status, "blocked");
  assert.deepEqual(result.signals.map((signal) => signal.category), ["barcode_present"]);
  assert.equal(result.raw_payload_retained, false);
  assert.doesNotMatch(JSON.stringify(result), /DEMO-BARCODE-123/);
});

test("a positive face match blocks without retaining face data", () => {
  const result = buildImageVisualPiiScreening({ qr_code: "no_match", barcode_detection: "no_match", face_detection: "detected" });
  assert.equal(result.status, "blocked");
  assert.deepEqual(result.signals.map((signal) => signal.category), ["face_detected"]);
  assert.equal(result.raw_face_data_retained, false);
});

test("detector errors remain incomplete and never become a no-match", () => {
  const result = buildImageVisualPiiScreening({ qr_code: "no_match", barcode_detection: "incomplete", face_detection: "no_match" });
  assert.equal(result.status, "incomplete");
  assert.equal(result.external_vision_allowed, false);
});


test("a face detector no-match remains unverified until coverage is validated", () => {
  const result = buildImageVisualPiiScreening({ qr_code: "no_match", barcode_detection: "no_match", face_detection: "no_match_unverified" });
  assert.equal(result.status, "incomplete");
  assert.equal(result.external_vision_allowed, false);
});


test("a face detector no-match remains unverified until coverage is validated", () => {
  const result = buildImageVisualPiiScreening({ qr_code: "no_match", barcode_detection: "no_match", face_detection: "no_match_unverified" });
  assert.equal(result.status, "incomplete");
  assert.equal(result.external_vision_allowed, false);
});
