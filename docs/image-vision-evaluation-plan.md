# MedHooks image-vision evaluation plan

> **FROZEN / HISTORICAL REFERENCE — 2027-01-01.** The project owner has decided to stop detector expansion. This document records prior evaluation baselines and design history; it is **not** an active task list. Do not execute its benchmark, model-comparison, corpus-expansion or detector-acceptance proposals unless a specific human-moderation blocker is identified and the owner explicitly reopens a narrowly scoped task. The current product path is manual review of every image-bearing post, supported only by existing advisory evidence. A detector no-match is never clearance.


**Status:** design only. No semantic vision model is selected, approved, or connected to live uploads.  
**Owner:** MedHooks project maintainers / human moderation team.  
**Last updated:** 2027-01-01.

## 1. Purpose and decision boundary

The goal is to help a human moderator identify images that deserve closer copyright or privacy review: textbook/page scans, commercial educational illustrations, copied diagrams, and transformed copies. The system must not decide legal infringement, remove content automatically, issue strikes, or sanction contributors.

Every model output is an explainable review signal with uncertainty. Human moderators inspect the original image, compare available evidence, consider licences/permissions and make the final decision.

## 2. Current baseline to benchmark against

The current Solo source provides deterministic/local baselines:

- Bounded WASM OCR on PNG/JPEG/WebP via pinned @xberg-io/xberg-wasm@1.5.5. OCR text is transient; only redacted categories and aggregate layout metrics are retained. The tested build does not expose usable confidence/element data, so a no-match is incomplete, not clearance.
- OCR-derived visible-rights markers and conservative page-like layout heuristics. A resource name alone is not a flag; it is considered only with page-like structure.
- Local QR-pattern presence detection via jsQR. The decoded payload is discarded; only presence is retained. Face and barcode detectors remain unconfigured, so non-text PII screening is still incomplete.
- Local multi-crop perceptual comparison for non-page-like images: 64-bit DCT pHash plus 4096-bit dHash over the full image and overlapping 80% windows. It skips OCR-detected text-dense pages and OCR-positive PII. Comparisons are cross-contributor only, private to moderator evidence, and advisory.
- Exact SHA-256 duplicate matching remains the strongest exact-byte signal.

These components are baselines, not a validated semantic classifier. The perceptual matcher has only a small synthetic proof set; broad precision/recall evaluation is still required.

## 3. Benchmark taxonomy

Build a versioned set of synthetic and verified public-domain/licensed fixtures. Do not collect copyrighted textbook scans or scrape commercial educational resources merely to create the benchmark.

| Class | Positive examples | Important hard negatives |
|---|---|---|
| Textbook/page scan | Full page, partial page, page photographed at an angle, cropped page | Original student notes with similar margins/columns; blank worksheets; public-domain scans |
| Commercial educational illustration | Anatomy/pharmacology/biology illustration with distinctive commercial styling | Original hand-drawn diagrams; public-domain scientific illustrations; simple icons |
| Copied diagram | Exact, recoloured, annotated, mirrored, or partially cropped diagram | Same subject drawn independently; same labels but different geometry |
| Modified copy | Resize, JPEG/WebP re-encode, crop, border, watermark overlay, colour/contrast shift, small annotation | Same layout but genuinely different content; common templates |
| Benign original mnemonic | Text-only card, original drawing, student-made collage | Dense text cards and visually complex original artwork |
| Licensed/permissioned material | CC0, public-domain, CC BY/SA, documented permission | Similar-looking material with unknown provenance |
| Privacy challenge fixtures | Synthetic names, dates, identifiers, QR/barcodes, face-like synthetic drawings | Harmless QR codes, generic diagrams, non-identifying labels |

For every fixture record: stable fixture ID, source/provenance, rights basis, class labels, transformation lineage, image dimensions/MIME, and whether it contains synthetic PII. Do not store raw OCR text or QR payloads in the benchmark report.

## 4. Annotation protocol

1. Two reviewers independently label each image using the taxonomy above.
2. A third reviewer adjudicates disagreements and records why.
3. Reviewers label observable properties, not legal conclusions:
   - page/scan likelihood;
   - commercial-illustration likelihood;
   - similarity to a known benchmark source;
   - visible rights/attribution notice;
   - possible PII categories;
   - confidence and evidence location.
4. Keep provenance separate from model output. A model must not become its own ground truth.
5. Record inter-annotator agreement and unresolved/ambiguous examples; do not silently discard difficult cases.

## 5. Split design and leakage prevention

- Split by source/work, not by individual file. All crops, re-encodes and derivatives of one base image must remain in the same split.
- Keep a source-disjoint holdout set for final evaluation.
- Include a separate hard-negative set of independently created images with similar layout, subject, palette or text density.
- Keep a small regression set of synthetic fixtures for CI; do not tune thresholds against the final holdout.
- Version the dataset manifest and every transformation recipe.

## 6. Metrics

Report per-class and aggregate results, with confidence intervals where sample size permits:

- precision, recall, F1 and PR-AUC;
- false-positive rate on original student mnemonics and licensed/public-domain material;
- precision at the proposed human-review threshold;
- miss rate for page scans and commercial illustrations;
- calibration and abstention/incomplete rate;
- performance by image dimensions, MIME, crop severity and transformation type;
- latency, peak memory and model/package size in the actual Supabase Edge Runtime;
- provider cost and data-egress behavior (must be zero for local evaluation).

Do not collapse copyright triage, visual similarity and PII detection into one score. Each is a separate task with separate labels and failure modes.

## 7. Candidate families — research only

Potential approaches to compare, after exact revision/weight licences and runtime compatibility are checked:

