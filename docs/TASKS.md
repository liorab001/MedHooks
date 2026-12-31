# Task board

_Last updated: 2026-12-31. Keep task IDs stable. Append evidence when status changes._

Status vocabulary: **Open**, **In progress**, **Blocked**, **Done**, **Deferred**. “Done” requires acceptance evidence; “deployed” and “live-verified” are separate claims.

## Completed

| ID | Priority | Scope | Status | Acceptance evidence |
|---|---|---|---|---|
| GIT-DEFAULT-001 | P1 | Promote `Solo` to default and current development/publishing branch | Done | GitHub repo metadata reports `default_branch: Solo`; Pages source confirmed by owner |
| OPS-BACKUP-001 | P1 | Enable direct scheduled and manual encrypted backup on `Solo` | Done | Workflow active; Monday 03:30 UTC schedule and manual dispatch in default branch |
| OPS-BACKUP-002 | P1 | Verify full database + Storage backup export, encryption, integrity sidecar, and artifact upload | Done | Run [52961480479](https://github.com/liorab001/MedHooks/actions/runs/52961480479) completed successfully; encrypted archive and HMAC sidecar verified inside artifact |
| DB-MIGRATION-001 | P1 | Reconcile checked-in migrations with live Supabase history | Done | 17/17 live records match `Solo` migration version prefixes and normalized SQL |
| DB-MIGRATION-002 | P1 | Record missing default-privilege hardening and unresolved-report retention as forward migrations | Done | Applied to Supabase as versions `20261231122431` and `20261231122440`; both migration files committed |
| CI-001 | P1 | Ensure regression suite passes after branch, migration, and coordination changes | Done | Verified regression run [53012314346](https://github.com/liorab001/MedHooks/actions/runs/53012314346): 121 tests passed, 0 failed; health check [53012314307](https://github.com/liorab001/MedHooks/actions/runs/53012314307) passed 4/4 probes |
| DOC-COORD-001 | P1 | Establish persistent multi-agent coordination files and protocol | Done | `AGENTS.md`, project state, roadmap, task board, decisions, journal, and mailbox added |
| OPS-BACKUP-003 | P1 | Dispatch backup workflow on `Solo` to verify real secret-backed HMAC/decrypt check and artifact upload | Done | Run [52966637788](https://github.com/liorab001/MedHooks/actions/runs/52966637788) on `Solo` succeeded (1m18s); `Verify encrypted backup integrity and contents` and artifact upload passed |
| GIT-PR-CLEANUP-001 | P2 | Triage and close superseded PR #2 (`feat/supabase-backend-auth-moderation` -> `main`) | Done | PR [#2](https://github.com/liorab001/MedHooks/pull/2) closed on 2026-12-31 with comment noting `Solo` is the active default branch |
| ORG-ARCH-001 | P1 | Produce design note for org visibility, affiliation, roles, identity adaptation, cross-org sharing, and leaving an org | Done | [org-architecture-design.md](./org-architecture-design.md) reviewed; decisions recorded in `DEC-007` and `DEC-008` (no schema changes applied) |
| I18N-001 | P1 | Produce design note for UI locale vs mnemonic language vs curriculum packs, RTL/Hebrew, search, and tag overlays | Done | [i18n-design.md](./i18n-design.md) reviewed; decisions recorded in `DEC-008` and `DEC-009` (no schema changes applied) |
| PRIV-LEGAL-001 | P1 | Publish operator label (`liorab001`) and contact email (`abk6.yt@gmail.com`) in privacy notice without personal phone/home address | Done | Updated `MedHooks - Community Mnemonics Hub Prototype.html` and `tests/cloud-integration.test.js` (`DEC-010`). Full legal/postal details deferred unless project becomes commercial/incorporated. |
| AUTH-GOOGLE-GIS-001 | P1 | Replace `supabase.co/auth/v1/callback` redirect prompt with \$0 on-demand Google Identity Services `signInWithIdToken` + SHA-256 nonce | Done | Implemented in `backend/supabase-client.js` and `MedHooks - Community Mnemonics Hub Prototype.html` with narrow CSP, COOP `same-origin-allow-popups`, redirect fallback, and 110 passing tests (`DEC-011`) |
| OPS-DOMAIN-001 | P1 | Provide a clean branded public URL and no-additional-fee hosting | Done | `https://medhooks.app/` is the canonical GitHub Pages custom domain on `Solo`; owner confirmed homepage load and five successful core-flow tests. Netlify remains in the team but its 300-credit Free allowance is exhausted. |
| DOC-NETLIFY-001 | P2 | Reconcile hosting, canonical-domain and backend setup documentation | Done | README, app metadata, `supabase/config.toml`, `docs/backend-setup.md` and `docs/netlify-migration.md` now identify `medhooks.app` as canonical and Netlify as credit-exhausted. |
| OPS-RESTORE-001 | P1 | Complete encrypted backup restore in an isolated, free disposable Supabase environment | Done | [Restore drill run 52980109525](https://github.com/liorab001/MedHooks/actions/runs/52980109525): HMAC/decrypt, roles/schema/data, 9/9 RLS, anon base-table denial, 19 published projection rows, and private Storage bucket upload check passed. Auth users/identities remain outside backup scope. |
| OPS-RESTORE-ACL-001 | P1 | Match disposable target default ACLs to source before restore | Done | Runner revokes target public-schema default table/sequence/function privileges before dump replay; [run 52980109525](https://github.com/liorab001/MedHooks/actions/runs/52980109525) passed all anonymous access assertions without weakening them. |
| OPS-RESTORE-STORAGE-001 | P1 | Exercise non-empty Storage restore path when backup has zero images | Done | [Run 52980109525](https://github.com/liorab001/MedHooks/actions/runs/52980109525) uploaded a 68-byte synthetic PNG to disposable local Storage. The source backup had zero real objects; no production object was created. |
| OPS-RESTORE-REGRESSION-001 | P1 | Stabilize the automated restore drill against the latest encrypted backup after recent changes. Preserve strict data import, 9/9 RLS, anonymous private-table denial, public projection, and private Storage fixture checks. | Done | Restore run [53011622850](https://github.com/liorab001/MedHooks/actions/runs/53011622850) on commit 55169b0d succeeded: HMAC/decrypt; roles/schema/data restored strictly; 9/9 RLS; anonymous base-table denial; 19 published projection rows; private bucket fixture check. Root cause was CLI v2.122.1 starting GoTrue v2.197.0, which lacked Auth-managed custom_oauth_providers; backup and restore workflows now pin CLI 3.8.0, and the isolated stack excludes mailpit. |

## Open / blocked

| ID | Parent mission | Priority | Status | Task and acceptance criteria |
|---|---|---|---|---|
| DOMAIN-NAMECOM-001 | M-05 | P1 | Done | Owner's Name.com order confirmation shows `medhooks.app` registered for one year at $0.00; renewal shown as $26.99/year; no paid add-ons selected. |
| GITHUB-DOMAIN-VERIFY-001 | M-05 | P1 | Done | Owner verified profile-level domain ownership and saved repo-level Pages domain. Root `CNAME` contains `medhooks.app` (commit `6003a76`). |
| NAME-DNS-001 | M-05 | P1 | Done | Name.com DNS export showed GitHub Pages A/AAAA, `www` CNAME, and retained challenge TXT; GitHub DNS and Enforce HTTPS checks passed. |
| AUTH-ORIGIN-CUTOVER-001 | M-05 | P1 | Done | Owner reports Google OAuth origins and hosted Supabase Auth Site URL/redirect settings saved for apex + www; all five Edge Functions accept those origins. Five core flows owner-reported successful. |
| DOMAIN-EUORG-001 | M-05 | P1 | Deferred | Superseded by $0 first-year `medhooks.app` registration; no EU.org account/DNS setup required. |
| HOST-GHPAGES-CUSTOM-001 | M-05 | P1 | Done | Owner reports homepage, auth configuration and five core-flow checks succeeded on `medhooks.app`; canonical metadata now points to the custom domain. |
| QA-EDIT-001 | M-01 | P1 | Done | Owner/status-scoped edit fix deployed; owner reports the edit flow succeeded in the five-flow smoke test on `medhooks.app`. |
| QA-REPORT-001 | M-01 / M-04 | P1 | In progress | The earlier UI validation and INSERT-only grant fix is deployed; a source audit found active v9 still used `.select()` after INSERT despite `service_role` lacking SELECT. Corrected and deployed v10 with plain INSERT and a 16 KiB request cap. Needs a fresh report submission after v10 to confirm live persistence. |
| NETLIFY-BADGE-001 | M-05 | P2 | Done | GitHub Pages custom domain avoids Netlify-injected badge without a paid upgrade. Netlify is credit-exhausted and not a dependable rollback host. |
| AUTH-NETLIFY-001 | M-01 / M-05 | P1 | Done | Superseded as primary origin by `medhooks.app`; owner reports hosted Supabase Auth URLs updated for apex + www. Legacy Netlify/GitHub Pages origins remain allowed. |
| QA-LIVE-001 | M-01 | P1 | Done | Owner reports five core app flows succeeded on `https://medhooks.app/`; detailed browser traces were not exported. Admin/moderator access is confirmed by owner. |
| AUTH-EXPORT-001 | M-04 | P2 | Open | Design user data export/deletion, identity/session revocation, Storage cleanup, moderation/audit retention and legal-hold behavior. |
| MOD-POLICY-001 | M-04 | P1 | Done | Published concise community rules, human-review expectations, proportionate actions, medical accuracy/copyright/spam/harassment/privacy rules and appeal contact in app and `docs/moderation-policy.md`. |
| NETLIFY-CREDITS-001 | M-05 | P1 | Done | Read-only account lookup found one Free team and one MedHooks site; latest five production deploys skipped with `account credit usage exceeded`. Owner subsequently switched **Builds are on** off in Netlify Build and deploy settings; the UI confirms the existing deployment keeps running and future pushes will not trigger builds. Account cancellation/upgrade was not performed. |
| MOD-ABUSE-001 | M-04 | P1 | In progress | Review and harden anonymous-report abuse controls, input bounds, rate-limit fallbacks and server-side validation without storing raw IPs. Existing HMAC limits are 8/network/hour where edge IP header exists and 3/email/day. |
| CONTENT-SEED-001 | M-01 | P2 | Done | Added 7 original, reference-linked curated demos in `20261231190500_add_curated_medical_demo_samples.sql`; live migration recorded as `20261231180035`. The public demo library is now 23 cards (up from 16). Owner-scoped admin seed, `is_demo=true`, anonymous public author, CC-BY-SA-4.0, published projection verified. GitHub CI [53012897988](https://github.com/liorab001/MedHooks/actions/runs/53012897988) passed 122/122. |
| MOD-TURNSTILE-001 | M-04 | P2 | Blocked | Client widget, lazy-load/CSP, server-side hostname-checked Siteverify and fail-closed enforcement are implemented, regression-tested and deployed in `submit-report` v11. Disabled by default. To enable, owner must create a Free widget for `medhooks.app` and `www.medhooks.app`, then configure its public site key in browser config and secret in Supabase; only then set both enable flags. |
| MOD-NOTICES-001 | M-04 | P2 | Blocked | Resend Free email pipeline prepared in `docs/email-notification-setup.md`: private outbox migration, report/contributor triggers, JWT-protected worker, safe templates, idempotency, capped 80 reserved sends per rolling 24 hours with serialized quota claims, retries and a 5-minute scheduler gated by `MODERATION_EMAILS_ENABLED`. Not applied/deployed until owner verifies `notifications.medhooks.app`, configures 3 Supabase secrets and updates the privacy notice. No paid plan or pay-as-you-go. |
| MOD-STRIKES-001 | M-04 | P2 | Open | Design persistent, proportionate warnings/restrictions, suspensions, appeal/reinstatement state and immutable audit records; do not imply an automatic three-strike policy. |
| OPS-OFFSITE-001 | M-05 | P2 | Open | Choose independent private storage and retention beyond 28-day GitHub Actions artifacts; encrypt before upload and verify restore. No paid destination without approval. |
| OPS-MONITORING-001 | M-05 | P1 | In progress | No-cost `.github/workflows/health-check.yml` runs on Solo pushes and every 30 minutes. Production run [53012898005](https://github.com/liorab001/MedHooks/actions/runs/53012898005) passed all 4 checks: GitHub Pages homepage, Supabase public browse, report CORS preflight and encrypted-backup freshness. GitHub Actions failure-email notification preferences remain an owner-account setting. |
| SEC-LEAKED-PASSWORD-001 | M-05 | P3 | Deferred | Reassess Supabase leaked-password protection only if email/password auth is enabled; current Google-only login leaves password-provider warning inapplicable. |
| CONTENT-REVISION-001 | M-04 | P2 | Open | Design published-post edit/version history, re-screening and rollback before enabling published edits for ordinary contributors. |

## How to maintain this board

- Add a task before substantial work, including short operational fixes.
- Use one task ID per outcome. Split unrelated acceptance criteria into separate tasks.
- Add dependencies and evidence links. Never mark blocked work as done because a document exists.
- When a task changes status, append the reason/evidence and update the project-state or roadmap if the change affects current facts.
- Completed tasks remain here as history; do not erase them. Add a superseding task if new work is required.
