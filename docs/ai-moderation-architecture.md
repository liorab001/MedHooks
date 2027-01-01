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

Manage posts already surfaces computed policy signals through active-review and failed/incomplete filters; search includes module/category/evidence/uncertainty and results prioritize unresolved review work. This is separate from the durable human disposition layer below.

### Human signal disposition — MODERATION-SIGNAL-DISPOSITION-001

Implementation is on the isolated `moderation-workflow-dev` branch. It reuses `public.moderation_actions` with `action_type = 'signal_disposition'`; no separate signal-decision table is introduced. Existing moderation-action retention applies (24 months under migration `20261231122440_preserve_unresolved_report_retention.sql`).

A disposition is scoped to the exact tuple:

`(mnemonic_id, content_fingerprint, engine_version, module_id, module_version, signal_category)`

The canonical content fingerprint is `sha256:<64 lowercase hexadecimal characters>`, matching `computeContentFingerprint` in the screening producer. The write RPC `record_moderation_signal_disposition` requires an active moderator, locks the post row, verifies the fingerprint/engine/module policy version and verifies that the category still exists in the current signal list. It requires a trimmed 8–1000 character rationale and accepts `confirmed_concern`, `false_positive`, `corrected` or `needs_follow_up`.

The read RPC `get_moderation_signal_dispositions` returns the latest audit event only when its tuple still matches a signal in the current screening envelope. Therefore an unchanged reviewed false positive stays out of the active queue; `needs_follow_up` remains unresolved; a changed content fingerprint, engine version, module policy version or signal category has no matching decision and reopens review. A new screening result is never rewritten by the human disposition.

The browser adapter calls only these RPCs. The moderator UI shows the recorded outcome and rationale, provides a per-signal outcome control, and refreshes the queue/audit view after saving. No disposition RPC or UI handler changes `mnemonics.status`, publication state, user roles, strikes or contributor permissions. Hiding, removing, restoring and report resolution remain separate explicit audited actions.

### Validation and release boundary

- Patch 2 reasoned report resolution passed the clean disposable PostgreSQL replay and synthetic integration run `53185764835`; its Node test run `53185764816` passed 243/243.
- Patch 3 source tests passed 248/248 on `moderation-workflow-dev` in run `53189042654`. Clean disposable migration replay and synthetic PostgreSQL integration passed in run `53189042602`, including teardown of the local stack. Authenticated moderator browser acceptance remains pending.
- Authenticated moderator browser acceptance remains pending. Use disposable records/accounts only; do not modify the owner's live pending report.
- `Solo` is the GitHub Pages publishing branch for `https://medhooks.app/`. Patch 3 is preserved on `moderation-workflow-dev`; do not push or force-update `Solo` without explicit owner approval. The Pages rollback to pre-task commit `2692d66` succeeded. No Patch 3 migration or Edge Function was applied to production.

Keep machine observations, human decisions, report outcomes and post visibility distinct. Do not create synthetic community reports for automated signals. Detector work, new OCR/barcode/face engines and semantic vision remain separate/deferred and are not prerequisites for this human workflow.

## 5. Production Moderations reliability audit — 2027-01-01

This update supersedes earlier mixed descriptions of the Moderations and Responses API errors.

### Confirmed evidence

- Production project `nyfmtjewncporixcowcf` has active `submit-mnemonic` v18 and `mnemonic-patrol` v21, both JWT-protected.
- Patrol v21 returned HTTP 200 during the reviewed run. Database read-back showed all 27 published posts had completed safety screening (27 complete, 0 failed, 0 incomplete). This confirms a successful existing-library patrol, not a direct user submission.
- Two earlier HTTP 429 records came from patrol v14 calls to `/v1/moderations`; the recorded message was "Too Many Requests", `errorType` was generic `invalid_request_error`, and no specific provider error code was present. A later v21 run succeeded. The records do not prove billing exhaustion or a persistent endpoint outage.
- OpenAI's current documentation states that Moderations is free to use. The separate credit-balance rejection was from the Responses image-vision path. Keep these endpoints operationally and diagnostically separate.
- No successful direct `submit-mnemonic` call was independently observed in the inspected post-v18 log windows. The successful patrol is useful shared-key evidence but not a replacement for direct submission acceptance.

### Source-level hardening required

The submission implementation currently treats a non-empty `results` array as a completed safety check and coerces `flagged` to boolean. It does not require the array length to equal the submitted input count or require each `flagged` field to be a boolean. A malformed successful response such as `results: [{}]` could be interpreted as unflagged. No such response was observed, but this is a fail-closed validation gap. Track it as `MODERATION-SUBMISSION-VALIDATION-001`: enforce exact cardinality and schema validation; on any malformed response, mark safety failed/unavailable and keep the post pending; add regression tests.

### Pilot recommendation

For the first invite-only cohort, use text-only contributions. Do not rely on the current production deployment for the DEC-031 image invariant: the read-only deployment audit found an image data URL in the v18 Moderations input and a Responses image-vision path in patrol v21. The accepted local-first source must be reconciled, tested and explicitly approved before image support is enabled. No image data should be sent to a third-party vision endpoint during this pilot.

No API test request, live submission, patrol, secret access, billing action, source change or production deployment was performed during this audit. Historical 429 forensics are closed unless the failure recurs with a specific provider code/request ID.
