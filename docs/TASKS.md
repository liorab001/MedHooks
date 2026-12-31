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
| OPS-DOMAIN-001 | P1 | Migrate public hosting URL to **Netlify free tier** (`https://medhooks.netlify.app/`) and verify live Google sign-in | Done | `https://medhooks.netlify.app/` returned `HTTP 200`; all 5 Edge Functions (`v8`/`v7`/`v9`/`v4`/`v7`) deployed & CORS-verified; owner reported GIS popup login succeeded live on 2026-12-31. The hosted Auth redirect allowlist is tracked separately in `AUTH-NETLIFY-001`. |
| DOC-NETLIFY-001 | P2 | Reconcile Netlify migration and backend setup docs with the live canonical hosting state | Done | Removed stale GitHub Pages-as-primary and pending-cutover claims; recorded the still-unverified hosted Supabase Auth URL settings separately. |
| OPS-RESTORE-001 | P1 | Complete encrypted backup restore in an isolated, free disposable Supabase environment | Done | [Restore drill run 52980109525](https://github.com/liorab001/MedHooks/actions/runs/52980109525): HMAC/decrypt, roles/schema/data, 9/9 RLS, anon base-table denial, 19 published projection rows, and private Storage bucket upload check passed. Auth users/identities remain outside backup scope. |
| OPS-RESTORE-ACL-001 | P1 | Match disposable target default ACLs to source before restore | Done | Runner revokes target public-schema default table/sequence/function privileges before dump replay; [run 52980109525](https://github.com/liorab001/MedHooks/actions/runs/52980109525) passed all anonymous access assertions without weakening them. |
| OPS-RESTORE-STORAGE-001 | P1 | Exercise non-empty Storage restore path when backup has zero images | Done | [Run 52980109525](https://github.com/liorab001/MedHooks/actions/runs/52980109525) uploaded a 68-byte synthetic PNG to disposable local Storage. The source backup had zero real objects; no production object was created. |

## Open / blocked

| DOMAIN-NAMECOM-001 | M-05 | P1 | Done | Owner's Name.com order confirmation screenshot shows `medhooks.app` registration complete, 1-year term, $0.00 total; free Domain Safe included. No optional paid SSL or Domain Safe Pro selected. Renewal shown as $26.99/year. |
| GITHUB-DOMAIN-VERIFY-001 | M-05 | P1 | Done | Owner confirmed profile-level domain verification (“Successfully verified medhooks.app”) and repository-level Pages custom-domain setting. GitHub automatically committed root `CNAME` containing `medhooks.app` on `Solo` in [commit 6003a76](https://github.com/liorab001/MedHooks/commit/6003a76bf34b9e4be4fc2fbbdcccacf9c964bb38). Keep challenge TXT record permanently. |
| NAME-DNS-001 | M-05 | P1 | In progress | GitHub account-level and repo-level custom-domain association are complete. At Name.com, inspect existing records, add four apex A records (`185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`) and `www` CNAME to `liorab001.github.io`. Remove only confirmed conflicting default website records; retain GitHub challenge TXT and all MX/unrelated TXT records. Await owner's DNS records screenshot before advising record deletions. |
| AUTH-ORIGIN-CUTOVER-001 | M-05 | P1 | Blocked | After GitHub Pages serves `https://medhooks.app/`, add exact origin to Google OAuth Authorized JavaScript origins, Supabase Auth Site URL/Redirect URLs, all five Edge Function CORS allowlists, and relevant CSP/metadata. Test GIS popup and OAuth redirect fallback before changing canonical URL; retain Netlify origin during transition. |

| DOMAIN-EUORG-001 | M-05 | P1 | Deferred | Superseded by the owner's successful $0 registration of `medhooks.app` through the GitHub Student offer. No EU.org account, DNS provider, or application is needed unless the new paid-renewal domain is later abandoned. |
| HOST-GHPAGES-CUSTOM-001 | M-05 | P1 | In progress | Migrate the existing public GitHub Pages site to owner-registered `medhooks.app`. First verify the domain at GitHub profile Settings → Pages using the GitHub-provided TXT record; then set the repo Pages custom domain; configure Name.com apex A records plus `www` CNAME; wait for HTTPS; update canonical metadata and Google/Supabase/Edge Function origins. Keep Netlify live until the new domain passes authenticated smoke tests. |

| QA-EDIT-001 | M-01 | P1 | In progress | Fix owner edits for both published and pending mnemonics; preserve owner/status guards; verify with regression test and live retest. |
| QA-REPORT-001 | M-01 / M-04 | P1 | In progress | Align report explanation min/max validation in the form and function; surface readable Edge Function validation errors; verify with regression test and live retest. |
| NETLIFY-BADGE-001 | M-05 | P2 | In progress | Owner registered `medhooks.app` for $0 first year and approved GitHub Pages custom-domain hosting. Keep Netlify production live until DNS, GitHub HTTPS, Google GIS sign-in, Supabase Auth/redirects, all Edge Function CORS allowlists, and authenticated smoke tests are verified. No paid upgrade or public URL switch without full acceptance. Depends on HOST-GHPAGES-CUSTOM-001. |

| ID | Parent mission | Priority | Status | Task and acceptance criteria |
|---|---|---|---|---|
| AUTH-NETLIFY-001 | M-01 / M-05 | P1 | In progress | Verify/update the **hosted Supabase Auth → URL Configuration**: Site URL `https://medhooks.netlify.app/`; Redirect URLs include `https://medhooks.netlify.app/**`. Keep the GitHub Pages redirect while the mirror is retained. The successful Google GIS popup sign-in does not verify the OAuth redirect fallback allowlist. |
| QA-LIVE-001 | M-01 | P1 | In progress | Owner reported the app is live and Google sign-in works. 2026-12-31 live smoke test exposed published-edit and report-form failures (tracked as QA-EDIT-001 and QA-REPORT-001); repeat edit/report after fixes, then verify submit, image upload, vote, moderate/delete. |
| AUTH-EXPORT-001 | M-04 | P2 | Open | Design user data export, account deletion, identity/session revocation, storage cleanup, moderation/audit retention, and legal-hold behavior. |
| MOD-TURNSTILE-001 | M-04 | P2 | Blocked | Add **Cloudflare Turnstile** (free tier) to anonymous reporting. Needs owner to create free Cloudflare Turnstile Site Key + Secret Key before live wiring. |
| MOD-NOTICES-001 | M-04 | P2 | Blocked | Add **Resend** (free tier) email notices with delivery status, retry handling, templates. Needs owner to create free Resend account/API key before live wiring. |
| MOD-STRIKES-001 | M-04 | P2 | Open | Define proportionate warnings, strikes, suspensions, and appeal/reinstatement workflow with immutable audit records. |
| OPS-OFFSITE-001 | M-05 | P2 | Open | Decide on a private off-site backup destination and retention policy beyond 28-day GitHub Actions artifacts. Keep encryption client-side and verify restores. |
| SEC-LEAKED-PASSWORD-001 | M-05 | P3 | Deferred | Reassess Supabase leaked-password protection only if email/password authentication is enabled. Current Email/password provider is disabled, so the advisor warning is not a current password-login exposure. |
| OPS-MONITORING-001 | M-05 | P2 | Open | Define actionable uptime/error monitoring, Edge Function alerting, backup-failure notification, and incident ownership. |
| CONTENT-REVISION-001 | M-04 | P2 | Open | Design published-post edit/version history, re-screening, and rollback before enabling live edits for ordinary contributors. |

## How to maintain this board

- Add a task before substantial work, including short operational fixes.
- Use one task ID per outcome. Split unrelated acceptance criteria into separate tasks.
- Add dependencies and evidence links. Never mark blocked work as done because a document exists.
- When a task changes status, append the reason/evidence and update the project-state or roadmap if the change affects current facts.
- Completed tasks remain here as history; do not erase them. Add a superseding task if new work is required.