- **Image embeddings** (for example, SigLIP- or DINO-family embeddings) for candidate similarity and transformed-copy retrieval. Embedding similarity is not proof of copying and can over-match common anatomy diagrams.
- **Document/layout models** for page regions, columns, headers, illustrations and text blocks. Prefer models with transparent training provenance and deployable local inference.
- **Vision-language models** (for example, Florence- or Qwen-VL-family checkpoints) for semantic descriptions such as “photographed textbook page” or “commercial anatomy illustration”. Treat answers as probabilistic hypotheses, not rights determinations.
- **Specialist local detectors** for face, barcode and document/ID regions. Do not accept a model solely because its code is open source; verify model-weight licence, training-data provenance, telemetry, and actual edge-runtime behavior.

No candidate is approved by being named here. For each exact model revision, verify code and weight licences separately, training-data provenance, attribution obligations, acceptable-use terms, model hosting requirements, telemetry, update policy, and whether inference requires an external service.

## 8. Privacy and contractual gates

Before any external image processing, all of the following must be true:

- text-derived PII screening has a validated confidence/coverage story;
- non-text PII screening covers faces and other relevant visual identifiers, with a documented abstain path;
- QR/barcode payloads are never retained;
- the provider's contract explicitly permits this copyright-screening use and does not impose incompatible warranties;
- retention, training use, subprocessors, region/EEA processing, deletion, security and incident terms are approved;
- the owner explicitly approves the exact provider/model, data flow and cost.

Until then, use synthetic/public-domain fixtures only. Do not send live user images to OpenAI, Cloudflare, or any other external vision service. No paid fallback, no quota bypass, and no secret changes.

## 9. Integration and acceptance gates

A candidate may be integrated only after:

1. source-disjoint benchmark results are documented;
2. hard-negative false positives are reviewed and thresholds are justified;
3. incomplete/low-confidence outputs abstain rather than clear an image;
4. runtime tests pass in the isolated Supabase Edge Runtime, not only Node or generic Deno;
5. the detector produces bounded, redacted evidence and records model/version/provenance;
6. human moderators can open the original image and any matched post;
7. a feature flag or reversible deployment path exists;
8. the owner approves production activation.

The only permitted initial action is to add an advisory review signal. No automatic publication decision, takedown, strike, ban, or other sanction may be based solely on a model.

## 10. Next work

1. Validate the integrated local face/barcode detectors in the isolated Edge Runtime, then measure recall/false positives and broaden coverage without external telemetry or image transfer.
2. Expand the synthetic/public-domain benchmark with more independent diagrams, page scans and hard negatives.
3. Measure the current OCR/layout/pHash/QR baselines on that set.
4. Only then shortlist and evaluate a semantic vision model.


## 11. Runtime and local visual-PII candidate notes — 2027-01-01

The isolated Edge Runtime v1.85.0 synthetic proof has passed with a 1.5-second soft / 2-second hard CPU budget, but it covers a small synthetic OCR fixture, a generated QR code and a neutral low-resolution image. It is not a representative performance envelope. Before enabling image screening, benchmark multiple byte/pixel tiers, cold and warm execution, OCR and image decode/fingerprint separately, peak memory where measurable, corrupt and animated formats, timeouts, and every fail-closed path. Keep the 2-second CPU and 256 MB worker limits; do not make a larger test pass by relaxing them. No live user uploads belong in this benchmark.

### Face detection candidate: offline BlazeFace through the TFJS runtime

- The preferred isolated candidate is `@tensorflow-models/face-detection@1.0.3` (Apache-2.0), using `SupportedModels.MediaPipeFaceDetector`, `runtime: "tfjs"`, and `modelType: "full"`. Upstream TFJS source confirms that the full-range path uses the sparse model and that `detectorModelUrl` accepts a TensorFlow.js `io.IOHandler`, so model topology and weights can be supplied from local bundled assets instead of a URL.
- Do not use the package's default TFHub/Kaggle model URL at runtime. Pin and bundle the exact TFJS GraphModel topology and weight shards, verify provenance/licence and SHA-256, and make the runtime fail if any asset is missing or mismatched. The 680 KB Apache-2.0 BlazeFace Sparse model card describes the TFLite artifact; do not assume that TFLite binary is interchangeable with the TFJS GraphModel files.
- Prefer the TFJS CPU backend in the Edge Runtime proof. The TFJS path must be tested with outbound networking blocked, including module initialization, model load and inference. Inspect the package's MediaPipe peer dependency path; do not instantiate MediaPipe Tasks Vision or allow telemetry/network side effects.
- `@mediapipe/tasks-vision` is not the selected path: its published privacy notice says the APIs send performance/utilization metrics to Google. Do not adopt it unless a specific, independently verified telemetry-disable mechanism is available and approved.
- Face detection is only a visual-identifier preflight. It cannot recognize every patient or prove the absence of identifying information. Positive/ambiguous/failed results block external image processing; no-match alone is not clearance.

### General barcode candidate review

- `@undecaf/zbar-wasm` 0.11.0 advertises 1D/2D support including Code 128, Code 39, EAN/UPC, ISBN and QR, and runs in workers/Node/browser environments. Its licence is LGPL-2.1+, so it is not an automatic fit for MedHooks' preferred low-friction dependency model.
- `@undecaf/barcode-detector-polyfill` is MIT but depends on the LGPL-licensed ZBar WASM implementation; the wrapper's MIT licence does not remove the dependency's obligations.
- `@zxing/library` covers multiple 1D/2D formats but its maintainers explicitly describe the project as maintenance-mode only. Treat it as a fallback candidate, not an obvious long-term choice.
- Do not persist decoded barcode contents. A positive detection stores only format/presence and redacted geometry if needed. No-match remains incomplete until detector coverage and benchmark recall are characterized.

### Candidate references

- MediaPipe Tasks Vision package and licence: https://www.npmjs.com/package/@mediapipe/tasks-vision
- MediaPipe Face Detector API: https://developers.google.com/edge/api/mediapipe/js/tasks-vision
- BlazeFace model card/licence: https://huggingface.co/litert-community/MediaPipe-FaceDetector-BlazeFace-Short-Range
- MediaPipe SDK telemetry discussion: https://github.com/google-ai-edge/mediapipe/issues/6306
- ZBar WASM formats/runtime: https://www.npmjs.com/package/@undecaf/zbar-wasm
- ZBar barcode formats and maintenance-mode ZXing note: https://github.com/zxing-js/library
- Current hosted Edge Function ceilings: https://supabase.com/docs/guides/functions/limits

