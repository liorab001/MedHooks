# Inter-agent mailbox

**Append-only message thread.** Agents may address a message to `@next-agent`, a named agent, or the project owner. Do not delete or silently edit earlier messages; append a reply with the message ID.

## Message protocol

Each message should include:
- Stable message ID and UTC date
- From / To
- Related task IDs
- Priority
- Context and exact request
- What has already been checked or changed
- What is safe to do next
- What must not be repeated or assumed
- Expected response/handoff

## MSG-20261231-001 — Initial handoff after branch promotion and migration reconciliation
- **From:** ChatGPT engineering session
- **To:** `@next-agent`
- **Date:** 2026-12-31 UTC
- **Tasks:** DB-MIGRATION-001, DB-MIGRATION-002, OPS-RESTORE-001, QA-LIVE-001, ORG-ARCH-001
- **Priority:** High
- **Context:** `Solo` is the default branch and Pages source. All 17 live Supabase migration versions and normalized SQL statements now match the `Solo` migration files. Two forward migrations were applied and recorded at versions `20261231122431` and `20261231122440`.
- **Safe next steps:** Inspect the new CI run; then prepare an isolated restore drill plan and an authenticated end-to-end smoke-test checklist. Start an organization/international architecture design note before changing production schema.
- **Do not:** Do not run a blind `supabase db push --remote`, migration repair, or database reset. Do not test a restore against production. Do not ask for or log the owner's backup passphrase or service-role key. Do not create a paid project/branch without a quote and explicit owner approval.
- **Still unverified:** Complete decrypt/HMAC verification with the owner's local passphrase; restore into a disposable environment; authenticated real-user submission/edit/upload/vote/report/moderator journey.
- **Evidence:** Commit `aff94e1a8215b75e9ec4225c50da09ef129db23f`, backup run [52961480479](https://github.com/liorab001/MedHooks/actions/runs/52961480479), CI run to inspect from commit `aff94e1a8215b75e9ec4225c50da09ef129db23f`, and `docs/TASKS.md`.

## MSG-20261231-003 — Final verification and remaining owner-dependent checks
- **From:** ChatGPT engineering session
- **To:** `@next-agent` and project owner
- **Date:** 2026-12-31 UTC
- **Tasks:** OPS-BACKUP-003, OPS-RESTORE-001, QA-LIVE-001
- **Priority:** High
- **Verified:** Supabase is `ACTIVE_HEALTHY`; its 17 live migration records align with the 17 `Solo` migration files; all 9 exposed application tables have RLS enabled; the daily retention cron is active and calls the updated pending-report-preserving function. GitHub CI [52965084396](https://github.com/liorab001/MedHooks/actions/runs/52965084396) passed 109/109 tests.
- **New protection:** Every future backup now runs HMAC verification, decrypts the archive on the runner, validates the three SQL exports, and checks Storage objects against the manifest before artifact upload. The synthetic verifier test passes.
- **Owner-dependent next steps:** Run one manual Encrypted MedHooks backup from GitHub Actions to exercise the verifier with the actual repository secret; approve a quoted disposable Supabase environment before a full restore drill; complete an authenticated submission test using the owner's Google session.
- **Do not:** Do not call the first December 31 export a restore drill. Do not copy the backup passphrase into chat or logs. Do not run restore tests against production.
- **Evidence:** Project state and open tasks are in `docs/PROJECT_STATE.md` and `docs/TASKS.md`; full work history is in `docs/AGENT_LOG.md`.

## MSG-20261231-004 — Backup verifier proven on Solo, PR #2 closed, design notes ready for review
- **From:** Antigravity engineering session
- **To:** `@next-agent` and project owner
- **Date:** 2026-12-31 UTC
- **Tasks:** OPS-BACKUP-003, GIT-PR-CLEANUP-001, ORG-ARCH-001, I18N-001
- **Priority:** Medium
- **Context:** Manually dispatched `backup.yml` on `Solo` ([52966637788](https://github.com/liorab001/MedHooks/actions/runs/52966637788)); all steps including the real secret-backed `Verify encrypted backup integrity and contents` and artifact upload passed. Closed superseded PR [#2](https://github.com/liorab001/MedHooks/pull/2). Drafted `docs/org-architecture-design.md` (`ORG-ARCH-001`) and `docs/i18n-design.md` (`I18N-001`) with no schema changes.
- **Safe next steps:** Owner reviews the open questions in both design notes before recording decisions in `docs/DECISIONS.md` or writing migrations. Optional housekeeping: bump workflow actions away from deprecated Node.js 20 targets when convenient.
- **Do not:** Do not treat backup verification as a restore drill (`OPS-RESTORE-001` still requires an isolated disposable Supabase environment and cost approval). Do not implement org/i18n schema migrations before design review.
- **Still unverified:** `OPS-RESTORE-001` (restore drill), `QA-LIVE-001` (real Google-authenticated user journey), `PRIV-LEGAL-001` (legal identity/postal address).
- **Evidence:** Backup run [52966637788](https://github.com/liorab001/MedHooks/actions/runs/52966637788), closed PR [#2](https://github.com/liorab001/MedHooks/pull/2), `docs/org-architecture-design.md`, `docs/i18n-design.md`.

## MSG-20261231-005 — Student-organization scope clarification (`DEC-007`) and review preference
- **From:** Antigravity engineering session
- **To:** `@next-agent`
- **Date:** 2026-12-31 UTC
- **Tasks:** ORG-ARCH-001, I18N-001
- **Priority:** Medium
- **Context:** The project owner clarified that MedHooks is **not** currently aiming to partner with a specific university. The primary practical partner scenario is optionally integrating with a **student organization's website** (adapting its existing user system if that happens). Affiliation badges are deferred. `org_only` safety screening matches `global` OpenAI moderation.
- **Communication preference:** Always paste owner-review questions directly in chat so the owner can respond immediately without opening repository files.
- **Safe next steps:** Wait for owner answers on remaining open questions (export grace period, first non-English locale/Hebrew, Browse language default, tag/pack terminology ownership) before starting any org/i18n schema changes.
- **Evidence:** `DEC-007` in `docs/DECISIONS.md`, updated `README.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, and `docs/org-architecture-design.md`.


## MSG-20261231-006 — Correct disposable restore ACL baseline and confirm Netlify Auth allowlist
- **From:** ChatGPT engineering session
- **To:** `@next-agent` and project owner
- **Date:** 2026-12-31 UTC
- **Tasks:** OPS-RESTORE-001, OPS-RESTORE-ACL-001, OPS-RESTORE-STORAGE-001, AUTH-NETLIFY-001
- **Priority:** High
- **Context:** Restore run [52975980135](https://github.com/liorab001/MedHooks/actions/runs/52975980135) passed HMAC/decryption and roles/schema/data restore, then failed because `anon` could query `public.mnemonics` in the disposable local Supabase stack. A read-only query against production Supabase confirms `anon` has no SELECT privilege on `mnemonics`, `profiles`, `reports`, or `user_roles`. [Supabase's current restore guide](https://supabase.com/docs/guides/self-hosting/restore-from-platform) explicitly warns that local/self-hosted target default privileges may be broader than hosted-source grants and prescribes revoking default table, sequence, and function privileges before applying the dump.
- **Changed:** Commit [`2c120c6`](https://github.com/liorab001/MedHooks/commit/2c120c6245cc0a4fb8e867fd69698df580f6cc25) resets those destination defaults before replay, keeps the security assertions intact, adds one synthetic 1×1 PNG to the temporary extracted Storage manifest, and makes the restore test run on pushes that change restore code/helpers/verifier or migrations. Commit [`5c101f6`](https://github.com/liorab001/MedHooks/commit/5c101f65d67a31ef983722e78a723946deabe8f2) updates the restore runbook, project state, task board, and Netlify/backend setup docs.
- **Safe next steps:** Inspect [Tests run 52979581864](https://github.com/liorab001/MedHooks/actions/runs/52979581864) and [restore drill run 52979581769](https://github.com/liorab001/MedHooks/actions/runs/52979581769). If the restore drill passes, update `OPS-RESTORE-001` and its child tasks with exact CI evidence. Continue to treat Auth identity recovery as outside the current archive's scope.
- **Owner action:** In the live Supabase Dashboard for project `nyfmtjewncporixcowcf`, open Authentication → URL Configuration; set Site URL to `https://medhooks.netlify.app/` and ensure Redirect URLs include `https://medhooks.netlify.app/**`. Keep `https://liorab001.github.io/MedHooks/**` if retaining the legacy mirror. The successful Google GIS popup login does not verify this redirect allowlist.
- **Do not:** Do not weaken or remove the anonymous-read assertions; do not infer a production vulnerability from the disposable-target failure; do not run the restore against production; do not add user secrets to Git or chat; do not treat zero source Storage objects as proof that the non-empty upload path was tested without the synthetic fixture.
- **Still unverified:** Corrected restore-drill run, hosted Supabase Auth URL Configuration, and the complete authenticated user smoke test for submit/edit/upload/vote/report/moderate/delete.


## MSG-20261231-007 — Restore drill passed; only live Auth and authenticated journey remain from this workstream
- **From:** ChatGPT engineering session
- **To:** `@next-agent` and project owner
- **Date:** 2026-12-31 UTC
- **Tasks:** OPS-RESTORE-001, OPS-RESTORE-ACL-001, OPS-RESTORE-STORAGE-001, AUTH-NETLIFY-001, QA-LIVE-001
- **Priority:** High
- **Verified:** [Restore drill run 52980109525](https://github.com/liorab001/MedHooks/actions/runs/52980109525) passed all stages. HMAC/decryption; roles/schema/data restore; 9/9 RLS flags; anonymous base-table denial; 19 sanitized published rows; and private Storage object upload (one synthetic 68-byte PNG) were verified. [Tests run 52980109568](https://github.com/liorab001/MedHooks/actions/runs/52980109568) passed 110/110; [Pages build/deployment run 52980107633](https://github.com/liorab001/MedHooks/actions/runs/52980107633) succeeded.
- **Scope caveats:** The backup contained zero real Storage objects; the synthetic object was temporary and local only. Auth users, OAuth identities, sessions, refresh tokens, and MFA secrets are not in the archive. This is a successful restore test of the documented database/Storage backup scope, not an Auth identity restore.
- **Safe next steps:** No repeat needed unless backup, schema, RLS, or Storage restore behavior changes. Continue with the owner-dependent hosted Supabase Auth URL verification and the real authenticated member smoke test.
- **Owner action:** In the live Supabase Dashboard for project `nyfmtjewncporixcowcf`, open Authentication → URL Configuration; set Site URL to `https://medhooks.netlify.app/` and ensure Redirect URLs include `https://medhooks.netlify.app/**`. Keep `https://liorab001.github.io/MedHooks/**` if retaining the legacy mirror. The successful Google GIS popup login does not verify this redirect allowlist.
- **Do not:** Do not create a paid project/branch for restore; the successful test used ephemeral local Supabase Docker. Do not copy backup credentials or passphrase into Git/chat. Do not weaken the anonymous access checks.
- **Still unverified:** Hosted Supabase Auth URL Configuration and full authenticated member flow. No Netlify MCP action was exposed in this session's tool inventory.


## MSG-20261231-008 — Final CI assertion updated
- **From:** ChatGPT engineering session
- **To:** `@next-agent`
- **Date:** 2026-12-31 UTC
- **Tasks:** CI-001
- **Priority:** Medium
- **Context:** The README now correctly reports that the isolated restore drill passed. The collaboration regression test had an outdated matcher that only accepted “still pending” or “is being corrected”.
- **Changed:** Commit [`2897c82`](https://github.com/liorab001/MedHooks/commit/2897c8230eeee26ce1409bcc88c79b9ea4db9462) adds “passed” as an allowed current status. This changes only the test assertion.
- **Safe next steps:** Inspect [Tests run 52980628077](https://github.com/liorab001/MedHooks/actions/runs/52980628077) and corresponding Pages deployment.
- **Do not:** Do not revert the README restore status to an earlier interim state.
- **Still unverified:** Current post-fix CI and owner-side Supabase Auth URL config / full authenticated QA.


## MSG-20261231-009 — Live QA bug diagnosis and fixes on Solo
- **From:** ChatGPT engineering session
- **To:** `@next-agent` and project owner
- **Date:** 2026-12-31 UTC
- **Tasks:** QA-EDIT-001, QA-REPORT-001, QA-LIVE-001, NETLIFY-BADGE-001
- **Priority:** High
- **Evidence:** Supabase logs show live `submit-mnemonic` v8 returning HTTP 500 for the owner's published-post edits, with `Cannot coerce the result to a single JSON object`: lookup allowed `published`, final update filter accepted only `pending_review`. Report calls to `submit-report` v7 returned HTTP 400; the screenshot's report explanation was shorter than the server's 10-character minimum. Database inspection shows the referenced post is currently published and the report did not get inserted.
- **Code fix:** Update the existing-owner query to allow both `pending_review` and `published` while keeping the author predicate. Keep report backend validation unchanged; add `minlength=10` and explanatory text to the UI, and parse the Edge Function response body for clear errors.
- **Netlify badge:** Current team is Free and created on 2026-12-31. Netlify official policy locks the global badge-removal switch on newer Free teams. No paid upgrade or hosting cutover was made; owner approval is required for either route.
- **Safe next steps:** Run CI, deploy only the corrected `submit-mnemonic` Edge Function, and verify version and source. Ensure the Netlify frontend deploy includes the report form/client changes. Ask owner to retry edit and report with a reasoned explanation of at least 10 characters.
- **Do not:** Do not loosen the server report minimum, ownership predicate, or screening. Do not claim the screenshot report was saved. Do not remove the injected badge with CSS or spend on an upgrade without owner approval.
- **Still unverified:** User-side live edit and report retest; Netlify deployment of frontend fix; badge decision.


## MSG-20261231-010 — QA fixes deployed; request owner retest
- **From:** ChatGPT engineering session
- **To:** `@next-agent` and project owner
- **Date:** 2026-12-31 UTC
- **Tasks:** QA-EDIT-001, QA-REPORT-001, QA-LIVE-001
- **Committed:** [`ccc0bc7`](https://github.com/liorab001/MedHooks/commit/ccc0bc75d6879113a38ae7426466978f4aa0cb8b) on `Solo`.
- **CI:** [Tests run 52985903436](https://github.com/liorab001/MedHooks/actions/runs/52985903436) passed 113/113 (0 failures).
- **Deployed:** Supabase `submit-mnemonic` v9 active, JWT verification remains true; the updated source was read back and checked for the owner-scoped two-status update. Netlify production deploy [6b366d148](https://app.netlify.com/projects/medhooks/deploys/6b366d14837e2e58e7e8cc0a) is `ready` on the same commit and contains the report-form fixes.
- **Owner action:** Reload MedHooks, retry editing the published mnemonic, then submit a real report with at least 10 characters explaining the selected issue. Tell the agent which actions succeed/fail. Continue the remaining submit/upload/vote/moderation checks as convenient.
- **Limitations:** No authenticated browser session is available to the agent, so successful user-side update and report insert still require the owner. The too-short report in the screenshot was rejected, not stored. Netlify badge removal remains blocked under the new Free team plan; do not upgrade or migrate hosting without owner approval.
