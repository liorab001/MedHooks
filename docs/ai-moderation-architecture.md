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
- Downloads images and reads MIME/dimension headers; geometry can indicate a possible page scan, but this is **not OCR or semantic image inspection**.
- Samples a deterministic portion of unflagged posts for human QA.
- Avoids synthetic community reports and writes AI patrol signals separately from report intake.
- Retries upstream moderation calls and validates result count/shape.

### 2.3 Copyright implementation limits

The shared helper is currently a copyright-specific policy implementation, not a general policy engine. It produces structured signals, evidence snippets, uncertainty, priority, a version, and a content fingerprint. It intentionally does not treat a mere mention of Sketchy, First Aid, or another resource in an independently written mnemonic as infringement.

It does **not** establish whether a work is legally infringing. Image checks are currently geometry/header heuristics rather than OCR, text extraction, perceptual matching, or full visual analysis.

### 2.5 Shared result envelope now present in Solo

The current branch now writes an additive `ai_moderation_categories.policy_screening` object for new submissions and existing-library patrol results. The legacy top-level fields remain for backwards compatibility.

The engine registry currently distinguishes `safety`, `image_safety`, `copyright`, `medical_accuracy`, `spam_abuse`, `privacy_pii`, `image_geometry`, and `image_content`. The output marks unimplemented modules `not_configured`; it does not call them clear. The common result tracks module versions, signals and provenance, aggregate status, required-module completion, review requirement, and whether the currently configured required gate is clear.

Current Solo behavior:
- Safety and copyright are configured on new submissions.
- Image safety is checked on eligible images during submission; the patrol currently screens text only and marks image safety as not configured for posts with images.
- Image geometry/header inspection is tracked separately and is required for an attached image to count as complete in the patrol.
- Medical accuracy, dedicated spam/abuse, dedicated privacy/PII, OCR, and semantic image-content inspection remain not configured.
- The existing automatic-publication path now uses the shared required-module gate for the checks currently considered mandatory. Optional modules that are not configured are visible as incomplete coverage and do not silently become "clear."

`shouldRescreenPost` now also checks the moderation-engine version, so previously screened rows are eligible for a new patrol after this engine version is deployed. The moderator UI does not yet expose the full per-module envelope; legacy safety/copyright flags continue to drive current queue behavior.

This shared envelope is a first platform-wide architecture increment, not a claim that all policy categories are implemented or live in production.

### 2.4 Other moderation categories

| Category | Audited status |
|---|---|
| General harmful-content/safety signals | Present through OpenAI Moderations; not a medical fact checker |
| Copyright/IP | Copyright-specific heuristics implemented in Solo source; production rollout not verified |
| Medical accuracy | Not implemented as an AI policy module |
| Spam | No dedicated content-spam policy module; submission throttling is not content classification |
| Harassment/inappropriate content | Some safety signals come from the general safety classifier; no separately evaluated MedHooks policy module |
| Privacy/PII | No dedicated text or image PII screening module |
| Image OCR/semantic copyright or PII inspection | Not implemented |

## 3. Source-versus-production boundary

