# MedHooks privacy & international-readiness execution plan

**Created:** 2027-01-02  
**Canonical task:** `PRIVACY-LEGAL-READINESS-001`  
**Working branch:** `feat/privacy-legal-readiness-20270102`  
**Production branch:** `Solo` (do not push/deploy from this work branch)  
**Product direction:** Israel-first community, internationally open, one shared global platform.

## Purpose

Convert the January 2 privacy/data-handling audit into a bounded engineering and governance programme. The objective is to protect contributors and moderators now, support an Israeli-first invite-only pilot, and avoid architectural choices that would make later international participation difficult.

This plan is not a legal opinion or a claim of regulatory certification. Legal applicability depends on the actual operator/controller, users, processing, targeting and organizational structure. Confirm the operator's legal identity/establishment and obtain qualified Israeli advice; assess GDPR and other local laws as relevant to actual use.

## Non-negotiable operating constraints

- The `Solo` branch remains the established GitHub Pages production path. This task uses a separate working branch. No merge, push to `Solo`, Pages release, Supabase production deployment, migration, live patrol, provider/secret/billing change, or live user-data/Storage mutation is authorized by this plan.
- Do not use Netlify as a development or deployment dependency.
- Keep the existing zero-additional-cost constraint unless the owner explicitly approves a cost.
- Preserve identity-detached anonymous recovery: no account ID, email, name, or browser grant may be reintroduced into recovery-token records.
- Preserve human authority: AI/screening is advisory; no automatic bans, sanctions, final medical/legal decisions, or publication of image-bearing posts without audited human approval.
- Never fabricate historical licence-consent timestamps. Obtain a genuine contributor reconfirmation or unpublish the affected content.
- Keep privacy safeguards additive to the moderation/release workflow. Do not reopen detector research or require perfect screening as a launch prerequisite.

## Execution axis

### Axis 0 — Baseline and evidence (first)

1. Re-read the live audit findings and current Solo implementation.
2. Verify each finding against current repository source and, where needed, read-only production metadata.
3. Record the exact affected rows/objects and the safe remediation plan without exposing contributor identifiers in logs or handoffs.
4. Keep production read-only until a separate owner approval is given.

**Exit:** each finding is classified as confirmed, already fixed, stale/false positive, or requires owner/vendor evidence.

### Axis 1 — P0 anonymity boundary

**Task:** `PRIVACY-ANON-IMAGE-PATH-001`

