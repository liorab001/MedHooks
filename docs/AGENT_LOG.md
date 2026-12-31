# Agent work journal

**Append-only record.** Add a new dated entry after every meaningful work session. Do not rewrite old entries to make them look cleaner; add a correction entry if needed.

Each entry should record: UTC date/time, agent/session, task IDs, summary, changed files or database objects, commit SHA, checks actually run, result, and handoff/blockers. Never place secrets or personal data here.

## 2026-12-31 — Branch promotion and backup activation
- **Agent:** ChatGPT engineering session
- **Tasks:** GIT-DEFAULT-001, OPS-BACKUP-001, OPS-BACKUP-002
- **Work:** Added direct `workflow_dispatch` and weekly Monday 03:30 UTC schedule to the reusable backup workflow on `Solo`, retaining `workflow_call` for compatibility with the legacy `main` wrapper. Verified the repository default branch is `Solo`.
- **Commit:** `8cd7c190307f9f1047a81503505f8dae621dd198`
- **Checks:** Full encrypted backup run [52961480479](https://github.com/liorab001/MedHooks/actions/runs/52961480479) completed successfully; database export, Storage export, encryption, integrity sidecar, and artifact upload passed. Artifact expires 2027-01-28.
- **Handoff:** Restore drill remains outstanding; Auth identities are not in the archive.

## 2026-12-31 — Repository and Supabase audit
- **Agent:** ChatGPT engineering session
- **Tasks:** DB-MIGRATION-001, DB-MIGRATION-002, QA-LIVE-001, OPS-RESTORE-001
- **Work:** Confirmed default branch `Solo`; checked all three GitHub Actions workflows; checked Supabase project health, 9 public-table RLS flags, private Storage bucket, active cron cleanup job, deployed function versions/source, migration records, and recent logs. Identified migration filename/statement drift and stale documentation.
- **Findings:** Deployed Edge Function source matched `Solo` for all five functions plus the patrol helper. Historical logs contained older `submit-mnemonic` version 4 permission/503 errors; latest deployed version 7 has matching repository source. A fresh authenticated end-to-end user submission still needs real-account verification.
- **Checks:** Supabase reported `ACTIVE_HEALTHY`; security/performance/health checks completed. All 9 exposed application tables had RLS enabled. The current retention function preserves pending reports; no restore drill has been completed.
- **Handoff:** Reconcile migration history before any future production push. Do not run destructive migrations against production as a shortcut.

## 2026-12-31 — Migration history reconciliation
- **Agent:** ChatGPT engineering session
- **Tasks:** DB-MIGRATION-001, DB-MIGRATION-002
- **Work:** Rebuilt the 15 historical migration files from the exact live Supabase migration statements and timestamp versions, preserving immutable history. Added two forward migrations for default structural-privilege revocation and preserving unresolved report retention.
- **Database changes:** Applied `revoke_default_structural_privileges` (version `20261231122431`) and `preserve_unresolved_report_retention` (version `20261231122440`) through the Supabase migration tool. No table data was deleted or rewritten.
- **Repository commit:** `aff94e1a8215b75e9ec4225c50da09ef129db23f`
- **Verification:** Compared all 17 remote migration versions with the 17 checked-in migration files and normalized SQL; all 17 version and SQL comparisons passed.
- **Handoff:** Check the new CI run and preserve the migration immutability rule.

## 2026-12-31 — Agent coordination system and project documentation
- **Agent:** ChatGPT engineering session
- **Tasks:** DOC-COORD-001
- **Work:** Added `AGENTS.md`, project-state, roadmap, task board, decision log, append-only journal, and agent mailbox. Reworked README as the human/agent entry point and corrected stale claims about `main`, moderation, and backup status.
- **Checks:** Pending CI run for the commit that introduces these documents.
- **Handoff:** Every subsequent agent must read these files and append task/log/message updates rather than relying on a chat summary.

## 2026-12-31 — Final post-migration and coordination verification
- **Agent:** ChatGPT engineering session
- **Tasks:** DB-MIGRATION-001, DB-MIGRATION-002, CI-001, DOC-COORD-001
- **Work:** Re-checked live Supabase after both follow-up migrations. The project remains `ACTIVE_HEALTHY`; all 17 migrations are recorded, all 9 exposed application tables have RLS enabled, the daily cleanup cron is active, and the live retention function preserves pending reports while expiring resolved reports/audit records according to the policy.
- **Repository:** Added the persistent agent protocol, roadmap, task board, decision log, work journal, mailbox, and updated README/operations docs. Added a pre-upload backup verifier and synthetic valid/tampered archive test.
- **Commit snapshot:** `a660c7cbb7a5c3dc4d2e67646670480c6eff74c3`.
- **CI:** [Run 52965084396](https://github.com/liorab001/MedHooks/actions/runs/52965084396) passed 109/109 tests, 0 failed.
- **Still open:** The new backup verifier has not yet run against the real GitHub secrets; a full restore drill still requires an isolated environment and cost approval; a real signed-in submission journey still requires the owner's Google session.

## 2026-12-31 — Live backup verifier run, PR #2 triage, and design notes
- **Agent:** Antigravity engineering session
- **Tasks:** OPS-BACKUP-003, GIT-PR-CLEANUP-001, ORG-ARCH-001, I18N-001
- **Work:** Dispatched `backup.yml` on `Solo` and confirmed the live secret-backed verifier step passes end to end. Closed superseded open PR `#2` (`feat/supabase-backend-auth-moderation` → `main`). Drafted `docs/org-architecture-design.md` (`ORG-ARCH-001`) and `docs/i18n-design.md` (`I18N-001`) with no production schema changes. Updated `docs/PROJECT_STATE.md` and `docs/TASKS.md`.
- **Files changed:** `docs/org-architecture-design.md`, `docs/i18n-design.md`, `docs/PROJECT_STATE.md`, `docs/TASKS.md`, `docs/AGENT_LOG.md`, `docs/AGENT_MESSAGES.md`.
- **Checks:** Encrypted backup run [52966637788](https://github.com/liorab001/MedHooks/actions/runs/52966637788) on `Solo` completed `success` in 1m18s (including `Verify encrypted backup integrity and contents` and `Store encrypted backup artifact`). Local `npm test` passed 109/109 (re-verified below after doc updates).
- **Note:** GitHub Actions emitted a non-blocking Node.js 20 deprecation annotation for `actions/checkout@v4`, `actions/setup-node@v4`, `actions/upload-artifact@v4`, and `supabase/setup-cli@v1` being forced onto Node.js 24.
- **Handoff / blockers:** Owner review needed on `ORG-ARCH-001` and `I18N-001` design notes. `OPS-RESTORE-001`, `QA-LIVE-001`, and `PRIV-LEGAL-001` remain blocked on owner-dependent inputs/approvals.

## 2026-12-31 — Clarify student-organization scope (`DEC-007`)
- **Agent:** Antigravity engineering session
- **Tasks:** ORG-ARCH-001
- **Work:** Updated `README.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, `docs/org-architecture-design.md`, and added `DEC-007` in `docs/DECISIONS.md` to make clear that MedHooks is **not** currently aiming to partner with a specific university; the primary practical partner scenario is optionally integrating with a **student organization's website** that already manages its own users. Recorded deferred affiliation badges and OpenAI moderation parity for `org_only` posts.
- **Files changed:** `README.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, `docs/org-architecture-design.md`, `docs/DECISIONS.md`, `docs/AGENT_LOG.md`, `docs/AGENT_MESSAGES.md`.
- **Checks:** `npm test` run after edits (result recorded below).

## 2026-12-31 — Record design decisions (`DEC-008`) and close design tasks
- **Agent:** Antigravity engineering session
- **Tasks:** ORG-ARCH-001, I18N-001
- **Work:** Recorded `DEC-008` in `docs/DECISIONS.md` (30-day export grace period, Hebrew `he` as first non-English UI locale, simple EN/HE toggle now with collapsed toggleable list once more languages are added, tag-label approval deferred to maintainers/moderators). Updated `docs/org-architecture-design.md`, `docs/i18n-design.md`, and marked both design tasks **Done** in `docs/TASKS.md`. Confirmed the earlier `M-03` heading test failure was fixed in `594658d`.
- **Files changed:** `docs/org-architecture-design.md`, `docs/i18n-design.md`, `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/AGENT_LOG.md`.
- **Checks:** `npm test` passed 109/109 (run before commit).

## 2026-12-31 — Tags stay English-only (`DEC-009`)
- **Agent:** Antigravity engineering session
- **Tasks:** I18N-001
- **Work:** Recorded `DEC-009` in `docs/DECISIONS.md` (superseding item 4 of `DEC-008`) and updated `docs/i18n-design.md` to confirm that tags remain English-only with no `tag_labels` translation overlays.
- **Files changed:** `docs/i18n-design.md`, `docs/DECISIONS.md`, `docs/AGENT_LOG.md`.
- **Checks:** `npm test` passed 109/109.

## 2026-12-31 — Privacy notice update (`PRIV-LEGAL-001`), Netlify prep (`OPS-DOMAIN-001`), and zero-cost rule (`DEC-010`)
- **Agent:** Antigravity engineering session
- **Tasks:** PRIV-LEGAL-001, OPS-DOMAIN-001, MOD-TURNSTILE-001, MOD-NOTICES-001
- **Work:** Updated the privacy notice in `MedHooks - Community Mnemonics Hub Prototype.html` to publish operator label `liorab001` and contact email `abk6.yt@gmail.com` (no personal phone/home address) and updated `tests/cloud-integration.test.js`. Added `netlify.toml` and `docs/netlify-migration.md` for migrating to Netlify's free tier without breaking GitHub Pages during transition. Recorded `DEC-010` (\$0 constraint, Netlify target, privacy operator label) in `docs/DECISIONS.md` and updated `docs/TASKS.md` and `docs/PROJECT_STATE.md`.
- **Files changed:** `MedHooks - Community Mnemonics Hub Prototype.html`, `tests/cloud-integration.test.js`, `netlify.toml`, `docs/netlify-migration.md`, `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/AGENT_LOG.md`.
- **Checks:** `npm test` run before commit (result recorded below).
- **Handoff / blockers:** Owner creates free Netlify site from `Solo` and shares URL to complete cutover (OAuth, Supabase redirect URLs, Edge Function CORS, canonical/OG tags). Free Cloudflare Turnstile keys and Resend API key needed when ready for `MOD-TURNSTILE-001` and `MOD-NOTICES-001`.

## 2026-12-31 — Wire and deploy `medhooks.netlify.app` across repo and live Edge Functions (`OPS-DOMAIN-001`)
- **Agent:** Antigravity engineering session
- **Tasks:** OPS-DOMAIN-001
- **Work:** Updated `allowedOrigins` in all 5 Edge Functions to include `https://medhooks.netlify.app` alongside `https://liorab001.github.io`, and deployed all 5 live to Supabase (`submit-mnemonic` v8, `submit-report` v7, `mnemonic-patrol` v9, `delete-mnemonic` v4, `ai-moderate` v7). Updated `supabase/config.toml`, canonical/OG/Twitter URLs in `index.html` and `MedHooks - Community Mnemonics Hub Prototype.html`, privacy notice hosting disclosures, `README.md`, `docs/PROJECT_STATE.md`, `docs/backend-setup.md`, `docs/netlify-migration.md`, and `tests/cloud-integration.test.js`.
- **Important live finding:** `curl -sIL https://medhooks.netlify.app/` returned `HTTP/2 401` (`app.netlify.com/edge-access`), indicating Netlify Visitor Access / team login protection is enabled by default on the new site and must be switched to **Public** in the Netlify UI.
- **Checks:** Live `OPTIONS` CORS preflight with `Origin: https://medhooks.netlify.app` verified against deployed Edge Functions; `npm test` passed 109/109.
- **Remaining manual steps:** Owner sets Netlify Visitor Access to Public, adds `https://medhooks.netlify.app` to Google Cloud OAuth Authorized JS Origins, and adds `https://medhooks.netlify.app/` + `https://medhooks.netlify.app/**` in Supabase Auth URL Configuration.

## 2026-12-31 — Switch Google login to on-demand GIS `signInWithIdToken` with SHA-256 nonce (`AUTH-GOOGLE-GIS-001`, `DEC-011`)
- **Agent:** Antigravity engineering session
- **Tasks:** AUTH-GOOGLE-GIS-001, OPS-DOMAIN-001
- **Work:** Verified `https://medhooks.netlify.app/` now returns `HTTP 200` publicly. Implemented on-demand Google Identity Services (`accounts.google.com/gsi/client`) popup sign-in paired with `supabase.auth.signInWithIdToken({ provider: 'google', token, nonce: rawNonce })` and a fresh 256-bit random `rawNonce` / `SHA-256` `hashedNonce` pair so Google's sign-in dialog displays `MedHooks` / `medhooks.netlify.app` instead of `nyfmtjewncporixcowcf.supabase.co` at \$0 cost. Preserved `signInWithOAuth` as an explicit fallback link for popup/script-blocked browsers. Added narrow GIS CSP paths, `Cross-Origin-Opener-Policy = "same-origin-allow-popups"` in `netlify.toml`, updated privacy notice disclosure (GIS loaded only when opening sign-in, zero requests during anonymous browsing), added security/privacy regression test in `tests/cloud-integration.test.js`, and recorded `DEC-011`.
- **Files changed:** `backend/supabase-config.js`, `backend/supabase-config.example.js`, `backend/supabase-client.js`, `netlify.toml`, `MedHooks - Community Mnemonics Hub Prototype.html`, `tests/cloud-integration.test.js`, `docs/DECISIONS.md`, `docs/PROJECT_STATE.md`, `docs/TASKS.md`, `docs/AGENT_LOG.md`.
- **Checks:** `npm test` passed 110/110.


## 2026-12-31 14:15 UTC — Restore-drill ACL diagnosis, Storage fixture coverage, and Netlify/Auth documentation correction
- **Agent:** ChatGPT engineering session
- **Tasks:** OPS-RESTORE-001, OPS-RESTORE-ACL-001, OPS-RESTORE-STORAGE-001, AUTH-NETLIFY-001, DOC-NETLIFY-001
- **Work:** Inspected restore-drill run [52975980135](https://github.com/liorab001/MedHooks/actions/runs/52975980135) and traced the failure to the disposable local Supabase target's broader public-schema default privileges. This matches [Supabase's restore guidance](https://supabase.com/docs/guides/self-hosting/restore-from-platform). A read-only query against live Supabase confirms anonymous SELECT is denied on the private base tables checked. Updated the restore runner to revoke target default table/sequence/function privileges before replaying the dump, without weakening the assertions. Added a 1×1 synthetic PNG fixture to the temporary extracted backup manifest so the local Storage API receives a non-empty upload even when the live manifest has zero objects. Added push-triggered restore CI for changes to restore logic, Storage helpers, verifier, or migrations. Corrected stale Netlify/GitHub Pages documentation and explicitly separated the repository config from the hosted Supabase Auth URL setting.
- **Files changed:** `scripts/run-restore-drill.mjs`, `.github/workflows/restore-drill.yml`, `tests/cloud-integration.test.js`, `docs/backup-and-restore.md`, `docs/PROJECT_STATE.md`, `docs/TASKS.md`, `docs/netlify-migration.md`, `docs/backend-setup.md`, `README.md`, `docs/AGENT_LOG.md`, `docs/AGENT_MESSAGES.md`.
- **Production/database changes:** None. No production SQL, Edge Functions, Supabase settings, Netlify settings, or secrets were changed.
- **Commits:** Restore runner/tests/workflow: [`2c120c6`](https://github.com/liorab001/MedHooks/commit/2c120c6245cc0a4fb8e867fd69698df580f6cc25). Operational documentation and task tracking: [`5c101f6`](https://github.com/liorab001/MedHooks/commit/5c101f65d67a31ef983722e78a723946deabe8f2). This journal/mailbox append is the current documentation-only follow-up commit.
- **Checks:** Live Supabase privilege query confirmed `anon` lacks SELECT on `mnemonics`, `profiles`, `reports`, and `user_roles`. Corrected Tests and isolated restore-drill runs were triggered by commit `2c120c6`; see [Tests run](https://github.com/liorab001/MedHooks/actions/runs/52979581864) and [restore drill](https://github.com/liorab001/MedHooks/actions/runs/52979581769). Their conclusions are being checked separately.
- **Handoff:** Keep anonymous ACL assertions strict. Inspect the Tests and Isolated MedHooks restore drill runs; do not mark restore complete until the corrected run passes. Owner must verify hosted Supabase Auth → URL Configuration (Site URL `https://medhooks.netlify.app/`, Redirect URLs include `https://medhooks.netlify.app/**`; keep the GitHub Pages mirror URL while retained). GIS popup success does not prove that redirect allowlist. No Netlify MCP action was exposed in this session's connected tool inventory.


## 2026-12-31 14:20 UTC — Isolated encrypted restore drill passed; operational handoff narrowed
- **Agent:** ChatGPT engineering session
- **Tasks:** OPS-RESTORE-001, OPS-RESTORE-ACL-001, OPS-RESTORE-STORAGE-001, AUTH-NETLIFY-001, QA-LIVE-001
- **Work:** Completed the first successful isolated restore drill from the encrypted production backup artifact into an ephemeral local Supabase Docker stack. The runner now normalizes destination default privileges before replaying the dump and uses a synthetic PNG in the temporary extracted manifest to exercise non-empty Storage upload. The original security checks remain strict. Updated the restore runbook, project state, task board, and README with the verified outcome and limitations.
- **Verified results:** [Restore drill run 52980109525](https://github.com/liorab001/MedHooks/actions/runs/52980109525) succeeded: HMAC/decryption passed; roles, schema, and data restored directly; all 9/9 expected public app tables retained RLS; anonymous base-table access was denied; the sanitized public projection returned 19 rows; the private Storage bucket remained private and accepted 1 synthetic object (68 bytes). [Tests run 52980109568](https://github.com/liorab001/MedHooks/actions/runs/52980109568) passed 110/110; [GitHub Pages build/deployment run 52980107633](https://github.com/liorab001/MedHooks/actions/runs/52980107633) succeeded.
- **Backup limitation:** The source Storage manifest had zero real objects, so no user image was recovered in this drill. The synthetic object was added only to a temporary extracted copy and uploaded only to the disposable local bucket. Supabase Auth users, OAuth identities, sessions, refresh tokens, and MFA secrets remain outside the archive.
- **Commits:** Restore runner and CI correction: [`2c120c6`](https://github.com/liorab001/MedHooks/commit/2c120c6245cc0a4fb8e867fd69698df580f6cc25), syntax fix: [`7cbe156`](https://github.com/liorab001/MedHooks/commit/7cbe1569ae36717fce0dc9018840b2683bb0a53d), test wording correction: [`6530b97`](https://github.com/liorab001/MedHooks/commit/6530b97aabe299659c907a63b90f2cb8fe9776c1), final restore-label cleanup: [`3a4e137`](https://github.com/liorab001/MedHooks/commit/3a4e137b3096bd0a94b9841fbab5bd6294172a03). Documentation and task-board updates were recorded across `5c101f6`, `8040d00`, and the current coordination commit.
- **Production/database changes:** None. No production SQL, Edge Functions, Supabase settings, Netlify settings, or secrets were changed during this restore work.
- **Handoff:** `OPS-RESTORE-001` and its ACL/Storage child tasks are complete for the documented backup scope. Owner still needs to verify hosted Supabase Auth → URL Configuration: Site URL `https://medhooks.netlify.app/`, Redirect URLs include `https://medhooks.netlify.app/**`; keep the GitHub Pages redirect while the mirror is retained. The successful GIS popup login does not prove the redirect allowlist. `QA-LIVE-001` also remains open for the full authenticated submit/edit/upload/vote/report/moderate/delete journey. A Netlify MCP action was not exposed in this session's connected tool inventory.


## 2026-12-31 14:20 UTC — Align coordination regression assertion with completed restore state
- **Agent:** ChatGPT engineering session
- **Tasks:** CI-001, OPS-RESTORE-001
- **Work:** The latest docs commit correctly changed the README backup status to “isolated restore drill passed”, but an existing collaboration test only accepted the earlier in-progress states. Updated the assertion to accept the completed state as well.
- **Files changed:** `tests/agent-collaboration.test.js`.
- **Checks:** Prior final runner logic has a successful restore in [run 52980109525](https://github.com/liorab001/MedHooks/actions/runs/52980109525), 110/110 tests in [run 52980109568](https://github.com/liorab001/MedHooks/actions/runs/52980109568), and a successful Pages deployment in [run 52980107633](https://github.com/liorab001/MedHooks/actions/runs/52980107633). The updated assertion's CI run [52980628077](https://github.com/liorab001/MedHooks/actions/runs/52980628077) is running.
- **Commit:** [`2897c82`](https://github.com/liorab001/MedHooks/commit/2897c8230eeee26ce1409bcc88c79b9ea4db9462).
- **Handoff:** Inspect the updated tests run and Pages deployment. Do not treat the earlier 109/110 failure as application regression; it was a stale documentation-state assertion. Owner checks AUTH-NETLIFY-001 and QA-LIVE-001 remain outstanding.


## 2026-12-31 14:55:55 UTC — Fix published-post edit guard and report form validation
- **Agent:** ChatGPT engineering session
- **Tasks:** QA-EDIT-001, QA-REPORT-001, QA-LIVE-001, NETLIFY-BADGE-001
- **Work:** Matched the owner's 2026-12-31 mobile QA screenshots to live Supabase logs. The edit attempts failed because the deployed submit function accepted both `pending_review` and `published` at lookup but filtered the final update to `pending_review` only; logs confirmed PostgREST found no row for `.single()`. The report attempts returned HTTP 400 because the explanation was only three characters while the server requires 10–3,000; the client form lacked `minlength` and the SDK wrapper hid the response JSON.
- **Files changed:** `supabase/functions/submit-mnemonic/index.ts`, `backend/supabase-client.js`, `MedHooks - Community Mnemonics Hub Prototype.html`, `tests/live-qa-regressions.test.js`, `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/AGENT_LOG.md`, `docs/AGENT_MESSAGES.md`.
- **Fixes:** Allow the edit update query to match only the same owner's existing `pending_review` or `published` row; keep server-side re-screening and ownership checks. Add the 10-character minimum to the report textarea with explanatory hint; preserve server validation and surface the Edge Function's JSON error message in the UI.
- **Netlify badge:** Verified the team is Free and was created on 2026-12-31. Official Netlify docs say the global badge toggle is locked on Free teams created on/after 2026-10-30. No upgrade or host switch was made; owner decision remains open.
- **Checks:** Regression test and full CI run to be recorded after commit. Supabase source was compared with deployed `submit-mnemonic` v8 before making changes; production function deployment will be verified separately. No production SQL/migrations or user data were modified.
- **Handoff:** Owner must repeat a published-post edit and submit a report with at least 10 explanatory characters after deployment. The screenshot's too-short report was rejected and not stored. Do not mark QA complete without that live retest. Do not hide the badge through CSS: choose whether to retain the Netlify badge, approve a paid plan, or move to the existing GitHub Pages mirror.


## 2026-12-31 15:10 UTC — Deploy report INSERT-only correction and record owner edit retest
- **Agent:** ChatGPT engineering session
- **Tasks:** QA-EDIT-001, QA-REPORT-001, QA-REPORT-002, QA-LIVE-001, NETLIFY-BADGE-001
- **Owner feedback:** Owner confirmed published mnemonic editing now works. A follow-up report passed form validation but still failed.
- **Diagnosis:** Live Supabase `function_logs` recorded `Report insert failed permission denied for table reports`. `information_schema.role_table_grants` showed `service_role` has INSERT but not SELECT on `public.reports`. The function appended `.select("id").single()` to an insert, which required SELECT on a private table only to return an identifier unused by the frontend.
- **Fix/deployment:** Removed the select/read-back; the Edge Function now performs a plain insert and returns `{ received: true }`. Deployed to Supabase as `submit-report` **version 8**, `verify_jwt=false` preserved. Read back deployed source; verified the response and plain insert. A read-only privilege query reconfirmed service_role INSERT=true, SELECT=false; anon SELECT=false. No grant/RLS/schema change was performed.
- **Tests:** [GitHub Actions run 52987531215](https://github.com/liorab001/MedHooks/actions/runs/52987531215) passed **114/114** tests (0 failures), including the new regression that locks down INSERT-only report intake and forbids read-back.
- **Files changed:** `supabase/functions/submit-report/index.ts`, `tests/live-qa-regressions.test.js`, `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/AGENT_LOG.md`, `docs/AGENT_MESSAGES.md`.
- **Still unverified:** Owner must submit one live report after v8; confirm HTTP 200 and visibility in moderator queue. Do not mark the report flow complete until this happens.
- **Hosting decision:** Current Netlify Free team was created after the cutoff, so the badge cannot be disabled globally on that plan. The existing GitHub Pages mirror is the $0 alternative; no cutover was performed without owner approval.


## 2026-12-31 15:18 UTC — Plan $0 EU.org branded domain and GitHub Pages cutover
- **Agent:** ChatGPT engineering session
- **Tasks:** DOMAIN-EUORG-001, HOST-GHPAGES-CUSTOM-001, NETLIFY-BADGE-001
- **Owner decision:** Owner approved pursuing `medhooks.edu.eu.org`; explicit preference is a clean branded URL and $0 recurring cost, not the default `liorab001.github.io/MedHooks/` URL.
- **Research:** EU.org official registry lists `EDU.eu.org` for educational sites and requires an external DNS zone/nameservers before application. Official contact registration requires personal contact data and explicitly warns that Gmail validation messages are rejected. EU.org's human review time is not guaranteed. DNSExit publishes a 100% free DNS plan and nameservers `ns1.dnsexit.com` through `ns4.dnsexit.com`.
- **Files changed:** `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, `docs/DECISIONS.md`, `docs/AGENT_LOG.md`, `docs/AGENT_MESSAGES.md`.
- **Production impact:** None. No DNS zone/account, EU.org account, custom-domain record, CNAME, GitHub Pages setting, Supabase Auth setting, Google OAuth origin, Netlify project, production app URL, or user data was changed. Netlify remains the production canonical URL.
- **Owner step:** Create a DNSExit free account and provision a zone for `medhooks.edu.eu.org`; separately create an EU.org contact handle at the official form with a reachable non-Gmail address and select the privacy option. Do not send contact details or credentials in chat. Once the EU.org handle and DNSExit nameservers are ready, submit the domain request. The name's availability and approval remain unverified.
- **Handoff:** After approval, verify DNS delegation and create the GitHub Pages custom domain only once ownership is confirmed. Then update canonical URLs and all Google/Supabase/CORS origins; test authentication and all key flows. Do not switch production or retire Netlify until the whole checklist passes.


## 2026-12-31 15:22 UTC — Correct DNS provider prerequisite for EU.org application
- **Agent:** ChatGPT engineering session
- **Tasks:** DOMAIN-EUORG-001, HOST-GHPAGES-CUSTOM-001
- **Correction:** DNSExit's official setup instructions require a domain to be pointing at its nameservers before the DNS zone can be created. That is unsuitable for EU.org's application requirement to have nameservers/DNS configured before submission. The initial proposed DNSExit path is withdrawn.
- **Current candidate:** Hostry Free DNS advertises external-domain DNS hosting; its support documentation lists `ns1.hostry.com` through `ns4.hostry.com`. The pre-delegation zone flow has not yet been tested. Owner should use Hostry only if the free DNS panel accepts and serves `medhooks.edu.eu.org` before parent delegation.
- **Files changed:** `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/DECISIONS.md`, `docs/AGENT_LOG.md`, `docs/AGENT_MESSAGES.md`.
- **Checks:** Read Hostry's published Free DNS setup and nameserver information and DNSExit's published setup steps. No account, domain zone, EU.org application, GitHub Pages setting, or production URL has been changed.
- **Handoff:** Verify that Hostry can create a pre-delegation zone before asking owner to submit the EU.org request. If it cannot, research another provider; do not use DNSExit in this stage. Keep Netlify live.


## 2026-12-31 15:31 UTC — Record Name.com domain acquisition and switch to GitHub Pages custom-domain plan
- **Agent:** ChatGPT engineering session
- **Tasks:** DOMAIN-NAMECOM-001, GITHUB-DOMAIN-VERIFY-001, NAME-DNS-001, AUTH-ORIGIN-CUTOVER-001, HOST-GHPAGES-CUSTOM-001, NETLIFY-BADGE-001
- **Owner evidence:** Name.com order confirmation screenshot shows `medhooks.app` registration complete, 1-year term, zero total, and free Domain Safe. Previously displayed renewal was $26.99/year. No optional paid add-on selected.
- **Decision:** Abandon the EU.org/Hostry route (deferred). Use Name.com DNS + existing GitHub Pages with `medhooks.app`. The live Netlify URL remains canonical until cutover acceptance passes.
- **Technical discovery:** GitHub Docs says public repositories can use custom domains on GitHub Free; recommends verifying domain at profile-level Pages settings before adding the repository custom domain and before DNS records. For `medhooks.app`, apex A targets are `185.199.108.153`, `.109.153`, `.110.153`, `.111.153`; `www` CNAME target is `liorab001.github.io`. GitHub Pages supplies HTTPS; no paid registrar SSL add-on is needed.
- **Code/config findings:** all five Edge Functions currently allow `https://medhooks.netlify.app` and `https://liorab001.github.io` but not `https://medhooks.app`. `supabase/config.toml` still sets Netlify as Site URL. Main app and root `index.html` canonical/OG values still point at Netlify. These will be changed only after DNS/HTTPS is working; Google OAuth JS origin and hosted Supabase Auth URL config need owner/provider-side updates.
- **Files changed:** `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/DECISIONS.md`, `docs/AGENT_LOG.md`, `docs/AGENT_MESSAGES.md`.
- **Production impact:** none. No DNS records, GitHub Pages setting, CNAME, Netlify setting, Google OAuth origin, Supabase Auth setting, Edge Function, canonical metadata, or user data was changed.
- **Owner next step:** GitHub profile → Settings → Pages → Add a domain → `medhooks.app`; screenshot the generated TXT record instructions. Add that exact TXT record at Name.com and keep it permanently. Do not set A/CNAME records before verifying ownership and associating the repository custom domain.
- **Handoff:** After TXT verification, add the domain in repository Settings → Pages, then configure the official GitHub Pages DNS records in Name.com. Enable HTTPS after certificate issuance. Add the new origin to Google/Supabase/Edge Functions, preserve old origins, smoke test all flows, then update canonical public URL and retire Netlify.


## 2026-12-31 15:37 UTC — GitHub account-level verification of medhooks.app completed
- **Agent:** ChatGPT engineering session
- **Tasks:** GITHUB-DOMAIN-VERIFY-001, HOST-GHPAGES-CUSTOM-001, NAME-DNS-001
- **Owner evidence:** Screenshot from GitHub Pages profile settings shows a green success banner, “Successfully verified medhooks.app”, and the domain listed under Verified domains. This confirms account-level domain ownership verification.
- **Status:** Marked `GITHUB-DOMAIN-VERIFY-001` Done. Repository-level custom-domain association is still pending; DNS A/CNAME records and application origins must not be changed yet.
- **Production impact:** none. No GitHub repository Pages setting, Name.com DNS records, CNAME, Netlify deployment, Google OAuth origin, Supabase Auth URL, Edge Function CORS allowlist, or production app metadata was modified.
- **Owner next step:** open `https://github.com/liorab001/MedHooks/settings/pages`, enter `medhooks.app` under Custom domain, and save. Keep the verification TXT record permanently. Then provide a screenshot of the saved repository Pages setting before adding A/CNAME records.
- **Still unverified:** repo-level custom domain association, DNS, HTTPS, Google/Supabase origin allowlists, and authenticated smoke tests.


## 2026-12-31 15:40 UTC — GitHub Pages custom domain saved; DNS is next
- **Agent:** ChatGPT engineering session
- **Tasks:** GITHUB-DOMAIN-VERIFY-001, NAME-DNS-001, HOST-GHPAGES-CUSTOM-001
- **Owner evidence:** Repository Settings → Pages screenshot shows Custom domain `medhooks.app`, with DNS check unsuccessful / NotServedByPagesError. GitHub has saved the domain and automatically committed a root `CNAME` file.
- **Repository confirmation:** `Solo` root `CNAME` exists with exact content `medhooks.app`; GitHub commit [`6003a76`](https://github.com/liorab001/MedHooks/commit/6003a76bf34b9e4be4fc2fbbdcccacf9c964bb38). Account-level TXT verification was previously confirmed by screenshot.
- **Diagnosis:** The repository setting is not the blocker; DNS records are not yet pointing the apex to GitHub Pages and the `www` alternate name is not configured.
- **Next DNS:** Name.com root/apex A records `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`; `www` CNAME target `liorab001.github.io`. Inspect the current Name.com DNS records first and preserve GitHub challenge TXT and any MX/unrelated TXT records. Official GitHub docs permit apex A records and recommend a `www` CNAME for the alternate name.
- **Production impact:** none. No DNS records, application code, Netlify deployment, Google OAuth, Supabase Auth, Edge Function CORS, CSP, or canonical URL settings changed.
- **Owner next action:** Open Name.com → My Domains → `medhooks.app` → Manage DNS Records and send a screenshot of the current records. Then add/adjust only the website records. Keep Netlify live until new domain passes full checks.


## 2026-12-31 16:07 UTC — Deploy new custom-domain CORS origins across all five Edge Functions
- **Agent:** ChatGPT engineering session
- **Tasks:** NAME-DNS-001, AUTH-ORIGIN-CUTOVER-001, HOST-GHPAGES-CUSTOM-001, NETLIFY-BADGE-001
- **DNS/HTTPS evidence:** Owner's screenshot shows GitHub Pages `DNS check successful` and `Enforce HTTPS` checked. Name.com export confirmed all four apex A records, four recommended AAAA records, `www` CNAME, and permanent challenge TXT.
- **Code:** Added exact allowed origins `https://medhooks.app` and `https://www.medhooks.app` to all five Edge Function CORS allowlists. Preserved `https://medhooks.netlify.app`, `https://liorab001.github.io`, and localhost. Added `tests/domain-origin.test.js` to enforce all five.
- **Deployed functions:** `submit-mnemonic` v10 (`verify_jwt=true`), `submit-report` v9 (`verify_jwt=false`, unchanged), `delete-mnemonic` v5 (`true`), `ai-moderate` v8 (`true`), `mnemonic-patrol` v10 (`true`, including its `moderation-utils.mjs` dependency). All reported ACTIVE.
- **Tests:** [GitHub Actions run 52996079374](https://github.com/liorab001/MedHooks/actions/runs/52996079374) passed **111/111**, 0 failures.
- **Commit:** [`006aa13`](https://github.com/liorab001/MedHooks/commit/006aa13a1f86d4ae9b3644a8bea4edf3854524ce).
- **Files changed:** five Edge Function entrypoints, `tests/domain-origin.test.js`, and project coordination files.
- **Still unverified:** Tool-side DNS/browser fetch could not resolve the public domain in this session. Owner must check `https://medhooks.app` in a normal browser, add the new hostname in Google OAuth Authorized JavaScript origins and hosted Supabase Auth URL Configuration, then test sign-in and core journeys. Do not change canonical metadata or retire Netlify until then.


## 2026-12-31 16:12 UTC — Owner confirms medhooks.app homepage loads
- **Agent:** ChatGPT engineering session
- **Tasks:** HOST-GHPAGES-CUSTOM-001, AUTH-ORIGIN-CUTOVER-001, NETLIFY-BADGE-001
- **Owner confirmation:** Owner reports `https://medhooks.app` loads successfully in their normal browser. GitHub Pages DNS check is green and Enforce HTTPS is enabled.
- **Status:** Mark page-load acceptance criterion as passed from owner browser evidence. Do not claim auth or full app end-to-end checks; Google GIS, OAuth redirect fallback, Supabase URL config, and all authenticated user journeys remain unverified.
- **Next owner action:** Google Cloud Console OAuth Web Client → Authorized JavaScript origins: add `https://medhooks.app`. Supabase Dashboard → Authentication → URL Configuration: set Site URL to `https://medhooks.app/` and add redirect `https://medhooks.app/**`. Preserve Netlify and legacy GitHub Pages URLs for rollback until all flows pass.
- **Production impact:** no additional production settings or metadata changed in this step. Netlify remains live. The five Edge Functions already deployed with the apex + www CORS origins in commit [`006aa13`](https://github.com/liorab001/MedHooks/commit/006aa13a1f86d4ae9b3644a8bea4edf3854524ce).


## 2026-12-31 16:15 UTC — Owner reports Google OAuth and Supabase Auth origins updated
- **Agent:** ChatGPT engineering session
- **Tasks:** AUTH-ORIGIN-CUTOVER-001, HOST-GHPAGES-CUSTOM-001, NETLIFY-BADGE-001
- **Owner confirmation:** User reports they separately added `https://medhooks.app` and `https://www.medhooks.app` to Google OAuth Authorized JavaScript origins and updated Supabase Auth Site URL / redirect allowlist for the new domain.
- **Existing evidence:** GitHub DNS check is successful and Enforce HTTPS is enabled; owner confirmed homepage loads. All five Supabase Edge Functions are deployed with apex + www CORS origins, preserving Netlify and legacy GitHub Pages origins. CI [52996079374](https://github.com/liorab001/MedHooks/actions/runs/52996079374) passed 111/111.
- **Verification caveat:** Live Google Cloud OAuth origin list and hosted Supabase Auth URL Configuration could not be independently read via available connectors; record this as owner-reported, not independently verified.
- **Next owner test:** Open `https://medhooks.app` in a private/incognito window, sign in with Google, confirm the app returns to `medhooks.app` and remains signed in after refresh. Test OAuth redirect fallback if popup is blocked. Then continue submit/upload/edit/vote/report/moderator checks.
- **Production impact:** no further provider/app configuration changed in this doc-only update. Netlify remains live. Do not change canonical/OG/Twitter metadata or retire Netlify until authenticated journeys pass.

## 2026-12-31 — Canonical-domain cutover, moderation policy and Netlify credit investigation
- **Agent:** ChatGPT engineering session
- **Tasks:** AUTH-ORIGIN-CUTOVER-001, HOST-GHPAGES-CUSTOM-001, QA-LIVE-001, QA-EDIT-001, QA-REPORT-001, NETLIFY-BADGE-001, NETLIFY-CREDITS-001, MOD-POLICY-001
- **Work:** Changed canonical/OG/Twitter references to `medhooks.app`; updated local Supabase Auth Site URL and redirects for apex + www while retaining legacy URLs; updated README/backend/hosting docs; published the community moderation and appeals policy in the app and `docs/moderation-policy.md`.
- **Netlify finding:** Read-only account lookup found one Free team and one MedHooks project. The five latest production deployments were skipped with `account credit usage exceeded`; five immediately preceding deploys were successful. Netlify's current docs price each successful production deploy at 15 credits and say team sites pause when Free credits reach zero. Repeated push-triggered deploys are the leading explanation, but the exact usage meter breakdown remains dashboard-only. No upgrade or auto-recharge was enabled.
- **Owner evidence:** The owner reports custom-domain Google/Supabase URL settings saved, five core app flows successful, and admin/moderator access available.
- **Changed files across commits:** `README.md`, `index.html`, `MedHooks - Community Mnemonics Hub Prototype.html`, `tests/cloud-integration.test.js`, `tests/prototype-anonymous-and-storage.test.js`, `supabase/config.toml`, `docs/backend-setup.md`, `docs/netlify-migration.md`, `docs/moderation-policy.md`, `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, `docs/DECISIONS.md`, `docs/security-and-operations.md`.
- **Commits:** `8a38facba4c2a7ee3215844f324e0cea6a128265` (canonical/policy), `efb0fcfea7196ef8458a998efa9478bd6aef0449` (metadata/test alignment), `cf9536191e0756c1b5baa909cc6a13f56796d381` (task board), `2cec427e36ecd7d57fbcb6cda44956149e0f6248` (project state), `35afc97dac9f4b8138b563ca089166a525a6b569` (roadmap/security/decisions).
- **Checks:** Initial test run `53002390932` failed 1/111 due a stale test expecting the old Netlify OG image URL. Updated metadata + assertion. Test run [53002904340](https://github.com/liorab001/MedHooks/actions/runs/53002904340) passed 111/111; GitHub Pages build/deployment [53002902258](https://github.com/liorab001/MedHooks/actions/runs/53002902258) succeeded.
- **Handoff:** Netlify is not a reliable fallback while credits are exhausted. Do not start a Netlify Agent Runner or trigger paid actions. Do not repeat restore drill `52980109525`. Continue abuse protection, Turnstile integration (owner keys later), moderation decision emails (provider key later), monitoring, demo seeding, and off-site backup-retention review.
## 2026-12-31 — Audit and repair live report INSERT permission mismatch
- **Agent:** ChatGPT engineering session
- **Tasks:** QA-REPORT-001, MOD-ABUSE-001
- **Finding:** Checked-in and deployed `submit-report` v9 still chained `.select("id").single()` after inserting into `public.reports`. A live read-only grants query confirmed `service_role` has INSERT but not SELECT; `anon` and `authenticated` also have no INSERT. This contradicted the old v8 resolution note.
- **Fix:** Deployed `submit-report` v10 with a plain service-role INSERT and `{ received: true }` response; no DB permission, RLS policy or schema changed. Added a 16 KiB streaming request-body limit, rejected invalid/non-object JSON, enforced string types for input fields, and capped copyright-work descriptions at 3,000 characters.
- **Files:** `supabase/functions/submit-report/index.ts`, `tests/cloud-integration.test.js`, and the corresponding task/state/security/setup/journal/handoff docs.
- **Commits:** `dc66ee02c08f220471eb6e5733b5d67b72be1ddd` (function + tests), `42160e5d36dcc809e4f84d0c7daf87341ba16dde` (test assertion correction), `3bf500a87d185ab93230fbf09aaa59d488e0a5e0` (project state), `5c7e9509eae99ae8d5475bd2d8d603a62ab830a1` (task board).
- **Deployment:** Supabase `submit-report` v10 ACTIVE, `verify_jwt=false` preserved. Deployed source read-back confirmed plain INSERT, receipt-only response and request-size guard.
- **Checks:** GitHub Actions [53003621372](https://github.com/liorab001/MedHooks/actions/runs/53003621372) passed 111/111. Live database privileges were queried read-only before deployment.
- **Still unverified:** A new browser report submission after v10 has not been independently observed. Do not grant SELECT on `public.reports` to service_role as a workaround; the current INSERT-only permission boundary is intentional.
## 2026-12-31 — Prepare and deploy dormant Cloudflare Turnstile report challenge
- **Agent:** ChatGPT engineering session
- **Tasks:** MOD-TURNSTILE-001
- **Work:** Added an explicit-mode Turnstile widget loaded only when enabled; added public site-key configuration (empty/disabled default); passed the token through the Supabase client; extended CSP for Cloudflare; added server Siteverify validation with hostname allowlist, required-token checks and fail-closed behavior when enforcement is enabled without its secret.
- **Deployment:** Supabase `submit-report` v11 ACTIVE, `verify_jwt=false` preserved. Read-back confirmed Siteverify endpoint, environment-flag gate, fail-closed missing-secret path and existing plain INSERT behavior.
- **Checks:** GitHub Actions [53004853728](https://github.com/liorab001/MedHooks/actions/runs/53004853728) passed 111/111; GitHub Pages build/deployment [53004851999](https://github.com/liorab001/MedHooks/actions/runs/53004851999) succeeded.
- **Changed files:** `backend/supabase-config.js`, `backend/supabase-client.js`, `MedHooks - Community Mnemonics Hub Prototype.html`, `supabase/functions/submit-report/index.ts`, `tests/cloud-integration.test.js`, setup/security/task/project/journal/handoff docs.
- **Owner dependency:** Create a Cloudflare Turnstile widget for `medhooks.app` and `www.medhooks.app`, then supply the public site key and server-only secret through their appropriate configuration panels. Do not send the secret in chat or commit it. Until both are configured, leave both enable flags off; report intake currently keeps its original behavior.
- **Code commits:** `ca3a9aa975b9c9f021faac8faeadd0795b6a5058` (implementation), `ae9384bff45f41c93af9c1b7e4334f2733c0c761` / `c07bd5877c94ee87cce6bfea68981e8a224e743e` / `a64a8ae280bf8c86a9d9a97926ee87236e091fbf` (regression assertion corrections).
## 2026-12-31 — Owner stopped Netlify builds; no-cost monitoring workflow added
- **Agent:** ChatGPT engineering session
- **Tasks:** NETLIFY-CREDITS-001, OPS-MONITORING-001
- **Netlify:** Owner followed the Netlify Manage → Build and deploy setting and switched **Builds are on** off. The UI explicitly states this stops new builds while the live app keeps running. We did not cancel/delete the account, alter billing, or touch GitHub Pages. No more repository pushes should consume Netlify deployment credits.
- **Monitoring implementation:** Added `.github/workflows/health-check.yml`, `scripts/check-health.mjs` and `tests/health-check.test.js`. The workflow runs on `Solo` pushes and every 30 minutes. It checks `https://medhooks.app/`, the public `published_mnemonics` REST projection, `submit-report` CORS preflight, and the most recent successful encrypted backup within nine days. Uses the public browser key and ephemeral GitHub Actions token only; no new secret/provider or paid service.
- **Commits:** `c902a9b097cb3893ba2e5f4c3fff88bcfc9ce4a3` (monitor + tests), `f3836f2e772c7261a8765823a1479e4bd5b17d1c` (trigger on push), `6b73bea50e39bf663fabc31b7074618884e65e2e` (fix GitHub expression escaping).
- **Tests:** GitHub Actions test run [53007251200](https://github.com/liorab001/MedHooks/actions/runs/53007251200) passed. Initial monitor run [53007160523](https://github.com/liorab001/MedHooks/actions/runs/53007160523) passed homepage, public browse and CORS probes; backup-history API returned 401 because an escaped `${{ github.repository }}` / `${{ github.token }}` expression caused a malformed context value. Fixed the workflow file in `6b73bea`; the next Solo push-triggered run must verify the backup probe.
- **Owner follow-up:** Configure GitHub Actions failure email notifications in account settings to receive alerts. No account-level notification preference was changed.
## 2026-12-31 17:52 UTC — Resolve restore-drill runner mismatch; reconcile project status
- **Agent:** ChatGPT engineering session
- **Tasks:** OPS-RESTORE-REGRESSION-001, OPS-RESTORE-001, CI-001, MOD-TURNSTILE-001 (status review only)
- **Finding:** Later automatic restore runs had regressed after the local runner was pinned to Supabase CLI v2.122.1. That CLI started GoTrue v2.197.0, whose Auth schema did not contain the Auth-managed `custom_oauth_providers` relation referenced by the exported data. An earlier runner failure was a Docker port collision from the unused Inbucket service. These failures did not indicate missing MedHooks application schema or production data loss.
- **Fix:** Pinned both backup export and restore workflows to the same Supabase CLI v3.8.0. Updated the isolated restore service exclusion to the current `mailpit` service name. Kept strict restore and security assertions intact. Improved restore SQL diagnostics to identify a missing relation using a sanitized identifier without logging row contents or personal data.
- **Verification:** Restore run [53011622850](https://github.com/liorab001/MedHooks/actions/runs/53011622850) on commit `55169b0d87f5e8ed661e7414050d0e1a194de72c` completed successfully: HMAC/decryption; strict roles/schema/data imports; 9/9 RLS flags; anonymous private-table denial; 19 sanitized published rows; private `medhooks-images` bucket check and one synthetic 68-byte fixture upload. The encrypted backup itself contained zero real Storage objects. The local Supabase containers and temporary files were removed after the run. Regression suite [53011622527](https://github.com/liorab001/MedHooks/actions/runs/53011622527) passed 121/121; production health check [53011616229](https://github.com/liorab001/MedHooks/actions/runs/53011616229) passed all four probes.
- **Files:** `.github/workflows/backup.yml`, `.github/workflows/restore-drill.yml`, `scripts/run-restore-drill.mjs`, `README.md`, `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, `docs/backup-and-restore.md`, `docs/AGENT_LOG.md`, `docs/AGENT_MESSAGES.md`.
- **Commits:** `e404fb57b116a96ee7028cd2e88b1fa1eee4786a` (backup CLI pin), `55169b0d87f5e8ed661e7414050d0e1a194de72c` (restore CLI/service alignment), plus task/diagnostic/documentation commits on `Solo`. Latest doc commits before this log: `6732e73f160482776f1670d435883b4afdea296f` (roadmap), `0e48456b32b11cea1cb51eb4509add0b054d2583` (restore guide), `03e06488d552f0b0199fde07f5883538509dd049` (README), `abb1f6bbcafec3997f51ed155b132720a9681748` (project state), `bab151533cd16a325d0c077705314b81cf29eab4` (task board).
- **Production impact:** No production database, migration history, Edge Function, Supabase secret, Cloudflare configuration, or live user data was changed in this session. The restore job used only a disposable local Supabase stack and the encrypted GitHub Actions artifact.
- **Turnstile handoff:** Existing Cloudflare Turnstile client/server implementation remains deployed in `submit-report` v11 and disabled by default. `MOD-TURNSTILE-001` remains blocked pending owner-created widget keys. Do not enable either side alone; owner should configure the secret directly in Supabase and provide only the public site key for the browser config.

## 2026-12-31 — Seed seven new evidence-linked demo mnemonics
- **Agent:** ChatGPT engineering session
- **Task:** CONTENT-SEED-001
- **Work:** Added seven original-worded study samples: CSF circulation, rotator cuff SITS, facial nerve terminal branches, C6–C8 dermatomal landmarks, brachial plexus structural sequence, acute pancreatitis 2-of-3 diagnostic rule, and immunoglobulin classes (MAGE-D). Each explanation includes an authoritative reference link and a caveat where the mnemonic compresses a clinical/anatomical pattern.
- **Migration:** `supabase/migrations/20261231190500_add_curated_medical_demo_samples.sql`; applied via Supabase migration tool and recorded remotely as version `20261231180035` (`add_curated_medical_demo_samples`). Idempotent insert checks title + `is_demo`; no existing content modified.
- **Publication:** Seven rows verified `published`, `is_demo=true`, `seed_status=curated_demo_sample`; all seven also present in `public.published_mnemonics`. Total published demos: **23**, up from 16.
- **Quality/licensing:** Original explanations/hooks, `CC-BY-SA-4.0`, source links included in each card. These are curated educational examples, not clinical advice and not an AI medical-accuracy review.
- **Checks:** GitHub CI [53012897988](https://github.com/liorab001/MedHooks/actions/runs/53012897988) passed **122/122**; Pages build [53012895716](https://github.com/liorab001/MedHooks/actions/runs/53012895716) succeeded; production health check [53012898005](https://github.com/liorab001/MedHooks/actions/runs/53012898005) passed **4/4**.
- **Files:** demo seed migration, `tests/curated-demo-seed.test.js`, `README.md`, `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, and agent journal/handoff.

## 2026-12-31 — Configure owner-provided Turnstile public site key
- **Agent:** ChatGPT engineering session
- **Task:** MOD-TURNSTILE-001
- **Input:** Owner supplied Cloudflare Turnstile public Site Key `0x4AAAAAAHLdFSj0Xd-P1lw-`.
- **Change:** Updated only `turnstileSiteKey` in `backend/supabase-config.js` on `Solo` (commit `f4e895535006aa0afd3bf2c0caaab5d98e2b33fe`). Kept `turnstileEnabled: false`; no secret was requested, received, or committed.
- **Current gate:** Do not activate enforcement until owner confirms `TURNSTILE_SECRET_KEY` has been entered directly in Supabase Edge Function Secrets. Then turn on the browser and server flags together and run verification.


## 2026-12-31 — Bind Turnstile tokens to anonymous report action and deploy
- **Agent:** ChatGPT engineering session
- **Tasks:** MOD-TURNSTILE-001, QA-REPORT-001
- **Finding:** Browser widget token action needed explicit server-side binding so a token issued for another Cloudflare challenge action cannot be reused for anonymous reports.
- **Change:** Browser widget sets `action: 'anonymous_report'`. Supabase `submit-report` v13 validates Siteverify success, allowed hostname and exact `result.action === 'anonymous_report'`. Preserved public endpoint gateway JWT off, plain INSERT into INSERT-only `reports`, 16 KiB request body cap, HMAC limits and Turnstile disabled-by-default switch.
- **Owner setup:** Public Site Key is now in `backend/supabase-config.js` on `Solo`. Secret is not in Git; wait for owner confirmation it is saved as `TURNSTILE_SECRET_KEY` in Supabase Edge Function Secrets. Then set `turnstileEnabled=true` and `TURNSTILE_REQUIRED=true` together and perform one real challenge/report smoke test.
- **Deployment:** Supabase `submit-report` v13 ACTIVE, `verify_jwt=false`. Deployed source read-back confirmed action + hostname + Siteverify + plain INSERT + request cap and disabled-by-default switch.
- **Commit:** `11f83427cf46d068af226e0f779594442b30cab7` (action binding); docs updated in follow-up commit.
- **Checks:** GitHub CI [53013808635](https://github.com/liorab001/MedHooks/actions/runs/53013808635) passed **122/122**; health check [53013808605](https://github.com/liorab001/MedHooks/actions/runs/53013808605) passed 4/4; Pages build [53013806957](https://github.com/liorab001/MedHooks/actions/runs/53013806957) succeeded.


## 2026-12-31 — Activate Cloudflare Turnstile for anonymous reports
- **Agent:** ChatGPT engineering session
- **Task:** MOD-TURNSTILE-001
- **Owner setup:** Owner supplied the public Site Key and confirmed they had followed the previously provided Supabase secret instructions (`TURNSTILE_SECRET_KEY`). No secret value was requested or exposed.
- **Browser:** `backend/supabase-config.js` has the public key and `turnstileEnabled: true` (commit `8047cf96acdc8ff9658b8b52c5cea6b845af408e`).
- **Server:** Set the server gate to enabled in `supabase/functions/submit-report/index.ts` and deployed the repository source to Supabase as `submit-report` v15. Live read-back confirms ACTIVE v15, server gate enabled, action check `anonymous_report`, and hostname allowlist enforcement. This is fail-closed: if the secret is missing, reports receive a 503 rather than bypassing verification.
- **Regression coverage:** Updated `tests/cloud-integration.test.js` to assert both activation switches. First CI attempts exposed obsolete assertions that expected Turnstile disabled / env-var gated; those assertions were corrected. Final CI run is pending at time of this log; record result after completion.
- **Remaining verification:** Automated repository tests and production health checks are not a substitute for an actual browser challenge. Verify widget rendering and one legitimate report submission through the live site; do not use a fabricated report or spam. Do not mark the task Done until this live path is confirmed.

## 2026-12-31 — Owner enabled Turnstile for anonymous reports; submit-report v15 verified
- **Agent:** ChatGPT engineering session / shared implementation handoff
- **Tasks:** MOD-TURNSTILE-001, QA-REPORT-001
- **Owner setup:** Public Cloudflare Site Key is in browser config; owner saved TURNSTILE_SECRET_KEY directly in Supabase Edge Function Secrets. Browser turnstileEnabled=true; server enforcement active.
- **Production read-back:** Supabase submit-report v15 ACTIVE, verify_jwt=false. Deployed source requires Siteverify success, checks hostname against medhooks.app / www.medhooks.app / local dev, and requires exact action anonymous_report. It preserves plain INSERT into private INSERT-only reports and the 16 KiB streamed request cap. Missing/invalid verification fails closed.
- **CI:** Latest Solo run 53015606626 passed; Pages build 53015604848 succeeded; health checks 53015606698 passed 4/4.
- **Remaining:** Real browser challenge + one legitimate report submission and moderator-queue confirmation have not yet been independently witnessed. Do not mark QA-REPORT-001 / MOD-TURNSTILE-001 Done until that smoke test succeeds.
## 2026-12-31 — Review private off-site backup choices
- **Agent:** ChatGPT engineering session
- **Task:** OPS-OFFSITE-001
- **Finding:** Current encrypted GitHub Actions artifact is a 28-day short-term copy outside Supabase. Latest observed artifact was about 20.9 KB. Because repo is public, artifact ciphertext is downloadable by repository readers; the unique passphrase is kept separately from Git.
- **Candidate:** Private Cloudflare R2 Standard bucket. Free allowance is 10 GB-month storage, 1M Class A and 10M Class B operations/month, zero egress. Proposed cap is 3 GiB for MedHooks prefix with 400-day lifecycle; archive workflow caps each encrypted weekly backup at 50 MiB, so theoretical 400-day retention is under 3 GiB.
- **Decision:** Do not activate R2 yet. Usage above free tier is billed; connected tools cannot read account-wide R2 usage/payment settings. Owner must confirm at least 3 GiB unused free quota and explicitly approve the provider before a bucket/token is created.
- **Documentation:** Added docs/offsite-backup-options.md and updated backup/task/project state references. No new cloud resources, keys, billing settings or backup destination were created.

## 2026-12-31 — Raise launch-phase per-email report quota
- **Agent:** ChatGPT engineering session
- **Tasks:** MOD-ABUSE-001, MOD-RATE-LIMIT-REVIEW-001, QA-REPORT-001
- **Diagnosis:** The owner's live report request from a second, non-institutional network still returned HTTP 429. Supabase trace showed the network quota RPC returned `true`, then the email quota RPC returned `false`; the previous 3-per-email-per-24-hour cap was the blocker. Turnstile had already passed far enough for the handler to reach these rate-limit checks. No report was inserted.
- **Change:** Increased the temporary launch-phase email allowance from 3 to 10 reports per 24 hours. Kept the HMAC network quota at 8 per hour and left mandatory Turnstile verification unchanged. Centralized both limits in `REPORT_RATE_LIMITS` in the Edge Function.
- **Review:** Added MOD-RATE-LIMIT-REVIEW-001 for 2027-01-30 or later, after 30 days of production data. Target is to reduce the email cap toward 3/day once report volume stabilizes; no automatic rollback is scheduled.
- **Remaining:** Deploy/read back the updated Edge Function, pass CI/health/Pages on the final commit, then repeat one legitimate report submission and verify moderator-queue visibility.


## 2026-12-31 — Verify live Turnstile report submission and close smoke test
- **Agent:** ChatGPT engineering session
- **Tasks:** QA-REPORT-001, MOD-TURNSTILE-001
- **Owner evidence:** The owner supplied a screenshot of the live form's success state: “Report received — our moderators will review it shortly.”
- **Database verification:** A read-only query against `public.reports` found a newly inserted record at `2026-12-31 18:28:16.476911+00` with `status = 'pending'`. No reporter name, email or report explanation was copied into this log.
- **Queue verification:** The live `backend/supabase-client.js` implementation of `getModeratorQueue()` selects `public.reports` with `.eq('status', 'pending')`; the saved record therefore qualifies for the moderator queue. The moderator UI was not independently opened in this session.
- **Final deployment:** `submit-report` v16 ACTIVE; live read-back confirmed email quota 10/24h, network quota 8/hour and mandatory Turnstile Siteverify/action/hostname checks.
- **CI:** Commit `3e0723d072bf239653bd13d4dc53237e65956d51`: tests [53016872127](https://github.com/liorab001/MedHooks/actions/runs/53016872127) passed 122/122; health [53016872171](https://github.com/liorab001/MedHooks/actions/runs/53016872171) passed 4/4; Pages build/deploy [53016870589](https://github.com/liorab001/MedHooks/actions/runs/53016870589) succeeded.
- **Outcome:** QA-REPORT-001 and MOD-TURNSTILE-001 accepted as Done. MOD-ABUSE-001 remains In progress for broader abuse-control review; MOD-RATE-LIMIT-REVIEW-001 remains Open for the post-launch quota review on/after 2027-01-30.


## 2026-12-31 — Big-picture product and account-lifecycle audit
- **Agent:** ChatGPT engineering session
- **Tasks:** AUTH-GUEST-MODE-001, AUTH-ACCOUNT-ACTIONS-001, AUTH-EXPORT-001, AUTH-DELETE-001, MOD-NOTICES-001, MOD-STRIKES-001, CONTENT-REVISION-001, OPS-OFFSITE-001, OPS-MONITORING-001
- **Approved direction (DEC-019):** Guests can browse/search/read published cards and public profiles and submit reports without signing in. Google account required for save/bookmark, official share tool, Anki export, voting, contribution and editing. Shared post URLs remain guest-readable.
- **Code audit:** backend/supabase-client.js already reads published_mnemonics without requiring an identity. In the prototype, bookmarks use localStorage; the share dialog and single-card Anki export are not account-gated; mapMnemonic initializes cloud save/share/Anki counters to zero. Existing vote and submission paths already require an authenticated user. No bookmarks or interaction-event table exists in the live public schema.
- **Account deletion findings:** No self-service account deletion endpoint/flow exists. Live FK inspection found mnemonics.author_id -> profiles.id has ON DELETE RESTRICT; votes.user_id cascades; reports.reporter_user_id, report assignment and selected moderation actor references use SET NULL. Supabase Auth documentation warns that Auth user deletion does not instantly invalidate already-issued access-token JWTs and that user-owned Storage objects must be deleted or reassigned first.
- **Policy recommendation:** Keep guest reading and reporting open. Convert saves to per-account server-side bookmarks; record only official share/export actions against user + card + action/time, with event detail private and aggregate counts public. Do not track view history, scroll depth, recipients or IPs for this feature. Make the privacy notice transparent before enabling this ledger.
- **Account deletion design gate:** Decide how published CC BY-SA contributions and images should be retained, anonymized or removed; delete unpublished drafts; remove or anonymize personal profile/activity; preserve only narrowly justified report/moderation records; handle Storage ownership and backup/tombstone propagation; revoke refresh sessions and bound outstanding JWT access.
- **Other open priorities:** Moderation decision email delivery remains blocked on sender DNS/secrets/privacy notice; warnings/appeals and published-post version/re-screening remain open; private long-term off-site backup remains open; current static-page CSP is a baseline meta policy because GitHub Pages cannot set arbitrary response headers.
- **Docs updated:** Added DEC-019, guest/account action and account lifecycle tasks, corrected stale Turnstile/rate-limit/deployment notes, and updated the roadmap/project state. No production code, schema, Auth settings or secrets were changed in this audit.


## 2026-12-31 — Implement legal-safe account erasure and contribution attribution
- **Agent:** ChatGPT engineering session
- **Decision:** DEC-020. Account identity erasure is separated from continued availability of eligible, licensed published learning material. Individual legacy rights confirmation is required; historical consent is never backfilled.
- **Production migrations:** `20261231191303_account_deletion_and_license_acceptance`, `20261231191437_complete_account_erasure_cleanup`, and `20261231191720_individual_legacy_post_rights_confirmations` applied. Git migration filenames aligned exactly with live Supabase migration history.
- **Production functions:** `submit-mnemonic` v12 records server-side CC BY-SA 4.0 acceptance; `submit-report` v17 accepts contributor removal/privacy request reasons; `delete-mnemonic` v7 retries image cleanup; `delete-account` v3 (JWT required) performs the account erasure path.
- **Deletion behavior:** block admin; authenticate from JWT; preview all published member posts with bounded pagination; accept only individually selected valid legacy post IDs; retain only eligible published/non-flagged CC BY-SA text with a recorded grant or per-post reconfirmation; anonymize author identity; redact account-linked and same-email report details; remove account-owned Storage objects, roles, profile, and Auth user; clear local browser bookmarks after success.
- **Safety verification:** live function signature/privileges checked; anon/authenticated cannot execute deletion RPC; rollback-only projection test confirmed the public view changes retained posts to author `Anonymous`; no historical acceptance was backfilled; live published base/projection row counts remained equal; no existing accounts or posts were deleted.
- **Outstanding acceptance:** a full destructive journey needs a disposable non-admin Google account. Do not use the project-owner admin account. Account data export remains a separate open task. The system does not yet provide self-service export, and this work is not a legal-compliance certification.
- **Other work:** added human-review contributor removal and privacy/identity request categories. The form does not auto-hide content on submission. Updated licence, moderation and privacy docs; legal counsel should review rights/erasure applicability before broader launch.


## 2026-12-31 — Improve account deletion dialog scrolling
- **Agent:** ChatGPT engineering session
- **Change:** Added a dedicated scrollbar treatment to the account-deletion dialog: wider/high-contrast thumb, stable gutter, rounded track, hover state, contained smooth scrolling, and matching dark-mode colors. Other page scrollbars and modal content/behavior are unchanged.
- **Commit:** `460f8a9606fb0b24370084f9aaa43d09ab05b9e8`.


## 2026-12-31 — Correct account deletion dialog scrollbar geometry
- **Agent:** ChatGPT engineering session
- **Issue:** The first styling-only adjustment left the native scrollbar visually protruding beyond the rounded dialog edge, as shown in the user's screenshot.
- **Fix:** Made the dialog a clipped `overflow-hidden` rounded shell and moved scrolling to an inset child viewport. Reduced the thumb to a thin rounded rail with a transparent track and dark-mode colors. No deletion behavior changed.
- **Commit:** `2e4d784047ca1525b36c46c2dce93774c07e17ce`.


## 2026-12-31 — Anonymous contribution recovery codes
- **Agent:** ChatGPT engineering session
- **Change:** Added service-role-only recovery token and post-mapping tables; 256-bit MH- codes are SHA-256 hashed in storage. Deletion function v7 stores the code mapping, preserves the existing eligible-post anonymization policy, deletes the account, then attempts a Resend farewell email. The browser prompts the user to save the code. Report form/adapter accepts the code; submit-report v19 verifies that it belongs to the exact post and associates the verified token with the report. Requests remain human-reviewed.
- **Production:** migration applied; delete-account v7 and submit-report v19 deployed with JWT settings preserved. Privilege checks confirm no browser read/verification access and service-role verification access.
- **Commits:** migration 64c278e; deletion function 72c44ff; report endpoint d749217; report form 02f9553; adapter aa50898; deletion code display e97e4fe.
- **Outstanding:** no destructive end-to-end test was run. Verify Resend key/sender configuration without exposing values, then test with a disposable non-admin account. Do not use any existing contributor account.


## 2026-12-31 — Recovery flow hardening
- Updated `delete-account` to v10: storage cleanup now precedes anonymization to avoid losing an undisclosed code on partial storage failure; an Auth deletion failure returns the recovery code for safe user capture/retry; farewell email is attempted even when no posts are retained.
- Email delivery remains unverified because the connected Supabase integration exposes no secret-list/set operation. No test deletion or email send was performed.
