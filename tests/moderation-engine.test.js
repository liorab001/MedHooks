import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MODERATION_ENGINE_VERSION,
  MODERATION_POLICY_IDS,
  buildModerationEnvelope,
  imagePiiPolicyModuleStatus,
  shouldAutoPublishSubmission,
} from "../supabase/functions/_shared/moderation-engine.mjs";

const submissionSource = readFileSync(new URL("../supabase/functions/submit-mnemonic/index.ts", import.meta.url), "utf8");
const patrolSource = readFileSync(new URL("../supabase/functions/mnemonic-patrol/index.ts", import.meta.url), "utf8");

test("shared moderation envelope declares independent policy modules", () => {
  const result = buildModerationEnvelope({
    contentFingerprint: "legacy-test-fingerprint",
    modules: [
      { id: "safety", status: "complete", required: true, version: "safety-test-v1" },
      { id: "copyright", status: "complete", required: true, version: "copyright-test-v1" },
    ],
  });

  assert.equal(result.engine_version, MODERATION_ENGINE_VERSION);
  assert.deepEqual(Object.keys(result.modules), MODERATION_POLICY_IDS);
  assert.equal(result.modules.medical_accuracy.status, "not_configured");
  assert.equal(result.modules.spam_abuse.status, "not_configured");
  assert.equal(result.modules.privacy_pii.status, "not_configured");
  assert.equal(result.overall_status, "partial");
  assert.equal(result.eligible_under_required_gate, true);
  assert.ok(result.unconfigured_modules.includes("medical_accuracy"));
});

test("screening coverage improvements remain additive and do not gate the small-group text-only launch", () => {
  const policyScreening = buildModerationEnvelope({
    modules: [
      { id: "safety", status: "complete", required: true, signals: [] },
      { id: "copyright", status: "complete", required: true, signals: [] },
      { id: "spam_abuse", status: "not_configured", required: false },
      { id: "privacy_pii", status: "incomplete", required: false },
      { id: "medical_accuracy", status: "not_configured", required: false },
      { id: "image_safety", status: "not_applicable", required: false },
      { id: "image_ocr", status: "not_applicable", required: false },
      { id: "image_text_pii", status: "not_applicable", required: false },
      { id: "image_nontext_pii", status: "not_applicable", required: false },
    ],
  });

  assert.equal(policyScreening.overall_status, "partial");
  assert.equal(policyScreening.eligible_under_required_gate, true);
  assert.equal(shouldAutoPublishSubmission({ imagePath: null, safetyClear: true, policyScreening }), true);

  // The screening roadmap never removes the existing manual-approval rule for images.
  assert.equal(shouldAutoPublishSubmission({ imagePath: "member/image.png", safetyClear: true, policyScreening }), false);
});

test("signals from multiple independent modules coexist with module provenance", () => {
  const result = buildModerationEnvelope({
    modules: [
      {
        id: "safety",
        status: "complete",
        required: true,
        version: "safety-v1",
        signals: [{ category: "safety_harassment", priority: "human_review", explanation: "Possible targeted abuse." }],
      },
      {
        id: "copyright",
        status: "complete",
        required: true,
        version: "copyright-v2",
        signals: [{ category: "question_bank_reproduction", priority: "high", evidence: "MCQ structure" }],
      },
    ],
  });

  assert.equal(result.overall_status, "review_required");
  assert.equal(result.review_required, true);
  assert.equal(result.eligible_under_required_gate, false);
  assert.deepEqual(result.signals.map((signal) => signal.module_id), ["safety", "copyright"]);
  assert.deepEqual(result.signals.map((signal) => signal.policy_version), ["safety-v1", "copyright-v2"]);
});

test("a required module failure is incomplete, never a clean result", () => {
  const result = buildModerationEnvelope({
    modules: [
      { id: "safety", status: "failed", required: true, failureReason: "Provider unavailable." },
      { id: "copyright", status: "complete", required: true },
    ],
  });

  assert.equal(result.overall_status, "incomplete");
  assert.equal(result.required_modules_complete, false);
  assert.equal(result.eligible_under_required_gate, false);
  assert.deepEqual(result.failed_required_modules, ["safety"]);
});

