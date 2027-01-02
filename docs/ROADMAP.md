# Roadmap and long-term missions

This roadmap describes the intended evolution of MedHooks. It is not permission to implement every idea immediately. Break each mission into small tasks in `TASKS.md`, record decisions in `DECISIONS.md`, and update mission status only when its acceptance criteria are met.

## Product north star

Build **one global, student-led medical mnemonic platform** with a stable shared core. International users and student organizations should be able to contribute and discover content without splitting the product into separate country- or organization-specific forks.

The intended architecture is a global core plus optional, permission-gated organization capabilities and localized content/curriculum packs. We are **not** currently aiming to partner with a specific university; if an external integration happens, it would most likely be adapting a **student organization's existing website/user base** to MedHooks. Do not add organization-specific complexity to the current beta until the data model, privacy boundaries, and migration strategy are designed and reviewed.

## Missions

### M-01 — Reliable global core
**Status:** In progress

Keep browsing, search, contribution, profiles, voting, reporting, moderation, and content licensing reliable across regions. Maintain a clear canonical content model, stable tags, safe public projections, and accessible UX.

**Milestones**
- M-01.1: complete operational backup restore drill. **Done:** encrypted backup #2 [run `53125659310`](https://github.com/liorab001/MedHooks/actions/runs/53125659310) was restored in isolated drill #42 [run `53125978203`](https://github.com/liorab001/MedHooks/actions/runs/53125978203), passing 9/9 checks including exact migration history and both real private Storage images. Supabase Auth users/OAuth identities remain outside the logical backup.
- M-01.2: authenticated end-to-end smoke tests for the critical member journeys. **Owner-reported done:** five core flows succeeded on `medhooks.app`; detailed traces were not exported.
- M-01.3: improve accessibility, reliability, and observable error handling.
- M-01.4: define versioning/edit/re-screening for published content.
- M-01.5: seed a useful curated demo library for first-time visitors. **Done:** 7 new reference-linked cards added; the live library now contains 23 published demo samples.
- M-01.6: finish public read-only guest browsing and account-gate personal/member actions (bookmarks, official share, Anki export, votes, contribution and editing). Public sanitized reads already work; UI/interaction authorization and per-account persistence are still pending.
- M-01.7: record explicit contribution licence acceptance server-side and handle legacy rights only through individual, truthful reconfirmation; never backfill historical consent.

### M-02 — Internationalization and localized learning contexts
**Status:** Planned

Make the application genuinely usable across countries and languages without creating forks.

**Milestones**
- M-02.1: document locale model, language fallback, and translation ownership.
- M-02.2: separate interface localization from mnemonic language/content.
- M-02.3: design country/curriculum/specialty taxonomy overlays without breaking canonical global tags.
- M-02.4: support localized content packs and curriculum mappings, including Hebrew as one possible locale/content pack.
- M-02.5: test mixed-language search, sorting, typography, and right-to-left layouts.

### M-03 — Organizations, affiliation, and optional sharing
**Status:** Design documented; awaiting owner review; implementation not started

Allow student organizations (and, only if needed later, broader institutions) to integrate with the same platform while preserving global sharing. Currently we are **not** targeting a specific university; the primary practical scenario is optionally adapting a student organization website that already has its own user accounts.

**Milestones**
- M-03.1: write a tenancy and sharing model (global, organization-only, and optionally shared collections). **Design note complete:** `docs/org-architecture-design.md`; awaiting owner review.
- M-03.2: define membership, verified affiliation, organization roles, and moderator delegation.
- M-03.3: compare institutional SSO/OIDC approaches and account-linking behavior.
- M-03.4: design RLS policies and API authorization for organization boundaries.
- M-03.5: design organization-specific curricula, tags, and feature gates as add-ons/modules.
- M-03.6: migration and data-portability plan for institutions joining/leaving.

### M-04 — Trust, safety, and community governance
**Status:** In progress

**Current P0 invite-only release checkpoint (2027-01-02):** **Engineering checkpoint complete; owner-led manual browser E2E is next.** Production `submit-mnemonic` v19 and `mnemonic-patrol` v22 are ACTIVE with JWT verification; protected rollout #53229452454 passed. Production schema is 33/33. Disposable member/moderator browser E2E #53218912986 passed actual image file-picker upload, private Storage, pending-only state, signed moderator preview, audited approval, signal outcomes/stale rejection, Hide→Remove and report separation. Isolated image runtime #53228248563 and production synthetic smoke #53231003573 passed; cleanup-only #53231172478 and final SQL audit found zero synthetic accounts/posts/reports/known Storage objects. Tesseract OCR + QR/barcode/perceptual hints are local and advisory; face inference is deliberately `not_configured`, not clearance. No external image vision; all image-bearing posts remain private/pending until human approval. Tomorrow's owner test: Google/social sign-in, submit text + image, verify private/pending and no public read, moderator preview and reasoned approval, public access after approval, and report/post/signal separation. Do not reopen detector research before this E2E; face/UPC-E/semantic vision and detector orchestration are post-launch.

Keep the platform safe, transparent, and accountable without pretending automated screening can judge medical accuracy or replace humans.

**Milestones**
- M-04.1: publish community moderation rules and an appeal route. **Policy published; manual contributor strikes are implemented and audited** under DEC-027. Strikes have no automatic threshold; warnings and any posting restriction remain separate human decisions. Live authenticated browser acceptance remains.
- M-04.2: reliable notices with delivery status and retry tracking. **Deployed and provider-verified:** private outbox, JWT-protected worker, Resend idempotency/retries, Free-plan 80 reserved sends/rolling-day cap, serialized claims and gated 5-minute scheduler are active. Worker v4 accepted all three existing report-resolution notices; this proves provider acceptance, not inbox placement. Observe a future scheduled delivery to confirm ongoing cadence.
- M-04.3: add anonymous-report CAPTCHA/Turnstile. **Done:** submit-report v17 is ACTIVE; the owner completed a real browser challenge and a report was saved with status pending. The endpoint also accepts separate contributor-removal and privacy/identity review reasons.
- M-04.4: published-post revision history and re-screening.
- M-04.5: self-service account export/deletion and retention controls. Account deletion is implemented and deployed (`delete-account` v17), including the explicit delete-versus-anonymous-retention choice and identity-detached recovery. A destructive end-to-end acceptance test still needs a disposable non-admin Google account; do not test against the owner's account. `AUTH-EXPORT-001` remains open.
- M-04.6: provide a separate human-reviewed route for contributor post-removal and privacy/identity requests; do not auto-hide on report submission.

### M-05 — Operational maturity and maintainability
**Status:** In progress

Make development reproducible and resilient as additional agents and contributors work in the repository.

