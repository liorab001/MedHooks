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
| CI-001 | P1 | Ensure regression suite passes after branch, migration, and coordination changes | Done | Latest run [52965084396](https://github.com/liorab001/MedHooks/actions/runs/52965084396): 109 tests passed, 0 failed |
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

## Open / blocked

| DOMAIN-NAMECOM-001 | M-05 | P1 | Done | Owner's Name.com order confirmation screenshot shows `medhooks.app` registration complete, 1-year term, $0.00 total; free Domain Safe included. No optional paid SSL or Domain Safe Pro selected. Renewal shown as $26.99/year. |
| GITHUB-DOMAIN-VERIFY-001 | M-05 | P1 | Done | Owner confirmed profile-level domain verification (“Successfully verified medhooks.app”) and repository-level Pages custom-domain setting. GitHub automatically committed root `CNAME` containing `medhooks.app` on `Solo` in [commit 6003a76](https://github.com/liorab001/MedHooks/commit/6003a76bf34b9e4be4fc2fbbdcccacf9c964bb38). Keep challenge TXT record permanently. |
| NAME-DNS-001 | M-05 | P1 | Done | Owner's Name.com DNS CSV contained all four GitHub Pages apex A records, all four recommended IPv6 AAAA records, the `www` CNAME to `liorab001.github.io`, and the retained GitHub challenge TXT. GitHub Pages settings screenshot confirms “DNS check successful” and “Enforce HTTPS” checked. |
| AUTH-ORIGIN-CUTOVER-001 | M-05 | P1 | Done | Owner reports Google OAuth Authorized JavaScript origins and hosted Supabase Auth URL settings saved for apex + www; all five Edge Functions accept those origins. Five core flows were reported successful on `medhooks.app`. Dashboard settings are owner-reported, not independently read back. |

| DOMAIN-EUORG-001 | M-05 | P1 | Deferred | Superseded by the owner's successful $0 registration of `medhooks.app` through the GitHub Student offer. No EU.org account, DNS provider, or application is needed unless the new paid-renewal domain is later abandoned. |
| HOST-GHPAGES-CUSTOM-001 | M-05 | P1 | Done | Owner-reported homepage, auth configuration and five successful core-flow tests on `medhooks.app`; canonical metadata now points to the custom domain. Netlify is not treated as an operational fallback while credits are exhausted. |

| QA-EDIT-001 | M-01 | P1 | Done | Fix to the owner/status-scoped update deployed; the owner reports that the edit flow succeeded in the five-flow smoke test on `medhooks.app`. |
| QA-REPORT-001 | M-01 / M-04 | P1 | Done | Form minimum-length validation/readable errors and INSERT-only report persistence fix deployed; owner reports the report flow succeeded in the five-flow smoke test on `medhooks.app`. |
| NETLIFY-BADGE-001 | M-05 | P2 | Done | GitHub Pages custom domain `medhooks.app` is canonical, avoiding the Netlify badge without a paid upgrade. Netlify is currently credit-exhausted and cannot be relied on as a rollback host. |

| ID | Parent mission | Priority | Status | Task and acceptance criteria |
|---|---|---|---|---|
| AUTH-NETLIFY-001 | M-01 / M-05 | P1 | Done | Superseded as the primary origin by `medhooks.app`. Owner reports the hosted Supabase Auth Site URL / redirect list updated for apex + www. Netlify and legacy Pages origins remain allowed; no dashboard read-back is available. |
| QA-LIVE-001 | M-01 | P1 | Done | Owner reports five core app flows succeeded on `https://medhooks.app/`. This is owner-reported live QA; detailed browser traces were not exported to GitHub. Admin/moderator access is confirmed by the owner. |
| AUTH-EXPORT-001 | M-04 | P2 | Open | Design user data export, account deletion, identity/session revocation, storage cleanup, moderation/audit retention, and legal-hold behavior. |
| MOD-POLICY-001 | M-04 | P1 | Done | Published concise community rules, human-review expectations, proportionate actions, medical accuracy/copyright/spam/harassment/privacy rules and appeal contact in the app and `docs/moderation-policy.md`. |
| NETLIFY-CREDITS-001 | M-05 | P1 | Done | Read-only Netlify account inspection found one Free team and one MedHooks site; latest five production deploys were skipped with `account credit usage exceeded`. Netlify docs state 15 credits per successful production deploy and pause team sites at zero. Exact meter breakdown still needs the team's dashboard Credit usage breakdown. |
| MOD-ABUSE-001 | M-04 | P1 | In progress | Review and harden anonymous-report abuse controls, input limits, rate-limit fallbacks and server-side validation without storing raw IP data. Existing HMAC limits are 8/network/hour where an edge IP header exists and 3/email/day; maintain a safe fallback when it does not. |
| CONTENT-SEED-001 | M-01 | P2 | Open | Curate useful demo mnemonics and sample cards, label demo content clearly, verify educational quality and licensing, and make the examples useful to first-time visitors. |
| MOD-TURNSTILE-001 | M-04 | P2 | Blocked | Add Cloudflare Turnstile to anonymous reporting with server-side verification, fail-closed behavior and rate-limit retention. Requires owner-created site key and secret stored outside Git. |
| MOD-NOTICES-001 | M-04 | P2 | Blocked | Implement moderation-decision emails with idempotent events, durable delivery status, retries and safe templates. Requires an owner-approved sender/provider account and server-side API key. |
| MOD-STRIKES-001 | M-04 | P2 | Open | Design persistent, proportionate warnings/restrictions, suspensions, appeal/reinstatement state and immutable audit records; do not imply an automatic three-strike policy. |
| OPS-OFFSITE-001 | M-05 | P2 | Open | Choose independent private storage and retention beyond 28-day GitHub Actions artifacts; keep data encrypted before upload and verify restore. No paid destination without approval. |
| OPS-MONITORING-001 | M-05 | P1 | In progress | Implement no-cost uptime, Edge Function/HTTP error, scheduled backup-failure and deployment-health checks; document alert channels, thresholds, runbooks and ownership. |
| MOD-TURNSTILE-001 | M-04 | P2 | Blocked | Add Cloudflare Turnstile; requires owner-created site key and secret before live verification. |
| MOD-NOTICES-001 | M-04 | P2 | Blocked | Add decision emails with delivery status and retries; requires an owner-approved provider and sender/API key. |
| MOD-STRIKES-001 | M-04 | P2 | Open | Implement persistent, proportionate warnings/restrictions, suspensions, appeal/reinstatement lifecycle and audit records. |
| OPS-OFFSITE-001 | M-05 | P2 | Open | Choose private off-site backup storage and retention beyond 28-day GitHub artifacts; encrypt before upload and verify restores. |
| SEC-LEAKED-PASSWORD-001 | M-05 | P3 | Deferred | Reassess Supabase leaked-password protection only if email/password authentication is enabled. Current Email/password provider is disabled, so the advisor warning is not a current password-login exposure. |

| CONTENT-REVISION-001 | M-04 | P2 | Open | Design published-post edit/version history, re-screening, and rollback before enabling live edits for ordinary contributors. |

## How to maintain this board

- Add a task before substantial work, including short operational fixes.
- Use one task ID per outcome. Split unrelated acceptance criteria into separate tasks.
- Add dependencies and evidence links. Never mark blocked work as done because a document exists.
- When a task changes status, append the reason/evidence and update the project-state or roadmap if the change affects current facts.
- Completed tasks remain here as history; do not erase them. Add a superseding task if new work is required.
