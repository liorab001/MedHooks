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
- M-01.1: complete operational backup restore drill. **Done:** original run `52980109525` and latest repeat [run `53011622850`](https://github.com/liorab001/MedHooks/actions/runs/53011622850) passed; current backup/restore workflows pin the same Supabase CLI `3.8.0`.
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
- M-04.1: publish community moderation rules and an appeal route. **Policy published**; persistent warning/strike/appeal workflow remains open.
- M-04.2: reliable notices with delivery status and retry tracking. **Implementation prepared:** private outbox, JWT-protected worker, Resend idempotency/retries, Free-plan 80 reserved sends/rolling-day cap with serialized claims and gated 5-minute scheduler. **Blocked on owner domain verification, API key/secrets and privacy-notice update** before production activation.
- M-04.3: add anonymous-report CAPTCHA/Turnstile. **Done:** submit-report v17 is ACTIVE; the owner completed a real browser challenge and a report was saved with status pending. The endpoint also accepts separate contributor-removal and privacy/identity review reasons.
- M-04.4: published-post revision history and re-screening.
- M-04.5: self-service account export/deletion and retention controls. `AUTH-DELETE-001` is implemented and deployed; the full flow still needs a disposable non-admin Google account acceptance test. `AUTH-EXPORT-001` remains open.
- M-04.6: provide a separate human-reviewed route for contributor post-removal and privacy/identity requests; do not auto-hide on report submission.

### M-05 — Operational maturity and maintainability
**Status:** In progress

Make development reproducible and resilient as additional agents and contributors work in the repository.

**Milestones**
- M-05.1: keep GitHub Actions, Supabase migrations, and deployed Edge Function source aligned.
- M-05.2: verify encrypted backup restoration in an isolated environment. **Done:** latest repeat [run `53011622850`](https://github.com/liorab001/MedHooks/actions/runs/53011622850) passed strict data restore, RLS, anonymous-access, published-projection and private Storage checks.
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
**Status:** Plan documented; implementation not started. See `docs/copyright-governance-plan.md` and DEC-025.
- COPYRIGHT-GOV-001: establish the low-friction governance plan.
- COPYRIGHT-MOD-001: moderator triage, audit, contributor notice and reconsideration.
- COPYRIGHT-INTAKE-001: rights-holder notice intake and human escalation.
- COPYRIGHT-SCREEN-001: audit and improve conservative AI/image/text screening.
- COPYRIGHT-LEGAL-001: Czech/EU counsel review and jurisdictional process decision.

Preserve one contributor licence confirmation and keep routine uploads frictionless. Do not add paid detection services, automatic AI sanctions, or formal legal workflows without the approvals and review described in the canonical plan.


### M-04 additional track — AI moderation coverage
**Status:** Copyright/safety screening and shared moderation engine v1.1.0 are deployed; first v1.1 production patrol verified. Medical-accuracy triage is designed but not activated.

- Production migration `20270101005138` is applied. Active functions: `submit-mnemonic` v15, `mnemonic-patrol` v14, `submit-report` v26, notification worker v3.
- Both screening functions use the shared v1.1.0 envelope. The latest patrol checked all 27 published posts; database read-back confirms all 27 have v1.1.0 metadata, all remain published, and zero safety/copyright flags were recorded.
- Patrol pagination, unreadable-image retry state, SHA-256 content/media fingerprints and idempotent audit retries are deployed.
- The moderator menu now uses a viewport-level body portal to avoid card clipping and flips above/below based on available space. Pages deployment #772 succeeded; authenticated visual owner acceptance remains.
- Medical accuracy is not provided by OpenAI Moderations. `docs/medical-accuracy-triage.md` and DEC-029 specify a separate, evidence-grounded advisory module for material errors, dangerous misconceptions or materially misleading omissions only. It must not block publication or change visibility. No model/provider or approved source corpus is selected, and the module remains `not_configured`.
- Dedicated spam/abuse, privacy/PII, OCR and semantic image detectors remain unconfigured. Keep them separate and independently evaluated.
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
