import test from "node:test";
import { MODERATION_ENGINE_VERSION, shouldAutoPublishSubmission } from "../supabase/functions/_shared/moderation-engine.mjs";
import { COMPUTED_SCREENING_VERSION } from "../supabase/functions/_shared/computed-screening.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deterministicAuditUuid } from "../supabase/functions/_shared/moderation-engine.mjs";
import {
  SCREENING_VERSION,
  IMAGE_MANUAL_REVIEW_RETRY_STATE,
  IMAGE_PRIVACY_GATE_VERSION,
  computeContentFingerprint,
  sha256Hex,
  detectImageMime,
  evaluateCopyrightScreening,
  inspectImageCopyrightMetadata,
  readImageDimensions,
  reconcileWithHumanReview,
  selectPatrolBatch,
  shouldRescreenPost,
} from "../supabase/functions/_shared/copyright-screening.mjs";
import { buildModerationEmail } from "../supabase/functions/process-moderation-notifications/notification-templates.mjs";

const read = (relativePath) => readFileSync(new URL(relativePath, import.meta.url), "utf8");
const html = read("../MedHooks - Community Mnemonics Hub Prototype.html");
const cloud = read("../backend/supabase-client.js");
const submitMnemonic = read("../supabase/functions/submit-mnemonic/index.ts");
const patrolFunction = read("../supabase/functions/mnemonic-patrol/index.ts");
const submitReport = read("../supabase/functions/submit-report/index.ts");
const forwardMigration = read("../supabase/migrations/20270101005138_copyright_moderation_and_screening_triage.sql");
const contentLicense = read("../CONTENT-LICENSE.md");
const imageStorageMigration = read("../supabase/migrations/20261230225856_harden_rls_and_published_images.sql");
const imageStorageBootstrapMigration = read("../supabase/migrations/20261230225445_initial_medhooks_backend.sql");

test("synthetic evaluation set: permitted original mnemonics, ABCDE acronyms, open-license notes, and mere resource mentions are NOT flagged", async () => {
  const permittedCases = [
    {
      label: "original MUDPILES metabolic acidosis mnemonic",
      input: {
        title: "High anion gap metabolic acidosis — MUDPILES",
        hook: "MUDPILES: Methanol, Uremia, DKA, Propylene glycol, Isoniazid/Iron, Lactic acidosis, Ethylene glycol, Salicylates",
        explanation: "Use MUDPILES when serum Na - (Cl + HCO3) exceeds 12 mEq/L to recall classic organic acid causes.",
        tags: ["nephrology", "acid-base"],
      },
    },
    {
      label: "lettered ABCDE melanoma mnemonic must not be mistaken for a multiple-choice question",
      input: {
        title: "Melanoma warning features — ABCDE",
        hook: "A. Asymmetry\nB. Border irregularity\nC. Color variegation\nD. Diameter > 6 mm\nE. Evolving over time",
        explanation: "Pigmented lesions showing progressive ABCDE changes warrant dermoscopic assessment and excisional biopsy.",
        tags: ["dermatology", "oncology"],
      },
    },
    {
      label: "mere mention of Sketchy and First Aid in an independently written text mnemonic",
      input: {
        title: "Macrolide adverse effects — MACRO",
        hook: "MACRO: Motility issues, Arrhythmia (QT prolongation), Cholestatic hepatitis, Rash, Ototoxicity",
        explanation: "My own quick acronym written while reviewing macrolides after watching SketchyPharm and checking First Aid.",
        tags: ["pharmacology", "antibiotics"],
      },
    },
    {
      label: "compatible CC BY-SA 4.0 / Wikimedia Commons attribution without proprietary restrictions",
      input: {
        title: "Cranial nerve exit foramina summary",
        hook: "Cribriform (I), Optic canal (II), Superior orbital fissure (III, IV, V1, VI)",
        explanation: "Adapted from my anatomy notes; diagram adapted from © 2023 OpenAnatomy author under CC BY-SA 4.0 via Wikimedia Commons.",
        tags: ["neuroanatomy"],
      },
    },
    {
      label: "compact square original student diagram dimensions",
      input: {
        title: "Nephron transport quick sketch",
        hook: "PCT reabsorbs bulk isotonic fluid; thick ascending limb is impermeable to water",
        explanation: "Hand-drawn summary of Na-K-2Cl cotransport in the loop of Henle.",
        tags: ["renal", "physiology"],
        imagePath: "user-1/diagram.webp",
        imageDimensions: { width: 900, height: 820 },
        imageMime: "image/webp",
      },
    },
  ];

  for (const item of permittedCases) {
    const result = await evaluateCopyrightScreening(item.input);
    assert.equal(result.flagged, false, `Expected no copyright flag for permitted case: ${item.label}`);
    assert.equal(result.signals.length, 0, `Expected zero risk signals for: ${item.label}`);
    assert.equal(result.review_priority, "none");
  }

  const sketchyMentionResult = await evaluateCopyrightScreening(permittedCases[2].input);
  assert.ok(
    sketchyMentionResult.context_notes.some((note) => /Sketchy/i.test(note) && /not flagged/i.test(note)),
    "Mere commercial resource mention should record a non-blocking context note rather than a risk signal",
  );
});