test("an invalid or unknown module state fails closed", () => {
  const result = buildModerationEnvelope({
    modules: [{ id: "safety", status: "probably_clear", required: true }],
  });

  assert.equal(result.modules.safety.status, "failed");
  assert.equal(result.overall_status, "incomplete");
});

test("duplicate or unknown module identifiers are rejected", () => {
  assert.throws(() => buildModerationEnvelope({
    modules: [
      { id: "safety", status: "complete" },
      { id: "safety", status: "complete" },
    ],
  }), /Duplicate moderation module/);

  assert.throws(() => buildModerationEnvelope({
    modules: [{ id: "unknown_policy", status: "complete" }],
  }), /recognized string id/);
});

test("image-bearing submission and patrol use registered local image policy modules", () => {
  const imageModuleIds = [
    "image_ocr",
    "image_text_pii",
    "image_nontext_pii",
    "image_layout",
    "image_perceptual_duplicate",
  ];

  for (const id of imageModuleIds) {
    assert.ok(MODERATION_POLICY_IDS.includes(id), `Expected ${id} in the shared policy registry.`);
    assert.match(submissionSource, new RegExp(`id: ["']${id}["']`));
    assert.match(patrolSource, new RegExp(`id: ["']${id}["']`));
  }

  const result = buildModerationEnvelope({
    contentFingerprint: "synthetic-image-fingerprint",
    modules: [
      { id: "safety", status: "complete", required: true, version: "safety-test-v1" },
      { id: "copyright", status: "complete", required: true, version: "copyright-test-v1" },
      { id: "image_geometry", status: "complete", required: true, version: "image-header-geometry-v1" },
      {
        id: "image_ocr",
        status: "incomplete",
        required: false,
        version: "image-ocr-runtime-test-v1",
        failureReason: "Synthetic OCR extraction did not complete.",
      },
      {
        id: "image_text_pii",
        status: imagePiiPolicyModuleStatus("blocked"),
        required: true,
        version: "image-text-pii-test-v1",
        signals: [{
          category: "possible_patient_identifier",
          priority: "human_review",
          evidence: "A labelled value was detected and redacted.",
          uncertainty: "Synthetic signal; human inspection required.",
        }],
      },
      {
        id: "image_nontext_pii",
        status: imagePiiPolicyModuleStatus("incomplete"),
        required: true,
        version: "image-nontext-pii-test-v1",
        failureReason: "Visual no-match is not a clearance result.",
      },
      {
        id: "image_layout",
        status: "complete",
        required: false,
        version: "image-layout-test-v1",
        signals: [{
          category: "page_like_layout",
          priority: "human_review",
          evidence: "Synthetic page-like geometry signal.",
          uncertainty: "Layout heuristic only; not a copyright finding.",
        }],
      },
      {
        id: "image_perceptual_duplicate",
        status: "complete",
        required: false,
        version: "image-perceptual-test-v1",
        signals: [{
          category: "cross_post_perceptual_image_similarity",
          priority: "human_review",
          evidence: "Synthetic similarity candidate.",
          uncertainty: "Similarity is advisory; inspect both images.",
        }],
      },
    ],
  });

  for (const id of imageModuleIds) {
    assert.ok(result.modules[id], `Expected normalized module ${id}.`);
  }
  assert.equal(result.modules.image_ocr.status, "incomplete");
  assert.equal(imagePiiPolicyModuleStatus("blocked"), "complete");
  assert.equal(imagePiiPolicyModuleStatus("failed"), "failed");
  assert.equal(result.modules.image_text_pii.status, "complete");
  assert.equal(result.modules.image_nontext_pii.status, "incomplete");
  assert.ok(result.blocking_signal_modules.includes("image_text_pii"));
  assert.equal(result.modules.image_layout.status, "complete");
  assert.equal(result.modules.image_perceptual_duplicate.status, "complete");
  assert.ok(result.failed_required_modules.includes("image_nontext_pii"));
  assert.equal(result.modules.image_text_pii.signals[0].evidence, "A labelled value was detected and redacted.");
  assert.equal(result.review_required, true);
  assert.equal(result.eligible_under_required_gate, false);
});