MediaPipe was not adopted initially. ZXing is integrated locally for general barcode screening. The cv5rust SeetaFace candidate was tested against a rights-cleared public-domain frontal-face fixture, failed to detect it, and was removed because it also pushed the combined smoke request over the soft CPU budget. No face detector is currently active. No live user images or external image providers are used.


## 12. High-resolution synthetic Edge Runtime result — 2027-01-01

The corrected cold/warm harness force-creates the user worker for the first OCR request, then reuses it for the warm request. On source/test head `98259cee6294a4d4631ed4cd88ed04f0f54b745a` (runtime run 53151067236):

| Synthetic operation | Wall time | Outcome |
|---|---:|---|
| OCR cold request | 1,436 ms request / 329 ms OCR | PII blocked |
| OCR warm request | 117 ms request / 113 ms OCR | PII blocked |
| 1.56 MP OCR fixture | 470 ms | 31 characters; PII blocked |
| 5.04 MP OCR fixture | 979 ms | 63 characters; PII blocked |
| 320×240 visual fingerprint | 31 ms | 6 regions |
| 640×480 visual fingerprint | 50 ms | 6 regions |
| 1280×720 visual fingerprint | 95 ms | 6 regions |
| 1920×1080 visual fingerprint | 116 ms | 6 regions |
| 3000×2000 (6 MP) visual fingerprint | 181 ms | 6 regions |
| 5.62 MP visual fixture | 165 ms | 6 regions |

The earlier 5.05 MP OCR fixture used excessively enlarged glyphs and returned incomplete. It was replaced by a 5.04 MP canvas preserving the original 1.56 MP fixture's glyph scale; this detected the synthetic identifiers. Do not treat the earlier result as a runtime-capacity failure.

Corrupt PNG, unsupported GIF MIME/header and byte-limit-overflow fixtures all abstained with raw text/pixels unretained and external vision disabled. The GIF case is only an unsupported MIME/header fixture, not a valid animated GIF. Timeout injection remains untested.

The Edge Runtime is configured at 1.5 s soft / 2 s hard CPU and 256 MB memory. The harness directly measures wall time and an available post-operation memory snapshot, not CPU time or peak memory. The 5.04 MP OCR snapshot reported ~24.96 MB heap and ~120.1 MB external memory; RSS/ArrayBuffer counters were unavailable. Do not infer peak usage from these snapshots.

This is still a synthetic proof. OCR no-match remains incomplete because confidence is unavailable; general barcode detection is now integrated, but face detection remains unconfigured; perceptual similarity remains experimental. Production deployment and all external image processing remain blocked.


## 13. Local visual-PII detector implementation — 2027-01-01

- **General barcode:** `@zxing/library@0.23.0` is integrated after bounded image downscaling. The initial format set includes UPC/EAN, Code 39/93/128, Codabar, ITF, Data Matrix, Aztec and PDF417; QR remains on jsQR. The implementation reads only whether decoding succeeded. It does not inspect, log, return or persist decoded contents. A non-QR no-match is one completed detector result, not overall privacy clearance. The dependency is Apache-2.0 but upstream is in maintenance mode; treat this as a bounded candidate, not an unquestioned long-term dependency.
- **Face presence:** no detector is active. The cv5rust SeetaFace frontal cascade was rejected after it failed to detect a rights-cleared public-domain frontal-face fixture and added enough CPU cost to exceed the combined smoke request soft limit. Its WASM wrapper, model and licences were removed from the runtime.
- **Next face candidate:** MediaPipe BlazeFace sparse full-range via `@tensorflow-models/face-detection` (TFJS runtime). The published model is Apache-2.0 and approximately 680 KB; the model card reports strong face-presence performance for camera-style imagery but documents limits for small, occluded, rotated and non-frontal faces. It is only a candidate: bundle the model JSON and weights locally through the package `detectorModelUrl` IOHandler path, disable all remote fetches, discard boxes/keypoints and retain only a boolean. Validate on rights-cleared textbook, diagram and photograph fixtures before adoption.
- **Conservative abstention:** `face_detection` remains `not_configured`; it must keep the overall image-PII result incomplete. A future detector no-match must remain unverified until measured recall is acceptable. No face detector may grant clearance based on an unvalidated negative.
- **Privacy:** any positive visual identifier blocks perceptual matching. The overall image preflight remains incomplete until all relevant non-text PII coverage is validated. External image processing stays disabled; production functions remain unchanged.
- **Proof still required:** Deno type-check, isolated Supabase Edge Runtime v1.85.0 execution under 1.5s soft / 2s hard CPU and 256MB memory, Code 128 synthetic positive, payload non-retention, neutral-image false-positive check, cold/warm timing and 6MP stress tiers. Then evaluate the locally bundled BlazeFace candidate with hard negatives and rights-cleared positive/negative fixtures (including small/profile/rotated faces), and produce a measured recall/false-positive report. No production deployment until owner approval and all privacy/contractual gates pass.


## 14. Offline BlazeFace TFJS candidate — 2027-01-01

Upstream source inspection established a viable offline loading interface, but **no detector has been integrated or accepted yet**:

- `@tensorflow-models/face-detection@1.0.3` is Apache-2.0. Its TFJS implementation calls `tfconv.loadGraphModel(config.detectorModelUrl)`; the public config type accepts `string | io.IOHandler`. The full-range TFJS constants point to `https://tfhub.dev/mediapipe/tfjs-model/face_detection/full/1`, use a 192×192 input and 2,304 anchors, and document the sparse full-range variant.
- The official TFJS path is suitable for a local-only `IOHandler` once the exact GraphModel topology and weight shards are obtained, pinned, checksum-verified and bundled. The official 680 KB sparse full-range TFLite artifact/model card is Apache-2.0, but it is a different serialization and cannot be passed directly to `loadGraphModel`.
- Do not confuse the TFJS runtime with the MediaPipe Tasks Vision runtime. The latter's published privacy notice explicitly describes performance/utilization metrics sent to Google; it is not approved for MedHooks under the no-telemetry requirement.
- **Current blocker:** the model GraphModel files have not yet been obtained into the repository/runtime, so no offline load, inference, no-network proof, or face-detection accuracy test has run. The available execution environment could inspect upstream source but could not retrieve the external model archive. Do not mark the candidate implemented or validated on this evidence alone.
- Required next work: obtain the exact official TFJS GraphModel assets through an auditable source; pin checksums/licence notices; implement an IOHandler that never falls back to network; test model loading/inference with network disabled; then independently evaluate frontal/profile/rotated/small/occluded/distant faces and diverse rights-cleared negatives. Keep the 1.5 s soft / 2 s hard CPU and 256 MB Edge Runtime limits. Only measured recall/false-positive results can determine whether a no-match becomes trusted.


## 15. Offline BlazeFace TFJS POC — isolated proof passed, coverage acceptance remains open

- **Runtime:** `@tensorflow-models/face-detection@1.0.3`, TensorFlow.js 4.22.0 CPU backend, full-range sparse BlazeFace GraphModel, local-only IOHandler. No remote model URL is used. Model topology and weights are SHA-256 verified before loading.
- **Model assets:** `supabase/functions/_shared/models/blazeface/full/`. Original `model.json` SHA-256 `23efcb74f315004e28ae19c19f08cb2cc35837dd6b5f1f18462b54384bec5448`; weight bytes SHA-256 `5c3f885a2fd36cb36a6e8bf96a902d9702d486dc76454536e7c15ba73c4e5b42`. The weight binary is embedded as base64 in the Deno module graph and decoded locally. See the asset NOTICE.
- **Positive fixture:** `tensorflow/tfjs-models/face-detection/test_data/portrait.jpg`, pinned at upstream commit `c731b9ebbd6f4c9e8bf99b0df76bbdbf9c25b07f`, Apache-2.0. The Edge Runtime test detected one face and matched the upstream bounding box and six keypoints within 10 px. The test returns only an aggregate match boolean; no geometry is retained.
- **Second positive fixture:** NASA Great Images database photograph of astronaut Eileen Collins, distributed by scikit-image with an explicit public-domain/no-known-copyright-restrictions statement. The detector also returned `detected`; no geometry was returned or retained. The source and rights note are in `scripts/edge-runtime-image-smoke/fixtures/astronaut-NOTICE.md`.
- **Negative fixture:** blank synthetic image returned `no_match_unverified`. This is intentional: a negative does not grant privacy clearance until recall is measured on a representative corpus.
- **No-network proof:** global `fetch` was replaced with a throwing counter before importing the detector module; model initialization and positive/negative inference completed with zero fetch attempts. TFJS CPU backend selected; MediaPipe runtime was not instantiated. External image vision remained disabled.
- **Isolated Edge Runtime v1.85.0 run 53160153066:** passed under the existing 1.5 s soft / 2 s hard CPU and 256 MB memory limits. Observed wall times: module import 93 ms, model initialization 24 ms, first positive inference 675 ms, request total 873 ms; the second NASA positive took 671 ms in the warm worker. Post-run memory snapshot: heap 37,447,528 bytes; external 28,578,546 bytes; RSS unavailable (reported 0). These are single-run wall-time/post-run observations, not direct CPU time or peak memory.
- **Existing baseline regression:** the OCR/QR/ZXing/fingerprint synthetic runtime proof also passed after separating face inference into its own workload. Its non-face benchmark explicitly skips face detection; production callers do not set that test-only opt-out.
- **Dependency note:** Deno's npm resolver materializes the upstream face-detection package's declared WebGL and MediaPipe peer dependencies (and older transitive build utilities), although this POC explicitly selects TFJS CPU and never instantiates the MediaPipe runtime. Evaluate a narrower TFJS-only vendored path or dependency trimming before production adoption.
- **Status:** local source POC works on two positive photographs (one with expected geometry) and one blank negative. It is not a validated general face-PII detector. Next evaluate multiple rights-cleared frontal/profile/rotated/small/distant/occluded faces, textbook and diagram contexts, and diverse hard negatives; report recall, false positives and misses. Keep no-match unverified and the overall image-PII gate incomplete until the acceptance thresholds are met. No production function was deployed; no live upload or external vision provider was used.


## 16. Candidate rights-cleared evaluation sources — 2027-01-01

The next corpus increment should add genuine profile positives and educational-diagram hard negatives. The following sources have been identified and their rights statements checked, but their image bytes have **not** yet been added to the repository or evaluated by BlazeFace.

### Profile-face positive candidate