test("synthetic evaluation set: obvious infringements and high-risk reproductions trigger structured explainable signals", async () => {
  // 1. Proprietary copyright / ISBN / All rights reserved marker
  const proprietary = await evaluateCopyrightScreening({
    title: "Renal tubular acidosis overview",
    hook: "Type 1 distal, Type 2 proximal, Type 4 aldosterone deficiency",
    explanation: "© 2025 Elsevier Inc. All rights reserved. ISBN 978-0-323-60984-5. Do not distribute.",
    tags: ["nephrology"],
  });
  assert.equal(proprietary.flagged, true);
  assert.equal(proprietary.review_priority, "high");
  assert.ok(proprietary.signals.some((s) => s.category === "copyright_or_watermark_marker" && s.evidence && s.uncertainty));

  // 2. Copied question-bank MCQ vignette + options
  const qbank = await evaluateCopyrightScreening({
    title: "Cardiology shock question",
    hook: "A 64-year-old man presents with crushing substernal chest pain and hypotension. Which of the following is the most appropriate next step in management?",
    explanation: "(A) Intravenous metoprolol\n(B) Immediate coronary angiography\n(C) High-dose corticosteroids\n(D) Pericardiocentesis\n(E) Observation\nEducational Objective: Right ventricular myocardial infarction causes preload-dependent hypotension.",
    tags: ["cardiology"],
  });
  assert.equal(qbank.flagged, true);
  assert.equal(qbank.review_priority, "high");
  assert.ok(qbank.signals.some((s) => s.category === "question_bank_reproduction"));

  // 3. Explicit screenshot/scan admission
  const screenshotAdmission = await evaluateCopyrightScreening({
    title: "Aminoglycoside toxicity",
    hook: "Nephrotoxicity, ototoxicity, teratogenicity",
    explanation: "Screenshot from SketchyPharm aminoglycosides scene showing the ear and kidney symbols.",
    tags: ["pharmacology"],
  });
  assert.equal(screenshotAdmission.flagged, true);
  assert.ok(screenshotAdmission.signals.some((s) => s.category === "commercial_resource_reproduction_context" && s.priority === "high"));

  // 4. Visual commercial resource named WITH an uploaded image
  const resourceWithImage = await evaluateCopyrightScreening({
    title: "Staph aureus virulence factors",
    hook: "Protein A binds Fc-IgG",
    explanation: "Summary inspired by SketchyMicro staph aureus.",
    tags: ["microbiology"],
    imagePath: "user-1/upload.webp",
    imageDimensions: { width: 960, height: 720 },
  });
  assert.equal(resourceWithImage.flagged, true);
  assert.ok(resourceWithImage.signals.some((s) => s.category === "commercial_resource_reproduction_context" && s.priority === "medium"));

  // 5. Full-page A4/Letter textbook scan geometry
  const pageScan = await evaluateCopyrightScreening({
    title: "Brachial plexus branches",
    hook: "MARMU terminal branches",
    explanation: "Cords and terminal nerves of the brachial plexus.",
    tags: ["anatomy"],
    imagePath: "user-1/page.webp",
    imageDimensions: { width: 1654, height: 2339 },
    imageBytesLength: 1_450_000,
    imageMime: "image/webp",
  });
  assert.equal(pageScan.flagged, true);
  assert.ok(pageScan.signals.some((s) => s.category === "page_scan_or_screenshot_geometry" && /1654×2339/.test(s.evidence)));

  // 6. Cross-contributor verbatim phrase overlap (different author, ignored for same author)
  const existingPost = {
    id: "post-original-1",
    author_id: "author-a",
    title: "Cranial nerves sensory motor mnemonic",
    hook: "Some Say Marry Money But My Brother Says Big Brains Matter Most",
    explanation: "Maps cranial nerves one through twelve smoothly across pure sensory, pure motor, and mixed nerves in anatomical sequence.",
  };
  const copiedByOther = await evaluateCopyrightScreening({
    postId: "post-copy-2",
    authorId: "author-b",
    title: existingPost.title,
    hook: existingPost.hook,
    explanation: existingPost.explanation,
    tags: ["neurology"],
    candidates: [existingPost],
  });
  assert.equal(copiedByOther.flagged, true);
  assert.ok(copiedByOther.signals.some((s) => s.category === "cross_post_similarity" && s.similar_post_id === "post-original-1"));

  const editedBySameAuthor = await evaluateCopyrightScreening({
    postId: "post-copy-2",
    authorId: "author-a",
    title: existingPost.title,
    hook: existingPost.hook,
    explanation: existingPost.explanation,
    tags: ["neurology"],
    candidates: [existingPost],
  });
  assert.equal(editedBySameAuthor.flagged, false, "Same-author drafts/edits must not self-flag for cross-contributor similarity");

  // 7. Long dense verbatim textbook prose with figure reference
  const longProse = Array.from(
    { length: 8 },
    (_, idx) =>
      `Sentence ${idx + 1} describes the detailed glomerular basement membrane ultrastructure, podocyte foot-process effacement, and charge-selective filtration barrier dynamics illustrated in Figure 14-2 of the renal pathology chapter.`,
  ).join(" ");
  const textbookProse = await evaluateCopyrightScreening({
    title: "Glomerular filtration barrier notes",
    hook: "Endothelium, GBM, podocytes",
    explanation: longProse,
    tags: ["pathology"],
  });
  assert.equal(textbookProse.flagged, true);
  assert.ok(textbookProse.signals.some((s) => s.category === "long_verbatim_textbook_prose"));
});


