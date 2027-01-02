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

**Implementation design validated (2027-01-02; code not yet changed):** The live database contains exactly one active image post and one UUID-prefixed image path. `storage.objects.owner_id` exists as text. Supabase Storage assigns it from the signed-in user's JWT; a service-role/API-key-only copy has no owner. Use random, identity-independent keys such as `images/<random-uuid>.webp` for all new uploads. Restrict uploads to the reserved `images/<random-uuid>.<extension>` key format in Storage RLS (Storage assigns `owner_id` after upload); use `owner_id = auth.uid()::text` for subsequent owner reads/deletes and Edge Function ownership verification. Preserve author reads of service-role-migrated objects through a protected `mnemonics.author_id + image_path` ownership check; preserve moderator access and public reads only through the published projection. Update the server submission handler to accept a new path only when the matching Storage object is owned by the submitting user, while allowing an unchanged existing image path only when it matches that user's own existing post. Migrate existing object(s) using the Storage API (never direct DML on `storage.objects`): copy to a random key, update the base mnemonic row so the projection trigger updates, verify, then remove the old object. This avoids relying on the user UUID in any public image path.

- Ensure the public projection and all public/signed image URLs for anonymous published posts use identity-independent object keys.
- Prefer a distinct published-object namespace/key generated independently of the contributor's Auth UUID; preserve private original-object access rules.
- Ensure publication/copy is idempotent and failure-safe: do not expose a post until the safe published object exists and the audited approval succeeds.
- Rotate the one currently identified affected published anonymous image only after the code path is tested and an owner-approved production migration/runbook exists.
- Remove the interim legal-notice caveat only after production verification proves the UUID is no longer exposed.

**Acceptance:** synthetic tests prove anonymous and attributed posts from the same synthetic contributor cannot be linked by storage path; public projections/URLs contain no Auth UUID; private originals remain private; copy failure cannot publish or orphan an accessible public object; existing approved image reads still work.

**Launch relation:** release blocker until fixed and verified in production.

### Axis 2 — Shared-device browser privacy

**Task:** `PRIVACY-CLOUD-IDB-CACHE-001`

**Progress (2027-01-02):** Source fix implemented on this feature branch; CI run [#53295198044](https://github.com/liorab001/MedHooks/actions/runs/53295198044) passed 293/293 tests. Not production deployed or browser-accepted. Owner acceptance remains required after a separately approved release.

- Make legacy demo-state persistence/hydration a no-op in cloud mode for server-sourced mnemonic collections and moderator-only details.
- Disable the legacy demo JSON backup/export in cloud mode.
- Clear the relevant IndexedDB database on sign-out and account deletion, including failure-safe handling and cleanup of stale schema stores.
- Keep intended user preferences/bookmarks only where explicitly designed and disclosed; do not indiscriminately erase unrelated browser data.
- Verify moderator and ordinary-member paths on a shared-browser test profile.

**Acceptance:** after moderator hydration, bookmark/share/export attempts, sign-out and account deletion, a fresh signed-out session and direct IndexedDB inspection cannot recover cloud mnemonic rows, anonymous contributor identities or moderation reasons. Cloud functionality remains intact.

**Launch relation:** release blocker for shared-device privacy.

### Axis 3 — Source/production integrity and operational hardening

**Tasks:** `OPS-SOURCE-PARITY-002`, `STORAGE-QUOTA-GUARD-001`, `RETENTION-REMOVED-POSTS-001`, `ANKI-CSP-CDNJS-001`.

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

1. Inspect the current image publication/storage trigger, client URL signing, IndexedDB helpers and auth sign-out/deletion handlers on this branch.
2. Implement and test Axes 1 and 2 without production writes.
3. Reconcile Axis 3 source/migration parity using read-only evidence before editing migrations.
4. Prepare explicit production runbooks and stop for owner approval before any live storage/database/function change.