**Implementation progress (2027-01-02):** Live read-only evidence found one active image post and one UUID-prefixed path. The feature branch now adds the `20270102121618_privacy_anon_image_storage_owner_paths.sql` migration, random `images/<uuid>.<extension>` uploads, Storage `owner_id` validation in `submit-mnemonic`, a private security-definer helper for author reads of service-role-migrated objects, an idempotent dry-run-by-default Storage API migration script, and a guarded runbook. CI passed 298/298 tests; disposable migration/browser validation is running in [ #53297603457](https://github.com/liorab001/MedHooks/actions/runs/53297222433). No production data or Storage objects have been changed. Supabase Storage sets `owner_id` after upload, so INSERT RLS restricts the reserved random-key format; `owner_id` is used for subsequent owner reads/deletes and Edge Function ownership verification. The helper returns only whether the current authenticated user owns the image path; it does not expose contributor identity. The script copies via Storage API, updates the base mnemonic row, verifies the published projection, and removes the old object only after verification.

- Ensure the public projection and all public/signed image URLs for anonymous published posts use identity-independent object keys.
- Use identity-independent random object keys for all new images, regardless of whether the post is anonymous or attributed; this also prevents later anonymity toggles from exposing a legacy path.
- Make the one-time migration idempotent and failure-safe: copy first, update the base row and verify the projection, then delete the old object; never expose a post until its human approval succeeds.
- Rotate the one currently identified affected published anonymous image only after the code path is tested and an owner-approved production migration/runbook exists.
- Remove the interim legal-notice caveat only after production verification proves the UUID is no longer exposed.

**Acceptance:** synthetic tests prove anonymous and attributed posts from the same synthetic contributor cannot be linked by storage path; public projections/URLs contain no Auth UUID; private originals remain private; copy failure cannot publish or orphan an accessible public object; existing approved image reads still work.

**Launch relation:** release blocker until fixed and verified in production.

### Axis 2 — Shared-device browser privacy

**Task:** `PRIVACY-CLOUD-IDB-CACHE-001`

**Progress (2027-01-02):** Source fix implemented on this feature branch; CI [#53299332946](https://github.com/liorab001/MedHooks/actions/runs/53299332946) passed 300/300 tests. `clearAll()` now clears both IndexedDB stores and the localStorage fallback, propagates cleanup failures instead of silently claiming success, and cloud startup fails closed before loading server data if legacy local persistence cannot be cleared. Sign-out clears mnemonic, report, audit and moderator-only in-memory state; sign-out/account-deletion/reset failures produce explicit warnings. Disposable migration/browser validation [#53299191400](https://github.com/liorab001/MedHooks/actions/runs/53299191400) passed; manual shared-browser sign-out acceptance remains required. Not production deployed.

- Make legacy demo-state persistence/hydration a no-op in cloud mode for server-sourced mnemonic collections and moderator-only details.
- Disable the legacy demo JSON backup/export in cloud mode.
- Clear the relevant IndexedDB database on sign-out and account deletion, including failure-safe handling and cleanup of stale schema stores.
- Keep intended user preferences/bookmarks only where explicitly designed and disclosed; do not indiscriminately erase unrelated browser data.
- Verify moderator and ordinary-member paths on a shared-browser test profile.

**Acceptance:** after moderator hydration, bookmark/share/export attempts, sign-out and account deletion, a fresh signed-out session and direct IndexedDB inspection cannot recover cloud mnemonic rows, anonymous contributor identities or moderation reasons. Cloud functionality remains intact.

**Launch relation:** release blocker for shared-device privacy.

### Axis 3 — Source/production integrity and operational hardening

**Tasks:** `OPS-SOURCE-PARITY-002`, `STORAGE-QUOTA-GUARD-001`, `RETENTION-REMOVED-POSTS-001`, `ANKI-CSP-CDNJS-001`.

**Progress (2027-01-02):** The live `send-welcome-email` v1 source is now checked into this branch, CORS supports both `medhooks.app` and `www.medhooks.app`, and `verify_jwt = true` is declared in `supabase/config.toml`. All 35 production-applied migration versions match repository filenames exactly; one additional branch-only migration (`20270102121618`) passed on the disposable feature-branch stack and has not been applied to production. No function or migration has been deployed.

- Check in the active `send-welcome-email` function and align CORS with the shared allowed-origin policy; verify deployed/source parity before any future function deployment.
- Reconcile migration filenames with applied production migration identifiers without re-running already-applied SQL. Validate local migration history and restore tooling before the next migration/restore drill.
- Add server-side suspension/posting-block checks and bounded upload/orphan cleanup without weakening Storage ownership/RLS.
- Implement a documented, legally reviewed retention schedule for removed posts; clear recipient contact immediately on terminal notification failure.
- Vendor `sql.js` locally if compatible with the current licence/build, then test actual image-inclusive `.apkg` export in a real browser.

**Acceptance:** source parity diff is explicit; migration list has no false drift; blocked users cannot upload through direct Storage API; quotas/orphans are bounded; retention tests prove expected deletion/erasure; real browser Anki package opens and contains expected media.

### Axis 4 — Contributor rights and owner-only checks

**Task:** `LEGACY-POST-LICENCE-001` plus owner checklist.

- Ask the relevant contributors to genuinely reconfirm rights/licence acceptance on the three legacy posts, or unpublish posts whose rights cannot be confirmed.
- Never backfill a consent timestamp or infer consent from account ownership.
- Owner verifies backup passphrase generation/entropy without disclosing the secret; rotate it if its provenance is uncertain.
- Owner verifies vendor DPAs/terms and the OpenAI Platform data-sharing/training setting where applicable. Record only the outcome/date, never credentials or secret values.

**Acceptance:** all affected posts have truthful recorded consent or are unpublished; owner checks have evidence references and no secret material in Git/issues/chat.

### Axis 5 — Israel-first, internationally sound governance

**Task:** `PRIVACY-LEGAL-READINESS-001`.

**Progress (2027-01-02):** The public notice now describes an Israel-first, internationally open community; distinguishes the 16+ platform rule from local legal age thresholds; names Israel's Privacy Protection Authority; makes GDPR rights conditional on territorial scope; clarifies Netlify is backup-only; and avoids claiming vendor transfer terms or OpenAI data-sharing settings have already been verified. Israeli counsel, vendor DPA/transfer checks and the OpenAI sharing toggle remain owner/legal actions.

- Initial community and launch communications may be Israel-first; the product remains internationally open.
- Maintain one global core, one consistent privacy/security baseline and one moderation model. Do not fork by country.
- Confirm who is the actual data controller/operator, legal establishment, contact channel, hosting/processing locations, subprocessors, and responsibility for data-subject requests.
- Have qualified Israeli counsel review the actual operating model and Amendment 13 applicability before expanding beyond a small controlled pilot.
- Assess GDPR applicability based on establishment and actual offering/monitoring facts; do not assume that leaving Czechia, using an EU host, or having an international user automatically settles applicability.
- Before actively targeting additional jurisdictions or adding material new processing, assess local notice, rights, age, transfer, retention and notice-and-action requirements.
- Keep privacy-by-design controls globally consistent even where a local law does not strictly require every control.
- Preserve English-first canonical tags and shared content; Hebrew and other locales remain localization/content layers, not separate platforms.

**Acceptance:** operator/data-flow map, subprocessor inventory, retention schedule, request/incident procedure, plain-language notice and jurisdiction-assessment checklist are reviewed and match the live system. This is readiness work, not a claim of legal certification.

## Priority and release policy

| Priority | Work | Release treatment |
|---|---|---|
| P0 | Anonymous image-path identity leak | Must fix and production-verify before invite-only cohort |
| P1 | Cloud-mode IndexedDB moderator/member cache | Must fix and verify before invite-only cohort |
| P1 | Three legacy licence records | Resolve by genuine reconfirmation or unpublish before continued public distribution |
| P1 | Production/source parity and migration drift | Reconcile before any subsequent migration/function deployment |
| P2 | Storage quota, removed-post retention, Anki CSP | Schedule by concrete risk; Anki export is a functional defect, not a reason to block unrelated moderation tests |
| Owner action | Backup key, DPAs, OpenAI sharing setting | Owner evidence required; never infer completion from code |
| Governance | Israeli review and GDPR/jurisdiction assessment | Israeli review before broader rollout; international assessment before active targeting/expansion |

The existing invite-only release contract remains in force. The new P0/P1 privacy findings add concrete release blockers; they do not reopen image-detector perfection, semantic vision, or unrelated feature work. The owner-led browser E2E remains required.

## Work protocol and handoff format

Every task must record: ID, owner, branch/commit, status, evidence, tests, production impact, rollback, remaining owner action, and exact next action. Use these states only: `not started`, `in progress`, `implemented`, `verified locally`, `production verified`, `blocked on owner`, `deferred`.

A task is not complete because code was written. Distinguish source implementation, local/synthetic verification, production deployment, and owner browser acceptance. Each agent must append a dated message to `docs/AGENT_MESSAGES.md`, update `docs/TASKS.md`, and record durable architectural decisions in `docs/DECISIONS.md`.

## Immediate next actions

1. Complete the owner-led shared-browser sign-out/account-deletion acceptance; resolve any issue before production release.
2. Keep the owner-led shared-browser test explicit: moderator sign-in, load anonymous contributor details/reasons, sign out, then verify the same browser profile cannot recover cloud rows from the UI, IndexedDB or local backup/export.
3. Complete owner-only checks (backup passphrase entropy, vendor DPAs/transfer safeguards, OpenAI data-sharing toggle, and genuine licence reconfirmations).
4. Prepare the production maintenance sequence and request explicit approval before any live migration, Storage object copy/delete, Edge Function deployment or Solo Pages release.


**Validation correction (2027-01-02):** The earlier run #53297222433 checked out `Solo` and validated only the production baseline. The workflow checkout was corrected to use the triggering branch. Feature-branch validation [#53298352967](https://github.com/liorab001/MedHooks/actions/runs/53298352967) then passed.


**Branch validation result (2027-01-02):** [#53298352967](https://github.com/liorab001/MedHooks/actions/runs/53298352967) passed on `feat/privacy-legal-readiness-20270102`. It applied `20270102121618_privacy_anon_image_storage_owner_paths.sql` to a clean disposable Supabase stack, passed the actual submit/patrol HTTP handler integration, passed the real member/moderator browser journey, and passed 297/297 source regression tests. Production remains unchanged.


## 2027-01-02 — Privacy release-candidate status

The P0 anonymous-image path and P1 shared-browser cache safeguards are implemented on the dedicated feature branch and have passed regression and disposable integration validation. The feature branch has not been merged into `Solo`; no production mutation or deployment is authorized by this checkpoint.

Read-only production evidence confirms the project is healthy, 35 migrations are applied through `20270102083833`, the new `20270102121618` migration is not applied, `submit-mnemonic` v20 and `mnemonic-patrol` v24 are active with JWT verification, and one active/published UUID-prefixed image path remains. Thus production is not yet verified for the P0 anonymity fix.

Owner-led shared-browser acceptance, separate account-deletion acceptance, backup/passphrase evidence, and explicit production approval remain outstanding. Vendor/legal/licence checks are tracked separately and do not invalidate already completed technical tests. Progression remains additive: future compliance work does not erase completed implementation or test evidence.


## Additional release-candidate gates — branch and backup

A final integration check found that the feature branch and `Solo` have diverged. GitHub compare reports approximately 132 commits unique to the feature branch and 32–35 unique to `Solo` (the compare endpoints returned a small discrepancy in the behind count). This candidate must not be merged or deployed until the Solo-only delta is reviewed, changes are reconciled, and validation is rerun on the resulting branch. No force-push or automatic merge is authorized.

The backup workflow source has been inspected, but the latest successful encrypted artifact and its recovery have not been independently verified. Its 32-character minimum is not proof of cryptographic entropy. The owner must verify the artifact, integrity sidecar, passphrase quality and isolated decrypt/restore without disclosing the secret.

Production remains blocked: read-only inspection still finds one active and one published UUID-prefixed image path. Obtain explicit owner approval for the maintenance window and each live migration/deployment stage; do not infer approval from this handoff.


## Owner acceptance update — 2027-01-02

The owner observed a stale Moderator navigation item after changing from an administrator account to a regular account. The click was rejected, and the item disappeared after reload. A feature-branch UI fix now resets moderator affordances on auth transitions and derives visibility from the currently resolved server-side role. A regression test was added; the initial CI attempt exposed two outdated test assertions and the latest run must be checked before declaring this fix verified.

The owner also tested account deletion with two newly uploaded posts, one anonymous and one attributed. The success toast appeared and both posts disappeared from the owner's view. This is recorded as manual UI evidence only; backend deletion of rows, Auth identity, and Storage objects has not been independently verified.

The broader shared-browser test remains partial. IndexedDB stores, localStorage key, guest access to moderator data, cloud backup/export, and cleanup-failure warning still require verification. No production operation was performed.


The moderator-navigation hotfix regression suite subsequently passed (#53302071241) on code commit `3bf85ce9782e4a8e17c39be7c858c6e0120d318f`. The matching disposable migration validation (#53302071186) was still running at the last inspection, so disposable integration is not yet confirmed for this follow-up patch.


The moderator-navigation hotfix now has successful regression and disposable integration evidence: #53302071241 and #53302071186 respectively. This confirms feature-branch technical validation only; it does not replace owner browser acceptance or production deployment verification.


### 2027-01-02 production read-only verification

Owner's latest deletion test is corroborated by the newest production account_deletion_prepared audit row: 2 posts removed, 0 retained, and one profile and role row deleted. Auth deletion is executed by the Edge Function before its success response, but no direct Auth read-back was done. One published anonymous image still exposes an account UUID through its Storage path; the feature-branch migration/fix is tested but not deployed. Remaining open items: genuine licence reconfirmation or unpublish for 3 legacy community posts; backup passphrase entropy/recoverability; owner same-profile browser-cache acceptance; storage quota/blocked-user/orphan cleanup; removed-post and outbox retention; moderator direct table-write restriction; self-service export; vendor DPA, OpenAI data-sharing and Auth-provider checks; Israeli legal review before scaling. All production inspection in this checkpoint was read-only.


## Owner-directed launch scope: critical-only (2027-01-02)

This decision supersedes any earlier wording that accidentally makes the entire audit backlog a launch gate.

**Only two technical privacy items are firm invite-only launch blockers:** (1) the demonstrated anonymous image Storage-path UUID leak (one live published row); (2) cloud-mode IndexedDB/localStorage retaining moderator/member data after sign-out (real shared-device exposure; implementation exists on feature branch but owner acceptance/integration remain).

**Conditional checks, not open-ended work:** verify backup artifact integrity/recoverability and cryptographic passphrase provenance; reconfirm rights for the three legacy posts or unpublish those specific posts; verify applicable vendor DPAs/transfer safeguards and OpenAI API data-sharing settings; confirm Google OAuth is the only enabled Auth provider. Escalate only if the check establishes an actual unmet requirement or exposure. Never share secrets.

**Post-launch checklist, not launch gates:** storage quotas/suspension guard/orphan cleanup; removed-post and terminal outbox retention; moderator direct-write hardening (defense-in-depth); self-service data export (manual requests remain handled meanwhile); Anki CSP/CDN fix; broader international legal/governance work before active expansion.

Triage standard: demonstrated material exposure, unauthorized access, unresolved rights for content still published, or a concrete applicable legal/contractual requirement. Do not block launch for theoretical risk, generic linter warnings, scalability or polish. Only the two confirmed technical issues require engineering remediation before invite-only release. The feature branch must still be reconciled with Solo and revalidated; no production action is authorized by this classification alone.