test("embedded PNG copyright metadata creates a redacted advisory review signal", async () => {
  const signature = Uint8Array.from([137,80,78,71,13,10,26,10]);
  const encoder = new TextEncoder();
  const field = encoder.encode("Copyright\0© 2024 Elsevier. All rights reserved.");
  const chunk = new Uint8Array(12 + field.length);
  new DataView(chunk.buffer).setUint32(0, field.length, false);
  chunk.set(encoder.encode("tEXt"), 4);
  chunk.set(field, 8);
  const bytes = new Uint8Array(signature.length + chunk.length + 12);
  bytes.set(signature);
  bytes.set(chunk, signature.length);
  bytes.set(encoder.encode("IEND"), signature.length + chunk.length + 4);
  const metadata = inspectImageCopyrightMetadata(bytes, "image/png");
  assert.equal(metadata.status, "complete");
  assert.equal(metadata.version, "image-metadata-copyright-v1.0.0");
  assert.equal(metadata.fields_read, 1);
  assert.equal(metadata.signals.length, 1);
  assert.equal(metadata.signals[0].category, "image_embedded_copyright_metadata");
  assert.match(metadata.signals[0].evidence, /PNG copyright: copyright notice detected/);
  assert.doesNotMatch(JSON.stringify(metadata), /Elsevier|2024/);

  // Pixel data may be much larger than the metadata budget. The parser must
  // skip IDAT by its declared length and still inspect bounded trailing tEXt.
  const largeIdat = new Uint8Array(12 + 300_000);
  new DataView(largeIdat.buffer).setUint32(0, 300_000, false);
  largeIdat.set(encoder.encode("IDAT"), 4);
  const trailingText = encoder.encode("Copyright\0© 2024 Example Press. All rights reserved.");
  const trailingChunk = new Uint8Array(12 + trailingText.length);
  new DataView(trailingChunk.buffer).setUint32(0, trailingText.length, false);
  trailingChunk.set(encoder.encode("tEXt"), 4);
  trailingChunk.set(trailingText, 8);
  const largePng = new Uint8Array(signature.length + chunk.length + largeIdat.length + trailingChunk.length + 12);
  let largeOffset = 0;
  largePng.set(signature, largeOffset); largeOffset += signature.length;
  largePng.set(chunk, largeOffset); largeOffset += chunk.length;
  largePng.set(largeIdat, largeOffset); largeOffset += largeIdat.length;
  largePng.set(trailingChunk, largeOffset); largeOffset += trailingChunk.length;
  largePng.set(encoder.encode("IEND"), largeOffset + 4);
  const trailingMetadata = inspectImageCopyrightMetadata(largePng, "image/png");
  assert.equal(trailingMetadata.status, "complete");
  assert.equal(trailingMetadata.signals.length, 1);

  const screening = await evaluateCopyrightScreening({
    title: "Original nephron sketch",
    hook: "A student-created summary",
    explanation: "Original wording.",
    imagePath: "user-1/image.png",
    imageDimensions: { width: 900, height: 900 },
    imageMetadataSignals: metadata.signals,
  });
  assert.equal(screening.flagged, true);
  assert.ok(screening.signals.some((signal) => signal.category === "image_embedded_copyright_metadata"));
  assert.match(screening.authority_note, /human moderators retain/i);
});

