# MedHooks image-vision evaluation plan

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

1. Complete non-text PII coverage research (face and barcode detection) without external telemetry or image transfer.
2. Expand the synthetic/public-domain benchmark with more independent diagrams, page scans and hard negatives.
3. Measure the current OCR/layout/pHash/QR baselines on that set.
4. Only then shortlist and evaluate a semantic vision model.
