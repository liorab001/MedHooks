# MedHooks AI-Assisted Moderation Architecture

_Last audited: 2027-01-02 UTC. Source branch: `Solo`; deployed functions inspected read-only._

## 1. Purpose and governing principle

MedHooks needs broad, proactive moderation coverage without assuming a large volunteer team. The target architecture is:

**One shared screening infrastructure, multiple specialized policy modules, and humans retaining final decision-making authority.**

Screening is a triage and prioritization system. It is not a legal tribunal, medical authority, contributor sanction engine, or substitute for human judgment.

This document records both the audited implementation and the intended evolution. A feature is not considered operational merely because a policy, task, or source-code implementation exists. The status distinctions below are deliberate.

## 2. Current implementation — verified audit

### 2.1 Submission screening in the Solo source

`supabase/functions/submit-mnemonic/index.ts` currently:

- Authenticates the contributor server-side and validates posting eligibility, content fields, owned image paths, and the single server-enforced CC BY-SA 4.0 confirmation.
- Calls OpenAI `omni-moderation-latest` for text and eligible attached images. This is a safety-policy classifier, not a medical fact checker or copyright verification service.
- Runs the local `_shared/copyright-screening.mjs` heuristics.
- Uses image signatures/dimensions, textual copyright markers, question-bank-like patterns, unusually long prose, explicit scan/copy context, and cross-post phrase overlap as review signals.
- Holds flagged or incompletely screened submissions for human review; the server controls publication status.
- Does not issue contributor strikes, suspend/ban accounts, or permanently delete content through AI.

### 2.2 Existing-library patrol in the Solo source

`supabase/functions/mnemonic-patrol/index.ts` currently:

- Supports a moderator-run or scheduled service-role patrol.
- Selects old, unscreened, changed, version-stale, or periodically due published posts in bounded batches.
- Re-runs the OpenAI safety moderation endpoint and copyright heuristics.
- Downloads images once, hashes bytes, reads MIME/dimension headers, and inspects bounded PNG/JPEG embedded metadata locally. Geometry and metadata markers can prioritize a human visual check, but are **not OCR or semantic image inspection**.
- Samples a deterministic portion of unflagged posts for human QA.
- Avoids synthetic community reports and writes AI patrol signals separately from report intake.
- Retries upstream moderation calls and validates result count/shape.

### 2.3 Copyright implementation limits

The shared helper is currently a copyright-specific policy implementation, not a general policy engine. It produces structured signals, evidence snippets, uncertainty, priority, a version, and a content fingerprint. It intentionally does not treat a mere mention of Sketchy, First Aid, or another resource in an independently written mnemonic as infringement.

It does **not** establish whether a work is legally infringing. Image checks now include geometry/header heuristics plus bounded, local PNG tEXt and JPEG comment/EXIF rights-marker inspection. This metadata pass never stores raw metadata values and is only a review hint; it is not OCR, visible-pixel text extraction, perceptual matching, or full visual analysis.

### 2.5 Shared result envelope now present in Solo

The current branch and production write an additive `ai_moderation_categories.policy_screening` object for new submissions and existing-library patrol results. Production initially runs engine v1.0; Solo now contains v1.1 with separate non-blocking signal semantics. Legacy top-level fields remain for backwards compatibility.

The engine registry currently distinguishes `safety`, `image_safety`, `copyright`, `medical_accuracy`, `spam_abuse`, `privacy_pii`, `image_geometry`, and `image_content`. The output marks unimplemented modules `not_configured`; it does not call them clear. The common result tracks module versions, signals and provenance, aggregate status, required-module completion, review requirement, and whether the currently configured required gate is clear.

Current Solo behavior:
- Safety and copyright are configured on new submissions.
- Image safety is checked on eligible images during submission; the patrol currently screens text only and marks image safety as not configured for posts with images.
- Image geometry/header inspection is tracked separately and is required for an attached image to count as complete in the patrol.
- Medical accuracy, dedicated spam/abuse, dedicated privacy/PII, OCR, and semantic image-content inspection remain not configured.
- The automatic-publication path uses the shared gate for currently required checks. Unconfigured optional modules are visible as coverage gaps and are never silently represented as clear. In Solo v1.1, a module can set `blocksPublicationOnSignal: false`; this is the intended contract for medical-accuracy triage.

`shouldRescreenPost` now also checks the moderation-engine version, so previously screened rows are eligible for a new patrol after this engine version is deployed. The Solo moderator content-management view displays policy signals grouped by module, including a future medical-accuracy signal with an explicit advisory/no-visibility-change explanation. The menu portal and grouped-signal UI are included in Pages deployment #752; final viewport validation in an authenticated moderator session remains outstanding.

This shared envelope is a first platform-wide architecture increment, not a claim that all policy categories are implemented or live in production.

### 2.4 Other moderation categories

| Category | Audited status |
|---|---|
| General harmful-content/safety signals | Present through OpenAI Moderations; not a medical fact checker |
| Copyright/IP | Copyright heuristics deployed and initial existing-library patrol verified; heuristic-only, not a legal determination |
| Medical accuracy | Design approved and non-blocking signal path available in latest Solo engine; no model/provider active |
| Spam | No dedicated content-spam policy module; submission throttling is not content classification |
| Harassment/inappropriate content | Some safety signals come from the general safety classifier; no separately evaluated MedHooks policy module |
| Privacy/PII | No dedicated text or image PII screening module |
| Image embedded rights metadata | Local bounded PNG tEXt + JPEG comment/EXIF inspection; explicit markers become redacted advisory copyright signals |

## 3. Source-versus-production state — 2027-01-01

The initial copyright rollout is live and independently verified.

- Production migration `20270101005138_copyright_moderation_and_screening_triage` is applied. The Git migration file is `supabase/migrations/20270101005138_copyright_moderation_and_screening_triage.sql`.
- Active Supabase Edge Functions:
  - `submit-mnemonic` v14 — JWT required.
  - `mnemonic-patrol` v13 — JWT required, including the scheduled service-role caller.
  - `submit-report` v26 — gateway JWT disabled as designed for anonymous intake; the function validates requests internally.
  - `process-moderation-notifications` v3 — JWT required.