**Milestones**
- M-05.1: keep GitHub Actions, Supabase migrations, and deployed Edge Function source aligned.
- M-05.2: verify encrypted backup restoration in an isolated environment. **Done:** encrypted backup #2 [run `53125659310`](https://github.com/liorab001/MedHooks/actions/runs/53125659310) and isolated restore drill #42 [run `53125978203`](https://github.com/liorab001/MedHooks/actions/runs/53125978203) passed 9/9, restoring the exact 31-version migration baseline, 27 published projections, RLS/grants and both actual private Storage images. Auth users/OAuth identities are not included.
- M-05.3: keep operational docs accurate and secrets out of Git.
- M-05.4: persistent task, decision, work-log, and inter-agent handoff discipline.
- M-05.5: implement monitoring, incident response, and service-status communication. **Monitoring implemented:** no-cost workflow runs on pushes and every 30 minutes; production run [`53012898005`](https://github.com/liorab001/MedHooks/actions/runs/53012898005) passed 4/4 checks. Account-level failure email notification settings remain owner action.

## Roadmap rules

- Every milestone should have one or more task IDs in `TASKS.md`.
- Do discovery/design before introducing database tables or production tenancy policies.
- Shared core behavior must remain coherent when no organization is selected.
- Organization membership is not inferred solely from an email domain; use a documented verification/SSO claim or owner-approved process.
- Global/community sharing and institution-only sharing must have explicit visibility semantics.
- Every new privacy boundary must be enforced by PostgreSQL RLS and server-side authorization, not only hidden in the UI.
- Record decisions and trade-offs in `DECISIONS.md`.


### M-04 additional track — Copyright governance
**Status:** Core governance, moderator triage, rights-holder intake and advisory screening are implemented/deployed; external Czech/EU counsel review remains. See `docs/copyright-governance-plan.md` and DEC-025.
- COPYRIGHT-GOV-001: establish the low-friction governance plan.
- COPYRIGHT-MOD-001: moderator triage, audit, contributor notice and reconsideration.
- COPYRIGHT-INTAKE-001: rights-holder notice intake and human escalation.
- COPYRIGHT-SCREEN-001: audit and improve conservative AI/image/text screening.
- COPYRIGHT-LEGAL-001: Czech/EU counsel review and jurisdictional process decision.

Preserve one contributor licence confirmation and keep routine uploads frictionless. Do not add paid detection services, automatic AI sanctions, or formal legal workflows without the approvals and review described in the canonical plan.


### M-04 additional track — AI moderation coverage
**Status:** Shared moderation engine v1.2.0 and deterministic screening v1.1.0 are deployed; v1.2 production coverage is verified across all 27 published posts. Semantic image copyright vision remains incomplete for one image because the OpenAI API project has exhausted its credits. Medical-accuracy triage is designed but not activated.

- Production migration `20270101005138` is applied. Active functions: `submit-mnemonic` v18, `mnemonic-patrol` v21, `submit-report` v26, and notification worker v4; JWT verification remains enabled.
- The shared engine records independent safety, image-safety, copyright, medical-accuracy, spam/abuse, privacy/PII, image-geometry and image-content module states; missing modules remain `not_configured`, never implicitly clear. All 27 posts carry engine v1.2.0 metadata and `computed-screening-v1.1.0`; deterministic PII and spam checks are complete 27/27. The latest patrol checked/updated 27, sampled five for QA, and all 27 remain published with zero safety/copyright/similarity flags.
- Patrol pagination, unreadable-image retry state, SHA-256 content/media fingerprints and idempotent audit retries are deployed.
- The moderator menu now uses a viewport-level body portal to avoid card clipping and flips above/below based on available space. Pages deployment #772 succeeded; authenticated visual owner acceptance remains.
- Medical accuracy is not provided by OpenAI Moderations. `docs/medical-accuracy-triage.md` and DEC-029 specify a separate, evidence-grounded advisory module for material errors, dangerous misconceptions or materially misleading omissions only. It must not block publication or change visibility. No model/provider or approved source corpus is selected, and the module remains `not_configured`.
- Deterministic spam/abuse and text PII screening are active; clinical-labelled MRN/patient ID, DOB and patient-name checks retain only generic/redacted evidence. OCR/text extraction, OCR-derived image PII and dedicated patrol image-safety remain unconfigured. Semantic copyright image vision is integrated but quota-blocked (one result `incomplete`, not clear); patrol v21 suppresses automatic retries for the unchanged image. Medical accuracy remains `not_configured` pending an approved source corpus, reviewed evaluation, and cost/privacy decision.
- Tasks: MODERATION-SCREEN-RELIABILITY-001 (complete), MODERATION-PLATFORM-001 (v1.1 deployed; policy expansion continues), MODERATION-PROD-RECONCILE-001 (complete), MEDICAL-TRIAGE-001, SPAM-ABUSE-SCREEN-001, PRIVACY-PII-SCREEN-001, IMAGE-CONTENT-SCREEN-001.


### January 1, 2027 — operational status correction
- M-04 deterministic moderation v1.2 coverage is complete across all 27 published posts. Clinical-labelled PII detection is now v1.1.0 (MRN/patient ID, DOB, patient name; generic redacted evidence). Spam rules remain deterministic and zero-cost.
- Semantic copyright vision is integrated but blocked by OpenAI API quota exhaustion (429 `credit_balance_exhausted` / `insufficient_quota`). It is intentionally left incomplete; patrol v21 suppresses repeated automatic calls until explicit retry after credits restored. No paid calls are made automatically.
- M-05.2 encrypted backup + restore verification is now proven with a new artifact containing 2/2 actual private Storage images, exact migration history, HMAC and full isolated restore (run #42, 9/9).
- Migration history is aligned exactly: 31 production applied versions match 31 immutable migration files. No migrations were re-run in production.
- Remaining work is OCR/image-derived PII, patrol image safety, medical-accuracy triage, legal review, and owner browser acceptance of moderator/account flows.


### January 1, 2027 — clinical PII v1.1 production rollout
- The daily patrol was run once after deployment of computed-screening v1.1.0: all 27 published posts updated; all 27 have PII/spam screening complete. Five posts were selected for QA; no safety/copyright/similarity flags; all posts remain published.
- No Responses image-vision call was made during this refresh. The one image with exhausted provider quota remained incomplete, and patrol v21 prevented repeated automatic calls.
- Temporary push trigger was removed; routine daily schedule and manual dispatch are restored.

### January 1, 2027 — zero-cost vision provider assessment
- Cloudflare Workers AI identified as a conditional provider candidate for copyright image triage. Workers Free has a recurring 10,000-neuron daily allocation and fails closed at the limit. Candidate: Llama 3.2 11B Vision. No provider is connected or enabled.
- The Cloudflare DPA contains EU SCCs, but inference is not EU-region-only: Workers AI is incompatible with Regional Services and uses GPU subprocessors in the US and England. Before live EEA personal data processing, complete controller transfer/legal-basis review, privacy notice update, and image-derived PII preflight. Existing MedHooks policy prohibits patient-identifiable content.
- First milestone is a synthetic/public-domain image POC only, with no paid plan, payment method, live user content, or production integration. Tasks: `CLOUDFLARE-WORKERS-AI-COMPLIANCE-001` and `CLOUDFLARE-WORKERS-AI-POC-001`.


### January 1, 2027 — computed image review increment
- Added local, bounded PNG/JPEG embedded-rights-metadata screening to the Solo submission and patrol source. Redacted markers are grouped with copyright signals; raw metadata is not persisted. CI passed 186/186 on the prior implementation commit, health checks passed, and Pages deployed. Further JPEG/EXIF and large-PNG boundary tests are added; the latest test run is pending.
- The source change is not yet live in Supabase: submit-mnemonic v18 and mnemonic-patrol v21 remain unchanged because the MCP deployment packaging could not resolve repository-root shared imports. Production deployment remains a tracked next step via the repository-aware Supabase CLI workflow.
- This does not implement OCR, image-derived PII, dedicated image safety, or semantic vision. Cloudflare remains synthetic/public-domain POC only; no live image transmission or paid service is approved.


- **Exact image reuse:** Solo copyright triage v1.2.0 now compares image SHA-256 values across contributors and emits a medium-priority duplicate-image review clue. Same-author reuse is ignored; the clue is explicitly not an infringement determination. Production deployment remains pending.


- **Verification update:** Solo commit f0013fddb8658873bdd7f773169ee1b971341561 passed Tests 188/188 and health checks; Pages deployment was still in progress at this update. Supabase production Edge Functions remain unchanged pending a repository-aware deployment route.

# Roadmap and long-term missions

This roadmap describes the intended evolution of MedHooks. It is not permission to implement every idea immediately. Break each mission into small tasks in `TASKS.md`, record decisions in `DECISIONS.md`, and update mission status only when its acceptance criteria are met.

## Product north star

Build **one global, student-led medical mnemonic platform** with a stable shared core. International users and student organizations should be able to contribute and discover content without splitting the product into separate country- or organization-specific forks.

The intended architecture is a global core plus optional, permission-gated organization capabilities and localized content/curriculum packs. We are **not** currently aiming to partner with a specific university; if an external integration happens, it would most likely be adapting a **student organization's existing website/user base** to MedHooks. Do not add organization-specific complexity to the current beta until the data model, privacy boundaries, and migration strategy are designed and reviewed.

## Missions

### M-01 — Reliable global core
**Status:** In progress

Keep browsing, search, contribution, profiles, voting, reporting, moderation, and content licensing reliable across regions. Maintain a clear canonical content model, stable tags, safe public projections, and accessible UX.

**Milestones**
- M-01.1: complete operational backup restore drill. **Done:** encrypted backup #2 [run `53125659310`](https://github.com/liorab001/MedHooks/actions/runs/53125659310) was restored in isolated drill #42 [run `53125978203`](https://github.com/liorab001/MedHooks/actions/runs/53125978203), passing 9/9 checks including exact migration history and both real private Storage images. Supabase Auth users/OAuth identities remain outside the logical backup.
- M-01.2: authenticated end-to-end smoke tests for the critical member journeys. **Owner-reported done:** five core flows succeeded on `medhooks.app`; detailed traces were not exported.
- M-01.3: improve accessibility, reliability, and observable error handling.
- M-01.4: define versioning/edit/re-screening for published content.
- M-01.5: seed a useful curated demo library for first-time visitors. **Done:** 7 new reference-linked cards added; the live library now contains 23 published demo samples.
- M-01.6: finish public read-only guest browsing and account-gate personal/member actions (bookmarks, official share, Anki export, votes, contribution and editing). Public sanitized reads already work; UI/interaction authorization and per-account persistence are still pending.
- M-01.7: record explicit contribution licence acceptance server-side and handle legacy rights only through individual, truthful reconfirmation; never backfill historical consent.

### M-02 — Internationalization and localized learning contexts
**Status:** Planned

Make the application genuinely usable across countries and languages without creating forks.

**Milestones**
- M-02.1: document locale model, language fallback, and translation ownership.
- M-02.2: separate interface localization from mnemonic language/content.
- M-02.3: design country/curriculum/specialty taxonomy overlays without breaking canonical global tags.
- M-02.4: support localized content packs and curriculum mappings, including Hebrew as one possible locale/content pack.
- M-02.5: test mixed-language search, sorting, typography, and right-to-left layouts.

### M-03 — Organizations, affiliation, and optional sharing
**Status:** Design documented; awaiting owner review; implementation not started

Allow student organizations (and, only if needed later, broader institutions) to integrate with the same platform while preserving global sharing. Currently we are **not** targeting a specific university; the primary practical scenario is optionally adapting a student organization website that already has its own user accounts.

**Milestones**
- M-03.1: write a tenancy and sharing model (global, organization-only, and optionally shared collections). **Design note complete:** `docs/org-architecture-design.md`; awaiting owner review.
- M-03.2: define membership, verified affiliation, organization roles, and moderator delegation.
- M-03.3: compare institutional SSO/OIDC approaches and account-linking behavior.
- M-03.4: design RLS policies and API authorization for organization boundaries.
- M-03.5: design organization-specific curricula, tags, and feature gates as add-ons/modules.
- M-03.6: migration and data-portability plan for institutions joining/leaving.

### M-04 — Trust, safety, and community governance
**Status:** In progress

Keep the platform safe, transparent, and accountable without pretending automated screening can judge medical accuracy or replace humans.

**Milestones**
- M-04.1: publish community moderation rules and an appeal route. **Policy published; manual contributor strikes are implemented and audited** under DEC-027. Strikes have no automatic threshold; warnings and any posting restriction remain separate human decisions. Live authenticated browser acceptance remains.
- M-04.2: reliable notices with delivery status and retry tracking. **Deployed and provider-verified:** private outbox, JWT-protected worker, Resend idempotency/retries, Free-plan 80 reserved sends/rolling-day cap, serialized claims and gated 5-minute scheduler are active. Worker v4 accepted all three existing report-resolution notices; this proves provider acceptance, not inbox placement. Observe a future scheduled delivery to confirm ongoing cadence.
- M-04.3: add anonymous-report CAPTCHA/Turnstile. **Done:** submit-report v17 is ACTIVE; the owner completed a real browser challenge and a report was saved with status pending. The endpoint also accepts separate contributor-removal and privacy/identity review reasons.
- M-04.4: published-post revision history and re-screening.
- M-04.5: self-service account export/deletion and retention controls. Account deletion is implemented and deployed (`delete-account` v17), including the explicit delete-versus-anonymous-retention choice and identity-detached recovery. A destructive end-to-end acceptance test still needs a disposable non-admin Google account; do not test against the owner's account. `AUTH-EXPORT-001` remains open.
- M-04.6: provide a separate human-reviewed route for contributor post-removal and privacy/identity requests; do not auto-hide on report submission.

### M-05 — Operational maturity and maintainability
**Status:** In progress

Make development reproducible and resilient as additional agents and contributors work in the repository.

**Milestones**
- M-05.1: keep GitHub Actions, Supabase migrations, and deployed Edge Function source aligned.
- M-05.2: verify encrypted backup restoration in an isolated environment. **Done:** encrypted backup #2 [run `53125659310`](https://github.com/liorab001/MedHooks/actions/runs/53125659310) and isolated restore drill #42 [run `53125978203`](https://github.com/liorab001/MedHooks/actions/runs/53125978203) passed 9/9, restoring the exact 31-version migration baseline, 27 published projections, RLS/grants and both actual private Storage images. Auth users/OAuth identities are not included.
- M-05.3: keep operational docs accurate and secrets out of Git.
- M-05.4: persistent task, decision, work-log, and inter-agent handoff discipline.
- M-05.5: implement monitoring, incident response, and service-status communication. **Monitoring implemented:** no-cost workflow runs on pushes and every 30 minutes; production run [`53012898005`](https://github.com/liorab001/MedHooks/actions/runs/53012898005) passed 4/4 checks. Account-level failure email notification settings remain owner action.

## Roadmap rules

- Every milestone should have one or more task IDs in `TASKS.md`.
- Do discovery/design before introducing database tables or production tenancy policies.
- Shared core behavior must remain coherent when no organization is selected.
- Organization membership is not inferred solely from an email domain; use a documented verification/SSO claim or owner-approved process.
- Global/community sharing and institution-only sharing must have explicit visibility semantics.
- Every new privacy boundary must be enforced by PostgreSQL RLS and server-side authorization, not only hidden in the UI.
- Record decisions and trade-offs in `DECISIONS.md`.


### M-04 additional track — Copyright governance
**Status:** Core governance, moderator triage, rights-holder intake and advisory screening are implemented/deployed; external Czech/EU counsel review remains. See `docs/copyright-governance-plan.md` and DEC-025.
- COPYRIGHT-GOV-001: establish the low-friction governance plan.
- COPYRIGHT-MOD-001: moderator triage, audit, contributor notice and reconsideration.
- COPYRIGHT-INTAKE-001: rights-holder notice intake and human escalation.
- COPYRIGHT-SCREEN-001: audit and improve conservative AI/image/text screening.
- COPYRIGHT-LEGAL-001: Czech/EU counsel review and jurisdictional process decision.

Preserve one contributor licence confirmation and keep routine uploads frictionless. Do not add paid detection services, automatic AI sanctions, or formal legal workflows without the approvals and review described in the canonical plan.


### M-04 additional track — AI moderation coverage
**Status:** Shared moderation engine v1.2.0 and deterministic screening v1.1.0 are deployed; v1.2 production coverage is verified across all 27 published posts. Semantic image copyright vision remains incomplete for one image because the OpenAI API project has exhausted its credits. Medical-accuracy triage is designed but not activated.

- Production migration `20270101005138` is applied. Active functions: `submit-mnemonic` v18, `mnemonic-patrol` v21, `submit-report` v26, and notification worker v4; JWT verification remains enabled.
- The shared engine records independent safety, image-safety, copyright, medical-accuracy, spam/abuse, privacy/PII, image-geometry and image-content module states; missing modules remain `not_configured`, never implicitly clear. All 27 posts carry engine v1.2.0 metadata and `computed-screening-v1.1.0`; deterministic PII and spam checks are complete 27/27. The latest patrol checked/updated 27, sampled five for QA, and all 27 remain published with zero safety/copyright/similarity flags.
- Patrol pagination, unreadable-image retry state, SHA-256 content/media fingerprints and idempotent audit retries are deployed.
- The moderator menu now uses a viewport-level body portal to avoid card clipping and flips above/below based on available space. Pages deployment #772 succeeded; authenticated visual owner acceptance remains.
- Medical accuracy is not provided by OpenAI Moderations. `docs/medical-accuracy-triage.md` and DEC-029 specify a separate, evidence-grounded advisory module for material errors, dangerous misconceptions or materially misleading omissions only. It must not block publication or change visibility. No model/provider or approved source corpus is selected, and the module remains `not_configured`.
- Deterministic spam/abuse and text PII screening are active; clinical-labelled MRN/patient ID, DOB and patient-name checks retain only generic/redacted evidence. OCR/text extraction, OCR-derived image PII and dedicated patrol image-safety remain unconfigured. Semantic copyright image vision is integrated but quota-blocked (one result `incomplete`, not clear); patrol v21 suppresses automatic retries for the unchanged image. Medical accuracy remains `not_configured` pending an approved source corpus, reviewed evaluation, and cost/privacy decision.
- Tasks: MODERATION-SCREEN-RELIABILITY-001 (complete), MODERATION-PLATFORM-001 (v1.1 deployed; policy expansion continues), MODERATION-PROD-RECONCILE-001 (complete), MEDICAL-TRIAGE-001, SPAM-ABUSE-SCREEN-001, PRIVACY-PII-SCREEN-001, IMAGE-CONTENT-SCREEN-001.


### January 1, 2027 — operational status correction
- M-04 deterministic moderation v1.2 coverage is complete across all 27 published posts. Clinical-labelled PII detection is now v1.1.0 (MRN/patient ID, DOB, patient name; generic redacted evidence). Spam rules remain deterministic and zero-cost.
- Semantic copyright vision is integrated but blocked by OpenAI API quota exhaustion (429 `credit_balance_exhausted` / `insufficient_quota`). It is intentionally left incomplete; patrol v21 suppresses repeated automatic calls until explicit retry after credits restored. No paid calls are made automatically.
- M-05.2 encrypted backup + restore verification is now proven with a new artifact containing 2/2 actual private Storage images, exact migration history, HMAC and full isolated restore (run #42, 9/9).
- Migration history is aligned exactly: 31 production applied versions match 31 immutable migration files. No migrations were re-run in production.
- Remaining work is OCR/image-derived PII, patrol image safety, medical-accuracy triage, legal review, and owner browser acceptance of moderator/account flows.


### January 1, 2027 — clinical PII v1.1 production rollout
- The daily patrol was run once after deployment of computed-screening v1.1.0: all 27 published posts updated; all 27 have PII/spam screening complete. Five posts were selected for QA; no safety/copyright/similarity flags; all posts remain published.
- No Responses image-vision call was made during this refresh. The one image with exhausted provider quota remained incomplete, and patrol v21 prevented repeated automatic calls.
- Temporary push trigger was removed; routine daily schedule and manual dispatch are restored.

### January 1, 2027 — zero-cost vision provider assessment
- Cloudflare Workers AI identified as a conditional provider candidate for copyright image triage. Workers Free has a recurring 10,000-neuron daily allocation and fails closed at the limit. Candidate: Llama 3.2 11B Vision. No provider is connected or enabled.
- The Cloudflare DPA contains EU SCCs, but inference is not EU-region-only: Workers AI is incompatible with Regional Services and uses GPU subprocessors in the US and England. Before live EEA personal data processing, complete controller transfer/legal-basis review, privacy notice update, and image-derived PII preflight. Existing MedHooks policy prohibits patient-identifiable content.
- First milestone is a synthetic/public-domain image POC only, with no paid plan, payment method, live user content, or production integration. Tasks: `CLOUDFLARE-WORKERS-AI-COMPLIANCE-001` and `CLOUDFLARE-WORKERS-AI-POC-001`.


### January 1, 2027 — computed image review increment
- Added local, bounded PNG/JPEG embedded-rights-metadata screening to the Solo submission and patrol source. Redacted markers are grouped with copyright signals; raw metadata is not persisted. CI passed 186/186 on the prior implementation commit, health checks passed, and Pages deployed. Further JPEG/EXIF and large-PNG boundary tests are added; the latest test run is pending.
- The source change is not yet live in Supabase: submit-mnemonic v18 and mnemonic-patrol v21 remain unchanged because the MCP deployment packaging could not resolve repository-root shared imports. Production deployment remains a tracked next step via the repository-aware Supabase CLI workflow.
- This does not implement OCR, image-derived PII, dedicated image safety, or semantic vision. Cloudflare remains synthetic/public-domain POC only; no live image transmission or paid service is approved.


- **Exact image reuse:** Solo copyright triage v1.2.0 now compares image SHA-256 values across contributors and emits a medium-priority duplicate-image review clue. Same-author reuse is ignored; the clue is explicitly not an infringement determination. Production deployment remains pending.


- **Verification update:** Solo commit f0013fddb8658873bdd7f773169ee1b971341561 passed Tests 188/188 and health checks; Pages deployment was still in progress at this update. Supabase production Edge Functions remain unchanged pending a repository-aware deployment route.

### M-04 — Proactive, human-governed moderation and image inspection

**Next implementation order:** complete the manual production deployment path for the already-tested deterministic image metadata/exact-byte signals; then implement bounded local OCR and image-derived PII exclusion; then page/layout and transformed-copy features; then improve the moderator evidence panel; finally evaluate semantic vision on rights-cleared synthetic/public-domain benchmarks. This order is intentional: privacy preflight and explainable local evidence precede any live external image model.

No semantic image provider may receive live user uploads until image-derived PII exclusion is reliable and the provider's contractual rights, EEA transfer/privacy and data-handling conditions are approved. No paid fallback, automatic sanction, or AI visibility action.


### M-04 progress — local OCR and moderator evidence (2027-01-01)

**Completed in source:** manual guarded deploy workflow; local Xberg WASM OCR runtime; redacted OCR-text PII classifier; OCR rights markers; OCR page-like layout heuristic; privacy guard preventing external image transmission; secure moderator image preview and redacted evidence panel; exact-byte duplicate links; third-party notices.

**Still outstanding:** verify the OCR runtime in the hosted Supabase Edge Runtime; implement reliable non-text PII detection (including faces/visual identifiers); improve pixel-level textbook/illustration layout recognition; implement crop/resize/re-encode perceptual matching; evaluate semantic vision only on synthetic/public-domain benchmark data after legal/privacy/EEA and explicit owner approval.

**Important behavior:** image-bearing submissions are held for human review because the non-text PII and image-safety gates remain incomplete. No image is sent to OpenAI or another external vision provider.


**Perceptual duplicate research caution (2027-01-01):** an isolated pHash/dHash prototype was tested but failed synthetic validation (unstable crop/resize distances and a same-layout/different-text hard negative). It is not integrated. Exact-byte SHA-256 is the only implemented duplicate match. A better algorithm and benchmark are required before use.

 
### M-04 runtime acceptance update — January 1, 2027

The strict synthetic Supabase Edge Runtime proof is now **passed**, superseding the previous pending status: Xberg OCR plus ImageScript/jsQR image checks completed in the official v1.85.0 container with a 1.5-second soft / 2-second hard CPU limit (GitHub Actions run 53149672888, attempt 2). It is a synthetic small-image runtime proof only, not a production deployment or a guarantee for large page scans.

Next: (1) benchmark small/medium/maximum-size synthetic fixtures with CPU/memory and cold/warm timing; (2) add corrupt, malformed, animated and timeout fixtures; (3) implement face and general barcode/visual-identifier screening; (4) broaden the labelled page/illustration/transformed-copy benchmark; (5) improve moderator evidence and obtain owner acceptance. External image vision remains disabled until full image-derived PII, legal/contractual and EEA/privacy gates are approved.


### M-04 progress — synthetic image runtime stress benchmark (2027-01-01)

**Passed in CI:** isolated Supabase Edge Runtime v1.85.0 stress workflow now routes a dedicated synthetic benchmark endpoint correctly, separates OCR from visual processing, repeats OCR for cold/warm checks, and exercises visual size tiers up to 6 MP plus 1.56 MP OCR and 5.62 MP visual fixtures. Runtime proof [53150543672](https://github.com/liorab001/MedHooks/actions/runs/53150543672), Tests [53150543697](https://github.com/liorab001/MedHooks/actions/runs/53150543697), health [53150543634](https://github.com/liorab001/MedHooks/actions/runs/53150543634), and Pages [53150542444](https://github.com/liorab001/MedHooks/actions/runs/53150542444) passed.

**Measurement caveat:** the harness records wall-clock time and a post-run memory snapshot where supported; it does not directly measure CPU time or peak memory. The runtime enforces 1.5s soft / 2s hard CPU and 256MB memory limits. This remains a synthetic proof, not managed production-host acceptance.

**Next:** add corrupt/animated/oversized/timeout fixtures and assert incomplete/fail-closed behavior; evaluate face and general-barcode detectors offline; expand source-disjoint page/illustration/transformed-copy hard negatives; improve moderator evidence UX and obtain authenticated owner acceptance. Keep external vision disabled and production functions v18/v21 unchanged.


### M-04 runtime and failure-mode acceptance — January 1, 2027

**Passed in isolated Supabase Edge Runtime v1.85.0:** true cold/warm OCR worker checks; synthetic OCR/PII detection at 1.56 MP and 5.04 MP; visual fingerprint work up to 6 MP; a separate 5.62 MP visual fixture; corrupt PNG, unsupported GIF MIME/header and oversized-byte fail-closed checks. Runtime proof [53151067236](https://github.com/liorab001/MedHooks/actions/runs/53151067236), Tests [53151067251](https://github.com/liorab001/MedHooks/actions/runs/53151067251), health [53151067354](https://github.com/liorab001/MedHooks/actions/runs/53151067354), Pages [53151066615](https://github.com/liorab001/MedHooks/actions/runs/53151066615) passed.

**Caveats:** timings are wall time, not direct CPU measurements; memory snapshots are post-operation, not peak. No valid animated-GIF fixture or forced-timeout test yet. OCR no-match remains incomplete; positive synthetic PII detection is proven, but confidence and non-text PII coverage remain unavailable. Face/general-barcode detection remains unconfigured. Perceptual matching remains advisory/experimental and needs a broad labelled hard-negative corpus.

**Next:** complete valid animated/timeout/decoder-failure fixtures; prove local face and general-barcode detection under outbound-network denial; broaden textbook-page, commercial educational illustration, modified-copy and hard-negative evaluation; improve moderator evidence presentation and obtain authenticated owner acceptance. Only then consider semantic vision, still subject to the contractual, EEA/privacy, image-PII and explicit owner-approval gates. Production functions remain v18/v21 and external image processing remains disabled.


### M-04 failure-mode acceptance update — January 1, 2027

A forced CPU-overrun proof is now passing: an isolated synthetic worker deliberately exceeds 2 seconds of CPU, is terminated by Supabase Edge Runtime v1.85.0, and the parent adapter returns a redacted blocked result. The same runtime CI run passes corrupt PNG, unsupported GIF MIME/header and oversized-byte fail-closed assertions. The 1.56 MP and 5.04 MP synthetic OCR fixtures both detect and block synthetic PII; the 5.04 MP fixture completed in 979 ms in the latest run. Visual fingerprinting continues to pass through 6 MP.

This closes the worker-hard-timeout propagation test, not the OCR module's own internal deadline behavior. Valid animated GIF decode behavior, OCR-internal timeout injection, and peak RSS/true CPU measurement remain open. No external vision is enabled and no production deployment occurred. Next priority remains local face/general-barcode detection under outbound-network denial, followed by a broader labelled textbook/illustration/transformed-copy corpus and moderator evidence acceptance.


### January 1, 2027 — image-derived PII detector implementation increment

- **Partial source integration:** QR (jsQR) and general 1D/2D barcode (@zxing/library) feed the shared visual-PII result envelope. Positive matches block; barcode values are discarded. No face detector is active; face remains `not_configured`.
- **Critical limitation:** face no-match is `no_match_unverified`; the old frontal-only model is not validated for arbitrary image coverage. The overall image-PII gate therefore remains incomplete. No external vision is permitted.
- **Verification:** Node Tests, health checks and Pages build passed on the latest implementation head. Isolated Supabase Edge Runtime v1.85.0 proof is running (run 53153710645); no production deploy or live image processing.
- **Next:** pass the strict runtime proof under existing 1.5s soft / 2s hard CPU and 256MB memory ceilings; validate Code 128 positive/payload suppression and detector no-match behavior; measure face positives/false negatives with rights-cleared synthetic fixtures; improve coverage before considering a complete privacy gate.


### January 1, 2027 — image-derived PII checkpoint

- **Barcode:** local ZXing general 1D/2D barcode detector integrated alongside jsQR. Synthetic Code 128 positive and payload-suppression checks passed in the isolated Edge Runtime attempt. Clean isolated Edge Runtime v1.85.0 proof passed in GitHub Actions run 53155046761.
- **Face:** SeetaFace/cv5rust was rejected and removed after missing a rights-cleared frontal-face fixture and contributing to the combined smoke's CPU soft-limit failure. Face detection remains `not_configured`; therefore visual-PII preflight stays incomplete.
- **Next candidate:** MediaPipe BlazeFace sparse full-range using the TFJS runtime, with Apache-2.0 model assets fully bundled locally via IOHandler. No remote model fetch, telemetry or external image processing. Research only until positive/negative recall and Edge Runtime resource limits are demonstrated.
- **Do not proceed to semantic copyright vision** until face detection and all other image-derived PII coverage are validated, and contractual/privacy/owner gates are satisfied. No production deployment occurred.


### January 1, 2027 — offline BlazeFace POC next gate
- Barcode positive detection is implemented locally, with synthetic QR and Code 128 payload-suppression proof; multi-format recall remains pending.
- Face detection remains unconfigured. SeetaFace/cv5rust is rejected and removed. The next candidate is `@tensorflow-models/face-detection@1.0.3` using TFJS full-range sparse and a locally bundled GraphModel through IOHandler.
- Do not use remote model loading or MediaPipe Tasks Vision metrics. The correct TFJS GraphModel topology/weights are not yet bundled; model acquisition, provenance/checksum verification, offline runtime proof and independent face recall/false-positive evaluation remain open.
- No external image vision or production deployment until image-derived PII coverage and all privacy/contractual/EEA/owner gates are satisfied.


### January 1, 2027 — offline BlazeFace proof milestone
- The local BlazeFace TFJS POC is now implemented and passed isolated Edge Runtime v1.85.0 proof 53159528053: one rights-cleared portrait positive matched expected box/keypoints, blank negative remained `no_match_unverified`, and the no-network test recorded zero outbound attempts.
- The existing 1.5s soft / 2s hard CPU and 256MB memory limits were unchanged. Single-run wall time: 968ms total (105ms module import, 28ms model initialization, 752ms positive inference). Post-run heap ~38.1MB, external ~30.0MB; RSS unavailable.
- This is not broad face-PII validation. Continue with rights-cleared profile/rotated/small/distant/occluded positives, textbook/diagram contexts and diverse hard negatives. No-match stays unverified and the visual-PII gate remains incomplete. No production deployment or external image processing.


### January 1, 2027 — second rights-cleared face positive
- Added a second face-positive fixture: NASA Great Images database photograph of astronaut Eileen Collins, distributed by scikit-image as public domain. BlazeFace detected it in the warm worker.
- Isolated Edge Runtime v1.85.0 proof 53160153066 passed with two distinct positives, one expected-box/keypoint comparison, one blank negative (`no_match_unverified`) and zero outbound fetch attempts. Cold positive request total 873 ms wall time; warm second positive 671 ms.
- Continue broader recall and hard-negative evaluation; no-match remains unverified and no semantic vision/production deployment is authorized.


### January 1, 2027 — BlazeFace boundary correction
- Corrected the face detector's pixel guard to accept the exact 1024×1024 maximum produced by the production downscale path. Isolated Edge Runtime v1.85.0 proof 53162151636 passed with the expanded neutral-negative boundary fixture, two existing positives, no outbound requests and no geometry retention.
- This is an input-boundary fix, not broad detector acceptance. Continue the stratified face-positive and hard-negative evaluation; maintain no_match_unverified and the incomplete visual-PII gate. Barcode multi-format recall, OCR confidence/coverage and TFJS dependency minimization remain open. No production deployment or external image processing.


### January 1, 2027 — face robustness and barcode-format harness

- Added isolated CI probes for rotated, scaled/distant and centrally occluded derivatives of both existing rights-cleared face photographs. These test robustness modes but are correlated derivatives, not independent people; the genuine profile-photo candidate is still not acquired.
- Added an independent bwip-js PNG fixture generator and local detection tests for all 12 configured non-QR ZXing formats. QR remains separately tested with jsQR. Runtime results are pending and no real-world recall claim is made.
- Next: verify CI results; acquire the actual LOC profile fixture and additional independent faces; add anatomy/textbook hard negatives; evaluate barcode degraded/realistic conditions; inspect TFJS dependency bloat; investigate OCR confidence and combined runtime headroom.
- No-match remains unverified, the visual-PII gate remains incomplete, external image processing remains disabled, and semantic copyright vision remains blocked.


### January 1, 2027 — combined runtime and dependency audit

- Added a fresh-worker combined OCR + QR/barcode + face-preflight measurement for both existing rights-cleared photos. It records only aggregate statuses, stage/total wall time and available post-run memory; no raw text/pixels/payloads/face geometry are retained. A redacted combined_blocked result indicates worker non-completion but does not, by itself, prove CPU timeout.
- Upstream face-detection package metadata confirms peer dependencies on MediaPipe, TFJS WebGL, TFJS converter and TFJS core. The local adapter selects TFJS CPU and explicitly imports the MediaPipe peer shim; actual module graph/bundle size and resource cost still need measurement.
- Next: get latest-head CI/runtime outputs; diagnose any combined workload non-completion; measure the resolved dependency graph and combined memory/CPU; acquire independent profile-face sources and anatomy hard negatives; complete barcode format/degraded recall matrix and OCR confidence review.
- Keep the 1.5 s soft / 2 s hard CPU / 256 MB limits unchanged; keep no-match unverified, the visual-PII gate incomplete, external processing disabled and semantic copyright vision blocked.


### Face robustness observations from runtime run 169

- First derived-variant matrix: 9/12 detected. The upstream portrait was missed at 90°; the astronaut photo was missed at both 50% and 25% scale. Other tested rotations/scales/central occlusions were detected. All three misses remained no_match_unverified.
- These are transformations of only two photos, not independent samples or a population recall estimate. The result strengthens the requirement for genuine profile photos and more source-disjoint subjects.
- The initial barcode generator attempt failed because the package's MultiFormatWriter is QR-only. Replaced it with a separate bwip-js PNG generator; latest runtime rerun is pending.


### TFJS dependency audit

CI resolver logs show the current face-detection 1.0.3 graph initializes MediaPipe face_detection, TFJS WebGL and converter peers, and brings deprecated transitive inflight 1.0.6, rimraf 3.0.2 and glob 7.2.3. A possible lighter candidate is @tensorflow-models/blazeface 0.1.0 (Apache-2.0), whose peer set is only TFJS converter/core. It defaults to a different 128×128 model and decoder, so it is not a drop-in replacement. Do not switch until source-disjoint face accuracy can be compared.


### Latest runtime acceptance checkpoint — January 1, 2027

The latest isolated image-runtime workflow run 196 was not green overall (the aggregate failed intentionally). Static source checks, the isolated worker type-check, shell syntax check and perceptual proof passed. Runtime findings:

- The cold face-only smoke exceeded the Edge Runtime CPU hard limit. Earlier two-positive baseline and derived 9/12 stress result remain evidence for only those specific test conditions.
- The synthetic barcode matrix detected 10/12; UPC-E and Code 93 missed. All payload/privacy assertions, zero outbound attempts and external vision-disabled checks passed for all 12.
- Combined portrait preflight returned OCR/text-PII incomplete, one blocked outbound-fetch attempt, 1540 ms total wall time (1503 ms visual stage), heap 38.9 MB / external 37.7 MB and unavailable RSS. It did not meet acceptance.
- Latest ordinary Tests and health checks passed on branch head at checkpoint. These do not replace image-runtime acceptance.

Immediate next work: investigate the cold face CPU limit; debug UPC-E and Code 93 separately; determine why OCR is incomplete and why the combined probe attempted one blocked fetch. Re-run the separate probes and aggregate only after diagnosis. Then acquire genuine independent profile-face sources and anatomy hard negatives, expand degraded barcode tests, and measure full-pipeline resources. No semantic copyright vision, production deployment or external image processing.


### Latest implementation checkpoint — January 1, 2027

The OCR WASM initialization issue has been fixed and proven in an OCR-only Edge Runtime worker: Xberg's pinned local WASM bytes are read through Deno and passed directly to the initializer; the latest test had zero outbound fetch attempts and blocked synthetic PII. The former blocked `file://` target was not external network traffic.

The clean synthetic barcode matrix is now 11/12. Code 93 passed after its bwip-js check-character option was correctly forwarded. UPC-E is still no-match; source inspection of pinned ZXing 0.23.0 found that its UPC-E reader returns only a row offset where the caller expects the offset plus decoded string. Evaluate a properly tested local fork or alternate decoder before treating UPC-E as supported.

The latest face-variant matrix remains 9/12 across only two correlated photographs. The standalone face baseline can pass but recent fresh-worker CPU outcomes are intermittent; the latest combined OCR/visual worker hit the CPU limit and failed closed. Tests passed 231/231 and health passed on commit `52a8259293b3eb69ddaeaadbbe8f455e554ef08f`; the image-runtime aggregate correctly failed because UPC-E and combined CPU acceptance remain unresolved.

Next: address UPC-E at decoder level, improve cold/combined face runtime under unchanged limits, acquire an independently verified profile-photo fixture and source-disjoint face/diagram corpus, then continue OCR confidence/coverage. Keep the visual-PII gate incomplete, external image processing disabled and semantic copyright vision blocked. No production deploy or live moderation action.


## M-04 image moderation track — revised implementation strategy (DEC-031)

**Planning authority:** This section supersedes earlier statements that the immediate next step is to finish a monolithic local PII preflight before any image feature can go live. Historical runtime results above remain valid evidence; the sequence and release gate below are now authoritative.

### Product target: a controlled local-first image MVP

The first invite-only image release is a **working upload plus local-signal plus human-review workflow**, not an automated copyright classifier:

1. Image upload must be available to accounts eligible for the invite-only launch. Do not globally disable or hide the upload feature as a shortcut around unfinished detectors.
2. Store uploaded images in the existing private Storage bucket. Never expose a public object URL while review is pending.
3. Keep any post/attachment that contains an image pending until an authenticated moderator has inspected the image using the moderator-only signed preview and approved it through the existing audited action path. Do not let a local no-match auto-publish it.
4. Run bounded local deterministic checks and integrate their readings into the shared computed `policy_screening` envelope on both new submission and patrol. The minimum launch value is file/header/dimension validation, bounded rights-metadata inspection, local OCR with redacted-only text-PII signals, page-like/layout and copyright heuristics, exact-byte reuse, and advisory perceptual similarity when the runtime completes. Keep QR/barcode/face/non-text-PII results positive-only/advisory where reliable; incomplete/no-match remains explicit rather than clear.
5. Show module status/version, redacted signal, evidence/uncertainty and failure reason in Manage posts. Raw OCR text, barcode payloads, face geometry and image bytes must not leak into logs, API responses or third-party providers.
6. Any positive, ambiguous, failed, unavailable or incomplete signal remains in human review. No automatic takedown, copyright finding, contributor strike or ban.
7. Text-only moderation continues independently. Semantic vision, a perfect face/OCR detector, UPC-E support and population-level detector recall are not launch prerequisites.

This is the minimum useful image capability for a small invite-only release: invited users can upload images, local deterministic scanning provides moderator-facing flags, and a human inspects and approves each image before it becomes public. It does not claim that a no-match proves an image safe, non-infringing or free of PII.

### Sequence and priorities

**Phase 0 — reconcile production before any release change (P0).**
- Compare deployed `submit-mnemonic` v18 and `mnemonic-patrol` v21 with the latest `Solo` source. The latest read-only audit recorded OpenAI image-processing calls in production, while the newer branch holds external image processing behind local privacy preflight. Confirm exact deployed code/version, image URL transfer, auto-publish behavior and private Storage access.
- Do not deploy or alter production merely to make it match the branch. Prepare a source diff, risk statement, staging/disposable test plan and explicit owner approval.
- Task: `IMAGE-PRODUCTION-PRIVACY-PARITY-001`.

**Phase 1 — ship the manual-review capability (P1).**
- Verify image upload is enabled for eligible invite-only accounts; verify private object access, pending state, moderator signed preview, audited human approval/rejection/hold, non-moderator denial and text-only unaffected behavior.
- Keep image upload pending until a human has actually inspected the original image. Do not use face/barcode/OCR no-match as substitute for that inspection.
- Task: `IMAGE-LOCAL-REVIEW-MVP-001`.

**Phase 1A — connect basic local image scanning to computed moderation (P0 launch gate).**
- Ensure every bounded image-reading result reaches the same recognized shared `policy_screening` envelope used for human moderation: geometry/file validation, metadata rights markers, local OCR-derived redacted PII and copyright signals, page-like/layout heuristics, exact-byte reuse and advisory perceptual similarity where runtime-safe.
- Verify submission and patrol produce the same stable module contract. The current source has a likely hard integration mismatch: builders supply `image_ocr`, `image_text_pii`, `image_nontext_pii`, `image_layout` and `image_perceptual_duplicate`, but `MODERATION_POLICY_IDS` does not list these IDs and the envelope builder rejects unregistered IDs. This must be reconciled and covered by image-bearing submit/patrol tests before launch.
- Surface positive, ambiguous and incomplete/failed states in Manage posts. Retain only redacted evidence; do not persist raw OCR/QR payloads or send uploaded images to a third party. Keep non-text PII / face / barcode limitations explicit; do not hold the launch hostage to perfect recall.
- The invite-only flow must accept image uploads, then hold the image private for human review. Text-only flow remains unaffected.
- Task: `IMAGE-SCREENING-INVITE-LAUNCH-001`.

**Phase 2 — stop wasted cycles and simplify execution (P1).**
- Fix the patrol no-progress loop: an unchanged image held by an incomplete local privacy gate must not be reprocessed on every scheduled patrol. Retry only after bytes, detector/policy/config version changes, or an explicit authorized retry.
- Prove each bounded detector as an independent job, keyed by image SHA-256 and exact detector/config version; aggregate status for moderator display. Keep the current 2-second CPU / 256-MB worker limits and measure each job separately.
- Tasks: `IMAGE-PRIVACY-RETRY-STATE-001`, `IMAGE-PIPELINE-SPLIT-001`.

**Phase 3 — reuse mature local engines instead of hand-building engines (P1).**
- Barcode: run one bounded comparison of `zxing-wasm/reader` versus the current ZXing JavaScript port, specifically to resolve UPC-E and reduce maintenance risk. Locally bundle WASM and disable default CDN loading. Payloads must be discarded immediately. No integration until hosted Edge proof and licence checks pass.
- OCR: A/B Tesseract.js v7 with Xberg using one frozen corpus. The target improvement is confidence and element bounding boxes; do not assume its browser/Node support guarantees Supabase Deno compatibility. Self-host worker, core WASM and language data.
- Face: retain current offline TFJS detector for now; diagnose cold-start/resource limits and test on independent subjects. Do not start another detector hunt without evidence that the current one cannot meet the defined target.
- Tasks: `IMAGE-BARCODE-WASM-POC-001`, `IMAGE-OCR-ENGINE-COMPARE-001`, `IMAGE-TOOLING-LICENCE-AUDIT-001`.

**Phase 4 — bounded, source-disjoint evaluation and freeze (P1).**
- Use only synthetic, public-domain, CC-permitted or explicitly permissioned test assets. Do not scrape or store textbook scans/commercial educational illustrations as benchmark material.
- Split by original source/work; keep crops/re-encodes/rotations in the same split. Report per-task precision, recall, hard-negative false positives, abstention and actual hosted resource measurements. Do not claim population recall from two source photographs or clean generated barcode symbols.
- Set acceptance thresholds before looking at holdout results. Freeze a component when it passes; only reopen on a reproducible failure, material security issue or dependency change.
- Task: `IMAGE-EVAL-CORPUS-001`.

**Phase 5 — optional semantic vision, after the MVP (P3).**
- Not on the critical path and not required for initial live use. Revisit only with owner approval, a documented value case over human review, exact model/code/weight provenance, rights to process suspected infringing material, EEA/privacy clearance, a trustworthy PII handling design, source-disjoint evaluation and a provably no-cost operating boundary.
- DEC-030 continues to govern Cloudflare Workers AI. No live image, suspected textbook scan or user image may be sent to a provider under this plan.

### Reuse/licensing policy

Use established permissive components where they materially reduce custom code. The current short list and exact caveats are in `docs/IMAGE-TOOLING-LICENSE-REVIEW.md`. Keep all WASM, model and language files local; pin version and hashes; include upstream copyright/licence/NOTICE materials in the website distribution. An upstream repository's code licence does not automatically clear its model weights, training data, transitive dependencies, sample assets or trademarks.

### Definition of controlled image MVP readiness

- The deployed function versions and branch source are reconciled and owner-approved; there is no unapproved third-party image transmission.
- Image upload is enabled for invite-only contributors; supported image uploads work end-to-end and are not globally locked.
- New submission and changed-image patrol both complete the shared computed `policy_screening` contract without unknown-module failures; statuses, versions, redacted signals and failure reasons reach Manage posts.
- The minimum local checks (file/header/dimensions, metadata rights markers, OCR-derived redacted PII/copyright, page-like/layout, exact reuse and advisory perceptual reuse where runtime-safe) are exercised with positive, benign, unreadable/unsupported and incomplete fixtures. QR/barcode/face positives may add value but no unverified no-match is called clear.
- Raw OCR text, decoded QR/barcode values, face geometry and image bytes are not retained in screening output/logs or transmitted to an external vision provider.
- Pending image objects are private; no public access is available before a recorded human review decision.
- Moderator preview is authenticated, short-lived, and works on the deployed UI; all consequential actions are audited and human-initiated.
- Unchanged incomplete images do not spin through repeated patrol runs; explicit retry is controlled and logged.
- Text-only submissions are regression-tested as unchanged.
- Unit tests, health checks, Pages build and relevant isolated Edge Runtime tests pass; no claim of detector recall beyond the measured rights-cleared corpus.
- No new paid service, API usage, secret, billing setting or production deployment is made without owner approval.

This milestone is intentionally achievable without semantic vision and without representing incomplete local detectors as privacy clearance.

## Execution status update — January 1, 2027 (after MSG-057)

The P0 read-only audit now has concrete version/hash evidence. Live production `submit-mnemonic` v18` (SHA-256 `f2b0ccc7dfe5ae234e053a9e22679c6fa1d99e6eea11ad675b623a15fdd29022`) contains the OpenAI Moderations image-data-URL path and automatic-publication setting; live `mnemonic-patrol` v21` (SHA-256 `5d1f471240acbf5e3fb629ae8e0a7a18c996e08b3a0fd4650eaf8fa7306e14d0`) contains the OpenAI Responses image-vision path. The image bucket is private and its read policy is owner/moderator/published-object scoped. This establishes a code-path mismatch, not that every image was transmitted. No production change was made; staging reconciliation and owner approval remain mandatory.

On `Solo`, image-bearing submissions are now never auto-published, external image vision is hard-disabled in patrol, and an unchanged image blocked by the manual privacy gate enters a versioned hold. The hold skips periodic work until image/content/screening/privacy-gate version changes or a moderator/admin submits an audited explicit retry. Tests passed 233/233 in [run 53176544340](https://github.com/liorab001/MedHooks/actions/runs/53176544340); health passed in [run 53176544365](https://github.com/liorab001/MedHooks/actions/runs/53176544365).

The next engineering milestone is independent, bounded detector jobs and their aggregator. Do not restart the monolithic combined-worker loop. Before any image-enabled live release, complete staging checks for normal-member denial, moderator signed preview, and audited human approval/hold/rejection. Semantic vision remains optional P3.


## Human moderation workflow completion track — January 1, 2027

The immediate release objective is to finish the moderator's human decision path around the screening data that already exists. This track supersedes detector-engineering tasks as the next implementation priority; it does not cancel their separate research backlog.

### Patch 1 — signal discovery in Manage posts

**Implemented on Solo; Tests #53180760081 passed 242/242 and health #53180759997 passed; authenticated browser acceptance pending.** Manage posts now filters posts with automated review signals and posts whose configured checks failed or remained incomplete. Its search matches module/category/priority, redacted explanation/evidence, uncertainty and incomplete module names. Results prioritize explicit human flags, computed review signals, signal priority and incomplete checks. `not_configured` is not mislabelled as a failure. No screening rules or publication decisions changed.

### Patch 2 — reasoned, atomic report resolution

**Implemented on Solo; source tests #1770 passed 244/244, health #1368 passed, and disposable migration/PostgreSQL integration #40 passed. Authenticated browser acceptance remains pending.** The moderator supplies an 8–1000 character rationale. A moderator-only SECURITY INVOKER RPC locks the pending case, records the actor/reason/before-after audit event and changes report status in one transaction. The existing resolution trigger continues notification enqueueing and reporter-contact/free-text erasure. Audit failure rolls the entire transaction back; report resolution never changes post visibility. The synthetic SQL suite explicitly checks non-moderator RPC denial as well as rollback and privacy-trigger behavior.

### Patch 3 — durable computed-signal disposition

**Implemented on Solo; source tests #1770 passed 244/244, health #1368 passed, and disposable migration/PostgreSQL integration #40 passed. Authenticated browser acceptance remains pending.** New migration `20270101030000_moderation_signal_dispositions.sql` creates a moderator-readable, moderator-writable-through-RPC decision record keyed by post, SHA-256 content fingerprint, engine version, module, policy version and signal category. Manage posts now displays each signal's evidence/uncertainty and its human outcome/rationale, and offers four outcomes: confirmed concern, false positive, corrected, and needs follow-up. The RPC locks the post and verifies the signal still exists in the exact current screening envelope. False-positive/corrected closes only that exact signal in the computed review queue; confirmed/needs-follow-up stays visible; a changed content fingerprint or screening/module/policy version creates a fresh review item. The original automated observation is retained. The human disposition is not a report, a moderation action, a visibility change, or a contributor sanction. The signal-specific queue logic deliberately ignores aggregate `review_required` after dispositions because that field is derived from signal existence; the separate legacy copyright flag and incomplete-check queue remain discoverable.

### Acceptance — authenticated end-to-end pass

Use disposable records and separate moderator/ordinary-member accounts to verify: computed-signal discovery and evidence/uncertainty; all four required-reason outcomes; unchanged signal stays closed; changed fingerprint, engine or module/policy version reopens; stale writes are rejected; only moderators can read/write decisions; direct post actions and report dispositions remain independent; report audit/outbox/contact-erasure behavior; and no automatic strikes or account restrictions. Also complete the separate local-first image review path (private signed preview, ordinary-member denial, moderator approval/hold/reject, and no publication before human approval). The owner/staging browser acceptance tasks remain open until actually performed.

The image workflow remains local-first and human-reviewed under DEC-031. The detector split, barcode/OCR engine comparisons and source-disjoint evaluation remain independent follow-up work; semantic vision is optional P3 and is not on the critical path. No production deployment, migration, live patrol, external image transfer, secret/provider change or paid service is authorized by this roadmap update.

## Human moderation workflow — execution update (2027-01-02)

- The reasoned computed-signal disposition loop now has a deterministic browser prompt adapter and a corrected upsert poll that waits for the requested outcome plus its exact rationale.
- A real workflow gap was found: Manage posts rendered signal evidence and Hide/Remove controls but did not expose the existing audited `publish` action for a post still in `pending_review`. Solo now shows `Approve & publish` for UI-normalized `pending` posts, using the existing reasoned atomic moderator RPC.
- Playwright seeds a separate synthetic image to verify private access before approval and published-reader access only after the actual UI approval/audit write.
- The first approval fixture reused the main synthetic member after its five allowed attempts and was correctly rejected with HTTP 429. The throttle is correct; commit `410170f` creates a dedicated synthetic `approval-member` rather than weakening rate limiting.
- Tests #53214808453 passed 266/266 and health #53214808494 passed. Pages #53214807274 and disposable #53214808433 were pending at the time of this update.
- Gate 3 stays open until the moderator browser run passes, the separate member browser file-picker journey is exercised, and the actual audited Remove action is covered. No detector scope expansion and no production operation is authorized.

## Human moderation workflow — execution update (2027-01-02)

- Manage posts now exposes reasoned Approve & publish for UI-normalized pending image posts, using the existing atomic audited moderator action.
- The c4 browser run progressed through all four computed-signal outcomes, stale rejection, Hide, approval/private-to-public verification, and separate report resolution/contact erasure. Its only failure was the final zero-console-error assertion: the intentionally stale RPC returns SQLSTATE 40001 / HTTP 500 after the expected UI toast.
- Commit d02e37c treats that exact stale conflict as a warning and whitelists the single expected browser 500 message, while preserving strict failure on unrelated console/network errors.
- Tests #53215520634 passed 268/268; health #53215520569 and Pages #53215519430 passed. Disposable run #53215520586 remains pending/in progress.
- Gate 3 remains open pending terminal green disposable proof, a separate ordinary-member browser upload/file-picker journey, and the audited Remove browser action. Detector accuracy research remains outside the release gate. No production operation is authorized.

## Deferred UX / email branding / demo-content polish (owner request, 2027-01-02)

The following items are recorded for a later pass and are not part of the computed moderation release gate:

- Post-login loading/intermediate state for authentication and user-data initialization.
- Post-submission loading/intermediate state for image upload and server processing, including duplicate-submit protection.
- Branded avatar/profile picture for automated emails, with a discovery step to determine whether the best solution is sender-avatar configuration or an embedded email logo.
- Demo-content policy: do not add reference links to demo mnemonics by default; review existing examples separately before any content changes.

All four are deferred. No code, UI, demo records, email templates, sender settings, DNS, provider configuration, secrets or billing were changed. See `docs/TASKS.md` for IDs and acceptance notes.

## Human moderation workflow — execution update (2027-01-02)

- Moderator browser acceptance is now green for all four signal dispositions, stale rejection, private signed preview, Hide, image approval, report resolution/contact erasure and independent post/signal/report state (#53215520586).
- The actual audited Remove click is also browser-verified (#53215892945), including reason, actor, null report link and hidden→removed audit state.
- The final Gate 3 gap is the separate ordinary-member browser upload. Playwright now uses a real file picker and Submit form, uploads to member-owned private Storage, calls the real local submit Edge Function through a narrow proxy, and then has the moderator inspect and approve the same post.
- The text Moderations endpoint is a loopback-only stub that rejects image material. The product throttle is unchanged.
- The first browser attempt exposed a hidden rich-text editor after navigation. Commit 08c13ce adds runtime visibility diagnostics; 4353144 adds the helper to the disposable CI path filter.
- Tests #53217746479 passed 271/271; health #53217746577 passed; Pages #53217745558 pending. Disposable #53217746570 is in progress. Gate 3 stays open until it passes.
- No detector scope expansion or production operation is authorized.

## Human moderation workflow — current member-browser verification (2027-01-02)

- Moderator journey is verified in #53215520586; Hide→Remove and its audited state transition are verified in #53215892945.
- Actual submit/patrol handler and authenticated Storage checks passed in #53218572973 before browser failure.
- #53218572973 failed at the moderator stale-signal negative-path assertion: the intended 500 was accompanied by two other HTTP 404 console errors. Commit `8d677b5` now records response URL, method and status; disposable rerun #53218912986 is in progress.
- Member-browser journey code includes auth hydration (`25ff32a`) and fade-in readiness (`fb2c934`) fixes but has not yet been reached in the full acceptance run. Gate 3 stays open until actual member file selection, submit, pending/private state and same-post moderator approval pass.
- After Gate 3, produce a read-only production parity diff for submit v18 / patrol v21. Deployment and live testing require separate owner approval.

## Human moderation workflow — Gate 3 completion and production parity stop line (2027-01-02)

- Disposable workflow #53218912986 passed the complete non-production release journey: clean migration replay, real submit/patrol handlers, authenticated Storage, separate ordinary-member browser file-picker submission, same-post moderator preview/approval, all four computed-signal dispositions, stale-signal rejection, audited Hide→Remove, report resolution/contact erasure and state separation.
- Current-head Tests #53218912972, Health #53218913061 and Pages #53218911410 also passed. Gates 1–3 are complete on Solo; the prior 404 diagnostic is closed.
- The remaining P0 is Gate 4, not detector accuracy. Read-only inspection of deployed Supabase source reconfirmed submit-mnemonic v18 sends image data URLs to OpenAI Moderations and can auto-publish clear images; mnemonic-patrol v21 contains an OpenAI Responses image-vision path. Both conflict with DEC-031.
- Solo source keeps Moderations text-only, runs image checks locally, holds image-bearing posts pending, and sets patrol EXTERNAL_IMAGE_VISION_ENABLED=false. This is the tested candidate behavior, not current production behavior.
- Next: prepare the exact source/migration/privacy-notice diff and controlled rollout + synthetic production smoke plan. Do not deploy, migrate, run live patrol, mutate live data/Storage, change providers/secrets/billing or transmit live images without separate explicit owner approval. The owner performs live manual acceptance only after the approved smoke succeeds.


### Read-only production migration parity check (2027-01-02)

- Supabase production has 31 applied migrations; the Solo branch contains 33 migration files. No production-only migration was found.
- The two missing production migrations are 20270101020000_atomic_reasoned_report_resolution and 20270101030000_moderation_signal_dispositions.
- Read-only database catalog inspection confirms the report-resolution RPC, computed-signal-disposition RPC and moderation_signal_dispositions table are absent in production. The disposable acceptance already proves both migrations and their workflows on Solo; they have not been applied to production.
- This is part of Gate 4 and must be included in the owner-reviewed rollout order. Do not apply either migration without separate explicit owner approval.


## Production rollout checkpoint — 2027-01-02

- Owner authorization received for production migrations, tested function deployment and synthetic smoke.
- Applied migrations 20270102000834 and 20270102000848 successfully. Production migration history now matches Solo at 33 applied migrations; both RPCs and the signal-disposition table verified in the catalog.
- submit-mnemonic v18 / mnemonic-patrol v21 remain deployed. Production function parity is not complete.
- Solo candidate remains local-first: text-only Moderations input, image posts held until audited human approval, patrol external vision disabled. The image status never reaches screened for an image-bearing submission.
- MediaPipe model provenance, hashes, Apache license and third-party notice were added. Isolated runtime proof passed OCR, face, combined OCR/visual and perceptual tests; barcode matrix missed only UPC-E. This is explicitly non-blocking and remains unverified. Rerun #53221674982 is queued with that limitation correctly classified.
- After current runtime and regression checks pass, enable the one-shot deployment workflow behind an explicit approval marker and full preflight. Then verify deployed function versions/source and run synthetic production smoke. No live patrol or real-user data changes.



## Function deployment checkpoint — 2027-01-02

- Production migrations 20270102000834 and 20270102000848 are applied; schema parity is complete at 33/33 migrations.
- Isolated Edge Runtime #53221674982 passed; UPC-E remains explicitly unverified/non-blocking.
- The protected deployment workflow was enabled for the owner's explicit approval, but run #53222218645 failed in preflight because the GitHub repository lacks SUPABASE_ACCESS_TOKEN. No Edge Function was deployed. A direct Supabase MCP deploy attempt returned an internal error; read-back confirms submit v18 / patrol v21 remain active.
- Synthetic production smoke script is ready and guarded; it creates only synthetic identities/content, exercises pending/private image upload, signed moderator preview, signal disposition, audited approval and report-RPC availability, then uses audited account deletion to clean the synthetic member and content. It does not invoke live patrol.
- Next action: owner adds SUPABASE_ACCESS_TOKEN as a GitHub Actions repository secret (do not paste into chat). Workflow also requires SUPABASE_SERVICE_ROLE_KEY. Then re-trigger the protected one-shot workflow; it reruns all preflight checks before deployment and synthetic smoke.



## Superseding execution update — 2027-01-02 (owner reports deployment token added; next patch targets Gate 4 final engineering checkpoint)

**This update supersedes earlier entries in these documents that still describe `SUPABASE_ACCESS_TOKEN` as missing or the production migrations as pending.**

- **Current Solo head at handoff:** `554261eb0c9c548f2bbb8b1b64a93517eb3ff308`. Re-resolve `Solo` before making changes.
- **Owner report:** the owner says they have added the GitHub Actions repository secret `SUPABASE_ACCESS_TOKEN`. The GitHub connector cannot read/list secret values or confirm secret presence directly. Treat this as owner-reported, not independently verified. Do not ask the owner to paste it into chat. The protected workflow preflight is the authoritative availability check.
- **Other required secret:** `SUPABASE_SERVICE_ROLE_KEY` was previously confirmed available in the failed workflow log (masked). The updated workflow checks both required secrets and fails closed if either is unavailable.
- **Production schema:** migrations `20270102000834` and `20270102000848` are applied; production is at 33/33 migrations. This is complete.
- **Production functions:** still last verified as `submit-mnemonic` v18 and `mnemonic-patrol` v21, ACTIVE, `verify_jwt=true`. No function deployment has succeeded. Do not claim production privacy parity yet.
- **Candidate source:** Solo Edge Function source revision `8d677b5f4aef8282f58d3d671ea94d33d98274cd`. Solo submit sends text-only Moderations input and keeps image-bearing posts pending; patrol hard-disables external image vision. The isolated Edge Runtime proof #53221674982 passed; UPC-E remains explicitly unverified and non-blocking.
- **Next agent — execute this sequence, without asking the owner to re-add the secret:**
  1. Re-resolve the latest `Solo` head and inspect the current `.github/workflows/deploy-copyright-screening.yml`, `scripts/production-moderation-smoke.mjs`, and latest Tests/Health/Pages runs. Confirm the deployment workflow still has the fail-closed dual-secret preflight, owner-approval marker/dispatch guard, both function deploys with `verify_jwt=true`, and synthetic smoke after deployment.
  2. Trigger the protected workflow using its existing approved one-shot mechanism. Prefer a workflow-file-only commit with `[approved-prod-deploy]` in the message if no supported dispatch action is available. Do not change application behavior just to trigger it. Do not expose credentials.
  3. If preflight still says `SUPABASE_ACCESS_TOKEN` is missing, stop before deployment, capture the exact job log, and tell the owner which secret scope/name is not being injected. Do not try alternate credentials or weaken preflight.
  4. If preflight passes, allow all tests/runtime proofs to finish. Deploy only the tested Solo `submit-mnemonic` and `mnemonic-patrol` sources. Never deploy partial bundles or remote-import workarounds.
  5. Verify live function versions/source read-back and `verify_jwt=true`; confirm submit has no image-data-URL Moderations path and patrol external image vision is disabled.
  6. Run and verify `scripts/production-moderation-smoke.mjs`. It must use only synthetic identities/content, prove pending/private image upload, anonymous/cross-member denial, moderator signed preview, signal disposition, audited approval and public access after approval, then clean up through the product account-deletion flow. Never invoke live `mnemonic-patrol`; never use real member accounts or real data.
  7. Update this taskflow/handoff with exact run IDs, function versions, smoke results and any cleanup state. If deploy/smoke fails, record the precise blocker and do not call Gate 4 complete.
- **Final checkpoint target:** aim to reach the final *engineering* checkpoint in the next patch: protected deployment passes, both live functions are verified against the tested candidate, and synthetic production smoke passes. At that point hand the owner the short manual end-to-end acceptance checklist. The owner's manual sign-in → submit text/image → verify pending/private → moderator preview/approve → verify published access/report handling is the final practical acceptance after the engineering checkpoint; it is not something the agent should fake or claim on the owner's behalf.
- **Scope stop-line:** Gates 1–3 are already passed on Solo in #53218912986; do not reopen them absent new evidence. No detector research, semantic vision, UPC-E completeness, OCR bake-off, broad benchmark, feature expansion, throttle weakening, live patrol, real user-data/Storage mutation, provider/billing change, or third-party image transfer. Image uploads stay enabled; all image-bearing posts remain private/pending until audited human approval; computed signals remain advisory only.
- **Deployment authorization:** owner previously explicitly authorized production migrations, tested Edge Function deployment and synthetic production smoke. This update records no new deployment action; it delegates the already-authorized gated rollout to the next agent.



### Category 2 review queue discoverability — 2027-01-02

- Implemented on `Solo`: a counted Automated review tab plus an actionable entry-point notice on the Moderator Queue whenever Category 2 items exist. The moderator library is loaded on queue entry so the count/notice are available without first opening Manage posts or running patrol.
- Existing Category 2 classification remains authoritative: open positive signals, legacy flags, and an explicit `review_required` state with zero recorded signals are included. Category 3 remains incomplete checks without Category 2 review state.
- Health #53288538366 and GitHub Pages #53288536873 passed on head `a6b180c2499cb98a8f6368b9e8c73d76ab2916c5`; Tests #53288538392 was pending. No production backend/data changes; Netlify not used.


## Screening Coverage Completion — additive track, not a launch gate (2027-01-02)

This supersedes earlier roadmap language that treated broad detector research/completion as a stop-line before launch. The owner explicitly requires this progression to continue independently of the small-group launch.

- **Launch baseline remains:** existing text-only required safety/copyright screening; image submissions private/pending until human moderator approval; functioning reports, audited moderator actions and account/security controls. No detector project below is required for the invite-only launch if this baseline and the separate owner E2E checklist pass.
- **Not required before launch:** 100% screening coverage across the 27-post library; semantic image vision; all OCR retries/preprocessing; face/barcode detector completion; medical-accuracy automation; full benchmark/holdout study. These remain additive follow-on improvements.
- **Phase 1 (in progress):** Tesseract word-level confidence integration using conservative lower-decile confidence; no raw OCR text/word boxes retained. Tests and runtime proof pending.
- **Phase 2:** bounded local OCR preprocessing/retry, validated on synthetic/public-domain fixtures.
- **Phase 3:** local visual PII detectors (face/barcode) after licence, provenance, runtime and accuracy validation.
- **Phase 4:** image safety/content triage; external providers remain disabled absent explicit owner approval.
- **Phase 5:** dedicated medical accuracy and spam/abuse modules with independent evaluation and advisory-only semantics.
- Every phase must preserve manual human authority and must not add a new launch gate, auto-publication behavior, visibility mutation, report, flag or sanction side effect.


### Phase 1 completion addendum — 2027-01-02

- Tesseract word-level confidence integration and per-post targeted retry UI are implemented. The moderator can retry incomplete local checks for an eligible published image post without running a full-library patrol. Retry is authenticated and audited by the already deployed targeted patrol route.
- CI verification: 289/289 tests, health checks and GitHub Pages deployment passed on final code head cf033f8f7e7a31de1b54866e25c916962b8f55d3. Local image runtime and isolated Tesseract proofs passed on OCR code head c6f32cdfd71837ce0d234362199d92adeeda27e3.
- Remaining acceptance is a real authenticated moderator browser click-through; no live retry has been run. Phase 2 bounded OCR preprocessing/retry remains next. Neither is a launch gate.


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


## M-06 — Privacy, legal readiness and international operations
**Status:** In progress — planning baseline recorded 2027-01-02; engineering fixes not yet implemented.

**Direction:** Israel-first initial community; internationally open product; one shared global platform and privacy/security baseline. Israeli legal review is the first formal advice track for the planned operating model. GDPR and other jurisdictional obligations are assessed from actual establishment, targeting/monitoring, users and processing facts; do not assume relocation alone settles applicability.

**Milestones**
- M-06.1: remediate anonymous published-image path identity disclosure (`PRIVACY-ANON-IMAGE-PATH-001`); production verification required before invite-only cohort.
- M-06.2: eliminate cloud-mode IndexedDB persistence of server-sourced member/moderator data and clear it on sign-out/account deletion (`PRIVACY-CLOUD-IDB-CACHE-001`); verification required before invite-only cohort.
- M-06.3: reconcile active Edge Function source and applied migration identifiers (`OPS-SOURCE-PARITY-002`) before further production function/schema changes.
- M-06.4: resolve three legacy posts without recorded licence acceptance through genuine contributor reconfirmation or unpublishing; never backfill timestamps.
- M-06.5: improve Storage upload restrictions/quotas, removed-post retention and browser Anki package export.
- M-06.6: map controller/operator, data flows, processors, retention and user-rights/incident procedures; obtain Israeli legal review for the initial operating model.
- M-06.7: document GDPR and additional jurisdiction applicability before active targeting/expansion; maintain global baseline protections meanwhile.

**Canonical execution plan:** `docs/PRIVACY-LEGAL-READINESS-PLAN.md`. This mission does not authorize production changes, paid services, or a Netlify dependency. Existing release contract remains in force; these new P0/P1 privacy findings add concrete gates without reopening detector perfection.


## Migration filename parity correction (2027-01-02)

The applied Supabase migration versions are authoritative. Four repository filenames were aligned to the exact versions recorded in the live migration history; SQL contents were not changed:
- `20270101020000_atomic_reasoned_report_resolution.sql` → `20270102000834_atomic_reasoned_report_resolution.sql`
- `20270101030000_moderation_signal_dispositions.sql` → `20270102000848_moderation_signal_dispositions.sql`
- `20270102090000_omit_reference_urls_from_demo_mnemonics.sql` → `20270102083815_omit_reference_urls_from_demo_mnemonics.sql`
- `20270102090100_fix_curated_demo_reference_cleanup_scope.sql` → `20270102083833_fix_curated_demo_reference_cleanup_scope.sql`

Read-only comparison now reports 35/35 local migration versions matching the live history. Historical log entries retain their original wording; use the corrected filenames above for current work. No migration was applied to production.


## M-06 execution update — 2027-01-02

- Cloud-mode IndexedDB fix implemented; CI 298/298 passed; production/browser acceptance pending.
- Anonymous image-path fix implemented in the feature branch with migration, Edge Function validation, random upload keys, guarded migration script and runbook; disposable validation pending; production object migration not run.
- Welcome email function source parity restored in Git; www CORS and JWT config updated; no deployment.
- 35/35 production-applied migration versions match repository filenames; one new branch-only migration remains unapplied.
- Public privacy notice updated for Israel-first/international scope; legal/vendor owner checks remain open.


M-06 validation correction: the earlier successful run checked out Solo and validated only the production baseline. Feature-branch validation now runs against the triggering branch in #53297603457; do not mark P0 locally verified until this run passes.


## M-06 trigger hardening update — 2027-01-02

The first feature-branch integration exposed a legacy database trigger still enforcing UUID-folder image paths. The new migration now replaces it with random-key format enforcement and author ownership validation for direct authenticated writes. CI is 297/297; feature-branch disposable validation #53298352967 is pending. No production changes.


## M-06 feature-branch validation result — 2027-01-02

- [Disposable validation #53298352967](https://github.com/liorab001/MedHooks/actions/runs/53298352967) passed on the feature branch (not Solo).
- New Storage migration applied successfully on a clean disposable Supabase stack.
- Actual moderation handler and browser member/moderator journeys passed.
- Regression suite: 297/297.
- Production remains unchanged; live object migration and deployment require explicit owner approval.


## M-06 P1 cache hardening update — 2027-01-02

Cloud-mode cache cleanup now propagates IndexedDB failures, fails closed before cloud data loads, clears in-memory moderator reports/audit details on sign-out, and surfaces account-deletion/reset cleanup warnings. Regression suite: 300/300. Disposable browser validation [#53299191400](https://github.com/liorab001/MedHooks/actions/runs/53299191400) passed; owner-led shared-browser sign-out acceptance remains a launch gate. Production unchanged.
undefined

### Privacy readiness — integration and backup gates (2027-01-02)

The feature branch is diverged from `Solo` (approximately 132 feature-only commits and 32–35 Solo-only commits per GitHub compare). This is a pre-merge integration gate: review and reconcile Solo-only changes, then rerun validation before any merge. No direct commit to `Solo` is permitted.

The encrypted-backup workflow definition is present and includes database/migration/private-Storage export, encryption, HMAC integrity and 28-day artifact retention. The current artifact and passphrase recoverability are not verified. The owner must confirm these independently. The production P0 remains present; the candidate is not yet ready for deployment.


### Privacy readiness — owner acceptance feedback (2027-01-02)

Owner reports a stale Moderator navigation item appeared briefly after switching from an administrator account to a regular account; the click was denied and reload hid the item. A feature-branch hotfix now resets the UI role to student during auth transitions and synchronizes moderator navigation with the current resolved role. Regression coverage was added. The first CI attempt failed two assertions tied to the previous callback structure; follow-up CI must be confirmed before treating the fix as verified.

Owner reports that account deletion displayed its success message and both test posts (anonymous and attributed) disappeared from the user's view. This is not yet a backend verification. The shared-browser IndexedDB/localStorage and guest-access checks, as well as cleanup-failure warning, remain incomplete. No production changes were made.


The moderator-navigation fix has passed regression CI (#53302071241). Its disposable migration validation (#53302071186) remained in progress at last inspection; do not mark the patch fully integration-tested until that workflow completes successfully.


The moderator-navigation patch has passed both regression and disposable migration validation (#53302071241 and #53302071186). The stale-role UI defect is fixed and CI-tested on the feature branch; owner manual acceptance and production verification remain separate gates.