test("JPEG comments and EXIF Copyright tags are inspected locally", () => {
  const encoder = new TextEncoder();
  const comment = encoder.encode("Copyright © 2024 Example Press. All rights reserved.");
  const commentSegment = new Uint8Array(4 + comment.length);
  commentSegment.set([0xff, 0xfe, (comment.length + 2) >> 8, (comment.length + 2) & 0xff]);
  commentSegment.set(comment, 4);
  const scanMarker = Uint8Array.from([0xff, 0xda, 0, 2]);
  const commentJpeg = new Uint8Array(2 + commentSegment.length + scanMarker.length);
  commentJpeg.set([0xff, 0xd8]);
  commentJpeg.set(commentSegment, 2);
  commentJpeg.set(scanMarker, 2 + commentSegment.length);
  const commentResult = inspectImageCopyrightMetadata(commentJpeg, "image/jpeg");
  assert.equal(commentResult.status, "complete");
  assert.equal(commentResult.signals[0]?.category, "image_embedded_copyright_metadata");

  const exifText = encoder.encode("Copyright © 2024 Example Press. All rights reserved.\0");
  const tiff = new Uint8Array(26 + exifText.length);
  tiff.set([0x49, 0x49]);
  const view = new DataView(tiff.buffer);
  view.setUint16(2, 42, true);
  view.setUint32(4, 8, true);
  view.setUint16(8, 1, true);
  view.setUint16(10, 0x8298, true);
  view.setUint16(12, 2, true);
  view.setUint32(14, exifText.length, true);
  view.setUint32(18, 26, true);
  tiff.set(exifText, 26);
  const exifPrefix = encoder.encode("Exif\0\0");
  const exifData = new Uint8Array(exifPrefix.length + tiff.length);
  exifData.set(exifPrefix);
  exifData.set(tiff, exifPrefix.length);
  const app1 = new Uint8Array(4 + exifData.length);
  app1.set([0xff, 0xe1, (exifData.length + 2) >> 8, (exifData.length + 2) & 0xff]);
  app1.set(exifData, 4);
  const exifJpeg = new Uint8Array(2 + app1.length + scanMarker.length);
  exifJpeg.set([0xff, 0xd8]);
  exifJpeg.set(app1, 2);
  exifJpeg.set(scanMarker, 2 + app1.length);
  const exifResult = inspectImageCopyrightMetadata(exifJpeg, "image/jpeg");
  assert.equal(exifResult.status, "complete");
  assert.equal(exifResult.signals[0]?.category, "image_embedded_copyright_metadata");
  assert.doesNotMatch(JSON.stringify(exifResult), /Example Press|2024/);
});
test("ordinary author metadata is not a copyright signal and unsupported metadata stays incomplete", () => {
  const signature = Uint8Array.from([137,80,78,71,13,10,26,10]);
  const encoder = new TextEncoder();
  const field = encoder.encode("Author\0Student");
  const chunk = new Uint8Array(12 + field.length);
  new DataView(chunk.buffer).setUint32(0, field.length, false);
  chunk.set(encoder.encode("tEXt"), 4);
  chunk.set(field, 8);
  const bytes = new Uint8Array(signature.length + chunk.length + 12);
  bytes.set(signature);
  bytes.set(chunk, signature.length);
  bytes.set(encoder.encode("IEND"), signature.length + chunk.length + 4);
  const ordinary = inspectImageCopyrightMetadata(bytes, "image/png");
  assert.equal(ordinary.status, "complete");
  assert.deepEqual(ordinary.signals, []);

  const licensedField = encoder.encode("Copyright\0© 2024 Student; CC BY-SA 4.0");
  const licensedChunk = new Uint8Array(12 + licensedField.length);
  new DataView(licensedChunk.buffer).setUint32(0, licensedField.length, false);
  licensedChunk.set(encoder.encode("tEXt"), 4);
  licensedChunk.set(licensedField, 8);
  const licensedBytes = new Uint8Array(signature.length + licensedChunk.length + 12);
  licensedBytes.set(signature);
  licensedBytes.set(licensedChunk, signature.length);
  licensedBytes.set(encoder.encode("IEND"), signature.length + licensedChunk.length + 4);
  assert.deepEqual(inspectImageCopyrightMetadata(licensedBytes, "image/png").signals, []);

  const unsupported = inspectImageCopyrightMetadata(new Uint8Array([1,2,3]), "image/webp");
  assert.equal(unsupported.status, "incomplete");
  assert.deepEqual(unsupported.signals, []);
  const truncated = inspectImageCopyrightMetadata(
    Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,30,116,69,88,116]),
    "image/png",
  );
  assert.equal(truncated.status, "incomplete");
  assert.deepEqual(truncated.signals, []);
});

