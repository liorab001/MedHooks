import test from "node:test";
import assert from "node:assert/strict";
import { inspectOcrTextForImagePii, inspectOcrTextForCopyright, isExternalImageVisionAllowed, IMAGE_OCR_SCREENING_VERSION } from "../supabase/functions/_shared/image-ocr-screening.mjs";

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

test("positive PII remains blocked even when OCR confidence is low", () => {
  const result = inspectOcrTextForImagePii({ status: "complete", text: "MRN: ABCD1234", confidence: 20 });
  assert.equal(result.status, "blocked");
  assert.equal(result.signals[0].category, "possible_patient_identifier");
  assert.equal(result.external_vision_allowed, false);
});

test("benign text with unknown OCR confidence remains incomplete", () => {
  const result = inspectOcrTextForImagePii({ status: "complete", text: "Original student mnemonic", confidence: null });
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

test("visible copyright notice and ISBN create redacted advisory signals", () => {
  const result = inspectOcrTextForCopyright({
    status: "complete",
    text: "Copyright © 2022 Elsevier. ISBN 978-0-12-345678-9. All rights reserved.",
  });
  assert.equal(result.status, "flagged");
  assert.ok(result.signals.some(x => x.category === "visible_copyright_notice"));
  assert.ok(result.signals.some(x => x.category === "visible_isbn"));
  assert.ok(result.signals.some(x => x.category === "visible_all_rights_reserved"));
  assert.doesNotMatch(JSON.stringify(result), /978-0-12-345678-9|Elsevier/);
});

test("compatible open-license wording is not flagged as restrictive metadata", () => {
  const result = inspectOcrTextForCopyright({
    status: "complete",
    text: "CC BY-SA 4.0. This work is shared under the Creative Commons Attribution-ShareAlike licence.",
  });
  assert.equal(result.status, "incomplete");
  assert.deepEqual(result.signals, []);
});

test("absence of OCR copyright markers never clears an image", () => {
  const result = inspectOcrTextForCopyright({ status: "complete", text: "A student-created memory aid." });
  assert.equal(result.status, "incomplete");
  assert.equal(result.raw_text_retained, false);
});

test("a clean OCR-text result alone cannot authorize external image vision", () => {
  const result = {
    status: "complete",
    external_vision_allowed: false,
    text_pii: { status: "complete", signals: [] },
    non_text_pii: { status: "not_configured", signals: [] },
    provider_approved: false,
    image_transfer_approved: false,
  };
  assert.equal(isExternalImageVisionAllowed(result), false);
});

test("external image vision requires complete text and non-text PII plus explicit provider and transfer approval", () => {
  const result = {
    status: "complete",
    external_vision_allowed: true,
    text_pii: { status: "complete", signals: [] },
    non_text_pii: { status: "complete", signals: [] },
    provider_approved: true,
    image_transfer_approved: true,
  };
  assert.equal(isExternalImageVisionAllowed(result), true);
  result.non_text_pii.signals.push({ category: "possible_face_or_patient_image" });
  assert.equal(isExternalImageVisionAllowed(result), false);
});
