import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const submission = readFileSync(new URL("../supabase/functions/submit-mnemonic/index.ts", import.meta.url), "utf8");
const patrol = readFileSync(new URL("../supabase/functions/mnemonic-patrol/index.ts", import.meta.url), "utf8");

test("submission sends text only to external moderation while image PII clearance is incomplete", () => {
  assert.doesNotMatch(submission, /type:\s*["']image_url["']/);
  assert.match(submission, /"privacy_preflight_incomplete"/);
  assert.match(submission, /id: "image_text_pii"[\s\S]*required: Boolean\(imagePath\)/);
});

test("patrol requires the full fail-closed image privacy gate before external vision", () => {
  assert.match(patrol, /!isExternalImageVisionAllowed\(imageOcrScreening\)/);
  assert.match(patrol, /blocked_by_privacy_gate:\s*true/);
});

test("submission and patrol persist local perceptual fingerprints without sending images externally", () => {
  assert.match(submission, /inspectImagePerceptualFingerprint/);
  assert.match(submission, /image_perceptual_fingerprint:/);
  assert.match(patrol, /inspectImagePerceptualFingerprint/);
  assert.match(patrol, /findPerceptualDuplicateSignals/);
  assert.match(patrol, /image_perceptual_fingerprint:/);
});

test("perceptual matching runs only after candidate posts are loaded", () => {
  const candidatesAt = submission.indexOf("const similarityCandidates =");
  const submissionMatchAt = submission.indexOf("imagePerceptualSignals = findPerceptualDuplicateSignals");
  const patrolCandidatesAt = patrol.indexOf("const allPosts");
  const patrolMatchAt = patrol.indexOf("imagePerceptualSignals = findPerceptualDuplicateSignals");
  assert.ok(candidatesAt >= 0 && submissionMatchAt > candidatesAt);
  assert.ok(patrolCandidatesAt >= 0 && patrolMatchAt > patrolCandidatesAt);
});

test("submission and patrol use the local QR scan as partial non-text PII evidence", () => {
  assert.match(submission, /imageOcrScreening\.non_text_pii = imagePerceptualScreening\.visual_pii/);
  assert.match(submission, /imagePerceptualScreening\.visual_pii\?\.status/);
  assert.match(submission, /image_visual_pii: imagePerceptualScreening\.visual_pii/);
  assert.match(patrol, /imageOcrScreening\.non_text_pii = imagePerceptualScreening\.visual_pii/);
  assert.match(patrol, /imagePerceptualScreening\.visual_pii\?\.status/);
  assert.match(patrol, /image_visual_pii: imagePerceptualScreening\.visual_pii/);
});


test("production visual privacy preflight keeps local barcode checks and explicitly defers face inference", () => {
  const visual = readFileSync(new URL("../supabase/functions/_shared/image-perceptual-runtime.ts", import.meta.url), "utf8");
  assert.match(visual, /npm:@zxing[/]library@0[.]23[.]0/);
  assert.match(visual, /BarcodeFormat[.]CODE_128/);
  assert.match(visual, /barcode_detection: barcodeStatus/);
  assert.match(visual, /const faceStatus = "not_configured"/);
  assert.doesNotMatch(visual, /image-blazeface-runtime[.]ts/);
  assert.doesNotMatch(visual, /inspectImageFacePresence/);
  assert.match(visual, /face_detection: faceStatus/);
  assert.doesNotMatch(visual, /cv5rust|SeetaFace|detect_faces|face-detector-wasm/);

  // The standalone detector remains a CI diagnostic only, never a production dependency.
  const faceRuntime = readFileSync(new URL("../supabase/functions/_shared/image-blazeface-runtime.ts", import.meta.url), "utf8");
  assert.match(faceRuntime, /runtime: "tfjs"/);
  assert.match(faceRuntime, /modelType: "full"/);
  assert.match(faceRuntime, /detectorModelUrl: localHandler/);
  assert.match(faceRuntime, /EXPECTED_MODEL_SHA256/);
  assert.match(faceRuntime, /EXPECTED_WEIGHTS_SHA256/);
  assert.match(faceRuntime, /MAX_FACE_INPUT_PIXELS = 1024 \\* 1024/);
  assert.match(faceRuntime, /no_match_unverified/);
  assert.match(faceRuntime, /verifyKnownPortraitFixture/);
  assert.match(faceRuntime, /expected_fixture_match/);
  assert.match(faceRuntime, /expectedKeypoints/);
  assert.doesNotMatch(faceRuntime, /https:\\/\\/tfhub[.]dev|https:\\/\\/www[.]kaggle[.]com/);
  assert.match(visual, /reader[.]decodeWithState[(]binary[)]/);
  assert.match(visual, /luminances\\[pixel\\] = Math[.]round/);
  assert.match(visual, /reader[.]reset[(][)]/);
});
  assert.match(faceRuntime, /expected_fixture_match/);
  assert.match(faceRuntime, /expectedKeypoints/);
  assert.doesNotMatch(faceRuntime, /https:\/\/tfhub[.]dev|https:\/\/www[.]kaggle[.]com/);
  assert.match(visual, /reader[.]decodeWithState[(]binary[)]/);
  assert.match(visual, /luminances\[pixel\] = Math[.]round/);
  assert.match(visual, /reader[.]reset[(][)]/);
});