test("submission and patrol persist local image metadata inspection separately from vision", () => {
  assert.match(submitMnemonic, /inspectImageCopyrightMetadata/);
  assert.match(submitMnemonic, /image_metadata_screening: imageMetadataScreening/);
  assert.match(submitMnemonic, /imageMetadataSignals: imageMetadataScreening\.signals/);
  assert.match(patrolFunction, /inspectImageCopyrightMetadata/);
  assert.match(patrolFunction, /image_metadata_screening: imageMetadataScreening/);
  assert.match(patrolFunction, /imageMetadataSignals: imageMetadataScreening\.signals/);
  assert.match(patrolFunction, /image_content_screening: imageVisionResult/);
});
test("exact cross-contributor image reuse is detected locally but same-author reuse is ignored", async () => {
  const digest = "a".repeat(64);
  const prior = {
    id: "prior-image-post",
    author_id: "author-a",
    image_path: "author-a/diagram.png",
    ai_moderation_categories: { copyright_screening: { image_sha256: digest } },
  };
  const input = {
    postId: "new-image-post",
    authorId: "author-b",
    title: "Original nephron transport mnemonic",
    hook: "A student-created summary of sodium handling",
    explanation: "Independent wording about proximal tubular reabsorption.",
    tags: ["renal physiology"],
    imagePath: "author-b/diagram.png",
    imageSha256: digest,
    candidates: [prior],
  };
  const crossContributor = await evaluateCopyrightScreening(input);
  const duplicateSignal = crossContributor.signals.find((signal) => signal.category === "cross_post_exact_image_duplicate");
  assert.ok(duplicateSignal);
  assert.equal(duplicateSignal.priority, "medium");
  assert.equal(duplicateSignal.similar_post_id, "prior-image-post");
  assert.match(duplicateSignal.uncertainty, /not infringement/i);

  const sameAuthor = await evaluateCopyrightScreening({ ...input, authorId: "author-a" });
  assert.equal(sameAuthor.signals.some((signal) => signal.category === "cross_post_exact_image_duplicate"), false);
});
test("quota-exhausted image vision is paused without preventing deterministic rescreening", async () => {
  const post = {
    id: "00000000-0000-4000-8000-000000000650",
    title: "ACE inhibitors",
    hook: "Cough and hyperkalemia",
    explanation: "A short original mnemonic.",
    tags: ["pharmacology"],
    image_path: "user-uuid/image.webp",
  };
  const fingerprint = await computeContentFingerprint({
    title: post.title,
    hook: post.hook,
    explanation: post.explanation,
    tags: post.tags,
    imagePath: post.image_path,
    imageSha256: "a".repeat(64),
  });
  post.ai_moderation_categories = {
    status: "patrol_complete",
    policy_screening: { engine_version: MODERATION_ENGINE_VERSION },
    computed_screening: { version: COMPUTED_SCREENING_VERSION },
    copyright_screening: {
      screening_version: SCREENING_VERSION,
      screened_at: new Date().toISOString(),
      content_fingerprint: fingerprint,
      image_sha256: "a".repeat(64),
      flagged: false,
      signals: [],
    },
    image_content_screening: {
      status: "incomplete",
      version: "image-copyright-vision-v1.0.0",
      image_sha256: "a".repeat(64),
      http_status: 429,
      provider_error_code: "credit_balance_exhausted",
      provider_error_type: "insufficient_quota",
    },
  };
  const decision = await shouldRescreenPost(post);
  assert.equal(decision.rescreen, false);
  assert.equal(decision.reason, "image_vision_quota_blocked");
  assert.equal((await shouldRescreenPost(post, { force: true })).rescreen, true);
});

