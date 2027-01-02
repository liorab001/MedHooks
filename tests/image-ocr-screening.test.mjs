import test from "node:test";
import assert from "node:assert/strict";
import { inspectOcrTextForImagePii, inspectOcrTextForCopyright, inspectOcrTextForLayout, summarizeOcrWordConfidence, isExternalImageVisionAllowed, IMAGE_OCR_SCREENING_VERSION } from "../supabase/functions/_shared/image-ocr-screening.mjs";

// Zero is a valid score on Tesseract confidence scale 0..1, not a missing-value sentinel.
test("Tesseract word confidence uses a conservative lower decile and rejects insufficient samples", () => {
  const words = [
    { text: "A", confidence: 0.99 },
    { text: "B", confidence: 0.96 },
    { text: "C", confidence: 0.94 },
    { text: "D", confidence: 0.91 },
    { text: "E", confidence: 0.89 },
    { text: "F", confidence: 0.87 },
    { text: "G", confidence: 0.85 },
    { text: "H", confidence: 0.83 },
    { text: "I", confidence: 0.79 },
    { text: "J", confidence: 0.72 },
  ];
  assert.equal(summarizeOcrWordConfidence(words), 72);
  assert.equal(summarizeOcrWordConfidence([{ text: "A", confidence: 0 }, { text: "B", confidence: 0.95 }, { text: "C", confidence: 0.90 }]), 0);
  assert.equal(summarizeOcrWordConfidence(words.slice(0, 2)), null);
  assert.equal(summarizeOcrWordConfidence([{ text: "A", confidence: 1 }, { text: " ", confidence: 1 }, { text: "B", confidence: 1 }]), null);
  assert.equal(summarizeOcrWordConfidence([{ text: "A", confidence: 2 }, { text: "B", confidence: 0.9 }, { text: "C", confidence: 0.9 }]), null);
});

test("pinned Tesseract v0.11.0 TextItem shape uses decimal confidence and returns only a percentage aggregate", () => {
  const items = [
    { text: "alpha", confidence: 0.99, rect: { x: 1, y: 2, width: 3, height: 4 }, flags: 0 },
    { text: "beta", confidence: 0.80, rect: { x: 5, y: 6, width: 7, height: 8 }, flags: 1 },
    { text: "gamma", confidence: 0.95, rect: { x: 9, y: 10, width: 11, height: 12 }, flags: 2 },
  ];
  assert.equal(summarizeOcrWordConfidence(items), 80);
  assert.equal(summarizeOcrWordConfidence(items.map(item => ({ ...item, confidence: 80 }))), null);
  assert.equal(summarizeOcrWordConfidence(items.map(item => ({ ...item, confidence: 1.01 }))), null);
});

test("the OCR preflight keeps the exact 80 percent confidence boundary", () => {
  const options = { status: "complete", text: "Original student mnemonic" };
  assert.equal(inspectOcrTextForImagePii({ ...options, confidence: 79.9 }).status, "incomplete");
  assert.equal(inspectOcrTextForImagePii({ ...options, confidence: 80 }).status, "complete");
  assert.equal(inspectOcrTextForImagePii({ ...options, confidence: 100 }).status, "complete");
});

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

test("portrait text-dense textbook-style page and commercial resource label create advisory signals", () => {
  const lines = [
    "Chapter 4 Introduction and clinical foundations",
    "Learning objectives and key points for medical students",
    "Figure 2 shows the major anatomical structures",
    "Table 3 summarizes the clinical features and diagnosis",
    "The mechanism of disease is described in the following section",
    "Clinical presentation includes common symptoms and signs",
    "Differential diagnosis should consider alternative explanations",
    "Treatment options and contraindications are reviewed",
    "Important concepts are summarized in this chapter",
    "First Aid for the USMLE",
    "References and further reading are listed below",
    "Copyright and publication information appears in the footer",
  ];
  const text = lines.map(line => line + " Additional educational material for review and study.").join("\n");
  const result = inspectOcrTextForLayout({
    status: "complete",
    text,
    dimensions: { width: 700, height: 1000 },
  });
  assert.equal(result.status, "complete");
  assert.ok(result.metrics.word_count >= 120);
  assert.ok(result.signals.some(x => x.category === "image_textbook_page_structure"));
  assert.ok(result.signals.some(x => x.category === "commercial_educational_resource_page_candidate"));
  assert.doesNotMatch(JSON.stringify(result), /First Aid for the USMLE|Chapter 4/);
});

test("a commercial resource name alone does not create a page-layout signal", () => {
  const result = inspectOcrTextForLayout({
    status: "complete",
    text: "I use First Aid for the USMLE to study.",
    dimensions: { width: 700, height: 1000 },
  });
  assert.deepEqual(result.signals, []);
});