test("offline face smoke covers the exact 1024px square downscale boundary", () => {
  const smoke = readFileSync(new URL("../scripts/edge-runtime-image-smoke/user/index.ts", import.meta.url), "utf8");
  assert.match(smoke, /new Image\(1024, 1024\)/);
  assert.match(smoke, /negative\.status === "no_match_unverified"/);
});


test("offline face smoke measures rotated, small and occluded derivatives without treating them as independent positives", () => {
  const smoke = readFileSync(new URL("../scripts/edge-runtime-image-smoke/user/index.ts", import.meta.url), "utf8");
  const runner = readFileSync(new URL("../scripts/run-edge-runtime-image-smoke.sh", import.meta.url), "utf8");
  for (const variant of ["rotate-15", "rotate-45", "rotate-90", "small-50", "small-25", "occlude-central"]) {
    assert.ok(smoke.includes(variant), `missing face robustness variant: ${variant}`);
    assert.ok(runner.includes(variant), `runner does not execute face robustness variant: ${variant}`);
  }
  assert.match(smoke, /derived_from_existing_fixture: true/);
  assert.match(smoke, /raw_face_data_retained: result.raw_face_data_retained/);
  assert.match(smoke, /network_attempts: networkAttempts/);
  assert.match(runner, /MEASURED_FACE_VARIANT/);
  assert.match(runner, /variant is correctly marked as derived, not independent/);
});


