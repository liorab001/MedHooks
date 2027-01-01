import test from "node:test";
import assert from "node:assert/strict";
import { inspectOcrTextForImagePii, IMAGE_OCR_SCREENING_VERSION } from "../supabase/functions/_shared/image-ocr-screening.mjs";

test("OCR image PII preflight flags labelled MRN, DOB and patient name with redacted evidence only", () => {
  const raw = "MRN: HOSP-839201\nDOB: 1985-04-12\nPatient name: Jane Example";
  const result = inspectOcrTextForImagePii({ status: "complete", text: raw, confidence: 96 });
  assert.equal(result.status, "blocked");
  assert.equal(result.external_vision_allowed, false);
  assert.equal(result.raw_text_retained, false);
  assert.deepEqual(result.signals.map(x => x.category).sort(), [
    "possible_patient_date_of_birth",
    "possible_patient_identifier",
    "possible_patient_name",
  ]);
  assert.doesNotMatch(JSON.stringify(result), /HOSP-839201|1985-04-12|Jane Example/);
});

test("OCR text with no detected PII is complete only for the recognized-text scope", () => {
  const result = inspectOcrTextForImagePii({
    status: "complete",
    text: "ACE inhibitors can cause cough and hyperkalemia.",
    confidence: 98,
  });
  assert.equal(result.status, "complete");
  assert.equal(result.scope, "recognized_text_only");
  assert.deepEqual(result.signals, []);
  assert.equal(result.external_vision_allowed, false);
  assert.equal(result.version, IMAGE_OCR_SCREENING_VERSION);
});

test("failed OCR remains incomplete and cannot permit external vision", () => {
  const result = inspectOcrTextForImagePii({ status: "error", text: "", confidence: null });
  assert.equal(result.status, "incomplete");
  assert.equal(result.external_vision_allowed, false);
});

test("empty OCR output remains incomplete rather than implying an image contains no text", () => {
  const result = inspectOcrTextForImagePii({ status: "complete", text: "   ", confidence: 99 });
  assert.equal(result.status, "incomplete");
  assert.equal(result.external_vision_allowed, false);
});

test("low-confidence OCR remains incomplete to avoid false reassurance", () => {
  const result = inspectOcrTextForImagePii({ status: "complete", text: "MRN: ABCD1234", confidence: 79 });
  assert.equal(result.status, "incomplete");
  assert.deepEqual(result.signals, []);
  assert.equal(result.external_vision_allowed, false);
});

test("oversized OCR output remains incomplete rather than screening only a truncated prefix", () => {
  const result = inspectOcrTextForImagePii({
    status: "complete",
    text: "A".repeat(12001),
    confidence: 99,
  });
  assert.equal(result.status, "incomplete");
  assert.equal(result.external_vision_allowed, false);
});

test("preflight never echoes recognized text or an OCR provider error", () => {
  const result = inspectOcrTextForImagePii({
    status: "complete",
    text: "Contact patient@example.invalid",
    confidence: 95,
  });
  const serialized = JSON.stringify(result);
  assert.doesNotMatch(serialized, /patient@example.invalid/);
  assert.equal(result.raw_text_retained, false);
});