The copyright implementation baseline was `43880cc81ce8ccfa2d698386466d179ce17075fa`; the shared result-envelope integration now continues through [commit `5a5835b`](https://github.com/liorab001/MedHooks/commit/5a5835bf4e8d0eb7b921526e064a19345fa3f97e). The latest verification run for the latter was pending at the time of this documentation edit.

GitHub Actions reported successful **Tests**, **MedHooks health checks**, and **Isolated MedHooks restore drill** workflows for that commit.

The live Supabase project was independently inspected read-only:

- Live `submit-mnemonic` is ACTIVE v13. Its deployed source does not import the new shared copyright helper and differs from the Solo source.
- Live `mnemonic-patrol` is ACTIVE v12. Its deployed source does not import the shared copyright helper and differs from the Solo source.
- Live migration history ends at `20270101001314_add_audited_manual_contributor_strikes`. Repository migration `20270101001500_copyright_moderation_and_screening_triage.sql` is not applied in production.
- In the 33 existing mnemonic rows inspected, no row had the new `copyright_screening` metadata object.

Therefore, the latest copyright implementation is **present in Solo source and CI-tested, but not verified live in production**. Do not describe the copyright screening pipeline or related database/UI additions as operational for live users until an explicitly authorized deployment and post-deployment verification are complete.

No production function, migration, post, report, or contributor record was changed during this audit.

## 4. Target architecture

### 4.1 Shared pipeline, independent policy modules

A first shared result-envelope utility now exists in Solo at `supabase/functions/_shared/moderation-engine.mjs` and is integrated into both `submit-mnemonic` and `mnemonic-patrol`. It provides a fixed policy-module registry, independent state/version/signal records, aggregate status, required-module gating, and an explicit authority note. This is a useful foundation, **not yet the complete orchestration system**: scheduling, retry-safe signal persistence, durable per-module history, moderator UI rendering, and some image/policy modules remain separate work. Extend the contract without silently changing existing publication or audit semantics.

Proposed conceptual result envelope:

```json
{
  "engine_version": "moderation-engine-v1",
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

## 6. Reliability issues identified in the current Solo source

These should be fixed and regression-tested before describing the patrol as a dependable long-term coverage system:

1. **500-row selection ceiling:** `mnemonic-patrol` reads at most 500 published posts. A larger library can leave rows beyond that window unvisited. Add keyset pagination/checkpoints rather than relying on a fixed first page.
2. **Unreadable image state:** fixed in Solo source: patrol now treats both `unavailable` and `unreadable_headers` as incomplete and records the image-geometry module as incomplete. Tests 863 passed 161/161 and health checks #506 passed for commit `5a5835bf4e8d0eb7b921526e064a19345fa3f97e`.
3. **Fingerprint quality:** current FNV-based fingerprint is non-cryptographic and uses the storage path instead of image bytes/content. Use SHA-256 over canonical text/tags and stable media digest/version; do not log private Storage paths.
4. **Audit retry semantics:** patrol updates screening metadata before writing a newly required audit signal. If the metadata update succeeds but the audit insert fails, a later run may consider the post up to date and fail to recreate the missing alert. Make signal persistence idempotent and retry-safe, or commit metadata plus signal atomically.
5. **Module state:** one shared top-level status currently mixes the safety and copyright work. Introduce independent module statuses so a successful safety result cannot imply a successful copyright/image/PII result.
6. **Current image inspection claims:** do not label geometry/header inspection as OCR or semantic visual inspection.

## 7. Cost and privacy

- Keep the project at zero additional cost unless the owner explicitly approves spending.
- The current Moderations endpoint is the only AI classifier verified in this source audit; do not assume a general-purpose medical reasoning API is free.
- Prefer deterministic checks when reliable, cache unchanged results, batch patrol work, and expose counts/failure rates without collecting extra user data.
- Keep all API secrets server-side.
- Preserve DEC-022 identity-detached recovery, temporary report-contact rules, and the privacy architecture. Screening must not introduce author/account linkage into anonymous recovery, raw IP retention, browsing tracking, or unnecessary personal-data stores.
- Avoid retaining raw sensitive PII in screening evidence. Store only what a human reviewer needs.

## 8. Implementation sequence

1. **Reconcile the deployment boundary:** after explicit owner authorization, apply the exact pending forward migration and deploy the exact Solo source for `submit-mnemonic` and `mnemonic-patrol`, including the shared helper; compare deployed source to Git afterward. Run controlled tests with disposable fixtures only. Until then, production remains on the older implementation.
2. **Harden the current pipeline:** fix pagination, image failure states, cryptographic media-aware fingerprints, and idempotent audit retries. Add regression tests.
3. **Introduce the shared engine contract:** unify module registry, versioning, per-module state, shared signals, dedupe, retry, and private storage without breaking the existing contributor flow or moderator UI.
4. **Integrate current modules:** safety and copyright first; preserve backwards-compatible UI/data fields during transition.
5. **Add specialist modules incrementally:** spam/abuse and text privacy checks can be evaluated separately. Image OCR/PII requires a verified implementation. Medical accuracy remains gated on a reliable evaluation method, review, and approved cost.
6. **Measure quality:** create positive, negative, and ambiguous synthetic sets for each category and sample unflagged production content only through a privacy-preserving process.
7. **Expand moderator UX:** show grouped category-specific signals and evidence, but only human decisions can change visibility or contributor status.

## 9. Verified boundaries and outstanding acceptance

- Copyright baseline commit `43880cc81ce8ccfa2d698386466d179ce17075fa`: Tests, health, and isolated restore workflows succeeded.
- Shared result-envelope integration commit `5a5835bf4e8d0eb7b921526e064a19345fa3f97e`: a prior commit in this sequence passed the Tests and health workflows; the latest fallback-shape follow-up passed Tests (161/161) and health checks.
- The new copyright migration is not applied to production.
- Live Edge Functions do not match the newer Solo screening source.
- No Pages deployment for the copyright commit was confirmed in the workflow results inspected.
- No authenticated live browser acceptance of the copyright moderator interface was performed.
- No OCR/semantic image, PII, spam, or medical-accuracy detector is operational. Medical accuracy has a detailed design contract and a non-blocking signal path in the shared engine, but no model/provider is activated.
- The initial copyright rollout is verified in production as documented above. A subsequent shared-engine v1.1 code update still requires green CI and redeployment.

This architecture is an implementation contract and task map. It is not a claim of legal compliance, medical verification, or completed production rollout.