test("bounded local Tesseract OCR is wired into submit and patrol while all images remain human-approved", () => {
  const runtime = readFileSync(new URL("../supabase/functions/_shared/image-ocr-runtime.ts", import.meta.url), "utf8");
  const model = readFileSync(new URL("../supabase/functions/_shared/models/tesseract/eng-traineddata-base64.mjs", import.meta.url), "utf8");
  const perceptual = readFileSync(new URL("../supabase/functions/_shared/image-perceptual-runtime.ts", import.meta.url), "utf8");
  const engine = readFileSync(new URL("../supabase/functions/_shared/moderation-engine.mjs", import.meta.url), "utf8");
  const notices = readFileSync(new URL("../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8");

  assert.ok(runtime.includes("image-ocr-runtime-v2.0.0"));
  assert.ok(runtime.includes('npm:tesseract-wasm@0.11.0'));
  assert.ok(runtime.includes('import.meta.resolve("npm:tesseract-wasm@0.11.0")'));
  assert.ok(runtime.includes("createOCREngine({ wasmBinary: wasmBytes })"));
  assert.ok(runtime.includes("engine.loadModel(new Uint8Array(decompressedModel))"));
  assert.ok(runtime.includes("engine.getText()"));
  assert.ok(runtime.includes("TESSERACT_ENG_TRAINEDDATA_GZ_BASE64"));
  assert.ok(runtime.includes("MAX_MODEL_COMPRESSED_BYTES"));
  assert.ok(runtime.includes("MAX_MODEL_BYTES"));
  assert.ok(runtime.includes("external_vision_allowed: false"));
  assert.ok(runtime.includes("raw_text_retained: false"));
  assert.ok(model.includes("730a6a59010b9440e38dd85f9fe6b6bf0637e6eb"));
  assert.match(notices, /tesseract-wasm 0\.11\.0 — BSD 2-Clause/i);
  assert.match(notices, /Tesseract English traineddata 4\.0\.0_best_int — Apache License 2\.0/i);
  assert.ok(!runtime.includes("@xberg-io"));
  assert.ok(!runtime.includes("xberg_wasm"));
  assert.ok(!runtime.includes("fetch("));

  assert.match(submission, /inspectImageOcr\(fileBytes, imageMime, imageDimensions\)/);
  assert.match(patrol, /inspectImageOcr\(imageBytes, imageMime, imageDimensions\)/);
  assert.match(submission, /inspectImagePerceptualFingerprint\s*\(/);
  assert.match(patrol, /inspectImagePerceptualFingerprint\s*\(/);
  assert.match(patrol, /skipFaceDetection:\s*true/);
  assert.match(patrol, /const EXTERNAL_IMAGE_VISION_ENABLED = false/);
  assert.match(submission, /shouldAutoPublishSubmission\(\{/);
  assert.match(engine, /return !hasImage && safetyClear === true/);
  assert.match(submission, /raw_text_retained:\s*false/);
  assert.match(patrol, /raw_text_retained:\s*false/);
});

test("Edge Runtime isolates OCR WASM initialization from other image detectors", () => {
  const worker = readFileSync(new URL("../scripts/edge-runtime-image-smoke/user/index.ts", import.meta.url), "utf8");
  const adapter = readFileSync(new URL("../scripts/edge-runtime-image-smoke/main/index.ts", import.meta.url), "utf8");
  const runner = readFileSync(new URL("../scripts/run-edge-runtime-image-smoke.sh", import.meta.url), "utf8");
  const workflow = readFileSync(new URL("../.github/workflows/image-ocr-runtime-poc.yml", import.meta.url), "utf8");
  assert.match(worker, /image-runtime-ocr-only-smoke/);
  assert.match(worker, /Outbound network is disabled during OCR-only runtime diagnostics/);
  assert.match(worker, /module_import_network_attempts/);
  assert.match(worker, /extraction_network_attempts/);
  assert.match(worker, /inspectImageOcr\(\s*piiImageBytes/);
  assert.match(worker, /raw_text_retained: rawTextRetained/);
  assert.match(adapter, /pathname !== "\/image-runtime-ocr-only-smoke"/);
  assert.match(runner, /--ocr-only/);
  assert.match(runner, /printf '%s\\n'/);
  assert.match(runner, /MEASURED_OCR_ONLY/);
  assert.match(runner, /result\.module_import_network_attempts === 0/);
  assert.match(runner, /result\.extraction_network_attempts === 0/);
  assert.match(workflow, /id: ocr_init_probe/);
  assert.match(workflow, /steps\.ocr_init_probe\.outcome/);
  assert.doesNotMatch(workflow, /\\\\n/);
});

test("barcode fixture diagnostic compares UPC-E and Code 93 encoder variants without payload output", () => {
  const diagnostic = readFileSync(new URL("../scripts/inspect-barcode-matrix-fixtures.ts", import.meta.url), "utf8");
  const runner = readFileSync(new URL("../scripts/run-edge-runtime-image-smoke.sh", import.meta.url), "utf8");
  const workflow = readFileSync(new URL("../.github/workflows/image-ocr-runtime-poc.yml", import.meta.url), "utf8");
  for (const candidate of ["upce-seven-digit", "upce-explicit-check", "upce-compressible-upca", "code93-default", "code93-explicit-check", "code93-short-alpha", "code93-short-numeric"]) {
    assert.ok(diagnostic.includes(candidate), `missing candidate ${candidate}`);
  }
  assert.match(diagnostic, /BARCODE_CANDIDATE_DIAGNOSTIC/);
  assert.match(runner, /--barcode-candidates-only/);
  assert.match(workflow, /scripts\/inspect-barcode-matrix-fixtures[.]ts/);
  assert.match(workflow, /id: barcode_candidate_diagnostic/);
  assert.match(workflow, /steps\.barcode_candidate_diagnostic\.outcome/);
  assert.doesNotMatch(diagnostic, /getText\s*\(/);
});

test("barcode fixture diagnostic compares multi-format and expected-format ZXing decode without exposing payloads", () => {
  const diagnostic = readFileSync(new URL("../scripts/inspect-barcode-matrix-fixtures.ts", import.meta.url), "utf8");
  const runner = readFileSync(new URL("../scripts/run-edge-runtime-image-smoke.sh", import.meta.url), "utf8");
  const workflow = readFileSync(new URL("../.github/workflows/image-ocr-runtime-poc.yml", import.meta.url), "utf8");
  assert.match(diagnostic, /BARCODE_MATRIX_PNG_BASE64/);
  assert.match(diagnostic, /MultiFormatReader/);
  assert.match(diagnostic, /POSSIBLE_FORMATS/);
  assert.match(diagnostic, /expected_only/);
  assert.match(diagnostic, /all_formats/);
  assert.match(diagnostic, /getBarcodeFormat/);
  assert.doesNotMatch(diagnostic, /getText\s*\(/);
  assert.match(runner, /--barcode-local-only/);
  assert.match(workflow, /id: barcode_fixture_diagnostic/);
  assert.match(workflow, /steps\.barcode_fixture_diagnostic\.outcome/);
});

test("offline image runtime evaluates the full configured ZXing barcode format set with payload suppression", () => {
  const smoke = readFileSync(new URL("../scripts/edge-runtime-image-smoke/user/index.ts", import.meta.url), "utf8");
  const runner = readFileSync(new URL("../scripts/run-edge-runtime-image-smoke.sh", import.meta.url), "utf8");
  const generator = readFileSync(new URL("../scripts/generate-barcode-matrix-fixtures.ts", import.meta.url), "utf8");
  const workflow = readFileSync(new URL("../.github/workflows/image-ocr-runtime-poc.yml", import.meta.url), "utf8");
  for (const format of ["UPC_A", "UPC_E", "EAN_8", "EAN_13", "CODE_39", "CODE_93", "CODE_128", "CODABAR", "ITF", "DATA_MATRIX", "AZTEC", "PDF_417"]) {
    assert.match(generator, new RegExp(format));
    assert.match(runner, new RegExp(format));
  }
  assert.match(generator, /npm:bwip-js@4\.11\.4/);
  assert.match(generator, /format: "CODE_93", bcid: "code93"[^\n]*includecheck: true/);
  assert.match(generator, /if \("includecheck" in specification && specification\.includecheck\) options\.includecheck = true;/);
  assert.match(generator, /generator\.toBuffer/);
  assert.match(smoke, /BARCODE_MATRIX_PNG_BASE64/);
  assert.match(smoke, /encodedImage\[0\] !== 0x89/);
  assert.match(smoke, /raw_payload_retained: result\.visual_pii\?\.raw_payload_retained/);
  assert.match(runner, /MEASURED_BARCODE_FORMAT/);
  assert.match(runner, /barcode_failures=0/);
  assert.match(runner, /x-medhooks-force-create: true/);
  assert.match(runner, /exit 0\nfi/);
  assert.match(runner, /decoded payload was absent/);
  assert.match(runner, /!serialized\.includes\(expectedPayload\)/);
  assert.match(runner, /external_vision_disabled === true/);
});


test("isolated Edge Runtime measures combined OCR and visual PII under unchanged fail-closed limits", () => {
  const worker = readFileSync(new URL("../scripts/edge-runtime-image-smoke/user/index.ts", import.meta.url), "utf8");
  const adapter = readFileSync(new URL("../scripts/edge-runtime-image-smoke/main/index.ts", import.meta.url), "utf8");
  const runner = readFileSync(new URL("../scripts/run-edge-runtime-image-smoke.sh", import.meta.url), "utf8");
  assert.match(worker, /image-runtime-combined-face-smoke/);
  assert.match(worker, /inspectImageOcr\(bytes, mime, dimensions\)/);
  assert.match(worker, /inspectImagePerceptualFingerprint\(bytes, mime/);
  assert.match(worker, /raw_text_retained: ocr\.raw_text_retained/);
  assert.match(worker, /raw_face_data_retained: visual\.visual_pii\?\.raw_face_data_retained/);
  assert.match(adapter, /pathname !== "\/image-runtime-combined-face-smoke"/);
  assert.match(adapter, /pathname === "\/image-runtime-combined-face-smoke"/);
  assert.match(runner, /MEASURED_COMBINED_PIPELINE/);
  assert.match(runner, /result\.combined_blocked === true/);
  assert.match(adapter, /combined_blocked: true/);
  assert.match(runner, /cpu_hard_limit_ms === 2000/);
});