test("moderator screening UI labels the local image policy modules", () => {
  const html = readFileSync(new URL("../MedHooks - Community Mnemonics Hub Prototype.html", import.meta.url), "utf8");
  for (const id of [
    "image_ocr",
    "image_text_pii",
    "image_nontext_pii",
    "image_layout",
    "image_perceptual_duplicate",
  ]) {
    assert.match(html, new RegExp(`${id}: ['"][^'"]+['"]`));
  }
  assert.match(html, /Image evidence & privacy checks/);
  assert.match(html, /OCR text is not retained or displayed/);
  assert.match(html, /Saved provider-screening status/);
  assert.match(html, /no-match is not proof of originality or privacy clearance/);
  assert.doesNotMatch(html, /No image was sent to an external vision provider/);
});

test("submission and patrol persist the shared per-policy result envelope", () => {
  assert.match(submissionSource, /buildModerationEnvelope/);
  assert.match(submissionSource, /policy_screening: policyScreening/);
  assert.match(patrolSource, /buildModerationEnvelope/);
  assert.match(patrolSource, /policy_screening: policyScreening/);
  assert.match(submissionSource, /imagePiiPolicyModuleStatus\(imageOcrScreening\.text_pii\?\.status\)/);
  assert.match(submissionSource, /imagePiiPolicyModuleStatus\(imagePerceptualScreening\.visual_pii\?\.status\)/);
  assert.match(patrolSource, /imagePiiPolicyModuleStatus\(imageOcrScreening\.text_pii\?\.status\)/);
  assert.match(patrolSource, /imagePiiPolicyModuleStatus\(imagePerceptualScreening\.visual_pii\?\.status\)/);
});

test("published-content patrol does not mark unreadable image headers as complete", () => {
  assert.match(
    patrolSource,
    /\["unavailable",\s*"unreadable_headers"\]\.includes\(imageStatus\)/,
  );
  assert.match(patrolSource, /id: "image_geometry",[\s\S]*?status:[\s\S]*?"incomplete"/);
});

test("advisory medical accuracy signals flag for human review without blocking publication", () => {
  const result = buildModerationEnvelope({
    modules: [
      { id: "safety", status: "complete", required: true, signals: [] },
      { id: "copyright", status: "complete", required: true, signals: [] },
      {
        id: "medical_accuracy",
        status: "complete",
        required: false,
        blocksPublicationOnSignal: false,
        version: "medical-triage-v0.1",
        signals: [{
          category: "potentially_dangerous_misconception",
          priority: "high",
          explanation: "Possible materially incorrect mechanism; verify against a current source.",
          evidence: "Specific proposition to inspect.",
          uncertainty: "Advisory signal only; source verification and human review required.",
        }],
      },
    ],
  });

  assert.equal(result.review_required, true);
  assert.equal(result.overall_status, "review_required");
  assert.equal(result.publication_blocked_by_signals, false);
  assert.deepEqual(result.blocking_signal_modules, []);
  assert.equal(result.eligible_under_required_gate, true);
  assert.equal(result.signals[0].module_id, "medical_accuracy");
});

test("safety and copyright signals remain publication-blocking by default", () => {
  const result = buildModerationEnvelope({
    modules: [
      { id: "safety", status: "complete", required: true, signals: [{ category: "safety_harassment" }] },
      { id: "copyright", status: "complete", required: true, signals: [] },
    ],
  });
  assert.equal(result.publication_blocked_by_signals, true);
  assert.deepEqual(result.blocking_signal_modules, ["safety"]);
  assert.equal(result.eligible_under_required_gate, false);
});


test("moderator UI groups medical accuracy signals and states that visibility is unchanged", () => {
  assert.match(submissionSource, /id: "copyright"/);
  assert.match(readFileSync(new URL("../MedHooks - Community Mnemonics Hub Prototype.html", import.meta.url), "utf8"), /medical_accuracy: 'Medical accuracy'/);
  const html = readFileSync(new URL("../MedHooks - Community Mnemonics Hub Prototype.html", import.meta.url), "utf8");
  assert.match(html, /Possible educational accuracy concern — not a medical verdict/);
  assert.match(html, /This signal does not change post visibility/);
  assert.match(html, /policy\.signals/);
  assert.match(html, /signal\.proposition/);
  assert.match(html, /signal\.references/);
});