- The deployed shared bundles include `_shared/moderation-engine.mjs` and `_shared/copyright-screening.mjs` where required.
- The initial production patrol [run #1](https://github.com/liorab001/MedHooks/actions/runs/53065127840) succeeded. The v1.1.0 re-screen [run #4](https://github.com/liorab001/MedHooks/actions/runs/53066188418) also succeeded: 27/27 published posts checked and updated, five unflagged posts selected for QA, zero safety/copyright/similarity flags, zero image inspection failures and zero failed writes.
- Read-only database aggregation confirmed 27 published / 6 removed; all 27 published rows now contain both `copyright_screening` and `policy_screening` metadata; five QA samples; zero published copyright flags; zero published safety flags.
- The migration's moderator RPC was checked live: SECURITY INVOKER, empty `search_path`, anon EXECUTE denied, authenticated EXECUTE granted. The copyright review index exists.

The shared-engine v1.1.0 update separates human-review signals from publication-blocking signals and the moderator UI renders signals grouped by policy module. It is deployed in submit-mnemonic v15 and mnemonic-patrol v14. Database read-back confirms all 27 published posts carry moderation-engine-v1.2.0, all remain published, and zero safety/copyright flags exist.


## 4. Target architecture

### 4.1 Shared pipeline, independent policy modules

A shared result envelope now exists in Solo and the first version is deployed. It provides independent module state/version/signal records, aggregate status, required-module gating, and an explicit authority note. Patrol pagination, SHA-256 fingerprints, and retry-safe audit persistence are implemented. The moderator UI now groups policy signals. The latest Solo engine v1.1 contract additionally separates review-required signals from publication-blocking signals; a medical-accuracy module can use `blocksPublicationOnSignal: false` so a signal does not hide or hold a post.

Proposed conceptual result envelope:

```json
{
  "engine_version": "moderation-engine-v1.1.0",
  "content_fingerprint": "<sha256>",
  "screened_at": "<timestamp>",
  "overall_status": "complete | partial | failed | needs_rescreen",
  "modules": {
    "safety": { "status": "complete", "policy_version": "<version>", "signals": [] },
    "copyright": { "status": "complete", "policy_version": "<version>", "signals": [] },
    "medical_accuracy": { "status": "not_configured", "policy_version": null, "signals": [] },
    "spam_abuse": { "status": "not_configured", "policy_version": null, "signals": [] },
    "privacy_pii": { "status": "not_configured", "policy_version": null, "signals": [] }
  }
}
```

This is a design shape, not a claim that the current database already stores it. A module that is disabled, unsupported, or failed must never be represented as "clear". Multiple modules may return signals for the same post.

A common signal should carry, where applicable:
- Stable category and policy-module identifiers.
- Priority/severity for human review, not a legal or medical verdict.
- Concise explanation and minimal evidence location/excerpt.
- Confidence or uncertainty, with explicit "unknown" where a score is not meaningful.
- Module and rules/model version.
- Content fingerprint and observation time.

Do not force every issue into a single label or overwrite one category's result with another.

### 4.2 Screening lifecycle

1. **Input snapshot:** validate the submission server-side and create a canonical snapshot of relevant text, tags, and media identity.
2. **Fingerprint:** use a cryptographic content fingerprint. The current two-part 32-bit FNV fingerprint is a cache hint, not a collision-resistant content identity; it also fingerprints image paths rather than image bytes. Replace it before relying on it for durable deduplication.
3. **Policy execution:** run inexpensive deterministic modules first and invoke external model checks only where applicable and approved.
4. **Aggregation:** retain each module's independent state, version, signals, and failure reason. A failed or unsupported module is not a clean result.
5. **Publication gate:** preserve the existing server-authoritative safeguards. Define clearly which checks are required for an automatic publish decision. Never let a module issue a sanction.
6. **Persistence:** keep screening results/signals separate in meaning and access control from community reports and human moderation decisions. Consider a private-schema screening-run/signal store if JSON metadata becomes insufficient; any new exposed table requires RLS and explicit minimal grants.
7. **Human queue:** show moderators the post, category, evidence, uncertainty, policy version, and retry state. Moderator actions must use the existing DEC-024 atomic audit RPC.
8. **Patrol:** use resumable bounded batches and checkpoints. Re-screen when content/media fingerprint or policy version changes and at a documented refresh interval. Deduplicate unchanged alerts.
9. **Quality assurance:** deterministically sample unflagged content and measure false positives and missed detections for each module independently.

### 4.3 Policy-module responsibilities

**Safety / harmful content**
- Keep the existing OpenAI Moderations integration as a safety module only.
- Map its safety categories to useful moderator-facing signals without claiming it verifies truth, ownership, or privacy.
- Preserve exact result-count validation and failure handling.

**Copyright / IP**
- Keep the current deterministic module as the first specialized policy.
- Improve visual detection only with a tested, appropriately authorized approach.
- Preserve the rule that resource mentions and shared medical facts are not copying by themselves.
- Human reviewers, not AI, decide rights and legal complaints.

**Medical accuracy**
- This is a distinct, high-risk policy module and is not supplied by OpenAI Moderations. Its detailed contract is `docs/medical-accuracy-triage.md` (DEC-029).
- It should flag only material factual errors, dangerous misconceptions, and omissions that materially distort the central teaching point. Concise mnemonics, partial explanations and ordinary omissions are not errors by themselves.
- Each signal must identify the exact proposition, cite a checked/versioned approved source, explain materiality, and state uncertainty. No fabricated citations or automatic rewrite.
- The module must use `blocksPublicationOnSignal: false`; a medical signal may route a post to human review but must not block automatic publication or change an existing post's visibility.
- Do not activate it until a provider, source catalogue, privacy/terms and cost review, domain-reviewed evaluation, and conservative quality thresholds are in place. For now, keep it `not_configured`.

**Spam / abuse**
- Reuse existing rate limits and the safety classifier where appropriate, but do not confuse posting throttles with content-spam detection.
- Add deterministic, privacy-preserving signals and carefully tested content-pattern analysis. Do not introduce invasive behavioral tracking.

**Privacy / PII**
- Start with conservative text checks for clearly exposed contact details, credentials/secrets, and patient-identifiable information.
- Never include the raw discovered secret or sensitive identifier in logs or broad moderator-visible evidence; redact/minimize evidence.
- Image PII screening requires actual OCR/visual extraction and must report unsupported/unreadable states honestly.

**Image inspection**
- Separate file validation, geometry heuristics, safety image moderation, OCR, and semantic visual analysis as different capabilities.
- A successful MIME/dimension read does not mean an image's content was screened.
- Record distinct image states such as not present, safety-screened, OCR-screened, geometry-only, unsupported, unreadable, and failed.

## 5. Human authority and records

AI signals are not community reports and not human moderation actions.

- Do not write fake community report rows or synthetic reporter identities.
- Do not let AI issue strikes, warnings, suspensions, bans, or permanent deletions.
- Human hide/remove/restore/flag/strike actions must remain human-triggered, reasoned, and auditable through DEC-024 and the separate manual-strike decision.
- A human false-positive dismissal is not proof the post can never be flagged again. Preserve the prior human decision for unchanged content and allow materially new signals or policy versions to return to review.
- Keep case/report disposition separate from post visibility.

The current patrol still records `ai_patrol_flag` events in `moderation_actions`; this patch deliberately does not change that existing automatic-observation behavior. The new `moderation_signal_dispositions` table stores human review outcomes only, not detector observations. Whether to move automated observations into a separate private table remains a distinct design question; do not mix the two record types or silently change existing audit semantics.

## 6. Reliability work completed and remaining

The following reliability fixes are implemented in Solo and included in the deployed initial patrol:
1. **Patrol pagination:** reads all published posts in ordered pages of 500; no fixed first-page ceiling.
2. **Unreadable image state:** unavailable downloads and unreadable headers remain incomplete and retryable.
3. **Fingerprint quality:** SHA-256 covers canonical text/tags and actual image bytes when available. FNV remains only for deterministic QA-sample bucket selection, not content identity.
4. **Audit retry semantics:** pending AI-signal markers and deterministic UUIDs make patrol alert writes retry-safe; duplicate IDs are checked before clearing the pending marker.
5. **Module state:** independent per-module state, version and signals; unavailable modules remain `not_configured`, failed checks do not imply clear.
6. **Image inspection claims:** geometry/header inspection is not OCR or semantic image inspection and is labeled accordingly.

Remaining platform work includes durable module-specific signal history/retry state beyond the existing metadata envelope, full image OCR/semantic inspection, and dedicated privacy/PII and spam modules.


## 7. Cost and privacy

- Keep the project at zero additional cost unless the owner explicitly approves spending.
- The current Moderations endpoint is the only AI classifier verified in this source audit; do not assume a general-purpose medical reasoning API is free.
- Prefer deterministic checks when reliable, cache unchanged results, batch patrol work, and expose counts/failure rates without collecting extra user data.
- Keep all API secrets server-side.
- Preserve DEC-022 identity-detached recovery, temporary report-contact rules, and the privacy architecture. Screening must not introduce author/account linkage into anonymous recovery, raw IP retention, browsing tracking, or unnecessary personal-data stores.
- Avoid retaining raw sensitive PII in screening evidence. Store only what a human reviewer needs.

## 8. Implementation sequence

1. **Finish the shared-engine v1.1 rollout:** after CI passes, redeploy `submit-mnemonic` and `mnemonic-patrol` with the latest helper bundle, then rerun the engine-version patrol so published records carry v1.1 state.
2. **Continue policy expansion:** add specialist modules one at a time with independent state, evidence, uncertainty and evaluation.
3. **Medical accuracy:** follow `docs/medical-accuracy-triage.md` and DEC-029. A medical signal must be non-blocking and must never change post visibility. Provider/source selection and domain evaluation are not complete.
4. **Spam/abuse and privacy/PII:** implement conservative, privacy-preserving checks only after policy tests and retention/access design.
5. **Image OCR/semantic inspection:** separate actual content extraction from MIME/dimension and geometry checks; validate privacy, cost and synthetic tests before activation.
6. **Measure quality:** create positive, negative and ambiguous synthetic sets per policy, sample unflagged posts, and track false positives and missed detections.
7. **Moderator experience:** continue surfacing evidence and uncertainty in the human queue. Only human moderators may take consequential actions through the audited DEC-024 path.


## 9. Verified boundaries and outstanding acceptance

- Initial copyright production rollout is live: migration `20270101005138`; active functions `submit-mnemonic` v14, `mnemonic-patrol` v13, `submit-report` v26, notification worker v3.
- Initial live patrol [run #1](https://github.com/liorab001/MedHooks/actions/runs/53065127840) checked 27/27 published posts and selected five unflagged QA samples; no safety/copyright flags or write failures.
- Live database read-back confirms all 27 published posts have copyright and policy screening metadata; no AI visibility changes were made by the patrol.
- Patrol pagination, unreadable-image handling, SHA-256 fingerprints, and retry-safe audit writes are included in deployed v13.
- Shared engine v1.1.0 is live. It separates advisory human-review signals from publication-blocking signals. Tests validation run #2 passed 166/166; health #557 and Pages #772 passed for the v1.1 code.
- The dedicated medical-accuracy module remains `not_configured`. No medical model/provider is active; see `docs/medical-accuracy-triage.md`.
- Spam, dedicated PII, OCR and semantic image inspection remain unconfigured.
- The moderator dropdown portal fix is deployed in Pages [#772](https://github.com/liorab001/MedHooks/actions/runs/53066187410); authenticated visual browser acceptance remains to be confirmed by the owner.

This architecture is an implementation contract and task map. It is not a claim of legal compliance or medical verification.


## 2027-01-01 — Computed screening and first copyright vision rollout

- Added `computed-screening-v1.0.0`: deterministic email/phone-like/credential-label checks with redacted evidence; deterministic promotional phrase and excessive-link checks. Integrated into both `submit-mnemonic` and `mnemonic-patrol`; outputs are non-blocking advisory signals and do not call an AI model.
- Added `image-copyright-vision-v1.0.0`: OpenAI Responses API vision inspection using `gpt-4.1-mini`, `store:false`, strict output validation, image/page/illustration/screenshot classification, and explicit human-review uncertainty. It never makes a legal finding or changes visibility.
- Patrol image vision is capped at 10 calls per invocation and caches completed results against actual image SHA-256. Images over the configured size limit, provider failures, malformed responses, and budget-deferred items remain incomplete/retryable rather than being marked clear.
- Deployed `submit-mnemonic` v16 and `mnemonic-patrol` v15; both remain ACTIVE and JWT-protected. Patrol source includes the new vision helper. The daily patrol schedule remains unchanged.
- Added mocked tests for deterministic PII/spam and vision response validation. GitHub Tests run #934 succeeded after the computed screening tests were added; the later vision test file was included in the run on the final code SHA. Production patrol has not yet been invoked with v15, so existing library coverage and live model behavior remain unverified.
- OCR is not yet separately extracted/stored as text; current vision capability is image-level semantic copyright triage. No automatic post hiding/removal/sanction is permitted.


- **Follow-up efficiency:** shared engine v1.2.0 invalidates prior screening records once so existing posts enter the new image-vision patrol. The selector continues to skip unchanged content using content fingerprints, and it retries missing/incomplete image-vision results; completed image inspections are reused when the SHA-256 media fingerprint is unchanged.


## January 1, 2027 — v1.2 current implementation boundary
- `computed-screening-v1.0.0` is active for deterministic text PII patterns (with redacted evidence) and common promotional/link spam signals. These checks do not call a model.
- `image-copyright-vision-v1.0.0` is active in patrol source: `gpt-4.1-mini` via Responses API, `store:false`, at most 10 image calls per invocation, completed results cached by actual SHA-256. It classifies likely textbook pages, commercial illustrations and paid-resource screenshots for human review; it is not OCR, not a legal conclusion, and cannot change visibility.
- The current v1.2.0 engine revision intentionally selects existing posts once for the added capabilities. Production `mnemonic-patrol` v16 is deployed, but the first v1.2 patrol has not yet run; 27 published rows were present and zero v1.2 image/computed results were recorded at last read-back.
- The patrol source now reuses the already downloaded image bytes for hashing, dimensions and vision input, avoiding a second Storage download per image.
- The notification worker had a scheduled HTTP 401 due to literal JWT/key-string comparison. New source checks the `service_role` claim only after gateway JWT verification; the internal service key remains server-side for privileged database work.
- Remaining gaps are OCR extraction and text retention, OCR-derived image PII, dedicated image-safety screening during patrol, and a reviewed/evaluated medical-accuracy module. All AI outputs remain advisory; human moderators alone can change post visibility or issue contributor sanctions.


## January 1, 2027 — live production boundary
- Patrol v19 has processed 20 of 27 published rows; 20 carry engine-v1.2 and computed-screening metadata. Seven remain for routine patrol. All 27 remain published; zero published safety and copyright flags were recorded.
- The semantic image-copyright request was attempted against one real image but OpenAI Responses returned HTTP 401 with provider type `invalid_request_error` and no safe error code. It is persisted as incomplete; this is not a clean result. Verify the Supabase `OPENAI_API_KEY` has permission to call Responses API with `gpt-4.1-mini` before any additional attempts.
- Authenticated targeted retry by 1–10 distinct published UUIDs is available for operational retries. Similarity matching still uses the complete published set.
- One image Storage download is reused for hashing, geometry and vision input.
- The notification worker v4 accepted three report-resolution messages through Resend; provider acceptance is not recipient inbox confirmation.
- No AI visibility or contributor-sanction action is permitted. OCR, OCR-derived image PII, dedicated image safety and medical accuracy remain inactive.


## January 1, 2027 — complete deterministic coverage, image-vision blocker
- All 27 published posts now have moderation-engine v1.2 metadata and deterministic text checks complete: 27/27 computed screening, 27/27 PII and 27/27 spam/abuse. All 27 remain published; zero published safety/copyright flags.
- There is one image-bearing post. Its targeted Responses API request returned HTTP 401 `invalid_request_error` (provider code absent); it remains `incomplete`. The other 26 posts are image-not-applicable. Resolve the Supabase `OPENAI_API_KEY` Responses API / `gpt-4.1-mini` permission before another retry.
- All three queued report-resolution notices were accepted by Resend (outbox 3 sent / 0 pending / 0 failed); provider acceptance is not inbox receipt.
- The image downloader reuse and authenticated 1–10 ID targeted retry are implemented and covered by tests. No temporary workflow is retained.
- CI: Tests #983 176/176 passed; health #627 passed. The AI authority boundary remains human-only.


## January 1, 2027 — quota-aware image vision and clinical PII v1.1
- `computed-screening-v1.1.0` adds deterministic labelled MRN/patient ID, DOB and patient-name signals. Evidence is generic/redacted; matched values are not retained. Labelled PHI is removed before phone regex analysis to avoid false positives on dates/IDs.
- The one published image was sent to Responses API after permission was corrected; provider responded HTTP 429 `credit_balance_exhausted` / `insufficient_quota`. The stored image result remains incomplete. No automatic clear, moderation flag, hide, removal or sanction is performed.
- Patrol v21 detects same-image quota-blocked results and suppresses scheduled retries/periodic refresh for that unchanged image. Explicit targeted retry by 1–10 published UUIDs or `force:true` remains possible once quota is restored.
- All 27 published posts have v1.2 moderation metadata and deterministic PII/spam screening complete. 27 remain published; zero published safety/copyright flags.
- Backup #2 and isolated restore drill #42 proved exact restore of both private Storage objects, 31 migration versions, 27 published rows, RLS/grants and privacy integration. The backup workflow now fails closed if exported Storage object count does not equal DB bucket count.
- OCR/text extraction, OCR-derived image PII, dedicated patrol image safety, medical-accuracy triage and reviewed/evaluated synthetic false positive/negative sets remain unimplemented.
- AI signals remain advisory; human moderators alone can alter post visibility or issue contributor sanctions.


## January 1, 2027 — v1.1 clinical PII rollout verified
- A production refresh applied `computed-screening-v1.1.0` to all 27 published posts: 27/27 PII complete, 27/27 spam complete. This includes explicitly labelled MRN/patient ID, DOB and patient name; raw matched values are not stored.
- Patrol checked/updated 27 posts, sampled five for QA, generated no safety/copyright/similarity flags and made zero Responses vision calls. All 27 posts remain published.
- The one image-vision result remains incomplete because of `credit_balance_exhausted`; patrol v21 suppresses automatic calls on the unchanged image while permitting an explicit targeted retry later.

## 2027-01-01 — zero-cost image-vision provider gate

The OpenAI Responses-based copyright vision module remains quota-blocked and must not be retried. Cloudflare Workers AI is now the preferred **conditional** zero-cost replacement candidate, not an active provider.

- Candidate model: `@cf/meta/llama-3.2-11b-vision-instruct` (vision; image reasoning; provider marks it Zero Data Retention). Meta's Llama 3.2 licence/AUP must be explicitly accepted before first model use.
- Workers Free includes 10,000 Neurons per day for Workers AI, resets at 00:00 UTC, and rejects further inference when the cap is exhausted. No paid upgrade or paid fallback may be used. Keep a MedHooks-side limit materially below the provider ceiling, with per-post output cap, content-hash caching, and no retry on daily-limit errors.
- Cloudflare says stateless Workers AI Customer Content is not retained after processing and is not used to train models, subject to legal/security exceptions. Do not enable stateful content storage, AI Gateway content logging/caching, or application logging of image/prompt content.
- **EEA transfer warning:** Cloudflare's DPA includes EU SCCs and applies under the Self-Serve Subscription Agreement, but inference is not regionally confined to the EEA. Workers AI is not compatible with Regional Services; its listed GPU subprocessors include CoreWeave (US) and Nebius (England). This is not automatically unlawful, but it requires a controller transfer assessment, transparency, lawful basis, and any needed supplementary measures.
- Current MedHooks PII detection is text-only. It does not detect patient identifiers embedded in images. Existing policy prohibits patient-identifiable information/clinical records, but this alone is not a robust technical preflight. No live images may be sent until local OCR/image-PII screening (or equivalent reliable exclusion) exists and the privacy notice is updated. POC only with synthetic/public-domain images.
- AI output remains advisory and human-reviewed only; it cannot change publication state, remove content, issue warnings/strikes, or restrict contributors. Failure or quota exhaustion remains `incomplete`, never clear.
- Detailed assessment and acceptance gates: `docs/cloudflare-workers-ai-review.md`. Tasks: `CLOUDFLARE-WORKERS-AI-COMPLIANCE-001`, `CLOUDFLARE-WORKERS-AI-POC-001`.


## 10.1 Local embedded-image metadata screening — 2027-01-01

- `inspectImageCopyrightMetadata` in `supabase/functions/_shared/copyright-screening.mjs` walks at most 12 MiB of PNG/JPEG structure, skips image pixel data, and caps parsed PNG tEXt payloads at 256 KiB. It looks only for explicit copyright, rights-reservation, publisher/source-credit, ISBN, or proprietary-material markers.
- Raw metadata values are not returned, persisted, or included in moderator evidence; evidence records only the metadata field type and marker class. Ordinary author metadata is not a signal.
- The resulting `image_embedded_copyright_metadata` signal is merged into the existing copyright review group, so moderators see it alongside page-geometry and text signals. It is advisory and never proves ownership or infringement.
- Unsupported formats, missing bytes, and malformed metadata remain incomplete/not inspected; WebP metadata is intentionally not parsed. This does not close the OCR, image-derived PII, dedicated image-safety, or semantic-vision gaps.
- The copyright screening version is now v1.2.0: it includes local metadata markers and exact cross-contributor image SHA-256 reuse, so the existing patrol will re-evaluate the library once the updated Edge Functions are deployed. The Solo implementation is CI-verified but not yet deployed to Supabase production. No provider, API, payment, or live image transmission was added.


## 10.2 Deployment and live status

- Source implementation is on Solo and passed GitHub Latest Solo commit f0013fddb8658873bdd7f773169ee1b971341561 passed GitHub Tests run 53144429070 (188/188) and health run 53144428966. Pages deployment run 53144427632 was still in progress at the time of this note.
- Supabase production remains at submit-mnemonic v18 and mnemonic-patrol v21. The Supabase MCP deployment attempt could not package repository-root ../_shared imports into its per-function source layout; the failed attempts did not change production function versions.
- Deploy through the repository-aware Supabase CLI workflow (which preserves supabase/functions/_shared relative imports), then verify the deployed function source and versions. Do not manually copy helper logic into each Edge Function merely to work around packaging.
- Do not manually run the patrol as part of deployment verification: its existing text-safety path calls OpenAI Moderations. The normal scheduled patrol can re-screen after the updated source is deployed; unchanged quota-blocked vision results must remain suppressed.


## 10.3 Exact image reuse signal

- The copyright engine compares the current image SHA-256 with prior posts' stored image SHA-256 values. Submission loads the prior sidecar metadata; patrol already has it in its published-post scan.
- An exact byte match across different contributors creates a medium-priority `cross_post_exact_image_duplicate` signal. Same-author reuse is ignored. No image bytes are stored or transmitted for this comparison.
- Exact reuse proves only that the same bytes were uploaded more than once. It may be openly licensed, permissioned, or legitimately shared; the signal is for moderator comparison of both posts and their licence context, never a finding of infringement.

# MedHooks AI-Assisted Moderation Architecture

_Last audited: 2027-01-01 UTC. Source branch: `Solo`._

## 1. Purpose and governing principle

MedHooks needs broad, proactive moderation coverage without assuming a large volunteer team. The target architecture is:

**One shared screening infrastructure, multiple specialized policy modules, and humans retaining final decision-making authority.**

Screening is a triage and prioritization system. It is not a legal tribunal, medical authority, contributor sanction engine, or substitute for human judgment.

This document records both the audited implementation and the intended evolution. A feature is not considered operational merely because a policy, task, or source-code implementation exists. The status distinctions below are deliberate.

## 2. Current implementation — verified audit

### 2.1 Submission screening in the Solo source

`supabase/functions/submit-mnemonic/index.ts` currently:

- Authenticates the contributor server-side and validates posting eligibility, content fields, owned image paths, and the single server-enforced CC BY-SA 4.0 confirmation.
- Calls OpenAI `omni-moderation-latest` for text and eligible attached images. This is a safety-policy classifier, not a medical fact checker or copyright verification service.
- Runs the local `_shared/copyright-screening.mjs` heuristics.
- Uses image signatures/dimensions, textual copyright markers, question-bank-like patterns, unusually long prose, explicit scan/copy context, and cross-post phrase overlap as review signals.
- Holds flagged or incompletely screened submissions for human review; the server controls publication status.
- Does not issue contributor strikes, suspend/ban accounts, or permanently delete content through AI.

### 2.2 Existing-library patrol in the Solo source

`supabase/functions/mnemonic-patrol/index.ts` currently:

- Supports a moderator-run or scheduled service-role patrol.
- Selects old, unscreened, changed, version-stale, or periodically due published posts in bounded batches.
- Re-runs the OpenAI safety moderation endpoint and copyright heuristics.
- Downloads images once, hashes bytes, reads MIME/dimension headers, and inspects bounded PNG/JPEG embedded metadata locally. Geometry and metadata markers can prioritize a human visual check, but are **not OCR or semantic image inspection**.
- Samples a deterministic portion of unflagged posts for human QA.
- Avoids synthetic community reports and writes AI patrol signals separately from report intake.
- Retries upstream moderation calls and validates result count/shape.

### 2.3 Copyright implementation limits

The shared helper is currently a copyright-specific policy implementation, not a general policy engine. It produces structured signals, evidence snippets, uncertainty, priority, a version, and a content fingerprint. It intentionally does not treat a mere mention of Sketchy, First Aid, or another resource in an independently written mnemonic as infringement.

It does **not** establish whether a work is legally infringing. Image checks now include geometry/header heuristics plus bounded, local PNG tEXt and JPEG comment/EXIF rights-marker inspection. This metadata pass never stores raw metadata values and is only a review hint; it is not OCR, visible-pixel text extraction, perceptual matching, or full visual analysis.

### 2.5 Shared result envelope now present in Solo

The current branch and production write an additive `ai_moderation_categories.policy_screening` object for new submissions and existing-library patrol results. Production initially runs engine v1.0; Solo now contains v1.1 with separate non-blocking signal semantics. Legacy top-level fields remain for backwards compatibility.

The engine registry currently distinguishes `safety`, `image_safety`, `copyright`, `medical_accuracy`, `spam_abuse`, `privacy_pii`, `image_geometry`, and `image_content`. The output marks unimplemented modules `not_configured`; it does not call them clear. The common result tracks module versions, signals and provenance, aggregate status, required-module completion, review requirement, and whether the currently configured required gate is clear.

Current Solo behavior:
- Safety and copyright are configured on new submissions.
- Image safety is checked on eligible images during submission; the patrol currently screens text only and marks image safety as not configured for posts with images.
- Image geometry/header inspection is tracked separately and is required for an attached image to count as complete in the patrol.
- Medical accuracy, dedicated spam/abuse, dedicated privacy/PII, OCR, and semantic image-content inspection remain not configured.
- The automatic-publication path uses the shared gate for currently required checks. Unconfigured optional modules are visible as coverage gaps and are never silently represented as clear. In Solo v1.1, a module can set `blocksPublicationOnSignal: false`; this is the intended contract for medical-accuracy triage.

`shouldRescreenPost` now also checks the moderation-engine version, so previously screened rows are eligible for a new patrol after this engine version is deployed. The Solo moderator content-management view displays policy signals grouped by module, including a future medical-accuracy signal with an explicit advisory/no-visibility-change explanation. The menu portal and grouped-signal UI are included in Pages deployment #752; final viewport validation in an authenticated moderator session remains outstanding.

This shared envelope is a first platform-wide architecture increment, not a claim that all policy categories are implemented or live in production.

### 2.4 Other moderation categories

| Category | Audited status |
|---|---|
| General harmful-content/safety signals | Present through OpenAI Moderations; not a medical fact checker |
| Copyright/IP | Copyright heuristics deployed and initial existing-library patrol verified; heuristic-only, not a legal determination |
| Medical accuracy | Design approved and non-blocking signal path available in latest Solo engine; no model/provider active |
| Spam | No dedicated content-spam policy module; submission throttling is not content classification |
| Harassment/inappropriate content | Some safety signals come from the general safety classifier; no separately evaluated MedHooks policy module |
| Privacy/PII | No dedicated text or image PII screening module |
| Image embedded rights metadata | Local bounded PNG tEXt + JPEG comment/EXIF inspection; explicit markers become redacted advisory copyright signals |

## 3. Source-versus-production state — 2027-01-01

The initial copyright rollout is live and independently verified.

- Production migration `20270101005138_copyright_moderation_and_screening_triage` is applied. The Git migration file is `supabase/migrations/20270101005138_copyright_moderation_and_screening_triage.sql`.
- Active Supabase Edge Functions:
  - `submit-mnemonic` v14 — JWT required.
  - `mnemonic-patrol` v13 — JWT required, including the scheduled service-role caller.
  - `submit-report` v26 — gateway JWT disabled as designed for anonymous intake; the function validates requests internally.
  - `process-moderation-notifications` v3 — JWT required.
- The deployed shared bundles include `_shared/moderation-engine.mjs` and `_shared/copyright-screening.mjs` where required.
- The initial production patrol [run #1](https://github.com/liorab001/MedHooks/actions/runs/53065127840) succeeded. The v1.1.0 re-screen [run #4](https://github.com/liorab001/MedHooks/actions/runs/53066188418) also succeeded: 27/27 published posts checked and updated, five unflagged posts selected for QA, zero safety/copyright/similarity flags, zero image inspection failures and zero failed writes.
- Read-only database aggregation confirmed 27 published / 6 removed; all 27 published rows now contain both `copyright_screening` and `policy_screening` metadata; five QA samples; zero published copyright flags; zero published safety flags.
- The migration's moderator RPC was checked live: SECURITY INVOKER, empty `search_path`, anon EXECUTE denied, authenticated EXECUTE granted. The copyright review index exists.

The shared-engine v1.1.0 update separates human-review signals from publication-blocking signals and the moderator UI renders signals grouped by policy module. It is deployed in submit-mnemonic v15 and mnemonic-patrol v14. Database read-back confirms all 27 published posts carry moderation-engine-v1.2.0, all remain published, and zero safety/copyright flags exist.


## 4. Target architecture

### 4.1 Shared pipeline, independent policy modules

A shared result envelope now exists in Solo and the first version is deployed. It provides independent module state/version/signal records, aggregate status, required-module gating, and an explicit authority note. Patrol pagination, SHA-256 fingerprints, and retry-safe audit persistence are implemented. The moderator UI now groups policy signals. The latest Solo engine v1.1 contract additionally separates review-required signals from publication-blocking signals; a medical-accuracy module can use `blocksPublicationOnSignal: false` so a signal does not hide or hold a post.

Proposed conceptual result envelope:

```json
{
  "engine_version": "moderation-engine-v1.1.0",
  "content_fingerprint": "<sha256>",
  "screened_at": "<timestamp>",
  "overall_status": "complete | partial | failed | needs_rescreen",
  "modules": {
    "safety": { "status": "complete", "policy_version": "<version>", "signals": [] },
    "copyright": { "status": "complete", "policy_version": "<version>", "signals": [] },
    "medical_accuracy": { "status": "not_configured", "policy_version": null, "signals": [] },
    "spam_abuse": { "status": "not_configured", "policy_version": null, "signals": [] },
    "privacy_pii": { "status": "not_configured", "policy_version": null, "signals": [] }
  }
}
```

This is a design shape, not a claim that the current database already stores it. A module that is disabled, unsupported, or failed must never be represented as "clear". Multiple modules may return signals for the same post.

A common signal should carry, where applicable:
- Stable category and policy-module identifiers.
- Priority/severity for human review, not a legal or medical verdict.
- Concise explanation and minimal evidence location/excerpt.
- Confidence or uncertainty, with explicit "unknown" where a score is not meaningful.
- Module and rules/model version.
- Content fingerprint and observation time.

Do not force every issue into a single label or overwrite one category's result with another.

### 4.2 Screening lifecycle

1. **Input snapshot:** validate the submission server-side and create a canonical snapshot of relevant text, tags, and media identity.
2. **Fingerprint:** use a cryptographic content fingerprint. The current two-part 32-bit FNV fingerprint is a cache hint, not a collision-resistant content identity; it also fingerprints image paths rather than image bytes. Replace it before relying on it for durable deduplication.
3. **Policy execution:** run inexpensive deterministic modules first and invoke external model checks only where applicable and approved.
4. **Aggregation:** retain each module's independent state, version, signals, and failure reason. A failed or unsupported module is not a clean result.
5. **Publication gate:** preserve the existing server-authoritative safeguards. Define clearly which checks are required for an automatic publish decision. Never let a module issue a sanction.
6. **Persistence:** keep screening results/signals separate in meaning and access control from community reports and human moderation decisions. Consider a private-schema screening-run/signal store if JSON metadata becomes insufficient; any new exposed table requires RLS and explicit minimal grants.
7. **Human queue:** show moderators the post, category, evidence, uncertainty, policy version, and retry state. Moderator actions must use the existing DEC-024 atomic audit RPC.
8. **Patrol:** use resumable bounded batches and checkpoints. Re-screen when content/media fingerprint or policy version changes and at a documented refresh interval. Deduplicate unchanged alerts.
9. **Quality assurance:** deterministically sample unflagged content and measure false positives and missed detections for each module independently.

### 4.3 Policy-module responsibilities

**Safety / harmful content**
- Keep the existing OpenAI Moderations integration as a safety module only.
- Map its safety categories to useful moderator-facing signals without claiming it verifies truth, ownership, or privacy.
- Preserve exact result-count validation and failure handling.

**Copyright / IP**
- Keep the current deterministic module as the first specialized policy.
- Improve visual detection only with a tested, appropriately authorized approach.
- Preserve the rule that resource mentions and shared medical facts are not copying by themselves.
- Human reviewers, not AI, decide rights and legal complaints.

**Medical accuracy**
- This is a distinct, high-risk policy module and is not supplied by OpenAI Moderations. Its detailed contract is `docs/medical-accuracy-triage.md` (DEC-029).
- It should flag only material factual errors, dangerous misconceptions, and omissions that materially distort the central teaching point. Concise mnemonics, partial explanations and ordinary omissions are not errors by themselves.
- Each signal must identify the exact proposition, cite a checked/versioned approved source, explain materiality, and state uncertainty. No fabricated citations or automatic rewrite.
- The module must use `blocksPublicationOnSignal: false`; a medical signal may route a post to human review but must not block automatic publication or change an existing post's visibility.
- Do not activate it until a provider, source catalogue, privacy/terms and cost review, domain-reviewed evaluation, and conservative quality thresholds are in place. For now, keep it `not_configured`.

**Spam / abuse**
- Reuse existing rate limits and the safety classifier where appropriate, but do not confuse posting throttles with content-spam detection.
- Add deterministic, privacy-preserving signals and carefully tested content-pattern analysis. Do not introduce invasive behavioral tracking.

**Privacy / PII**
- Start with conservative text checks for clearly exposed contact details, credentials/secrets, and patient-identifiable information.
- Never include the raw discovered secret or sensitive identifier in logs or broad moderator-visible evidence; redact/minimize evidence.
- Image PII screening requires actual OCR/visual extraction and must report unsupported/unreadable states honestly.

**Image inspection**
- Separate file validation, geometry heuristics, safety image moderation, OCR, and semantic visual analysis as different capabilities.
- A successful MIME/dimension read does not mean an image's content was screened.
- Record distinct image states such as not present, safety-screened, OCR-screened, geometry-only, unsupported, unreadable, and failed.

## 5. Human authority and records

AI signals are not community reports and not human moderation actions.

- Do not write fake community report rows or synthetic reporter identities.
- Do not let AI issue strikes, warnings, suspensions, bans, or permanent deletions.
- Human hide/remove/restore/flag/strike actions must remain human-triggered, reasoned, and auditable through DEC-024 and the separate manual-strike decision.
- A human false-positive dismissal is not proof the post can never be flagged again. Preserve the prior human decision for unchanged content and allow materially new signals or policy versions to return to review.
- Keep case/report disposition separate from post visibility.

The current patrol records `ai_patrol_flag` events in `moderation_actions`. Before expanding to multiple modules, assess whether automated screening observations should move to a dedicated private signal table so that the human-action audit ledger and automated observations remain semantically distinct. Do not silently change existing audit semantics.

## 6. Reliability work completed and remaining

The following reliability fixes are implemented in Solo and included in the deployed initial patrol:
1. **Patrol pagination:** reads all published posts in ordered pages of 500; no fixed first-page ceiling.
2. **Unreadable image state:** unavailable downloads and unreadable headers remain incomplete and retryable.
3. **Fingerprint quality:** SHA-256 covers canonical text/tags and actual image bytes when available. FNV remains only for deterministic QA-sample bucket selection, not content identity.
4. **Audit retry semantics:** pending AI-signal markers and deterministic UUIDs make patrol alert writes retry-safe; duplicate IDs are checked before clearing the pending marker.
5. **Module state:** independent per-module state, version and signals; unavailable modules remain `not_configured`, failed checks do not imply clear.
6. **Image inspection claims:** geometry/header inspection is not OCR or semantic image inspection and is labeled accordingly.

Remaining platform work includes durable module-specific signal history/retry state beyond the existing metadata envelope, full image OCR/semantic inspection, and dedicated privacy/PII and spam modules.


## 7. Cost and privacy

- Keep the project at zero additional cost unless the owner explicitly approves spending.
- The current Moderations endpoint is the only AI classifier verified in this source audit; do not assume a general-purpose medical reasoning API is free.
- Prefer deterministic checks when reliable, cache unchanged results, batch patrol work, and expose counts/failure rates without collecting extra user data.
- Keep all API secrets server-side.
- Preserve DEC-022 identity-detached recovery, temporary report-contact rules, and the privacy architecture. Screening must not introduce author/account linkage into anonymous recovery, raw IP retention, browsing tracking, or unnecessary personal-data stores.
- Avoid retaining raw sensitive PII in screening evidence. Store only what a human reviewer needs.

## 8. Implementation sequence

1. **Finish the shared-engine v1.1 rollout:** after CI passes, redeploy `submit-mnemonic` and `mnemonic-patrol` with the latest helper bundle, then rerun the engine-version patrol so published records carry v1.1 state.
2. **Continue policy expansion:** add specialist modules one at a time with independent state, evidence, uncertainty and evaluation.
3. **Medical accuracy:** follow `docs/medical-accuracy-triage.md` and DEC-029. A medical signal must be non-blocking and must never change post visibility. Provider/source selection and domain evaluation are not complete.
4. **Spam/abuse and privacy/PII:** implement conservative, privacy-preserving checks only after policy tests and retention/access design.
5. **Image OCR/semantic inspection:** separate actual content extraction from MIME/dimension and geometry checks; validate privacy, cost and synthetic tests before activation.
6. **Measure quality:** create positive, negative and ambiguous synthetic sets per policy, sample unflagged posts, and track false positives and missed detections.
7. **Moderator experience:** continue surfacing evidence and uncertainty in the human queue. Only human moderators may take consequential actions through the audited DEC-024 path.


## 9. Verified boundaries and outstanding acceptance

- Initial copyright production rollout is live: migration `20270101005138`; active functions `submit-mnemonic` v14, `mnemonic-patrol` v13, `submit-report` v26, notification worker v3.
- Initial live patrol [run #1](https://github.com/liorab001/MedHooks/actions/runs/53065127840) checked 27/27 published posts and selected five unflagged QA samples; no safety/copyright flags or write failures.
- Live database read-back confirms all 27 published posts have copyright and policy screening metadata; no AI visibility changes were made by the patrol.
- Patrol pagination, unreadable-image handling, SHA-256 fingerprints, and retry-safe audit writes are included in deployed v13.
- Shared engine v1.1.0 is live. It separates advisory human-review signals from publication-blocking signals. Tests validation run #2 passed 166/166; health #557 and Pages #772 passed for the v1.1 code.
- The dedicated medical-accuracy module remains `not_configured`. No medical model/provider is active; see `docs/medical-accuracy-triage.md`.
- Spam, dedicated PII, OCR and semantic image inspection remain unconfigured.
- The moderator dropdown portal fix is deployed in Pages [#772](https://github.com/liorab001/MedHooks/actions/runs/53066187410); authenticated visual browser acceptance remains to be confirmed by the owner.

This architecture is an implementation contract and task map. It is not a claim of legal compliance or medical verification.


## 2027-01-01 — Computed screening and first copyright vision rollout

- Added `computed-screening-v1.0.0`: deterministic email/phone-like/credential-label checks with redacted evidence; deterministic promotional phrase and excessive-link checks. Integrated into both `submit-mnemonic` and `mnemonic-patrol`; outputs are non-blocking advisory signals and do not call an AI model.
- Added `image-copyright-vision-v1.0.0`: OpenAI Responses API vision inspection using `gpt-4.1-mini`, `store:false`, strict output validation, image/page/illustration/screenshot classification, and explicit human-review uncertainty. It never makes a legal finding or changes visibility.
- Patrol image vision is capped at 10 calls per invocation and caches completed results against actual image SHA-256. Images over the configured size limit, provider failures, malformed responses, and budget-deferred items remain incomplete/retryable rather than being marked clear.
- Deployed `submit-mnemonic` v16 and `mnemonic-patrol` v15; both remain ACTIVE and JWT-protected. Patrol source includes the new vision helper. The daily patrol schedule remains unchanged.
- Added mocked tests for deterministic PII/spam and vision response validation. GitHub Tests run #934 succeeded after the computed screening tests were added; the later vision test file was included in the run on the final code SHA. Production patrol has not yet been invoked with v15, so existing library coverage and live model behavior remain unverified.
- OCR is not yet separately extracted/stored as text; current vision capability is image-level semantic copyright triage. No automatic post hiding/removal/sanction is permitted.


- **Follow-up efficiency:** shared engine v1.2.0 invalidates prior screening records once so existing posts enter the new image-vision patrol. The selector continues to skip unchanged content using content fingerprints, and it retries missing/incomplete image-vision results; completed image inspections are reused when the SHA-256 media fingerprint is unchanged.


## January 1, 2027 — v1.2 current implementation boundary
- `computed-screening-v1.0.0` is active for deterministic text PII patterns (with redacted evidence) and common promotional/link spam signals. These checks do not call a model.
- `image-copyright-vision-v1.0.0` is active in patrol source: `gpt-4.1-mini` via Responses API, `store:false`, at most 10 image calls per invocation, completed results cached by actual SHA-256. It classifies likely textbook pages, commercial illustrations and paid-resource screenshots for human review; it is not OCR, not a legal conclusion, and cannot change visibility.
- The current v1.2.0 engine revision intentionally selects existing posts once for the added capabilities. Production `mnemonic-patrol` v16 is deployed, but the first v1.2 patrol has not yet run; 27 published rows were present and zero v1.2 image/computed results were recorded at last read-back.
- The patrol source now reuses the already downloaded image bytes for hashing, dimensions and vision input, avoiding a second Storage download per image.
- The notification worker had a scheduled HTTP 401 due to literal JWT/key-string comparison. New source checks the `service_role` claim only after gateway JWT verification; the internal service key remains server-side for privileged database work.
- Remaining gaps are OCR extraction and text retention, OCR-derived image PII, dedicated image-safety screening during patrol, and a reviewed/evaluated medical-accuracy module. All AI outputs remain advisory; human moderators alone can change post visibility or issue contributor sanctions.


## January 1, 2027 — live production boundary
- Patrol v19 has processed 20 of 27 published rows; 20 carry engine-v1.2 and computed-screening metadata. Seven remain for routine patrol. All 27 remain published; zero published safety and copyright flags were recorded.
- The semantic image-copyright request was attempted against one real image but OpenAI Responses returned HTTP 401 with provider type `invalid_request_error` and no safe error code. It is persisted as incomplete; this is not a clean result. Verify the Supabase `OPENAI_API_KEY` has permission to call Responses API with `gpt-4.1-mini` before any additional attempts.
- Authenticated targeted retry by 1–10 distinct published UUIDs is available for operational retries. Similarity matching still uses the complete published set.
- One image Storage download is reused for hashing, geometry and vision input.
- The notification worker v4 accepted three report-resolution messages through Resend; provider acceptance is not recipient inbox confirmation.
- No AI visibility or contributor-sanction action is permitted. OCR, OCR-derived image PII, dedicated image safety and medical accuracy remain inactive.


## January 1, 2027 — complete deterministic coverage, image-vision blocker
- All 27 published posts now have moderation-engine v1.2 metadata and deterministic text checks complete: 27/27 computed screening, 27/27 PII and 27/27 spam/abuse. All 27 remain published; zero published safety/copyright flags.
- There is one image-bearing post. Its targeted Responses API request returned HTTP 401 `invalid_request_error` (provider code absent); it remains `incomplete`. The other 26 posts are image-not-applicable. Resolve the Supabase `OPENAI_API_KEY` Responses API / `gpt-4.1-mini` permission before another retry.
- All three queued report-resolution notices were accepted by Resend (outbox 3 sent / 0 pending / 0 failed); provider acceptance is not inbox receipt.
- The image downloader reuse and authenticated 1–10 ID targeted retry are implemented and covered by tests. No temporary workflow is retained.
- CI: Tests #983 176/176 passed; health #627 passed. The AI authority boundary remains human-only.


## January 1, 2027 — quota-aware image vision and clinical PII v1.1
- `computed-screening-v1.1.0` adds deterministic labelled MRN/patient ID, DOB and patient-name signals. Evidence is generic/redacted; matched values are not retained. Labelled PHI is removed before phone regex analysis to avoid false positives on dates/IDs.
- The one published image was sent to Responses API after permission was corrected; provider responded HTTP 429 `credit_balance_exhausted` / `insufficient_quota`. The stored image result remains incomplete. No automatic clear, moderation flag, hide, removal or sanction is performed.
- Patrol v21 detects same-image quota-blocked results and suppresses scheduled retries/periodic refresh for that unchanged image. Explicit targeted retry by 1–10 published UUIDs or `force:true` remains possible once quota is restored.
- All 27 published posts have v1.2 moderation metadata and deterministic PII/spam screening complete. 27 remain published; zero published safety/copyright flags.
- Backup #2 and isolated restore drill #42 proved exact restore of both private Storage objects, 31 migration versions, 27 published rows, RLS/grants and privacy integration. The backup workflow now fails closed if exported Storage object count does not equal DB bucket count.
- OCR/text extraction, OCR-derived image PII, dedicated patrol image safety, medical-accuracy triage and reviewed/evaluated synthetic false positive/negative sets remain unimplemented.
- AI signals remain advisory; human moderators alone can alter post visibility or issue contributor sanctions.


## January 1, 2027 — v1.1 clinical PII rollout verified
- A production refresh applied `computed-screening-v1.1.0` to all 27 published posts: 27/27 PII complete, 27/27 spam complete. This includes explicitly labelled MRN/patient ID, DOB and patient name; raw matched values are not stored.
- Patrol checked/updated 27 posts, sampled five for QA, generated no safety/copyright/similarity flags and made zero Responses vision calls. All 27 posts remain published.
- The one image-vision result remains incomplete because of `credit_balance_exhausted`; patrol v21 suppresses automatic calls on the unchanged image while permitting an explicit targeted retry later.

## 2027-01-01 — zero-cost image-vision provider gate

The OpenAI Responses-based copyright vision module remains quota-blocked and must not be retried. Cloudflare Workers AI is now the preferred **conditional** zero-cost replacement candidate, not an active provider.

- Candidate model: `@cf/meta/llama-3.2-11b-vision-instruct` (vision; image reasoning; provider marks it Zero Data Retention). Meta's Llama 3.2 licence/AUP must be explicitly accepted before first model use.
- Workers Free includes 10,000 Neurons per day for Workers AI, resets at 00:00 UTC, and rejects further inference when the cap is exhausted. No paid upgrade or paid fallback may be used. Keep a MedHooks-side limit materially below the provider ceiling, with per-post output cap, content-hash caching, and no retry on daily-limit errors.
- Cloudflare says stateless Workers AI Customer Content is not retained after processing and is not used to train models, subject to legal/security exceptions. Do not enable stateful content storage, AI Gateway content logging/caching, or application logging of image/prompt content.
- **EEA transfer warning:** Cloudflare's DPA includes EU SCCs and applies under the Self-Serve Subscription Agreement, but inference is not regionally confined to the EEA. Workers AI is not compatible with Regional Services; its listed GPU subprocessors include CoreWeave (US) and Nebius (England). This is not automatically unlawful, but it requires a controller transfer assessment, transparency, lawful basis, and any needed supplementary measures.
- Current MedHooks PII detection is text-only. It does not detect patient identifiers embedded in images. Existing policy prohibits patient-identifiable information/clinical records, but this alone is not a robust technical preflight. No live images may be sent until local OCR/image-PII screening (or equivalent reliable exclusion) exists and the privacy notice is updated. POC only with synthetic/public-domain images.
- AI output remains advisory and human-reviewed only; it cannot change publication state, remove content, issue warnings/strikes, or restrict contributors. Failure or quota exhaustion remains `incomplete`, never clear.
- Detailed assessment and acceptance gates: `docs/cloudflare-workers-ai-review.md`. Tasks: `CLOUDFLARE-WORKERS-AI-COMPLIANCE-001`, `CLOUDFLARE-WORKERS-AI-POC-001`.


## 10.1 Local embedded-image metadata screening — 2027-01-01

- `inspectImageCopyrightMetadata` in `supabase/functions/_shared/copyright-screening.mjs` walks at most 12 MiB of PNG/JPEG structure, skips image pixel data, and caps parsed PNG tEXt payloads at 256 KiB. It looks only for explicit copyright, rights-reservation, publisher/source-credit, ISBN, or proprietary-material markers.
- Raw metadata values are not returned, persisted, or included in moderator evidence; evidence records only the metadata field type and marker class. Ordinary author metadata is not a signal.
- The resulting `image_embedded_copyright_metadata` signal is merged into the existing copyright review group, so moderators see it alongside page-geometry and text signals. It is advisory and never proves ownership or infringement.
- Unsupported formats, missing bytes, and malformed metadata remain incomplete/not inspected; WebP metadata is intentionally not parsed. This does not close the OCR, image-derived PII, dedicated image-safety, or semantic-vision gaps.
- The copyright screening version is now v1.2.0: it includes local metadata markers and exact cross-contributor image SHA-256 reuse, so the existing patrol will re-evaluate the library once the updated Edge Functions are deployed. The Solo implementation is CI-verified but not yet deployed to Supabase production. No provider, API, payment, or live image transmission was added.


## 10.2 Deployment and live status

- Source implementation is on Solo and passed GitHub Latest Solo commit f0013fddb8658873bdd7f773169ee1b971341561 passed GitHub Tests run 53144429070 (188/188) and health run 53144428966. Pages deployment run 53144427632 was still in progress at the time of this note.
- Supabase production remains at submit-mnemonic v18 and mnemonic-patrol v21. The Supabase MCP deployment attempt could not package repository-root ../_shared imports into its per-function source layout; the failed attempts did not change production function versions.
- Deploy through the repository-aware Supabase CLI workflow (which preserves supabase/functions/_shared relative imports), then verify the deployed function source and versions. Do not manually copy helper logic into each Edge Function merely to work around packaging.
- Do not manually run the patrol as part of deployment verification: its existing text-safety path calls OpenAI Moderations. The normal scheduled patrol can re-screen after the updated source is deployed; unchanged quota-blocked vision results must remain suppressed.


## 10.3 Exact image reuse signal

- The copyright engine compares the current image SHA-256 with prior posts' stored image SHA-256 values. Submission loads the prior sidecar metadata; patrol already has it in its published-post scan.
- An exact byte match across different contributors creates a medium-priority `cross_post_exact_image_duplicate` signal. Same-author reuse is ignored. No image bytes are stored or transmitted for this comparison.
- Exact reuse proves only that the same bytes were uploaded more than once. It may be openly licensed, permissioned, or legitimately shared; the signal is for moderator comparison of both posts and their licence context, never a finding of infringement.

## 10.4 Next image-inspection layers — 2027-01-01

The next implementation sequence is deliberately local-first and privacy-gated:

1. **OCR/text extraction:** evaluate a bounded, Deno/Edge-compatible OCR engine with pinned/licence-reviewed assets. Extract text transiently; do not persist raw OCR output by default. Enforce image byte, pixel, execution-time and output-length limits. Unsupported or failed extraction is `incomplete`, never clear.
2. **Image-derived PII preflight:** apply conservative, redacted-only identifiers to OCR output before any external vision request. A positive, ambiguous, or failed preflight blocks external transmission. OCR confidence and coverage limitations must be explicit; OCR alone cannot guarantee absence of PII, so external processing remains gated until a reliable exclusion strategy is validated.
3. **Layout and transformed-copy detection:** combine explainable local features (page edges, aspect ratio, margins, columns, line/text density, repeated layout) with conservative perceptual fingerprints for crop/resize/re-encode variants. Exact SHA-256 remains the strongest exact-byte match. Perceptual matches are leads, not proof.
4. **Moderator image evidence:** provide authenticated access to the exact image and a compact evidence panel separating geometry, embedded metadata, OCR, image-PII gate, duplicate/perceptual matches, and semantic-vision state. Show redacted snippets, provenance, detector versions, confidence/uncertainty, and links to exact matched posts. Never expose raw OCR/PII or private Storage paths.
5. **Semantic vision evaluation:** benchmark candidate models on synthetic/public-domain or otherwise rights-cleared images only. Include textbook pages, commercial illustrations, copied diagrams, transformed copies, benign originals, licensed/open material, screenshots and hard negatives. Report precision, recall, false-positive rates, missed detections, latency and actual zero-cost limits. No live-user image processing until contractual, EEA/privacy, image-PII and owner-approval gates are all satisfied.

These layers must have independent versioned states. A module that is absent, unsupported, failed, uncertain, or privacy-blocked must not be represented as clear. All outputs remain advisory; publication and sanctions remain human-owned.


## 10.5 OCR runtime evaluation and OCR-text PII preflight — 2027-01-01

- A standalone `image-ocr-screening.mjs` adapter now evaluates OCR output using the existing deterministic `detectTextPii` rules. It emits only redacted signal categories/evidence, a bounded character count and a coarse confidence label; it never returns recognized text.
- The adapter fails closed for OCR failure, empty output, missing/low confidence, or text beyond the configured bound. A detected email, credential, labelled MRN/patient ID, DOB, or patient name returns `blocked`.
- A clean result is explicitly scoped to `recognized_text_only` and always has `external_vision_allowed: false`. It does not claim that non-text image PII (faces, patient photographs, labels missed by OCR, or other identifying visual content) is absent.
- OCR runtime selection remains open. Tesseract.js primarily documents browser/Node.js support, while Xberg's WASM binding documents Deno compatibility and Tesseract-WASM but is currently a release candidate. The older Kreuzberg v4 WASM package is MIT-licensed but its LTS notice says active development moved to Xberg and v4 support ends in 2026. Do not add either dependency to production until a pinned Deno/Supabase Edge Runtime smoke test proves package loading, local model availability, bounded execution, and supported PNG/JPEG/WebP behavior.
- References: https://github.com/xberg-io/xberg/blob/main/crates/xberg-wasm/README.md ; https://github.com/xberg-io/xberg/blob/main/crates/xberg-wasm/package.json ; https://github.com/kreuzberg-dev/kreuzberg-lts/blob/main/crates/kreuzberg-wasm/README.md ; https://github.com/naptha/tesseract.js .
- No OCR model has run, no image has been processed by this helper, no raw OCR text has been stored, and no external image provider has been called.


## 10.6 Local OCR, text PII and page-structure triage — 2027-01-01

- Added `image-ocr-runtime.ts` using pinned `@xberg-io/xberg-wasm@1.5.5` (MIT). OCR executes locally in WASM; supported input MIME types are PNG/JPEG/WebP; hard input bounds are 3.6 MB and 6 megapixels; OCR output is bounded at 12,000 characters; an 8-second soft execution budget marks slow output incomplete. Extraction is serialized per isolate and WASM initialization is cached.
- A Deno CI proof processes a generated synthetic PNG with fake MRN/DOB values. It verifies both labels are recognized, PII signals are emitted, raw values are absent from returned results, and external vision remains false. This proves Deno/WASM package operation, not yet the exact hosted Supabase Edge Runtime.
- Xberg 1.5.5's current WASM result did not expose a usable OCR confidence/element collection for the tested image. Therefore, a positive PII pattern is blocked for human review even when confidence is unknown; a negative/no-match OCR result remains incomplete. No clean result authorizes external image processing.
- OCR rights markers include explicit copyright/all-rights-reserved notices, ISBN labels, reproduction/permission credits and explicit publisher credits. OCR page-structure triage uses portrait geometry, word/line counts and multiple structural markers; commercial-resource labels create a signal only when combined with a page-like text-dense pattern. Resource names alone are not flagged. All evidence is redacted; OCR text is not stored.
- Non-text image PII remains `not_configured`. The external image-vision guard requires complete text and non-text PII checks plus explicit provider and image-transfer approval. Current runtime sets all approval gates false.
- Submission no longer includes image_url in OpenAI Moderations input. Text moderation remains text-only. Image-bearing submissions stay pending manual review because image safety and non-text PII gates are incomplete. Patrol similarly withholds OpenAI image vision; it still performs local metadata/OCR/layout checks and text-only moderation.
- Moderator UI now displays a short-lived signed image preview, OCR/PII/layout/metadata statuses, aggregate metrics, redacted evidence, privacy gate status, and a direct open action for exact-byte matched posts. Image-bearing rights-holder reports are hydrated through moderator-only lookup.
- Added `THIRD_PARTY_NOTICES.md` with Xberg, xberg-tesseract, Tesseract and Leptonica notices.
- Verification on branch head `5dcc9e79208fffbb93689ef8580b01de0b9aae14`: **208/208 Node tests passed**, synthetic Deno OCR POC passed, MedHooks health checks passed, and Pages build/deployment passed.
- Production remains unchanged: `submit-mnemonic` v18 and `mnemonic-patrol` v21. The manual guarded deployment workflow has not been run. No live user image was sent to any external vision provider; no manual patrol, schema migration, secret change or paid call occurred.


### Perceptual fingerprint research status — 2027-01-01

An isolated pHash/dHash experiment was added for research, but it failed validation: dHash was unstable under crop/resize/re-encoding and a same-layout/different-text hard negative produced a near match. The code is not wired into submission or patrol, and no perceptual fingerprint is persisted. Do not use it as moderation evidence. Exact SHA-256 remains the only implemented duplicate-image comparison pending a better evaluated method.

 
### Strict Edge Runtime CPU-budget verification — 2027-01-01

The synthetic worker proof now passes inside `supabase/edge-runtime:v1.85.0` with a 1.5-second soft / 2-second hard CPU limit. The successful run covers the pinned Xberg OCR engine on a synthetic PII-bearing PNG, redaction of the recognized MRN/DOB values, local QR-code detection with payload discarded, ImageScript decoding/fingerprint generation on a benign synthetic image, and the perceptual regression fixtures. The rerun is GitHub Actions run 53149672888, attempt 2.

This is evidence of compatibility for the tested synthetic workload—not a hosted production invocation, full-size scan benchmark, complete visual-PII classifier, or clearance to transmit images to a third party. Keep the same CPU ceiling as a regression guard and benchmark larger inputs before production adoption.


### Fail-closed timeout propagation proof — 2027-01-01

The isolated Edge Runtime CI harness now deliberately exceeds the 2-second hard CPU budget in a synthetic worker. Edge Runtime terminates it and the parent adapter returns a redacted timeout_blocked status; it does not treat the absence of a worker result as image clearance. Corrupt PNG, unsupported GIF MIME/header and over-limit image bytes also return incomplete/blocked states with raw content withheld. This verifies parent-level hard-timeout propagation, not an OCR-library internal timeout. Valid animated-GIF decoding remains unsupported and untested beyond the MIME/header abstention path.


## Local image-derived PII detector status — 2027-01-01
- OCR-derived text PII, QR presence and general barcode positive signals are local/advisory preflight checks. Decoded QR/barcode payloads are discarded.
- An offline BlazeFace TFJS POC is now integrated in source and has passed one rights-cleared portrait positive plus a blank negative in isolated Supabase Edge Runtime v1.85.0 with outbound fetch blocked. It returns only a presence status; boxes/keypoints are discarded.
- A face no-match is `no_match_unverified`, not a clean result. The detector has not passed broad recall/false-positive evaluation across profile, rotated, small/distant, occluded, diagram/textbook and hard-negative images. The overall image-derived PII gate remains incomplete.
- No production function was deployed, no live upload was processed and no external image provider received an image. Semantic image vision remains blocked.


## 5.1 Moderator discovery and human decision workflow — January 1, 2027

The Solo Manage posts view now surfaces the shared policy envelope through two dedicated filters: automated review signals and failed/incomplete checks. Search includes policy module, signal category, priority, redacted explanation/evidence, proposition, uncertainty and incomplete module names. Results prioritize explicit moderator flags and computed-review signals ahead of normal recency. Optional modules that are simply `not_configured` are not treated as failed checks.

Manage posts now surfaces the policy envelope through dedicated automated-review and failed/incomplete filters, and shows each flattened signal's module/category, priority, redacted explanation/evidence and uncertainty. Optional modules that are merely `not_configured` are not treated as failed checks.

The human decision path is now implemented on `Solo`. `public.moderation_signal_dispositions` stores the latest reasoned human outcome separately from the machine-generated `policy_screening` envelope and from `moderation_actions`. Each decision is scoped to the post's exact SHA-256 content fingerprint, engine version, module ID, policy version and signal category. The moderator-only RPC locks the post and validates the current screening envelope before accepting a decision; stale fingerprints, engines or signals are rejected. The four outcomes are confirmed concern, false positive, corrected, and needs follow-up. False-positive/corrected closes only that exact version in the computed review queue; confirmed/follow-up remains visible. New content or policy/module versions are eligible for review again.

Keep the machine observation, human signal disposition, report status, human post-action audit and post visibility as distinct records/concepts. Do not create synthetic community reports for automated signals. A signal disposition is not a visibility action or contributor sanction. Any publish/hide/remove/restore decision must still use the separate reasoned DEC-024 atomic moderation path. A human review of unchanged content is not permanent clearance against future materially different screening results. Authenticated browser/staging acceptance is still pending.


## January 2, 2027 — completed human workflow and production privacy-parity audit

### Non-production acceptance

On Solo head 8d677b5f4aef8282f58d3d671ea94d33d98274cd, disposable workflow #53218912986 passed migration replay, actual submit/patrol handlers, authenticated Storage and the complete Playwright journey. The browser exercised the ordinary-member file picker and actual submit form, then the moderator inspected and approved the exact same pending/private image post. It also verified all four computed-signal outcomes, stale-signal rejection, audited Hide→Remove, report resolution/contact erasure and state separation. Current-head Tests #53218912972, Health #53218913061 and Pages #53218911410 passed. Gates 1–3 are complete on Solo.

### Production remains out of parity

A read-only inspection of live Edge Function bundles reconfirmed:

- Deployed submit-mnemonic v18 is ACTIVE and JWT-protected. Its source constructs an image data URL and includes it in the OpenAI Moderations request. It also sets autoPublishEnabled = true and considers a successfully screened image eligible for the required gate; clear image-bearing submissions can therefore be auto-published by this deployed path.
- Deployed mnemonic-patrol v21 is ACTIVE and JWT-protected. Its source contains a bounded OpenAI Responses image-vision call using image data URLs.
- These deployed source paths conflict with DEC-031, which requires no third-party image transfer and image-bearing posts to remain private/pending until human approval. Source inspection establishes the capability, not whether a specific image was transmitted historically.

The current Solo source is the tested candidate: submission Moderations input contains text only; image-derived checks run locally; privacy-preflight-incomplete or positive image states remain non-clear and cannot satisfy image publication eligibility; patrol sets EXTERNAL_IMAGE_VISION_ENABLED = false. The disposable handler/browser test asserts no image material reaches the text Moderations stub and verifies pending/private-before-approval behavior.

**Release boundary:** do not describe production as local-only, invite the pilot cohort, deploy functions/migrations, run a live patrol, mutate live data/Storage, change secrets/providers/billing, or send live images to a third party without separate explicit owner approval. Prepare a precise source/migration/privacy-notice diff and controlled rollout + synthetic production smoke plan first. No production operation was performed in this audit.


### Production migration parity — read-only check, January 2, 2027

- Production migration history contains 31 versions; Solo contains 33 migration files. The only missing production versions are 20270101020000_atomic_reasoned_report_resolution and 20270101030000_moderation_signal_dispositions.
- Read-only Postgres catalog query returned no public functions named resolve_report_with_audit or record_moderation_signal_disposition. The public moderation_signal_dispositions table is also absent.
- Therefore the report-resolution and computed-signal-disposition UI implemented/tested on Solo is not yet schema/RPC-complete in production. These migrations must be part of any owner-approved controlled rollout, after review of their SQL and deployment ordering.
- No migration was applied and no production data was changed.


## January 2, 2027 — production schema rollout and function deployment gate

- The owner authorized production migrations, tested function deployment and synthetic production smoke.
- Production migrations 20270102000834 and 20270102000848 were applied successfully. Production history now contains 33 applied migrations, matching Solo. Read-only catalog checks confirm the atomic report-resolution RPC, computed-signal-disposition RPC and table are present.
- The signal disposition RPC is SECURITY DEFINER by design because authenticated users have no direct INSERT/UPDATE grants on the table. It has an empty search_path, explicit auth.uid() and private.is_moderator() checks, anon EXECUTE revoked and authenticated EXECUTE granted. RLS allows moderator-only SELECT; authenticated users cannot write directly. Supabase advisor's one warning is scoped to this intentional privileged RPC.
- Production Edge Functions remain submit-mnemonic v18 and mnemonic-patrol v21 until the protected rollout runs. Their source still has external image-transfer paths. Do not describe production as local-only before replacement.
- Solo candidate submit sends text only to Moderations and keeps every image-bearing submission out of the screened state; the global auto-publish setting therefore applies only to text-only submissions. Patrol hard-disables external image vision and gates the call site behind that flag and local PII exclusion.
- Third-party notices now include MediaPipe BlazeFace model attribution, immutable mirror commit, asset hashes, and full Apache 2.0 text. Isolated runtime proof #53221437473 passed OCR, face, combined, perceptual and privacy/no-network checks; only UPC-E was not detected. UPC-E is explicitly non-blocking and remains unverified; harness rerun #53221674982 queued.
- Next: after current tests and runtime proof pass, use the protected one-shot workflow to deploy both functions with JWT verification. Verify source/version and perform synthetic production smoke only. Do not invoke live patrol or use real member data. No function deployment, live patrol, or image transfer has occurred yet.


## January 2, 2027 — deployment secret blocker and synthetic smoke readiness

- Production migrations 20270102000834 and 20270102000848 are applied; production schema is 33/33 with Solo and the report-resolution/signal-disposition RPCs and table are present.
- Isolated Edge Runtime #53221674982 passed local OCR/redaction, offline BlazeFace, combined OCR/visual workload, perceptual fingerprinting and no-network/privacy checks. UPC-E remains unverified/non-blocking.
- Deployed functions remain submit-mnemonic v18 and mnemonic-patrol v21. The owner-approved GitHub deployment workflow failed closed at preflight because SUPABASE_ACCESS_TOKEN is not configured as a repository Actions secret. A direct Supabase MCP deployment attempt returned an internal error; subsequent live read-back confirms no function version changed.
- Synthetic production smoke is implemented in scripts/production-moderation-smoke.mjs. It creates temporary synthetic Auth identities, uploads only repository synthetic image fixtures, checks pending/private state, signed moderator preview, human signal disposition, audited approval and published-reader access, and checks report-resolution RPC availability. Cleanup uses the product account-deletion preparation RPC and Auth admin deletion; no direct mnemonic DELETE or live patrol invocation.
- Before deployment, the owner must add SUPABASE_ACCESS_TOKEN as a GitHub Actions repository secret (never paste it into chat). SUPABASE_SERVICE_ROLE_KEY is also required for the smoke. The protected workflow then reruns all preflight tests and deploys both functions with JWT verification before smoke.
- No production function, live patrol, real user data/Storage, provider, secret, billing or image transfer was changed/performed in this session.



## January 2, 2027 — invite-only request-path release boundary

The current Solo request path uses pinned local Tesseract OCR v2.0.0 with a vendored English trained-data model, plus local QR/barcode/perceptual hints. The synthetic PII proof passed in Supabase Edge Runtime; OCR text is consumed in memory only, detector output is redacted, and no outbound image request is made. The old Xberg WASM binary was approximately 44.5 MB and was removed from the handler dependency graph after causing an oversized Edge Function deployment bundle.

Face inference is deliberately deferred in both submit and patrol request paths because the combined OCR/visual workload exceeded the strict Edge Runtime CPU budget. The perceptual runtime is called with `skipFaceDetection: true`; resulting face status `not_configured` is an abstention, not a negative match and never privacy clearance. UPC-E no-match is an explicitly unverified diagnostic limitation.

The first invite-only image policy remains conservative: every image-bearing post stays private/pending until an authenticated human moderator inspects the private signed preview and approves through the audited moderation action. No image is sent to OpenAI or another external vision provider; Moderations receives text only. No image-bearing post can auto-publish. Face coverage/precision, UPC-E completeness, semantic vision and independent detector-job architecture are post-launch improvements, not this release's acceptance gates.


## January 2, 2027 — production release state

The protected production rollout is complete: `submit-mnemonic` v19 and `mnemonic-patrol` v22 are ACTIVE with JWT verification. Synthetic production workflow #53231003573 passed the actual submission, private/pending image, outsider denial, moderator preview, audited approval, signal disposition and report-RPC checks. Cleanup-only #53231172478 passed; follow-up SQL audit found no reserved synthetic Auth users/posts/reports/known Storage objects.

The production image path uses local Tesseract OCR and local QR/barcode/perceptual hints. OCR text is not retained and no image is sent to an external vision service. Face inference is deliberately `not_configured` in the production request path because of the strict Edge Runtime budget; this is an abstention and never a negative match or clearance. All image-bearing posts stay private/pending until mandatory human inspection and audited approval. The remaining release gate is the owner's manual browser E2E before the small invite-only launch.



## 2027-01-02 — screening progression must remain additive to launch

The owner has explicitly separated the invite-only/small-group launch from the longer-term screening coverage roadmap. The roadmap is not a gate that must be perfected before launch.

- Existing launch baseline is preserved: text-only submissions continue through the current required safety/copyright gate; image-bearing submissions remain private/pending until authenticated human moderator approval. No new detector is allowed to bypass that approval.
- Optional/unconfigured/incomplete modules remain visible as coverage gaps and may feed the screening follow-up queue, but their completion is not a precondition for starting the small group. In particular, semantic image vision, full OCR recovery, face/barcode detection, medical accuracy and 100% historical coverage are follow-on work.
- Each new module is integrated additively with its own status, version, redacted evidence and uncertainty. Retryable incomplete, unavailable/not configured, and intentionally human-only must be distinct outcomes. A module is never marked complete merely because it was attempted.
- Phase 1 uses the pinned Tesseract WASM word-level confidence API. A conservative lower-decile confidence aggregate is derived from at least three usable words; only the aggregate is persisted. Positive PII matches remain actionable at low confidence. Missing/low confidence with no positive signal remains incomplete. Raw OCR text and word boxes are discarded.
- No external image transfer, provider, cost, secrets, production deployment, live patrol or production data mutation is authorized by this roadmap task. Those require separate explicit approval.


### Phase 1 operational retry path — 2027-01-02

Manage posts now surfaces a Retry local checks control only for published image posts with incomplete retryable local modules (OCR, text/non-text PII, image geometry, perceptual duplicate). The frontend passes one post ID to the existing moderator-authenticated mnemonic-patrol targeted retry contract. The Edge Function validates that target as published and writes the retry audit before starting work. This does not retry not-configured detectors or the intentionally human-only external image-content path. It does not invoke a full-library patrol, bypass the privacy gate, or change visibility. An authenticated browser click-through remains outstanding.


- **Retry eligibility refinement:** the Retry local checks button deliberately excludes the aggregate image_nontext_pii module. Its current incomplete state can be caused solely by the not-configured face detector, which a retry cannot complete. The button remains available for OCR/text-PII, geometry and perceptual checks that have a real local retry path. A future QR/barcode retry can be added only when an underlying detector is explicitly retryable.


- **Backend-version safety refinement:** text-PII retries are offered only when the saved screening record proves image-ocr-runtime-v2.1.0 is active. Until the corresponding Supabase function is separately deployed, the moderator sees an explicit backend-rollout notice instead of a retry button that would run stale production OCR code. Existing local geometry/perceptual/extraction retries remain available where applicable.


## Production rollout — 2027-01-02

- Owner explicitly authorized deployment of the OCR v2.1 runtime to production.
- Deployed `submit-mnemonic` v20 and `mnemonic-patrol` v24 from Solo source head `2baf40b3fd1a60dd7655e659a01f12ca1828958d` to Supabase project `nyfmtjewncporixcowcf`.
- Both functions are ACTIVE and `verify_jwt=true`; no auth weakening. Existing secrets/settings were not changed. Only these two functions were deployed; no other function, database schema, production data, Storage objects, or provider settings were modified.
- The deployment includes the shared OCR v2.1 runtime and pinned Tesseract English traineddata. `submit-mnemonic` now uses the new confidence-aware OCR preflight for new image submissions; `mnemonic-patrol` uses it for targeted/manual screening and retains the existing targeted `postIds` contract. External image vision remains disabled.
- Post-deploy read-only function listing confirmed `submit-mnemonic` v20 ACTIVE and `mnemonic-patrol` v24 ACTIVE, both JWT verification enabled.
- CI for source head `2baf40b3fd1a60dd7655e659a01f12ca1828958d` is green: tests, health checks, GitHub Pages deployment, local image inspection runtime proofs, local image policy envelope integration, disposable migration validation and Edge Function bundle diagnostics all succeeded.
- No production patrol or targeted post retry was executed. Next verification is the owner's authenticated end-to-end browser test: upload a controlled image fixture, inspect the new screening report, then use Retry local checks on one published image post with eligible incomplete local checks. Do not run broad live patrols. Screening progression remains additive and is not a small-group launch gate.