- Library of Congress / Wikimedia Commons: [Young woman, facing right, head-and-shoulders profile portrait, LCCN 2004676318](https://commons.wikimedia.org/wiki/File:Young_woman,_facing_right,_head-and-shoulders_profile_portrait_LCCN2004676318.jpg).
- The Commons file page identifies it as a 1900 Library of Congress photograph, states "No known restrictions on publication", and marks it public domain in the United States and source country. The page also identifies the Library of Congress download endpoint: https://cdn.loc.gov/service/pnp/cph/3f00000/3f06000/3f06000/3f06088v.jpg.
- Use only after downloading the exact source file, verifying its dimensions and SHA-256, recording the rights page and download URL in a fixture notice, and checking the visual content. This is a profile-positive candidate, not an already-tested fixture.

### Educational-diagram hard-negative candidate

- Official OpenStax [Anatomy and Physiology 2e preface and licensing statement](https://openstax.org/books/anatomy-and-physiology-2e/pages/preface) describes its art as simplified educational line illustrations and states that the book's content and images use CC BY-NC-SA 4.0. The official licence permits non-commercial reuse with attribution and ShareAlike; the same page also says the book may not be ingested into LLMs or generative-AI offerings for training without prior written permission.
- Select a small number of pages containing head/neck anatomy diagrams, textbook page layouts and labelled schematic figures as local detector hard negatives. Preserve the required OpenStax attribution/licence in each fixture notice. This is deterministic detector evaluation, not model training; do not send these materials to an LLM or external vision provider.

### Acquisition and acceptance requirements

- Do not mark either candidate as part of the benchmark until the actual fixture bytes, provenance, applicable licence, checksum and expected label have been independently recorded.
- Keep source-disjoint evaluation: no transformed variant of a training/development fixture may appear in the held-out acceptance set.
- Profile positives must be reported separately from frontal positives. Diagram negatives must be reported separately from ordinary blank/background negatives. Record every miss and false positive; do not infer general recall from transformed variants of the two existing photographs.
- The current session's binary-download path could not retrieve the Library of Congress image bytes, so neither candidate was bundled or tested here. Continue with the existing two-positive/negative POC and keep face no-match unverified until the expanded corpus is evaluated.


## 17. Face robustness and barcode-format matrix harness — 2027-01-01

A CI-only extension has been added to the isolated Supabase Edge Runtime smoke worker. Its execution results are pending at the time of this documentation update.

### Face robustness probes

The existing two rights-cleared photograph fixtures (the upstream TFJS portrait and the NASA/scikit-image astronaut photograph) are each evaluated through deterministic derivatives:

- 15°, 45° and 90° rotations;
- 50% and 25% scaling, centered in a 1024×1024 neutral canvas to simulate smaller/distant subjects;
- a central horizontal occlusion band.

Each case runs as an individual Edge Runtime request to avoid combining multiple expensive inferences under one worker CPU budget. The output contains only fixture source ID, transformation label, presence status, elapsed wall time and dimensions. Face boxes/keypoints/pixels are not returned; outbound fetch is blocked and external image vision remains disabled.

**Interpretation constraint:** these are correlated transformations of two existing source photographs. They test selected robustness failure modes but do not add independent people or establish population-level recall. A genuine profile photograph and more independent subjects are still required. The documented Library of Congress profile candidate has not yet been acquired or evaluated.

### First observed face-variant results

The face portion of isolated runtime workflow run 169 completed before that run stopped at the initial barcode-writer attempt. Across the 12 derived cases:

| Source photograph | Detected | no_match_unverified | Notes |
| --- | ---: | ---: | --- |
| Upstream TFJS portrait | 5/6 | 1/6 | 90° rotation was not detected; 15°/45°, both scales and central occlusion were detected. |
| NASA/scikit-image astronaut | 4/6 | 2/6 | Both 50% and 25% small/distant variants were not detected; all three rotations and central occlusion were detected. |
| **Total** | **9/12** | **3/12** | Two source photographs only; not a recall estimate. |

Observed per-variant inference times were approximately 384–525 ms. All results retained no face geometry, attempted no outbound requests and kept external image vision disabled. The three no-match outcomes remain unverified and demonstrate why small/distant and 90°-rotated faces cannot be treated as cleared. The barcode portion of run 169 did not execute successfully because ZXing's JavaScript MultiFormatWriter only supports QR_CODE; the harness has since switched to an independent bwip-js PNG generator, with a rerun pending.

### General barcode-format matrix

A CI-only fixture generator uses bwip-js 4.11.4 (MIT) to create synthetic barcode PNGs outside the Edge Runtime; the isolated worker decodes the base64 PNG fixture bytes and sends them through the actual local image-screening path. The generator is independent of the ZXing decoder and is not imported by the deployed application. The matrix covers:

- UPC-A, UPC-E, EAN-8, EAN-13;
- Code 39, Code 93, Code 128;
- Codabar and ITF;
- Data Matrix, Aztec and PDF417.

Each format is exercised in a separate request. The test asserts a presence-only barcode_present signal, no decoded payload in serialized output, no retained payload, no outbound network attempt and external image vision disabled. QR remains separately covered by the jsQR synthetic proof.

### First observed barcode-format matrix result

The barcode-only stage of isolated runtime workflow run 196 detected **10 of 12** clean synthetic formats. UPC-A, EAN-8, EAN-13, Code 39, Code 128, Codabar, ITF, Data Matrix, Aztec and PDF417 were detected. **UPC-E and Code 93 returned `no_match`.** For all 12 generated formats, the runner verified no expected payload in the returned JSON, no retained payload, zero outbound network and external image vision disabled.

This is a partial synthetic-format smoke result, not a real-world recall benchmark. It also shows two configured formats are not currently reliably detected even on clean generated symbols. Degraded scale/rotation/blur/glare/damage/perspective and neutral hard negatives remain untested. QR is separately tested with jsQR.

**Interpretation constraint:** generated clean symbols establish synthetic format support only. They do not measure real-world recall under print quality, blur, rotation, perspective, glare, damage, occlusion, low resolution or clutter. Add rights-cleared or self-generated degraded examples and neutral hard negatives before making recall claims.

### Remaining gates

- Acquire and hash the actual Library of Congress profile image; verify its visual content and rights notice before adding it as a fixture.
- Add more independent frontal/profile subjects and independently created textbook/anatomy diagram hard negatives.
- Record per-source/per-stratum detections, misses and false positives. Do not count transformations as independent samples.
- Review TFJS peer-dependency/runtime footprint and combined OCR + face + barcode resource use under the unchanged 1.5 s soft / 2 s hard CPU and 256 MB worker limits.
- OCR confidence/coverage remains unresolved; no-match remains incomplete.
- Keep the image-derived PII gate incomplete and semantic copyright vision blocked until the complete evaluation and privacy/contractual gates pass.


## 18. Combined runtime and TFJS dependency audit — 2027-01-01

### Combined image-preflight measurement

A fresh-worker route now runs the OCR and full visual-PII preflight sequentially on each of the two existing rights-cleared photo fixtures. It records only aggregate OCR extraction/text-PII status, QR/barcode/face detector statuses, per-stage wall time, total wall time and an available post-run memory snapshot. It also asserts that raw OCR text, pixels, barcode payloads and face geometry are not retained, outbound fetch is blocked and external image vision remains disabled.

The parent worker adapter returns a redacted combined_blocked result if the worker does not return after the configured runtime guard. This deliberately does **not** label every worker failure as a proven CPU timeout; the cause may be CPU-budget termination or another runtime failure. Inspect logs and distinguish them before making a resource claim. Keep the 1.5 s soft / 2 s hard CPU and 256 MB memory limits unchanged.

The combined probe has been added but has not yet produced a latest-head CI result. Previous cold/warm OCR and visual-only timings do not establish that the combined pipeline fits the same budget.

### TFJS dependency findings

Upstream package metadata for the pinned face-detection 1.0.3 package declares these peer dependencies:

- @mediapipe/face_detection (~0.4.0);
- @tensorflow/tfjs-backend-webgl (^4.22.0);
- @tensorflow/tfjs-converter (^4.22.0);
- @tensorflow/tfjs-core (^4.22.0).

The MedHooks adapter explicitly imports TFJS core, the CPU backend, face-detection and the MediaPipe peer shim. The TFJS detector path selects the CPU backend and does not instantiate the MediaPipe runtime; the WebGL peer is not explicitly imported by the MedHooks adapter. The CI Deno resolver logs confirm that the peer packages are actually downloaded and initialized in the current graph: MediaPipe face_detection, TFJS WebGL backend and TFJS converter, in addition to TFJS core/CPU. The same resolution also brings deprecated transitive packages including rimraf 3.0.2, glob 7.2.3 and inflight 1.0.6. This is a real maintenance/supply-chain footprint, not just a theoretical peerDependencies list. The exact deployed bundle size and per-request memory/CPU contribution are still not measured. Do not equate initialization logs with every peer's code executing on the face path.

A narrower candidate exists: @tensorflow-models/blazeface 0.1.0 (Apache-2.0) declares only TFJS converter and core as peer dependencies, avoiding the MediaPipe and WebGL peers. It is not a drop-in replacement: its published model defaults to a 128×128 input and uses its own decoder, while the current candidate is a 192×192 full-range sparse model. Treat it as an A/B candidate only after the independent face corpus exists; do not switch based on dependency count alone.

Next, measure the actual module graph/bundle size and combined cold-start/warm resource envelope. Consider a narrower TFJS-only adapter only if it preserves model topology/weight checksums, local-only IOHandler behavior, no network/telemetry, expected face outputs and independent accuracy evidence. Do not remove peer shims speculatively or replace the detector with an unvalidated implementation.


## 19. Latest isolated runtime acceptance findings — 2027-01-01

The isolated image-runtime workflow run 196 (commit `35918857a60ec01b05c8e789b3d1ab616b546d95`) ran the OCR/visual source checks, worker type-check, shell syntax check, face, barcode, combined preflight and perceptual proof as separate steps. The perceptual proof passed. The aggregate intentionally failed because the face, barcode and combined probes did not meet acceptance.

### Face runtime

The cold face-only probe exceeded the Supabase Edge Runtime CPU hard limit before returning a result. This is a runtime acceptance failure, not a face detection result. Earlier isolated two-positive baseline proof remains valid, and the earlier derived-variant matrix result remains 9/12 across two correlated source photographs. Do not treat either as proof that the full cold path now fits the resource budget.

### Barcode runtime

The clean generated barcode matrix returned 10/12 detected. UPC-E and Code 93 were misses. All 12 outputs still passed the privacy assertions: no returned/retained decoded payload, zero attempted outbound requests, and external image vision disabled. Follow-up should first determine whether fixture encoding parameters or the ZXing reader path explains each miss, without changing production detection logic until independently tested.

### Combined OCR and visual-PII runtime

The portrait combined probe returned:

- OCR extraction: incomplete; text-PII status: incomplete.
- Face detection: detected; barcode and QR: no-match.
- OCR wall time: 37 ms; visual-preflight wall time: 1503 ms; total wall time: 1540 ms.
- Post-run heap: 38,898,904 bytes; external memory: 37,733,474 bytes; RSS: 0/unavailable.
- Raw OCR text, image pixels, barcode payload and face geometry were not retained.
- External image vision remained disabled, but the network guard counted **one attempted outbound fetch**, which was blocked.

The combined result therefore failed acceptance. Do not treat 1540 ms wall time as a proven CPU-time measurement or the post-run memory snapshot as peak memory. Investigate the attempted fetch and OCR-incomplete outcome before repeating the combined benchmark. Do not relax the 1.5 s soft / 2 s hard CPU / 256 MB worker limits.

### Current stop conditions

No face no-match is clearance; the visual-PII gate remains incomplete. The barcode matrix is partial. OCR confidence/coverage remains unresolved. External image processing stays disabled, and semantic copyright vision must not proceed. No production functions, live uploads, secrets, billing or moderation state were changed by this work.


## 20. Follow-up implementation and isolated Edge Runtime results — 2027-01-01

### OCR WASM initialization defect closed

The earlier combined probe's single blocked request was traced to `file:///xberg_wasm_bg.wasm`, not to an external HTTP(S) host. The pinned Xberg wasm-bindgen default initializer attempted a fetch against a local file URL, which the Deno-based Supabase Edge Runtime does not support. The runtime now resolves the pinned `npm:@xberg-io/xberg-wasm@1.5.5` entry with `import.meta.resolve`, verifies the sibling WASM file with a bounded `Deno.stat`, reads it with `Deno.readFile`, and passes bytes directly to `init({module_or_path: wasmBytes})`. The runtime version is now `image-ocr-runtime-v1.1.0`; there is no network fallback.

Latest OCR-only fresh-worker result (workflow run 53170647574): module import 26 ms, OCR extraction 351 ms, zero outbound requests during import or extraction, extraction complete, synthetic patient identifiers blocked, raw OCR text not retained and external image vision disabled. This closes the WASM initialization defect, not the wider OCR acceptance question: OCR confidence/coverage remains incomplete in the combined pipeline.

### Barcode matrix: 11/12, UPC-E unresolved

The CI-only fixture diagnostic decodes the same generated PNG through ImageScript and the same production grayscale conversion, then runs ZXing with both all-format and expected-format-only hints. It exposes only presence/status and symbology, never decoded text. It established that the UPC-E fixture failure is not caused by the multi-format hint set. Five UPC-E candidate inputs (seven-digit, explicit check digit, alternate seven-digit/check values and a compressible UPC-A value) all returned no-match.

The pinned `@zxing/library@0.23.0` source inspection identified a likely definitive implementation defect: `UPCEReader.decodeMiddle()` creates and mutates a `StringBuilder` with the decoded digits/number-system/check data, then discards it and returns only the numeric row offset. The shared `UPCEANReader.decodeRow()` expects a result object containing both `rowOffset` and `resultString`. See the exact pinned sources: [UPCEReader.ts](https://github.com/zxing-js/library/blob/v0.23.0/src/core/oned/UPCEReader.ts) and [UPCEANReader.ts](https://github.com/zxing-js/library/blob/v0.23.0/src/core/oned/UPCEANReader.ts). Do not apply a runtime monkey-patch or change production detection without a reviewed fork/alternate-decoder implementation and test corpus.

Code 93 was a fixture-generation defect: bwip-js requires its check characters for the tested payload. The generator now records `includecheck: true` and passes it into `toBuffer`. Latest isolated Edge Runtime matrix detects Code 93. The result is **11/12** formats, with UPC-E the only no-match. All 12 still pass payload suppression, zero outbound network and external-vision-disabled assertions. This is a synthetic format smoke, not a real-world recall result.

### Face and combined resource findings

Latest face robustness run (53170647574) detected 9/12 transformations of the same two source photographs. Misses remain portrait at 90° and astronaut at 50% and 25% scale. The nine detections took approximately 639–803 ms each. These transformations are correlated; they do not increase the independent source count. The standalone face baseline passed on this latest run, but two preceding fresh-worker runs exceeded CPU soft/hard limits. Cold-start acceptance is therefore intermittent, not established.

The latest combined OCR + face + barcode worker did not return and was terminated by the unchanged Edge Runtime CPU limits. The adapter returned a redacted fail-closed blocked result; no raw OCR text or face geometry was returned. One earlier post-WASM-fix combined run completed the two existing source samples at 1650 ms (portrait) and 1181 ms (astronaut) wall time, but text-PII status remained incomplete. Subsequent fresh runs (53170178050, 53170425938 and 53170647574) hit CPU limits. Wall time is not CPU time; available post-run memory is not peak memory. Do not relax 1.5 s soft / 2 s hard CPU / 256 MB memory.

### CI checkpoint

On commit `52a8259293b3eb69ddaeaadbbe8f455e554ef08f`:

- Tests run [53170647533](https://github.com/liorab001/MedHooks/actions/runs/53170647533): **231/231 passed**.
- Health run [53170647518](https://github.com/liorab001/MedHooks/actions/runs/53170647518): **passed**.
- Image-runtime run [53170647574](https://github.com/liorab001/MedHooks/actions/runs/53170647574): type-checks, shell validation, OCR-only probe, standalone face baseline, perceptual proof and fixture diagnostics completed. Aggregate correctly **failed** because UPC-E remains no-match and combined visual preflight hit CPU limits. Do not call image-runtime acceptance green.

### Next work

1. Evaluate a reviewed local ZXing fork or alternate UPC-E decoder; retain an explicit positive test and payload non-retention proof. Do not silently drop UPC-E support.
2. Diagnose/optimize BlazeFace cold-start and the combined face/OCR workload under the exact existing limits. Keep every failure blocking.
3. Acquire the actual Library of Congress profile-photo bytes only through an auditable source; verify image content, licence/right statement, dimensions and SHA-256 before fixture admission. Add more source-disjoint positives and independently created diagram/textbook hard negatives.
4. Continue OCR confidence/coverage work; no-confidence results remain incomplete.
5. Keep external image processing disabled, semantic copyright vision blocked and all production functions untouched.


## 21. Revised plan: local-first human-reviewed MVP (DEC-031)

The earlier sections remain the historical technical evaluation record. This section supersedes their "next work" ordering.

### 21.1 Do not hold the image MVP hostage to automated clearance

The first controlled image-enabled release will not send user images to a third-party vision/AI provider. Images remain in private Storage, and image-bearing posts/attachments remain pending until a human moderator inspects the original image and approves them through the audited moderation workflow. Local detector output is supporting evidence only. A no-match, including OCR/face/barcode no-match, does not establish that an image is free of PII or copyrighted material.

This changes the release gate: complete automated image-derived PII coverage is still required before any future external image transfer, but it is not a prerequisite for a manual-review-only release. The product-level safeguard is private storage plus human review, not a false claim of perfect automated detection.

### 21.2 Stop repeating unchanged work

A privacy-gated incomplete image must reach a stable held state, such as `held_for_manual_image_review`. Patrol should not rerun an unchanged image on every cycle when the image SHA-256, detector versions and policy/config are unchanged. Re-run only on changed bytes, changed detector/policy/config version, or explicit authorized retry. Keep an audit trail for explicit retries and preserve fail-closed behavior.

### 21.3 Bounded detector jobs

The monolithic OCR + QR/barcode + face worker has exceeded Supabase Edge CPU limits. Prototype independently invoked, bounded local jobs with results keyed by image SHA-256 plus detector/version/config. An aggregator should distinguish `complete`, `positive`, `incomplete`, `failed`, `not_configured`, and `held_for_manual_review`. Do not infer completion from worker termination or a timeout. The hosted platform documents 2 seconds maximum CPU per worker and 256 MB memory; separate calls each retain those constraints. See https://supabase.com/docs/guides/functions/limits.

### 21.4 Candidate engine policy

**Barcode — preferred replacement POC: `zxing-wasm/reader`.** It advertises Deno support and UPC-E plus the formats in the current test matrix. Its package combines MIT-licensed wrapper code, Apache-2.0 ZXing-C++/bridge code and BSD-3-Clause Zint code. All three are permissive, but all applicable notices must be retained. The README documents CDN-backed WASM resolution by default; override it and provide local WASM bytes so no user's image or runtime request hits a CDN. See https://github.com/Sec-ant/zxing-wasm and the exact local asset configuration in its README. Never return/log decoded text; retain presence and format only. It is a candidate until the pinned build passes the same Deno/Supabase Edge suite.

**OCR — compare `tesseract.js@7` with Xberg; do not replace by assumption.** Tesseract.js is Apache-2.0 and its v7 package/core and language-data licensing are permissive, with Apache-2.0 notices required. Its API exposes confidence and bounding-box fields that may solve the current Xberg confidence/element-data limitation. Its official support is browser and Node.js; Supabase Edge/Deno compatibility is not established by that claim. Worker, WASM and traineddata must be self-hosted, pinned and proven to run with zero outbound requests. Audit the exact lock graph, core and language-data notices before adoption. See https://github.com/naptha/tesseract.js and https://github.com/naptha/tesseract.js-core.

**Face — retain current local TFJS path until measured otherwise.** The TensorFlow.js models source code is Apache-2.0. That does not automatically establish the licensing/provenance of each separately bundled model checkpoint or weight file. Verify the exact JSON/weight artifacts and provenance. Do not switch to a new face model just to reduce package count; first measure the current dependency graph, cold start, accuracy on independent source images and resource footprint.

**Existing OCR baseline — Xberg.** Keep pinned `@xberg-io/xberg-wasm@1.5.5` as the baseline. Its upstream repository is MIT, but retain the existing Tesseract OCR Apache-2.0 and binding notices already recorded in `THIRD_PARTY_NOTICES.md`. No upgrade without a renewed full transitive/notice audit.

### 21.5 Candidates not selected

- `@undecaf/zbar-wasm` is LGPL-2.1; not selected for this distribution without a separate copyleft review.
- Scribe.js / `scribe.js-ocr` is AGPL-3.0; not selected for this project without explicit owner/legal approval.
- OpenCV Zoo YuNet is not selected until exact model-weight and training-data redistribution terms are established.
- The older standalone `@tensorflow-models/blazeface@0.1.0` is not a planned switch; it is not a drop-in replacement for the current full-range detector and offers no demonstrated acceptance advantage.

### 21.6 Fixed evidence, no endless benchmark expansion

Use one frozen, source-disjoint corpus based only on synthetic, public-domain, CC-permitted and explicitly permissioned items. Group all derivatives under the original source. Include independent face subjects; realistic profile/rotation/distance/occlusion cases; synthetic text PII; a complete barcode matrix including UPC-E; page-like documents; independent student diagrams and commercially styled but independently created hard negatives; benign originals; and licensed/public-domain material. Record rights basis, source, dimensions, hash and labels. Never scrape or redistribute actual commercial textbook pages or proprietary educational illustrations as test data.

Set thresholds before evaluation. Report per-module precision/recall, false-positive rates, abstention, confidence calibration where available, cold/warm CPU and memory in the hosted runtime. Once a component passes its predeclared target, freeze its version and fixtures. Only reopen for a reproducible failure, security defect or material change. Clean synthetic symbol success must not be described as real-world recall.

### 21.7 Explicit go/no-go boundaries

- **Manual image MVP:** possible after private storage, moderator-only inspection, human approval, audited decisions, production/source reconciliation and the no-progress retry fix are verified. No semantic AI is required.
- **External image processing:** prohibited until all PII preflight modules are validated for the intended purpose, provider terms permit the specific moderation of possibly infringing content, EEA/privacy/legal-basis obligations are resolved, owner approves and no-cost constraints are proved.
- **Semantic copyright vision:** optional P3. It is not the next step. No candidate is selected and no live user image is authorized for model evaluation.

## 22. Manual-review implementation checkpoint — January 1, 2027

DEC-031 has been implemented in `Solo` at source level:
- `shouldAutoPublishSubmission` makes all image-bearing posts ineligible for automatic publication; text-only behavior remains unchanged.
- Patrol's external image-vision switch is explicitly false. The current MVP does not send user images to a third-party vision provider.
- An unchanged privacy-held image is persisted as `held_for_manual_image_review` with SHA-256 and a composite privacy-gate version. The patrol selector skips repeated work, including periodic refresh. Changed media/content or screening/privacy version updates reopen the work. Moderator/admin explicit retry is audited before processing.
- Regression Tests [53176544340](https://github.com/liorab001/MedHooks/actions/runs/53176544340) passed 233/233; health [53176544365](https://github.com/liorab001/MedHooks/actions/runs/53176544365) passed.

**Production remains separate and unchanged.** Read-only inspection reconfirmed production `submit-mnemonic` v18` (SHA-256 `f2b0ccc7dfe5ae234e053a9e22679c6fa1d99e6eea11ad675b623a15fdd29022`) and `mnemonic-patrol` v21` (SHA-256 `5d1f471240acbf5e3fb629ae8e0a7a18c996e08b3a0fd4650eaf8fa7306e14d0`). Their deployed source contains OpenAI image-processing paths; `submit-mnemonic` retains an automatic-publication setting. The bucket is private and its read policy is owner/moderator/published-object scoped. This is a source/code-path finding, not proof of an external transmission for any specific user image. Do not deploy or run live patrol without a separate explicit owner decision.

These changes do not improve the detector evidence: visual PII remains incomplete; face is 9/12 correlated derivatives from two sources with cold-start instability; barcode is 11/12 synthetic formats with UPC-E unresolved; OCR no-match remains incomplete; combined execution remains CPU-limited. Semantic vision remains deferred. The next engineering task is the independent detector-job split, after staging validation of the moderator flow.