test("versioned rescreening, human-clearance deduplication, patrol batching, and unflagged QA sampling behave deterministically", async () => {
  const basePost = {
    id: "00000000-0000-4000-8000-000000000501",
    title: " Virchow triad ",
    hook: "Stasis, endothelial injury, hypercoagulability",
    explanation: "Three primary contributors to venous thrombosis.",
    tags: ["hematology"],
    image_path: null,
  };
  const fingerprint = await computeContentFingerprint({
    title: basePost.title,
    hook: basePost.hook,
    explanation: basePost.explanation,
    tags: basePost.tags,
    imagePath: basePost.image_path,
  });

  // Unscreened post requires immediate rescreening.
  assert.equal((await shouldRescreenPost(basePost)).rescreen, true);

  const screenedPost = {
    ...basePost,
    copyright_risk_flagged: false,
    ai_moderation_categories: {
      status: "patrol_complete",
      policy_screening: { engine_version: MODERATION_ENGINE_VERSION },
      computed_screening: { version: COMPUTED_SCREENING_VERSION },
      copyright_screening: {
        screening_version: SCREENING_VERSION,
        screened_at: new Date().toISOString(),
        content_fingerprint: fingerprint,
        flagged: false,
        signals: [],
      },
    },
  };
  assert.equal((await shouldRescreenPost(screenedPost)).rescreen, false);

  // Content edit invalidates fingerprint and triggers rescreening.
  assert.equal(
    (await shouldRescreenPost({ ...screenedPost, explanation: "Edited explanation with new text." })).rescreen,
    true,
  );
  // Screening version bump triggers rescreening.
  assert.equal(
    (await shouldRescreenPost(screenedPost, { currentVersion: "copyright-triage-v2.0.0" })).rescreen,
    true,
  );
  // Failed/incomplete prior safety screen remains retryable.
  assert.equal(
    (await shouldRescreenPost({
      ...screenedPost,
      ai_moderation_categories: { ...screenedPost.ai_moderation_categories, status: "unavailable" },
    })).rescreen,
    true,
  );

  // Prior human clearance suppresses duplicate re-flagging on unchanged content and signal categories.
  const humanClearedPost = {
    ...basePost,
    moderation_reviewed_at: "2027-01-01T00:00:00Z",
    copyright_risk_flagged: false,
    ai_moderation_categories: {
      status: "patrol_complete",
      copyright_screening: {
        content_fingerprint: fingerprint,
        signals: [{ category: "page_scan_or_screenshot_geometry" }],
      },
    },
  };
  const repeatedSignal = {
    content_fingerprint: fingerprint,
    flagged: true,
    signals: [{ category: "page_scan_or_screenshot_geometry" }],
  };
  const clearanceCheck = reconcileWithHumanReview(humanClearedPost, repeatedSignal);
  assert.equal(clearanceCheck.effectiveCopyrightFlag, false);
  assert.equal(clearanceCheck.shouldEmitAuditAlert, false);
  assert.equal(clearanceCheck.suppressedByHumanClearance, true);

  // A materially new signal category reopens human review even on previously reviewed content.
  const newCategoryCheck = reconcileWithHumanReview(humanClearedPost, {
    content_fingerprint: fingerprint,
    flagged: true,
    signals: [{ category: "question_bank_reproduction" }],
  });
  assert.equal(newCategoryCheck.effectiveCopyrightFlag, true);
  assert.equal(newCategoryCheck.shouldEmitAuditAlert, true);

  // Patrol batch selection prioritizes unscreened posts over fresh up-to-date posts.
  const batch = await selectPatrolBatch([screenedPost, basePost], { limit: 1 });
  assert.equal(batch.length, 1);
  assert.equal(batch[0].post.id, basePost.id);

  // Deterministic unflagged QA sampling marks a subset of unflagged posts without setting flagged=true.
  let sampledCount = 0;
  for (let i = 1; i <= 100; i += 1) {
    const sampleScreen = await evaluateCopyrightScreening({
      postId: `qa-post-${i}`,
      title: `Original mnemonic ${i}`,
      hook: `Hook ${i}`,
      explanation: `Concise original study explanation ${i}`,
      tags: ["anatomy"],
      enableUnflaggedSampling: true,
      alreadyHumanReviewed: false,
      samplingSalt: "2027-01",
      sampleRatePercent: 10,
    });
    assert.equal(sampleScreen.flagged, false, "QA sampling must never mark an unflagged post as an infringement flag");
    if (sampleScreen.sampled_unflagged) {
      sampledCount += 1;
      assert.equal(sampleScreen.review_priority, "sample");
    }
  }
  assert.ok(sampledCount >= 3 && sampledCount <= 20, `Expected bounded ~10% QA sample out of 100 posts, got ${sampledCount}`);
});

test("PNG header parser in shared screening module extracts exact dimensions", () => {
  // 1x1 valid PNG
  const pngBytes = Uint8Array.from(
    Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/r7sAAAAASUVORK5CYII=", "base64"),
  );
  const mime = detectImageMime(pngBytes);
  assert.equal(mime, "image/png");
  assert.deepEqual(readImageDimensions(pngBytes, mime), { width: 1, height: 1 });
});

test("contributor UX preserves a single CC BY-SA 4.0 confirmation and uses neutral review feedback", () => {
  const submitSectionStart = html.indexOf('id="mnemonicForm"') !== -1
    ? html.indexOf('id="mnemonicForm"')
    : html.indexOf('handleMnemonicSubmit(event)');
  const submitSectionEnd = html.indexOf("<!-- ===== VIEW: MODERATOR QUEUE =====", submitSectionStart);
  const submitSection = html.slice(submitSectionStart, submitSectionEnd);
  const checkboxMatches = submitSection.match(/type="checkbox"/g) || [];
  // Exactly two checkboxes exist in the form: optional "Post anonymously" and the single "legalCheckbox".
  assert.equal(checkboxMatches.length, 2, "Upload form must retain only anonymity + one single licence checkbox");
  assert.doesNotMatch(submitSection, /sourceUrl|proofOfRights|copyrightQuestionnaire/i);

  assert.match(submitMnemonic, /This upload needs a quick review before it can be published\./);
  assert.match(html, /This upload needs a quick review before it can be published\./);
  assert.match(contentLicense, /mentioning a commercial study resource in an independently\s+written mnemonic does not, by itself, make the mnemonic infringing/i);
});

test("patrol and submission functions respect AI authority boundary and do not manufacture community reports", () => {
  assert.match(submitMnemonic, /evaluateCopyrightScreening/);
  assert.match(read("../supabase/functions/_shared/moderation-engine.mjs"), /policyScreening\?\.eligible_under_required_gate === true/);
  assert.match(submitMnemonic, /id: "copyright",[\s\S]*?required: true/);
  assert.doesNotMatch(submitMnemonic, /from\("user_roles"\)[^;]*\.(?:update|insert|upsert|delete)\(/);
  assert.doesNotMatch(patrolFunction, /from\("reports"\)\.insert/, "AI patrol must not manufacture fake community reports");
  assert.doesNotMatch(patrolFunction, /from\("user_roles"\)[^;]*\.(?:update|insert|upsert|delete)\(/, "AI patrol must never suspend or block accounts");
  assert.match(patrolFunction, /selectPatrolBatch/);
  assert.match(patrolFunction, /reconcileWithHumanReview/);
});

test("DEC-031 keeps all image submissions in audited human review and disables third-party image vision", () => {
  const clearPolicy = { eligible_under_required_gate: true };
  assert.equal(shouldAutoPublishSubmission({ imagePath: "member/image.webp", safetyClear: true, policyScreening: clearPolicy }), false);
  assert.equal(shouldAutoPublishSubmission({ imagePath: null, safetyClear: true, policyScreening: clearPolicy }), true);
  assert.equal(shouldAutoPublishSubmission({ imagePath: null, safetyClear: false, policyScreening: clearPolicy }), false);
  assert.match(submitMnemonic, /shouldAutoPublishSubmission\(\{ imagePath, safetyClear, policyScreening \}\)/);
  assert.doesNotMatch(submitMnemonic, /type:\s*["']image_url["']/);
  assert.match(patrolFunction, /const EXTERNAL_IMAGE_VISION_ENABLED = false/);
  assert.match(patrolFunction, /image_privacy_retry_requested/);
  assert.match(cloud, /const rawStatus = row\.status \|\| 'published';/);
  assert.match(cloud, /createSignedUrl\(\s*row\.image_path,\s*getImagePreviewSignedUrlTtlSeconds\(rawStatus\)\s*\)/);
  assert.match(read("../backend/image-preview-policy.mjs"), /status === "published"[\s\S]*?PUBLISHED_IMAGE_SIGNED_URL_TTL_SECONDS[\s\S]*?PRIVATE_IMAGE_SIGNED_URL_TTL_SECONDS/);
  assert.match(cloud, /moderate_mnemonic_with_audit/);
  assert.match(imageStorageBootstrapMigration, /insert into storage\.buckets[\s\S]*?values/);
  assert.match(imageStorageMigration, /Published mnemonic images and owners may read/);
  assert.match(imageStorageMigration, /private\.is_moderator/);
  assert.match(imageStorageMigration, /m\.status/);
});

test("unchanged privacy-gated images stay held; content, hash, version or moderator retry reopens patrol", async () => {
  const imageSha = "a".repeat(64);
  const post = {
    id: "00000000-0000-4000-8000-000000000650",
    title: "ACE inhibitors",
    hook: "Cough and hyperkalemia",
    explanation: "A short original mnemonic.",
    tags: ["pharmacology"],
    image_path: "member/image.webp",
  };
  const fingerprint = await computeContentFingerprint({
    title: post.title, hook: post.hook, explanation: post.explanation, tags: post.tags,
    imagePath: post.image_path, imageSha256: imageSha,
  });
  post.ai_moderation_categories = {
    status: "patrol_complete",
    policy_screening: { engine_version: MODERATION_ENGINE_VERSION },
    computed_screening: { version: COMPUTED_SCREENING_VERSION },
    copyright_screening: {
      screening_version: SCREENING_VERSION,
      screened_at: new Date().toISOString(),
      content_fingerprint: fingerprint,
      image_sha256: imageSha,
      flagged: false,
      signals: [],
    },
    image_content_screening: {
      status: "incomplete",
      version: "image-copyright-vision-v1.0.0",
      image_sha256: imageSha,
      blocked_by_privacy_gate: true,
      retry_state: IMAGE_MANUAL_REVIEW_RETRY_STATE,
      privacy_gate_version: IMAGE_PRIVACY_GATE_VERSION,
    },
  };
  const held = await shouldRescreenPost(post);
  assert.equal(held.rescreen, false);
  assert.equal(held.reason, "image_privacy_held_for_manual_review");
  const oldPostBatch = await selectPatrolBatch([post], { nowMs: Date.now() + 30 * 24 * 60 * 60 * 1000 });
  assert.deepEqual(oldPostBatch, [], "a held image must not re-enter periodic refresh");
  assert.equal((await shouldRescreenPost(post, { force: true })).reason, "forced");
  assert.equal((await shouldRescreenPost({
    ...post,
    ai_moderation_categories: {
      ...post.ai_moderation_categories,
      image_content_screening: { ...post.ai_moderation_categories.image_content_screening, privacy_gate_version: "old-gate-version" },
    },
  })).rescreen, true, "a privacy-gate version change must reopen the image");
  assert.equal((await shouldRescreenPost({
    ...post,
    ai_moderation_categories: {
      ...post.ai_moderation_categories,
      image_content_screening: { ...post.ai_moderation_categories.image_content_screening, image_sha256: "b".repeat(64) },
    },
  })).reason, "image_media_changed");
  assert.equal((await shouldRescreenPost({ ...post, explanation: "Updated student explanation." })).reason, "content_changed");
});

test("rights-holder intake distinguishes rights-holders from community flags and preserves privacy boundaries", () => {
  assert.match(submitReport, /"Rights-holder copyright complaint"/);
  assert.match(submitReport, /allowedCopyrightRoles/);
  assert.match(submitReport, /copyrightChallengedMaterial/);
  assert.match(submitReport, /reportExplanation\.length > 3000/);
  assert.match(submitReport, /not a statutory DMCA\/DSA notice/);
  assert.match(submitReport, /reporter_user_id: null/);

  assert.match(html, /openReportModal\('', 'Rights-holder copyright complaint'\)/);
  assert.match(html, /id="reportCopyrightRole"/);
  assert.match(html, /id="reportCopyrightLocation"/);
  assert.match(html, /Rights-holder copyright notice — human escalation/);
  assert.match(cloud, /copyrightReporterRole:/);
  assert.match(cloud, /copyrightChallengedMaterial:/);
});

test("moderator copyright triage distinguishes suspicion from finding, clears resolved signals atomically, and emails reconsideration guidance", () => {
  assert.match(forwardMigration, /p_action not in \('publish', 'hide', 'remove', 'flag', 'unflag', 'clear_copyright_risk'\)/);
  assert.match(forwardMigration, /security invoker/i);
  assert.match(forwardMigration, /set search_path = ''/i);
  assert.match(forwardMigration, /when p_action in \('publish', 'clear_copyright_risk'\) then false/);
  assert.match(forwardMigration, /mnemonics_copyright_risk_flagged_idx/);

  assert.match(html, /id="moderationActionClassification"/);
  assert.match(html, /Suspected copyright concern — pending verification \/ clarification/);
  assert.match(html, /Substantiated copyright finding — unauthorized third-party material/);
  assert.match(html, /Clear copyright signal/);
  assert.match(cloud, /'clear_copyright_risk'/);

  const hiddenNotice = buildModerationEmail({
    event_type: "contributor_post_review",
    payload: {
      status: "hidden",
      title: "Brachial plexus sketch",
      mnemonic_id: "00000000-0000-4000-8000-000000000101",
    },
  });
  assert.match(hiddenNotice.text, /00000000-0000-4000-8000-000000000101/);
  assert.match(hiddenNotice.text, /authorship or licensing context to request human reconsideration/i);
  assert.match(hiddenNotice.text, /does not guarantee automatic restoration/i);
});


test("SHA-256 fingerprints include image bytes and patrol retries pending audit signals", async () => {
  const base = {
    title: "Original mnemonic",
    hook: "A quick hook",
    explanation: "A concise explanation.",
    tags: ["anatomy"],
    imagePath: "user-path/private-image.webp",
  };
  const withoutImageHash = await computeContentFingerprint(base);
  const imageHashA = await sha256Hex(new Uint8Array([1, 2, 3, 4]));
  const imageHashB = await sha256Hex(new Uint8Array([1, 2, 3, 5]));
  const withImageA = await computeContentFingerprint({ ...base, imageSha256: imageHashA });
  const withImageB = await computeContentFingerprint({ ...base, imageSha256: imageHashB });
  assert.match(withImageA, /^sha256:[a-f0-9]{64}$/);
  assert.notEqual(withImageA, withImageB, "Different image bytes must produce different fingerprints");
  assert.notEqual(withoutImageHash, withImageA, "A media digest must be part of the canonical fingerprint");

  const pendingPost = {
    id: "00000000-0000-4000-8000-000000000777",
    ...base,
    image_path: base.imagePath,
    ai_moderation_categories: {
      status: "patrol_complete",
      policy_screening: { engine_version: "moderation-engine-v1.0.0" },
      copyright_screening: {
        screening_version: SCREENING_VERSION,
        content_fingerprint: await computeContentFingerprint(base),
        signals: [],
      },
      pending_ai_audit_signal: { id: "00000000-0000-5000-8000-000000000777" },
    },
  };
  const retryDecision = await shouldRescreenPost(pendingPost);
  assert.equal(retryDecision.rescreen, true);
  assert.equal(retryDecision.reason, "pending_audit_signal_retry");

  const idA = await deterministicAuditUuid(["post-1", "sha256:fingerprint", "ai_patrol_flag"]);
  const idB = await deterministicAuditUuid(["post-1", "sha256:fingerprint", "ai_patrol_flag"]);
  const idC = await deterministicAuditUuid(["post-1", "sha256:other", "ai_patrol_flag"]);
  assert.equal(idA, idB);
  assert.notEqual(idA, idC);
  assert.match(idA, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
