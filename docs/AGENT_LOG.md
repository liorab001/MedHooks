

> Append-only record: add new dated entries below; do not rewrite or remove historical entries.

## 2026-12-31 — Contributor profile posts missing
- **Agent:** ChatGPT engineering session
- **Symptom:** Two new posts appeared in the public home feed but neither appeared on the contributor's profile.
- **Evidence:** Live DB showed both posts had `status='published'`, same author ID, one `is_anonymous=true` and one `false`. The profile client fetches the author's published rows from `public.mnemonics` by `author_id`; the active RLS SELECT policy permitted own `pending_review` rows only. The public browse view correctly omitted author IDs, so it could not fill the profile ownership data.
- **Fix:** Added and applied `20261231211023_allow_authors_to_read_own_published_mnemonics.sql`. New policy permits an authenticated user to read their own pending and published rows and preserves moderator access. It does not grant access to other users' rows.
- **Verification:** Simulated the authenticated DB role with the contributor's JWT subject; both new posts were returned. Simulated a separate unrelated UUID; zero rows were returned. No post data was modified.
- **Commit:** migration file committed to `Solo`; see GitHub commit `fb734ccec3237260cb21021efc99e4522fb0a5a8`.


## 2026-12-31 — Explicit published-post choice during account deletion
- **Agent:** ChatGPT engineering session
- **Issue:** User screenshot showed no explicit retain/delete choice. Repository inspection confirmed the dialog only had an acknowledgement checkbox and typed DELETE; delete-account v11 retained all eligible published posts automatically.
- **Fix:** Added a separate `Delete all my published posts` checkbox, checked by default. Unchecking it opts into retaining eligible posts anonymously and receiving a recovery code. Updated introductory and detailed copy to match the actual choice. Kept the acknowledgement checkbox and typed confirmation.
- **Backend:** Browser adapter now sends `keepPublishedPosts`; delete-account v13 requires a boolean and only queries eligible posts / creates recovery codes when retention is explicitly true. False passes an empty keep list to the existing database deletion RPC. Success and email copy now accurately describe the selected outcome.
- **Commits:** UI `03cce2c`, adapter `d37e287`, follow-up UI copy `60748cf`. Edge Function v13 ACTIVE.
- **Safety:** No account deletion was performed. Full acceptance test remains pending and must use a disposable non-admin account.


## 2026-12-31 — Account deletion RPC role-check hotfix
- **Root cause from production logs:** `operator does not exist: name = public.medhooks_role` in the admin-role guard. The PL/pgSQL variable name `current_role` collided with PostgreSQL's special `CURRENT_ROLE` expression, so the comparison resolved as `name = medhooks_role`.
- **Fix:** Renamed local variable to `account_role`; kept the enum-typed comparison. Applied production migration `20261231212200_fix_account_deletion_role_variable_shadowing`.
- **Recovery cleanup:** The failed retention attempt had created a recovery token before reaching the RPC. Since the error response did not expose its code, that single orphan token was removed. Its mapped post rows cascade-deleted.
- **Safety verification:** Test account remains active (`deleted_at IS NULL`), role `member`, and owns 2 published posts. No Auth deletion or post anonymization occurred.
- **Next:** User refreshes the app and retries the intended choice; inspect logs immediately afterward.

## 2026-12-31 — Farewell email 403 investigation
- Resend returned HTTP 403 on the deletion email request (confirmed from function_logs). The request reached provider; missing API key was not the cause.
- Likely issue: code fallback sender was `notices@notifications.medhooks.app`, while verified DNS / intended API-key restriction was root `medhooks.app`. Whether the sender override secret was set cannot be inspected through current Supabase tooling.
- Corrected fallback to `MedHooks <notices@medhooks.app>`; deployed delete-account v14. Added bounded provider error-body logging for future 4xx/5xx responses.
- No resend attempt was made; deleted account's original email address is no longer available from Auth.

## 2026-12-31 — Recovery-code UX and email lifecycle
- Recovery code generator now emits 12 random Crockford-style Base32 characters as `MH-XXXX-XXXX-XXXX` (60 bits). Report verification accepts both this format and previously issued 64-hex codes.
- Replaced Chrome-native prompt with a dedicated MedHooks modal, copy-to-clipboard action, fallback text selection, and explicit acknowledgement.
- Farewell email now includes branded HTML and plain text; text newlines corrected. Sender fallback is `notices@medhooks.app`; no `MODERATION_FROM_EMAIL` secret is required. Earlier 403 remains unverified until next controlled provider send.
- Added `send-welcome-email` v1, authenticated and limited to accounts created in the last 30 minutes; delivery is idempotent via `welcome_email_deliveries` and service-only claim RPC. Hooked into SIGNED_IN for new Google registrations. Added and applied migration `20261231230000_add_welcome_email_delivery_tracking`.
- Deployed delete-account v16 and submit-report v20; committed UI, adapter, migration and docs to Solo.
- Testing still needed: fresh Google signup receives exactly one welcome email; a controlled farewell send is accepted by Resend. No email has been sent to an address chosen by the user in this implementation session.

## 2026-12-31 — Report form conditional recovery field and scrollbar
- Recovery-code entry hidden for ordinary reports; revealed only for `Contributor request to remove a post`. Switching to another reason clears the field. Copy explains use for people whose accounts were deleted.
- Report modal now clips content within rounded wrapper; header fixed, form is the inner scroll container. Added thin rounded light/dark scrollbar styling.
- Commit: `940e6fbaaad9ae1963d72e637381850cc9576210`.

## 2026-12-31 — Lock report target
- Post URL/ID is now read-only when the report modal is opened from a post card/detail context, preventing accidental or deliberate retargeting. General report entry point without a selected post retains manual entry.
- Commits: `fa34c85e` (initial lock), `5115e050` (context-sensitive placeholder and hint).

## 2026-12-31 — Signed-out contributor profile fix
- The screenshot's `@lior` profile was a demo fallback, not the deleted account. In cloud mode, `getCurrentDemoAuthor()` fell through to local/demo `@lior` when no `cloudUser` existed, and My Profile opened it with zero cloud posts.
- Updated cloud-mode behavior: no signed-out current-author identity; My Profile prompts Google sign-in; profile rendering has a signed-out state; SIGNED_OUT clears stale own-profile state and navigates to library. Specific public contributor profiles remain accessible when opened with an author name.
- Commit: `284021cbb971d0c84d901bfc80a8ffb634cd166c`.

## 2026-12-31 — Recovery token linkage hotfix
- Investigated test report `c5b44990-c005-4a1f-9e93-60ec4452e3fe` for mnemonic `a80478d2-a158-46b3-bc24-498acf5f5be9`.
- Root cause: recovery token verification succeeded and populated `recoveryTokenId`, but the `reports` insert omitted `recovery_token_id`.
- Independently matched the submitted recovery-code SHA-256 to an active token that explicitly mapped to the exact mnemonic; repaired only that pending report by setting its token FK. No content was deleted.
- Deployed `submit-report` v21 and synced `supabase/functions/submit-report/index.ts` to `Solo`. Verify future submissions persist the FK.


## 2026-12-31 — Report contact-data lifecycle implemented
- Applied database migrations `20261231220055` and `20261231220120`.
- Resolution trigger queues minimal outcome notice, then erases reporter name/email/user ID and free-text explanation from the report row in the same transaction.
- `submit-report` v23 validates optional session but never persists the authenticated user ID.
- Notification worker v2 deployed; recipient address is cleared on provider acceptance or permanent failure; 7-day outbox expiry and 12-month unresolved-report contact cap are enforced by daily retention job.
- Public privacy notice and email runbook updated. Worker uses verified root sender fallback; no new Supabase secret required.
- Provider send test remains pending; no existing pending report data was altered.


## 2026-12-31 — Moderator report cards made actionable
- Agent: ChatGPT engineering session.
- Task: REPORT-MODERATION-UX-001.
- Diagnosis: moderator report cards showed only report disposition controls and a raw post reference; they did not include linked post details, an open-post action, or post moderation actions. The live report in the supplied screenshot linked to an existing published “Rotator cuff muscles — SITS” mnemonic.
- Changes: report queue embeds the linked mnemonic; adapter adds moderator-authorized exact-ID lookup; report card adds Open full post, Hide reported post and Remove reported post. Report disposition remains separate.
- Files: `backend/supabase-client.js`, `MedHooks - Community Mnemonics Hub Prototype.html`, `tests/cloud-integration.test.js`, `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/AGENT_LOG.md`, `docs/AGENT_MESSAGES.md`, `README.md`.
- Commits: backend `19c2ebf40e972e447b4aa19d46404184b53ce9a0`; UI `1d914649c6ca5248cc1b557079b8aace9ab297e9`; docs/test follow-up pending.
- Checks: verified the target report's FK resolves to a published mnemonic; confirmed authenticated moderator SELECT/UPDATE policies on reports and SELECT/UPDATE policies on mnemonics; GitHub Tests workflow queued and health checks in progress at run IDs `53047846576` and `53047846649`.
- Remaining: inspect CI results, confirm embedded relationship query and moderator exact-post lookup in a live browser session, and verify GitHub Pages deployment has picked up the latest UI commit. No production report/post status was changed.


## 2026-12-31 — Moderator report workflow CI results
- Agent: ChatGPT engineering session; task REPORT-MODERATION-UX-001.
- New targeted regression test passed.
- GitHub Actions Tests run `53047969385`: 120/127 tests passed; seven failures concern existing repository protocol/task/README assertions, report-intake contract, public policy disclosure and account-deletion contract. The new report-card regression is explicitly green.
- Health-check run `53047969452` passed all 4 production checks.
- Browser acceptance and verification that the Pages deployment serves the new UI remain outstanding. No production report/post status was changed.


## 2026-12-31 — Permanent privacy and moderation architecture guardrails documented
- Added DEC-022: anonymous-post recovery must remain detached from account identity. Only the one-way recovery-code hash, opaque token ID and exact authorized post IDs may be stored in the recovery mapping. Explicitly prohibits email, name, Auth user ID, profile ID, or stable account-derived identifiers and requires a new decision plus owner approval for any change.
- Added DEC-023: report disposition and post moderation are independent. Report cards must expose exact-post inspection/navigation and separate hide/remove controls; dismiss/resolve/duplicate cannot silently change post visibility.
- Updated README, project state, task register and agent handoff. Existing implementation and tests were documented separately from remaining live browser acceptance; no production report or post was changed.


## 2026-12-31 — Privacy architecture contract made mandatory for future agents
- **Agent:** ChatGPT engineering session.
- **Task:** PRIVACY-ARCH-001.
- **Change:** Added `docs/privacy-architecture.md` as the detailed permanent contract for identity-detached anonymous recovery, account deletion, temporary case-scoped report contact, access control/data minimization, owner-approved change control, and required negative regression coverage.
- **Coordination:** Updated `AGENTS.md` to require reading and preserving the contract before touching account deletion, recovery, report lifecycle, notifications, or retention. Added a README pointer and project-state entry. Updated the task to require an audit of existing regression assertions before closure. DEC-022 remains the governing decision.
- **Verification boundary:** Documentation changes only. No database, production data, secrets, or deployed services were changed. No tests or live notification-delivery checks were run in this documentation-only session.
- **Documentation commit sequence:** `9868200953c578ec72a87ea1e1e9994983bdc50c` (contract), `2ad19491218c7e1837d1ca4091b26a383c4b9c93` (agent instructions), `9ec95c29ffb915ddcfdd06ad799c78f5b2d35c90` (README), `f8b099516d5371b05e05b7a55d75048813ad911c` (project state), `94c6ba4bf0ea78468ebd90f491f8dce8faddbcff` (task register), `b46d815ff8a3a046d84cbcbd0e8307ccb80b3793` (journal), `3783e80cf26d8708621eb08c290bb29ecb65a040` (agent handoff).
- **Remaining:** inspect the resulting commit and run the relevant repository checks; audit that regression tests explicitly assert prohibited identity linkage and unauthorized access.


## 2026-12-31 — Privacy regression audit and account-deletion choice correction
- **Agent:** ChatGPT engineering session.
- **Scope:** Audit the permanent privacy contract and stale test failures on `Solo`; no production mutation.
- **Findings:** A cloud-integration assertion incorrectly expected `reporter_user_id: reporterUserId` even though the privacy-preserving report handler inserts `null`. More importantly, the UI sent `keepPublishedPosts`, but the current repository and live Supabase `delete-account` v16 source ignored that choice and always collected eligible published posts for retention.
- **Changes:** Corrected the stale reporter assertion; added `tests/privacy-architecture.test.js`; updated the account-deletion Edge Function to require a boolean choice and query/retain eligible published posts only when `keepPublishedPosts === true`; updated stale account-deletion UI/integration tests; clarified transient ownership validation in the privacy contract.
- **Commits:** stale reporter test `8b3951ecac6737aca52de27788c655c6cf6d9457`; privacy contract `7c30ecdeac5fd4a5ac33ad2755cf7ca839787898`; privacy tests `b943d4e67340a549f5b196f2038d306c5d16d975`; account-deletion choice fix `ec1020d70fe0f00be3b5c8fb9794babb9a310f2a`; integration tests `68adddafc07e90821303aa2ee18892839350802b`; UI regression tests `4247c0b9c8a4e9c4c7854cd0b5132c528aeddde1`.
- **Verification boundary:** Live Supabase inspection confirmed `delete-account` v16 ACTIVE still has the old unconditional retention behavior. Corrected source is not deployed. No account deletion, report resolution, email send, production data change, secret change, or database migration was run. CI for the new commit sequence remains to be checked.
- **Remaining:** run the full GitHub Actions suite; inspect/fix every failure; add PostgreSQL-backed negative tests for grants/RLS and exact recovery scope; deploy the account-deletion correction only after owner review, then test with a disposable non-admin account.


## 2026-12-31 — Live schema verification and production-source reconciliation
- **Live checks (read-only):** Supabase project migration history includes the recovery, report-outbox, and report-contact-erasure migrations. Recovery-token columns are exactly `id, code_hash, created_at, revoked_at`; recovery-item columns are exactly `token_id, mnemonic_id, created_at`. RLS is enabled on both recovery tables and the moderation outbox. No `anon` or `authenticated` table grants exist for recovery or outbox; service_role has the intended access. The outbox grants service_role SELECT/UPDATE only.
- **Function security:** live recovery creation/verification, account-deletion preparation, notification claim, and report-resolution trigger functions are SECURITY DEFINER with an empty `search_path`; only postgres/service_role have EXECUTE on the service functions inspected. Recovery verification arguments are only `p_code_hash` and `p_mnemonic_id`; recovery creation accepts `p_user_id` only for transient ownership/eligibility validation.
- **Reports:** the live reports table gives service_role INSERT and authenticated SELECT/UPDATE, with moderator-only RLS policies; no anon table grant exists. The old public INSERT RLS policy is inert without the corresponding table privilege. Current report intake writes `reporter_user_id = NULL`.
- **Retention:** `medhooks-data-retention-cleanup` is active daily at 03:00 UTC; the latest recorded run succeeded on 2026-12-31. The 7-day outbox-recipient, 12-month unresolved-report, 24-month resolved-moderation, 90-day terminal-outbox, and 24-hour rate-limit bounds are represented in the applied migration.
- **Source reconciliation:** discovered that live `delete-account` v16 had a newer 60-bit Crockford Base32 recovery code and HTML farewell email than the branch copy. Synced the complete deployed v16 source into `Solo`, then applied only the explicit `keepPublishedPosts` validation/conditional-selection fix. A line comparison now shows the branch source differs from live v16 only by that intended choice fix.
- **Production remains unchanged:** live `delete-account` v16 is still deployed and still ignores `keepPublishedPosts`. The branch fix is not deployed. Do not use account deletion on a real account until deployment and disposable non-admin acceptance testing are complete.
- **Verification:** latest health check run #314 passed; Pages build #531 passed. Test workflow #672 was still pending with no job records when last checked, so no claim of a green full suite is made. Local network access was unavailable; CI is the test execution path.


### Moderator report card fallback — 2026-12-31
- Investigated the moderator UI lockout reported by the project owner. The card rendered post inspection and hide/remove controls only when the embedded `report.mnemonics` relation was present, even when `report.mnemonic_id` existed.
- Updated `MedHooks - Community Mnemonics Hub Prototype.html` to hydrate reports with a missing embedded relation using the moderator-only `getModeratorMnemonic(report.mnemonic_id)` lookup. Failed lookups are logged and leave the report available for review; report disposition remains separate from post moderation.
- Added source regression assertions in `tests/cloud-integration.test.js` for the direct-lookup fallback.
- Commits: UI fix `c9bb96f657653b4b7d8f0942b9f7792dfd424e5a`; regression test `64c35b453a7c82f83598650d1129eb5eee607cb8`.
- This is a source-level fix only until the Pages workflow deploys and a moderator verifies the live screen. No report was modified and no production data was changed.


### Transactional PostgreSQL privacy integration — 2026-12-31
- Added `scripts/privacy-postgres-integration.sql`, executed only by the local-only restore-drill runner. It verifies live catalog grants/RLS and service-only RPC execution; creates synthetic eligible posts; tests recovery creation ownership checks, exact-post scope and revocation; simulates contributor-removal report linkage; exercises resolution-time report contact/explanation erasure and minimal outbox payload; tests 7-day recipient, 12-month unresolved-contact and 24-month resolved-case cleanup; and checks non-moderator report visibility under RLS.
- All fixture rows, trigger effects, and retention cleanup run inside one transaction and end with ROLLBACK. The runner asserts both DB and API endpoints are localhost and has no production DB credentials. Existing anon access checks now include recovery and outbox tables.
- Wired the suite into `.github/workflows/restore-drill.yml` and added source-level contract assertions.
- CI: Tests #698 passed **137/137**; health checks #341 passed. Isolated restore drill #21 was queued behind cancelled run #20 when last checked; the PostgreSQL behavior suite is **not yet claimed passed** until run #21 completes.
- Supabase CLI is pinned at 3.8.0 in the isolated local restore workflow; current Supabase CLI v3 local-default behavior is compatible with this local-only approach. No hosted project/production DB writes were made.


### Organization architecture design review — 2026-12-31
- Reviewed the existing ORG-ARCH-001 design note and reconciled it with DEC-002, DEC-007, DEC-008, DEC-010, and docs/privacy-architecture.md.
- Added security/privacy constraints: trusted membership only (never email-domain or editable user metadata), private-schema helper guidance, zero-additional-fee pilot path, org-only report and Storage boundaries, strict export exclusions, 30-day read-only exit grace, and explicit unresolved account-deletion handling for future org-only content.
- Updated docs/TASKS.md and docs/ROADMAP.md to reflect that design documentation is complete but awaiting owner review. No schema, UI, or production changes.


### Transactional email provider verification — 2027-01-01
- Read-only Resend inspection confirms `medhooks.app` is verified and sending-enabled in `eu-west-1`.
- Resend lists the branded farewell and welcome transactional emails as **delivered**, both sent from `notices@medhooks.app`. Full message inspection confirmed the expected welcome content and farewell/recovery instructions; the recovery code was not repeated into repository logs or this handoff.
- Read-only Supabase query confirms the welcome-email idempotency table has exactly one row in `sent` state, a provider message ID, and no last error. No additional email was sent.
- Updated `EMAIL-DELIVERY-001` to Verified and `EMAIL-LIFECYCLE-002` to Provider delivery verified; actual inbox placement is not independently confirmed. Report-resolution notification delivery remains a separate test.


## 2027-01-01 — Restore pipeline, recovery-code compatibility, and production function fixes
- **Agent:** ChatGPT engineering session.
- **Branch:** `Solo`; final code commit at this entry: `6785a5bc5488d6075a0deb5b1cb47826f640acb7`.
- **Restore workflow repair:** fixed migration-directory restoration so the checked-in migrations are restored at the correct path; added an exact applied-migration manifest to future encrypted backups; updated the verifier and restore runner to validate/use that manifest. The verifier retains a legacy-compatible path for the one specifically verified 2026-12-31 backup that predates the manifest.
- **Restore verification:** isolated restore drill [run 53055072050](https://github.com/liorab001/MedHooks/actions/runs/53055072050) passed. It reconstructed 17 baseline migration records, processed all checked-in Solo migrations, restored 9/9 RLS-enabled public tables, verified anonymous base-table denial and 26 sanitized published rows, restored a private bucket with a synthetic fixture, and passed transactional PostgreSQL privacy integration for actual grants/RLS, exact recovery scope, report linkage, resolution-time erasure, and retention cleanup. Synthetic writes were rolled back and local containers/temp files were removed. The input artifact was the specifically verified legacy backup, not a newly generated manifest-bearing backup.
- **Recovery-code compatibility:** corrected `submit-report` to accept the current Crockford `MH-XXXX-XXXX-XXXX` code format as well as legacy 64-hex codes; regression assertion added.
- **Production Edge Functions:** deployed `delete-account` v17 (JWT verification remains enabled) with mandatory boolean `keepPublishedPosts` and conditional retention; deployed `submit-report` v24 (JWT verification remains disabled as before) with the compatible recovery-code validator. Both functions confirmed ACTIVE and their deployed source checked for the intended guards. No account deletion, report submission, email, or post mutation was performed.
- **CI:** Tests [run 53055221420](https://github.com/liorab001/MedHooks/actions/runs/53055221420) passed 137/137; health checks [run 53055221350](https://github.com/liorab001/MedHooks/actions/runs/53055221350) passed 4/4.
- **Remaining:** execute the corrected backup workflow once to generate a new manifest-bearing encrypted artifact, then repeat the restore drill against that artifact. Complete disposable non-admin account-deletion acceptance and live moderator browser acceptance; do not use real user accounts or pending user reports.


## 2027-01-01 — Preserve previously issued recovery codes
- **Finding:** the first compatibility patch accepted the current Crockford code format but inadvertently excluded previously issued `MH-`-prefixed 64-hex recovery codes. That would have stranded users holding older codes.
- **Correction:** updated `submit-report` to accept either exact format; added a regression assertion for both alternatives.
- **Deployment:** `submit-report` v25 ACTIVE, with JWT verification unchanged (`false`, because this public intake validates its own optional session). Deployed source was fetched afterward and confirmed both formats are accepted.
- **Safety:** no report was submitted or modified. The recovery verifier still checks the one-way code hash against the exact requested post mapping.

## 2027-01-01 — Direct moderator content management (MODERATION-DIRECT-001)
- **Finding:** the live role/policy model already allowed moderators to update mnemonics and insert/read `moderation_actions`, but the cloud UI exposed post actions only in the pending/report queues. The client also performed the post update and audit insert as separate requests with a generic reason, so the pair was not atomic.
- **Design:** direct flagging is an internal follow-up marker and does not change visibility. Hide changes status to hidden; remove is a soft removal; publish restores visibility. Every action requires an 8–1000 character reason. No community report is created; `report_id` stays null unless the action is explicitly taken from a report card and is linked to that exact report/post.
- **Database:** applied additive migration `20261231233354_moderator_direct_actions_and_atomic_audit`. Added moderator flag fields and `public.moderate_mnemonic_with_audit`, a `SECURITY INVOKER` RPC that checks active moderator status and writes the post change plus actor/action/reason/before-after audit row in one transaction. Execute is revoked from PUBLIC/anon and granted to authenticated; existing RLS controls the update/insert.
- **Application:** added Manage posts searchable library, flag/unflag/hide/soft-remove/publish-restore actions, reason modal, and moderator audit log rendering. Report cards pass their exact report ID into the same atomic post-action RPC without changing report resolution. Adapter exposes moderator library/audit and calls the RPC.
- **Files:** migration, `backend/supabase-client.js`, `MedHooks - Community Mnemonics Hub Prototype.html`, `scripts/privacy-postgres-integration.sql`, `tests/moderation-direct-actions.test.js`, `tests/cloud-integration.test.js`, moderation policy, privacy contract, DEC-024, README, tasks, project state, and handoff.
- **Safety:** production migration was additive; no post/report data was changed. The new PostgreSQL integration uses synthetic fixtures in the disposable restore runner and rolls back all writes. CI/restore drill and live browser acceptance have not yet been confirmed.
## 2027-01-01 — Direct moderator actions acceptance results
- First disposable restore run #36 failed because the synthetic mnemonic fixtures referenced author profile IDs that were not present; PostgreSQL rechecked the FK during the moderation UPDATE. Added the two synthetic author profiles to the replica-mode fixture setup. This was a test-fixture defect, not a production schema/content issue.
- Repeat isolated restore drill [#37](https://github.com/liorab001/MedHooks/actions/runs/53056727709) passed. It reconstructed the backup baseline, applied all Solo migrations, verified 9/9 RLS tables, anon base-table denial, 26 sanitized public rows, private Storage fixture, and the full transactional privacy integration. Direct moderation assertions passed: flag, hide, unflag, publish/restore, soft-remove, actor attribution, report_id NULL/no report creation, and non-moderator rejection. All synthetic writes rolled back.
- Corrected two test-only policy wording assertions. Final regression suite [#783](https://github.com/liorab001/MedHooks/actions/runs/53057012279) passed **142/142**.
- Health checks [#426](https://github.com/liorab001/MedHooks/actions/runs/53057012230) passed; Pages deployment [#641](https://github.com/liorab001/MedHooks/actions/runs/53057010627) succeeded.
- Live Supabase catalog recheck: migration applied; moderator flag columns present; moderation RPC is SECURITY INVOKER with empty search_path, anon execute=false, authenticated execute=true; moderation_actions grants to authenticated are SELECT and INSERT only. No production content/report was changed.
- Remaining: authenticated owner browser acceptance with a disposable test post. Do not test by flagging/hiding/removing an existing community post.

## 2027-01-01 — Copyright governance plan (DEC-025)
- **Agent:** ChatGPT engineering session.
- **Branch:** `Solo`; documentation commits: plan `552943e2359be4a5799238869257a701496aeca7`; coordination/policy updates `e3efe6d1afd6b01da30f1bd51016d14fc1b0a418`, `2be3e154fd14a2dae9952c34a10627ed177009b4`, `e78206e7629defb0973d86328d55872e6f769b6b`, `ef34c61fdcc55f3b1c2392db6d365f1490ad0156`, `52b6be4cbba335c50cfd9394905d1e3208fa7aa8`, `ab2bac2d1f02477f1b37b3af6c3cb2b1a10e65b0`.
- **Decision:** Documented a Wikimedia-inspired but deliberately lightweight model. Keep the existing single server-enforced CC BY-SA 4.0 confirmation; no upload questionnaire, mandatory source URL, or proof attachment for ordinary mnemonics. Use automated screening as triage only, proactive moderator actions with audit, human review of rights-holder complaints, contributor notice/reconsideration where appropriate, and proportionate handling of repeat substantiated infringement.
- **Files:** added `docs/copyright-governance-plan.md`; updated `README.md`, `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, `docs/DECISIONS.md`, and `docs/moderation-policy.md`.
- **Checks:** documentation-only change. No application tests, CI, deployment, database migration, production content action, or legal review was run. No production data or secrets were accessed or changed.
- **Remaining:** implement COPYRIGHT-MOD-001, COPYRIGHT-INTAKE-001 and COPYRIGHT-SCREEN-001 in scoped steps; obtain Czech/EU counsel review under COPYRIGHT-LEGAL-001 before claiming legal compliance or finalizing formal takedown/counter-notice procedures. Preserve DEC-024 and privacy architecture.


## 2027-01-01 — AI moderation coverage principle (DEC-026)
- **Agent:** ChatGPT engineering session.
- **Branch:** Solo. Documentation commits: plan 2eb016fd7cde528edeba5e5536cd15310dc68f82; tasks e0d4c6053ce82de4d5476cdf72289c90b39ef39f; decision b28f314fc25d1d1457d4a8777679617412babc17; project state 8e53793b383b2089eab7a4c3a6a52018aa6f6238; README 931e58cf356a1a275ad23920e7ea815551e20341; agent instructions 839bca7f9a8ab319992558c4ac251c4ba90e98d7.
- **Decision:** AI should compensate for limited human moderation capacity through screening of every new submission and periodic re-screening of existing content. It supplies explainable risk signals, evidence and review priority; humans retain all consequential decisions. Added false-positive/missed-detection evaluation, sampling of unflagged content, deduplication, retryability, privacy and cost constraints.
- **Files:** updated copyright plan, TASKS, DECISIONS (DEC-026), PROJECT_STATE, README, AGENTS; roadmap update follows in this session.
- **Checks:** documentation-only. No application tests, CI, deployment, database, production content, or AI provider calls were made.
- **Remaining:** implementation task COPYRIGHT-SCREEN-COVERAGE-001 is planned, not implemented. Inspect current moderation pipeline and pending-review flow before design; do not add paid services without owner approval.


## 2027-01-01 — One-click moderator browse patrol
- **Agent:** ChatGPT engineering session
- **Task:** MODERATION-PATROL-UX-001
- **Request:** Let moderators flag a problematic post from its browse card while remaining in the current tag patrol; make flagged posts easy to find in Manage posts.
- **Implementation:** Added a moderator-only one-click browse-card flag. It uses the predefined audit reason “Flagged during moderator browsing patrol for later review.” and the existing atomic moderation RPC with `report_id = NULL`. It does not open the reason modal, navigate away, refresh cloud content, rerender Browse, or change tag/scroll state. Managed-post results sort flagged entries first, then by update time.
- **Files:** `MedHooks - Community Mnemonics Hub Prototype.html`, `tests/moderation-direct-actions.test.js`, `README.md`, `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/AGENT_LOG.md`, `docs/AGENT_MESSAGES.md`.
- **Verification:** Regression test added. CI, Pages deployment, and live browser interaction have not yet been verified at log time.
- **Safety:** No production post/report data or database schema was changed; the existing audited flag RPC is reused.


## 2027-01-01 — Moderator patrol test assertion correction
- The first regression workflow run (#809) failed after the new patrol test was added. Review found that the no-rerender assertion also matched the explanatory comment naming the functions; the assertion/comment were corrected in commit `00861c446270ada779e24616358f70b482c7b899`.
- The correction changes no runtime behavior. A fresh test run is being triggered by this documentation update; do not treat the first run as a passing verification.


## 2027-01-01 — Moderator browse-patrol workflow verified
- **Task:** MODERATION-PATROL-UX-001
- **Tests:** [Run #811](https://github.com/liorab001/MedHooks/actions/runs/53059509485) completed successfully.
- **Health:** [Run #454](https://github.com/liorab001/MedHooks/actions/runs/53059509430) completed successfully.
- **Deployment:** [GitHub Pages run #669](https://github.com/liorab001/MedHooks/actions/runs/53059508369) completed successfully for commit `4cd2820b7f32fa9fc81a418453cd09dfd5358352`.
- **Remaining:** owner browser acceptance only: test one-click flagging from a specific tag and confirm the same tag and scroll position remain; then confirm the post is at the top of Manage posts. No live post was flagged by the agent.


## 2027-01-01 — Collapsible moderator menu and manual contributor strikes
- **Task:** MODERATION-CONTEXT-MENU-001
- **Request:** Provide a collapsed per-post moderator menu in the browse feed and opened detail view; allow complex cases to be flagged for later; expose immediate moderation and contributor strike actions.
- **UI:** Added moderator-only `Moderate` details menu to browse cards and post detail. Menu actions: one-click flag, reasoned clear flag/hide/remove/restore, and reasoned contributor strike. Menu events stop propagation so opening/using it does not accidentally open/close the card. Quick flag does not rerender Browse. Manage posts now actually renders the flagged-first array.
- **Strike backend:** Added `target_user_id` to moderation_actions and SECURITY INVOKER RPC `issue_member_strike_with_audit`. It checks moderator role, exact post-author match, reason length and self-strike; records contributor/source post/reason/moderator/timestamp/before-after count in one transaction. No automatic suspension or posting block.
- **Production migration:** Applied `20270101001314_add_audited_manual_contributor_strikes`; verified target_user_id exists and RPC grants are anon=false/authenticated=true, SECURITY INVOKER.
- **Verification:** Source regression tests and workflow runs pending at log time. No real account has been struck and no post visibility has been changed.


## 2027-01-01 — Contextual moderator menu verification
- **Task:** MODERATION-CONTEXT-MENU-001
- **Tests:** [Run #824](https://github.com/liorab001/MedHooks/actions/runs/53061174427) passed 145/145.
- **Health:** [Run #467](https://github.com/liorab001/MedHooks/actions/runs/53061174343) passed.
- **Deployment:** [Pages run #682](https://github.com/liorab001/MedHooks/actions/runs/53061173064) succeeded for commit `5757ce2d06f88e5540ff8c2ce4ca1d21898c5bcc`.
- **Remaining:** owner browser acceptance from a real moderator session: open a post card and verify the collapsed menu is available both on the card and in the detail view; flag a harmless post; optionally exercise a strike on a disposable contributor/post. No real user has been struck and no live post action has been executed by the agent.


## 2027-01-01 — Final migration-aligned verification
- **Task:** MODERATION-CONTEXT-MENU-001
- **Tests:** [Run #831](https://github.com/liorab001/MedHooks/actions/runs/53061390295) passed 145/145.
- **Health:** [Run #474](https://github.com/liorab001/MedHooks/actions/runs/53061390256) passed.
- **Deployment:** [Pages run #689](https://github.com/liorab001/MedHooks/actions/runs/53061388830) succeeded for commit `cae8f6efc955e5cce9e55a0ea6cb834d1dedf1fb`.
- **Migration history:** Supabase records `20270101001314_add_audited_manual_contributor_strikes`; the repo filename and regression-test reference now match that deployed version.
- **Remaining:** owner browser acceptance from a real moderator session. No real user has been struck and no live post action has been executed by the agent.


## 2027-01-01 — Moderator browse disclosure click guard
- **Task:** MODERATION-CONTEXT-MENU-001 follow-up
- **User report:** The **Moderate** disclosure on a browse card would not expand until the card had first been opened in focused view.
- **Root cause:** `handleCardClick` did not explicitly ignore a click originating in the moderator `details` / `summary` subtree. The focused detail menu was unaffected.
- **Fix:** Marked the disclosure with `data-moderator-post-actions` and added an early-return selector in `handleCardClick` for that subtree and `summary` elements. Added a source regression test. The card still opens when clicked outside the menu.
- **Commits:** UI `e62c05d06f5ed0f56e9d4dd7226c400a367584d3`; test `4fec36bd123b38136295c51416b59bbefa1abd67`.
- **Verification:** CI and Pages deployment pending at log time. No production posts, reports, contributor strikes, or database records were changed.


## 2027-01-01 — Moderator browse disclosure correction verified
- **Task:** MODERATION-CONTEXT-MENU-001 follow-up
- **Tests:** [Run #838](https://github.com/liorab001/MedHooks/actions/runs/53062269220) completed successfully; 146/146 passed.
- **Health:** [Run #481](https://github.com/liorab001/MedHooks/actions/runs/53062269298) completed successfully.
- **Deployment:** [Pages run #696](https://github.com/liorab001/MedHooks/actions/runs/53062268270) completed successfully for commit `3a32e4bbf937a3873144e0aaacf40b1ab4d9f8ad`.
- **Remaining:** owner confirms in authenticated Browse view that clicking **Moderate** expands the menu without opening the focused post. No post/report/strike action was executed by the agent.


## 2027-01-01 — Platform-wide AI moderation architecture audit
- **Agent:** ChatGPT engineering session.
- **Branch:** `Solo`.
- **Baseline source commit:** `43880cc81ce8ccfa2d698386466d179ce17075fa`.
- **Documentation commit preceding this journal entry:** `25e58784697e066a9cc286192602391eb82074f7`.
- **Scope:** Read-only audit of Solo screening source, tests, migration, docs, deployed Supabase Edge Function source, live migration history, live table metadata, and aggregate screening metadata.
- **Findings:** Solo contains a safety screen plus a separate copyright heuristic module for submissions and a bounded patrol for existing published posts. The copyright commit's Tests, health, and isolated restore workflows succeeded. The architecture is not yet a shared multi-policy system; medical accuracy, dedicated spam, dedicated privacy/PII, and OCR/semantic image screening are not operational.
- **Production discrepancy:** Supabase `submit-mnemonic` v13 and `mnemonic-patrol` v12 differ from current Solo source and do not load the new shared copyright module. Live migration history ends at `20270101001314`; repository migration `20270101001500` is not applied. Read-only aggregate query found no `copyright_screening` metadata on the 33 existing rows. No production rollout was made.
- **Reliability findings:** patrol is limited to the first 500 published rows; unreadable image headers can be marked complete; content fingerprint is non-cryptographic and uses image path rather than bytes; metadata can be committed before a separate AI audit-signal insert fails.
- **Files changed:** platform-wide architecture assessment, DEC-028, task statuses/dependencies, project state, roadmap, README/agent instructions, copyright-plan cross-reference, and inter-agent handoff.
- **Checks:** inspected successful GitHub Actions workflow results for Tests, health checks, and isolated restore drill on baseline commit. No local test run (repository checkout unavailable in this runtime); no new code test was run for this documentation/architecture update. No database or Edge Function write/deploy was performed.
- **Next safe work:** harden patrol reliability and build a shared module/result contract; then add policy modules incrementally. Do not assume the copyright commit is live. Production migration/function deployment requires explicit owner authorization and post-deployment verification.


## 2027-01-01 — Shared moderation result envelope implementation
- Added `supabase/functions/_shared/moderation-engine.mjs` with a stable module registry and common result envelope. Missing/disabled modules are `not_configured`, not clear; required module failures fail the gate; multiple module signals retain provenance.
- Integrated safety, image-safety, copyright, and image-geometry states into new submissions and patrol. Added explicit not-configured states for medical accuracy, spam/abuse, privacy/PII, and semantic image-content analysis.
- Submission publication remains server-authoritative and uses the required-module gate for currently configured required checks; it does not require the future unconfigured modules to operate, but the result clearly records incomplete policy coverage.
- Fixed patrol handling so unreadable image headers are incomplete/retryable. Engine-version changes trigger re-screening.
- Added `tests/moderation-engine.test.js`; updated existing patrol fixtures and gate assertions. The first CI test run found one stale assertion for the former inline copyright boolean; corrected it to assert the shared required-module gate and required copyright module.
- The latest type-consistency follow-up commit `5a5835bf4e8d0eb7b921526e064a19345fa3f97e` passed Tests #863 (161/161) and health checks #506.
- Production remains unchanged. No migration or function was deployed.

- **Verification finalized:** [Tests #863](https://github.com/liorab001/MedHooks/actions/runs/53063573439) passed 161/161; [health checks #506](https://github.com/liorab001/MedHooks/actions/runs/53063573462) passed. This does not indicate production deployment.


## 2027-01-01 — Production moderation rollout and medical triage design
- Applied migration `20270101005138_copyright_moderation_and_screening_triage` and aligned the repository filename with the live migration record.
- Deployed ACTIVE Edge Functions: `submit-mnemonic` v14, `mnemonic-patrol` v13, `submit-report` v26, notification worker v3. JWT gateway settings preserved. Shared helper bundles were included and the deployed source was read back.
- Verified SECURITY INVOKER moderator RPC, empty search_path, anon execute denied, authenticated execute granted, and copyright queue index.
- One-off protected smoke workflow invoked production `mnemonic-patrol`: 27 checked/updated, 5 unflagged QA samples, zero safety/copyright/similarity flags, zero image inspection failures, zero write failures. Database read-back confirms all 27 published rows now have copyright and policy screening metadata. One-off workflow removed; daily patrol retained.
- Implemented fixed portal dropdown for moderator menu; grouped per-module reviewer signal rendering; engine v1.1 explicitly separates review-required from publication-blocking signals so future medical accuracy triage can be non-blocking.
- Added DEC-029 and `docs/medical-accuracy-triage.md`. This policy is not active: no model/provider selected, no source corpus and no medically evaluated classifier deployed. It must remain not_configured until the activation gates are met.
- A CI test run exposed an obsolete migration path reference after aligning the filename to the live version; the failing test was corrected to reference `20270101005138`. Final post-fix CI and latest engine deployment are pending.


## 2027-01-01 — Moderation engine v1.1 production rollout verified
- **Code:** Shared engine moderation-engine-v1.1.0 includes separate review_required and publication_blocked_by_signals fields; future medical modules can explicitly opt out of blocking via blocksPublicationOnSignal=false.
- **Production:** deployed submit-mnemonic v15 and mnemonic-patrol v14 with shared v1.1.0 helper. Both remain JWT-protected. submit-report v26 and process-moderation-notifications v3 remain active. Applied migration remains 20270101005138.
- **Patrol:** successful v1.1.0 smoke run #4: 27/27 published posts re-screened, five unflagged QA samples, zero safety/copyright/similarity flags, no image inspection failures and no failed writes. An overlapping second trigger completed 25/27 without errors; final database read-back confirms all 27 published rows at v1.1.0.
- **Database:** all 27 published posts have policy_screening.engine_version = moderation-engine-v1.1.0; zero published safety/copyright flags; all 27 remain published.
- **Tests:** Isolated full regression run #2 passed 166/166. Health #557 and Pages #772 passed. The normal GitHub Tests #916 run subsequently passed 166/166. Health #559 and Pages #774 passed for the code/cleanup commit; final documentation head health #567 and Pages #782 also passed.
- **Cleanup:** deleted temporary moderation-validation and moderation-rollout workflows. The daily patrol schedule remains.
- **Medical accuracy:** DEC-029 and docs/medical-accuracy-triage.md define a future, evidence-grounded, non-blocking signal module. No medical model/provider/corpus was selected or activated. No paid provider/API call was made.
- **UI:** dropdown portal and per-policy signal renderer are committed and Pages-deployed. Authenticated browser visual acceptance is still owner-dependent. No human moderation action or AI visibility change was performed in this rollout.


## 2027-01-01 — Final production source parity and CI verification
- Read back all active Supabase function files and compared them with current Solo source byte-for-byte.
- Exact matches: submit-mnemonic v15 (entrypoint + moderation-engine + copyright-screening); mnemonic-patrol v14 (entrypoint + moderation-utils + moderation-engine + copyright-screening); submit-report v26; process-moderation-notifications v3 (entrypoint + notification template).
- Production database verification: migration 20270101005138 applied; 27 published posts, all 27 policy_screening engine_version moderation-engine-v1.1.0; zero published safety flags, zero copyright flags; five unflagged QA samples; all 27 remain published.
- Tests #916 passed 166/166. Health #567 passed and Pages #782 succeeded for the final documentation head. Earlier v1.1 validation run #2 also passed 166/166.
- The two temporary one-off workflows have been deleted. Recurring daily patrol remains.


## 2027-01-01 — Deterministic screening and copyright vision agent

- Added shared `computed-screening.mjs` v1.0.0: zero-model-call text PII pattern checks (email, phone-like, credential labels) with redacted evidence, plus promotional phrase and excessive external-link heuristics. Integrated into submit and patrol envelopes; no automatic publication block.
- Added `image-copyright-vision.mjs` v1.0.0 using OpenAI Responses API with `gpt-4.1-mini`, `store:false`, strict JSON validation and conservative categories for textbook pages, commercial illustrations, and paid-resource screenshots. AI signals are advisory and human-reviewed only.
- Integrated image vision into patrol with maximum 10 calls per invocation, SHA-256 cache reuse, bounded size and explicit incomplete states for failures/deferred work. It downloads image bytes for geometry/hash; current implementation downloads again for vision (optimization candidate).
- Tests added: `tests/computed-screening.test.mjs`, `tests/image-copyright-vision.test.mjs`. Tests run #934 passed after computed checks; verify the subsequent vision test suite run in Actions before declaring final full suite pass.
- Deployed `submit-mnemonic` v16 and `mnemonic-patrol` v15, both ACTIVE/JWT-protected. No database migration required; screening state uses existing JSONB metadata. No schema/RLS changes.
- Outstanding: invoke production v15 patrol and verify actual Responses API behavior, DB metadata, false positives and latency; inspect vision budget consumption; add OCR text extraction / PII image scan; avoid repeat downloads; improve skip-unchanged selection and test it explicitly. No existing post was automatically hidden/removed.


## 2027-01-01 — Final v1.2 engine and regression verification
- Bumped shared moderation engine to v1.2.0 to trigger one-time re-screening for the new image-content module. The patrol selector now considers missing/incomplete/outdated image-vision results and retains the existing content-fingerprint skip for unchanged posts; completed vision results are cached by actual image SHA-256.
- Deployed final active functions: submit-mnemonic v17 and mnemonic-patrol v16, both JWT-protected.
- Latest GitHub Tests run #942 passed 173/173 with zero failures; health #585 passed. Pages deployment #800 was still pending at the last check.
- Production DB still reports 27 published posts and zero completed image-vision, computed PII, or spam module records before the new patrol has run. The next daily patrol must be observed; do not claim library re-screen complete.


## 2027-01-01 — v1.2 follow-up: notification auth and single image download
- **Agent:** ChatGPT engineering session
- **Branch:** `Solo`
- **CI baseline:** latest prior Tests run #946 passed on `878cf835`; health check #589 passed.
- **Newly observed delivery issue:** scheduled `process-moderation-notifications` run #2 returned HTTP 401 with the function's own `Service role authorization required` response. The code used literal equality between the incoming `Authorization` header and the function's `SUPABASE_SERVICE_ROLE_KEY`. That is brittle when GitHub and project env credentials differ even though the Supabase gateway has already accepted the JWT. Outbox read-back showed 3 pending, 0 processing, 0 sent, 0 failed; no email was sent by this investigation.
- **Auth correction:** centralized the role-claim parser in `_shared/verified-service-role.mjs`; the notification worker now checks `role=service_role` only after gateway JWT verification (`verify_jwt=true`). Missing internal database credentials now returns a distinct 503. The GitHub scheduled workflow validates the secret JWT role before invoking the worker and supplies both Authorization and apikey headers. No secret values were read or logged.
- **Patrol efficiency:** changed `mnemonic-patrol` to reuse the first Storage download bytes for SHA-256, dimensions, and Responses API image input. It no longer downloads an image twice in the same post pass.
- **Regression coverage:** added a one-download source guard and service-role claim tests. Deployment and CI results must be appended after they complete.
- **Still outstanding:** first v1.2 production patrol and DB read-back; verify the notification queue retries through the five-minute scheduler; OCR extraction/image PII and medical accuracy remain future work.


## 2027-01-01 — live v1.2 patrol, targeted retry, and email verification
- **Production deployment:** `mnemonic-patrol` v19 ACTIVE, `process-moderation-notifications` v4 ACTIVE; both remain `verify_jwt=true`. Shared verified-role parser remains in use.
- **Patrol batch 1:** 10 posts checked/updated; one image vision call attempted; five posts sampled for QA; zero safety, copyright or similarity flags; no image-download failures.
- **Patrol batch 2:** another 10 posts checked/updated; zero image-vision calls because that next batch contained no eligible images.
- **Database read-back after both batches:** 27 published; 20 records have engine v1.2 metadata and computed-screening metadata; 0 vision complete, 1 vision incomplete, 19 vision not applicable among processed rows. Seven published rows have not yet been processed by v1.2. All 27 published posts remain published, and zero safety/copyright flags are present.
- **Targeted retry:** added an authenticated `postIds` option, capped at 10 distinct UUIDs, to avoid scanning unrelated posts for retries. Invalid lists are rejected; requested IDs must still be published. Similarity comparison remains against the full published library. `mnemonic-patrol` v19 deployed with this capability.
- **Vision provider result:** targeted retry of the image-bearing post reached OpenAI Responses API but received HTTP 401 with type `invalid_request_error`, no safe provider code. No raw provider error message or key is retained. The result remains `status=incomplete`; it is not treated as safe. Likely next owner-side check: ensure the Supabase `OPENAI_API_KEY` is authorized for the Responses API and model `gpt-4.1-mini`. The key value itself was not read.
- **Notification queue:** the production worker v4 accepted all three existing report-resolution events through Resend; `claimed=3, sent=3, retrying=0, failed=0`. DB read-back: pending 0, processing 0, sent 3, failed 0. Provider acceptance does not prove inbox delivery.
- **Efficiency:** one Storage download per image is reused for hash, dimensions and vision input; tests guard against a duplicate download.
- **Temporary tooling:** one-off patrol, diagnostic retry, targeted retry and email-delivery workflows were removed after use; no temporary scheduled automation remains.
- **Remaining:** verify the Responses API key permission before another Vision call; let normal daily patrol process the remaining seven published posts; observe regular scheduled email workflow once future notices exist; OCR, OCR-derived image PII, image safety and medical-accuracy triage remain future work.


## 2027-01-01 — completed v1.2 deterministic/safety coverage and final CI
- The final no-image batch processed the seven remaining published posts: checked=7, updated=7, imageVisionCalls=0, no image inspection failures and no safety/copyright/similarity flags.
- Final production SQL read-back: 27 published posts; 27/27 carry v1.2 engine metadata; 27/27 computed screening present; 27/27 privacy PII checks complete; 27/27 spam/abuse checks complete. Image vision: 0 complete, 1 incomplete (HTTP 401 `invalid_request_error`), 26 not applicable because those posts have no image. Published safety flags=0; published copyright flags=0. All 27 remain published.
- The one image-bearing post was targeted after the safe diagnostic was deployed. Storage image retrieval/geometry succeeded; OpenAI Responses API returned HTTP 401 with provider type `invalid_request_error`, safe provider code absent. The image remains explicitly incomplete, not cleared. Confirm owner-side that the Supabase `OPENAI_API_KEY` is authorized for Responses API and `gpt-4.1-mini` before retry. No key or raw provider message was read/stored.
- Notification worker v4 accepted all three existing report-resolution notices through Resend; outbox is 3 sent / 0 pending / 0 processing / 0 failed. Provider acceptance is not recipient inbox confirmation.
- Latest regression result: Tests #983 passed 176/176, 0 failures; health #627 passed on cleanup commit `9c6b766b`. Earlier test fixture issue (mock omitted HTTP status) was fixed; the subsequent full suite is green.
- Temporary one-off patrol, vision diagnostic, targeted retry, final seven-post batch and email delivery workflows were removed from the repo. No temporary trigger remains.
- Remaining: resolve Responses API access; observe the next scheduled notification workflow on a future outbox item. OCR/image PII, dedicated patrol image safety and medical-accuracy triage are not active.


## 2027-01-01 — quota-safe vision, clinical PII v1.1, and verified encrypted restore

- **OpenAI provider:** after owner saved existing key permissions, the one-image targeted Responses API request returned HTTP 429 `credit_balance_exhausted` / `insufficient_quota`. This is project API-credit exhaustion, not a permission problem. No key was read/rotated, no billing was added, and no further paid calls were made. Image result remains explicitly `incomplete`.
- **Quota retry guard:** added `isImageVisionQuotaBlocked`, selector suppression for same-image quota failures (including periodic refresh), and patrol reuse of that incomplete result unless an authenticated explicit `postIds` retry or `force:true` is requested. `mnemonic-patrol` v21 deployed ACTIVE with `verify_jwt=true`. No routine patrol can waste repeated Responses API calls on the quota-blocked image.
- **Clinical PII:** `computed-screening-v1.1.0` detects explicit MRN/patient ID, DOB and patient-name labels with generic/redacted evidence. It removes those labelled values before phone-pattern checks, to avoid classifying a DOB/MRN as a phone number. Tests verify redaction and ordinary case-vignette false positives. `submit-mnemonic` v18 and `mnemonic-patrol` v20/v21 deployed ACTIVE with JWT verification on.
- **Migration history:** restored five original production migration SQL statements from the live `supabase_migrations.schema_migrations` ledger under the exact 14-digit timestamps. Removed only un-applied mismatched duplicate files. Repository and production now each contain exactly 31 matching versions. No migration was executed against production.
- **Backup #2:** GitHub Actions run `53125659310`; exported 2 real private Storage objects (1,890,965 bytes), verified exact 2/2 DB count, exact migration history manifest, HMAC, decrypt and database exports. Encrypted artifact approx. 1.93 MB, retained 28 days; artifact ID `18395553335`.
- **Restore drill #42:** GitHub Actions run `53125978203`, restored that exact artifact into a disposable local Supabase stack. All 9/9 stages passed: HMAC/decrypt; roles; schema; direct data; 31 baseline migration entries plus all checked-in migrations; 2 real Storage objects plus 1 synthetic fixture; 9/9 RLS tables, anonymous base-table denial and 27 published projections; PostgreSQL privacy integration (recovery scope, contributor-removal report linkage, resolution-time erasure, retention cleanup). Temp containers/files were removed. Restore workflow returned to manual dispatch only; one-off backup wrapper deleted.
- **CI:** Tests #1014 on cleanup head passed 183/183, 0 failures; health #658 passed. The final regression suite also passed 183/183 before patrol v21 deployment.
- **Still outstanding:** API project needs usable credits before semantic copyright image triage can complete. OCR/text extraction, image-derived PII, dedicated patrol image safety, medical-accuracy triage and authenticated browser acceptance for moderator UI/account flows remain pending.


## 2027-01-01 — completed clinical PII v1.1 patrol refresh
- Existing daily patrol workflow was temporarily given a push trigger, run once, and then returned to schedule/manual dispatch only; no permanent trigger was added.
- Production patrol run: GitHub Actions run `53126905203`; response: checked=27, updated=27, imageVisionCalls=0, sampledForQa=5, zero safety/copyright/similarity flags, zero image inspection failures. Human moderators retain all publication/copyright decisions.
- Database read-back: 27 published; 27/27 engine-v1.2 rows; 27/27 `computed-screening-v1.1.0` rows; 27/27 PII complete; 27/27 spam complete. One image remains explicitly incomplete with quota-blocked result; other 26 posts are no-image/not-applicable. Zero published safety/copyright flags; all posts remain published.
- Quota guard validated in production: imageVisionCalls=0 on the refresh. Existing quota-blocked image was reused as incomplete; no Responses API retry and no additional paid calls.
- Final CI on branch after temporary trigger removal: Tests #1023 passed 183/183, health #667 passed, Pages #881 deployed successfully.


## 2027-01-01 — final branch verification after PII refresh and workflow cleanup
- **Production patrol:** run #3 `53126905203` checked/updated 27/27, imageVisionCalls=0, sampled 5 for QA, zero safety/copyright/similarity flags. The existing quota-blocked image was reused as incomplete; no Responses call was made.
- **DB confirmation:** 27/27 published rows have moderation-engine v1.2 and `computed-screening-v1.1.0`; PII 27/27 complete; spam 27/27 complete; one image-vision incomplete due `credit_balance_exhausted`, 26 not applicable. All 27 remain published.
- **Final commit:** `08f1ce08`; Tests #1030 passed 183/183, health #674 passed, Pages #888 deployed successfully.
- **Workflow hygiene:** daily patrol push trigger removed; it is again schedule + manual dispatch. No temporary one-off workflows remain.

## 2027-01-01 — task-state reconciliation and agent handoff recovery
- **Agent:** ChatGPT engineering session.
- **Branch:** `Solo`.
- **Tasks:** `DOCS-STATE-RECONCILE-001`; cross-checked `RECOVERY-LINKAGE-001`, `REPORT-PRIVACY-RETENTION-001`, `REPORT-MODERATION-UX-001`, `COPYRIGHT-MOD-001`, backup/restore and moderation coverage records.
- **Audit:** Re-read `AGENTS.md`, README, task register, project state, roadmap, decisions, privacy architecture, copyright plan, moderation architecture, latest agent log and messages. Confirmed the branch's clinical PII v1.1 refresh was fully recorded before this session; no missing code/prod operation was inferred from the interrupted conversational handoff.
- **Documentation reconciled:** updated stale task states for report recovery linkage, report-outcome notification provider acceptance, report moderation CI, account-deletion function version, and active moderation function versions. Corrected roadmap milestones for the latest backup/restore, live notification worker, direct contributor strikes, copyright governance, and v1.2 moderation status. Replaced the stale README restore reference with backup #2 / restore #42.
- **Evidence checked:** production patrol run `53126905203` (27/27; PII/spam 27/27; 5 QA samples; zero Responses image calls); encrypted backup run `53125659310`; isolated restore run `53125978203` (9/9); latest prior verification on commit `08f1ce08` (183/183 tests, health #674, Pages #888). Provider acceptance of all three queued notices is recorded; inbox placement is not independently confirmed.
- **Files changed:** `docs/TASKS.md`, `docs/ROADMAP.md`, `README.md`; no application code, workflow configuration, database object, deployed function, production content, or contributor status was changed. Relevant documentation commits: `27425427`, `9c3443f6`, `af9f5c46`, `c07f57d5`.
- **Checks:** documentation-only changes; no local test command was run in this session. CI on the preceding verified source commit passed 183/183; follow-up GitHub Actions for the final documentation head should be checked before using it as the latest branch result.
- **Remaining / safe next steps:** owner-authenticated browser acceptance remains pending for moderator browse/detail menus, direct moderation, and copyright review; account deletion needs a disposable non-admin account test. Semantic image copyright vision remains incomplete for one image because the OpenAI project has no available API credits; do not retry or incur cost until restored/approved. OCR/image-derived PII, dedicated patrol image safety, evaluated medical accuracy, and Czech/EU legal review remain future work. Routine email inbox placement/cadence is not yet independently proven. Do not alter the owner's actual pending report or perform destructive account testing against the owner's account.

## 2027-01-01 — documentation reconciliation CI follow-up
- The first docs-only test run (`53127448430`) exposed an existing repository contract in `tests/agent-collaboration.test.js`: README must contain the contiguous phrase “restore drill passed”. The new restore paragraph had inserted the run number between those words.
- Corrected the README wording without changing any restore facts. On commit `7a7b9b10`, Tests run `53127504090` passed **183/183** (0 failures), health checks `53127504153` passed, and Pages deployment `53127503028` succeeded.
- The failed run is superseded by the successful rerun. No application code or production behavior changed.

## 2027-01-01 — OpenAI quota discrepancy investigation
- **Trigger:** owner supplied OpenAI Platform Analytics screenshot showing 0 total tokens for Dec 26–Jan 1 and questioned whether the new copyright-vision feature caused a quota spike.
- **Production DB check:** exactly two rows currently have `image_path IS NOT NULL`. One older image has no `image_content_screening` result. The other has one stored result: `status=incomplete`, `provider_error_code=credit_balance_exhausted`, `provider_error_type=insufficient_quota`, request ID `req_848cbae7434345169b11731546582b17`, updated at `2027-01-01 10:40:21 UTC`.
- **Function logs:** in the inspected Jan 1 01:00–11:00 UTC window, two separate OpenAI Moderations calls at 01:01:45 and 01:01:54 returned HTTP 429 `invalid_request_error` / “Too Many Requests”; these are not the Responses API credit-balance error. No successful Responses API output was found in the records inspected.
- **Interpretation:** the newly introduced copyright-vision path did make one Responses API attempt, but it was rejected with a billing/quota error. The available evidence does not show a successful burst or token-consumption spike. The previous handoff statement “zero Responses image calls” was too broad/inaccurate: it should say zero successful Responses image calls in the latest completed patrol; one rejected attempt is recorded. Deterministic PII/spam/clinical-identifier checks are local and do not call OpenAI.
- **Dashboard caveat:** owner screenshot shows project Usage = 0 for Dec 26–Jan 1. This is not sufficient to establish organization credit balance or prove which organization/project paid for the failed request. OpenAI's current guidance says to verify the paying organization, project/key association, Organization analytics versus project analytics, filters, and Billing credit grants. Do not add credits or alter spend limits until the organization/project mismatch and credit balance are checked.
- **Changes:** documentation-only investigation note. No API retry, billing change, production deployment, or application-code change.

## 2027-01-01 — billing balance confirmed by owner screenshot
- **Evidence supplied:** OpenAI Platform Billing → Overview shows Free trial, Credit remaining **$0.00**, and the prompt “Add payment details to set up billing before buying credits.”
- **Interpretation:** this directly explains why requests from the MedHooks Moderation service account are rejected with `429 credit_balance_exhausted`. The Usage dashboard's $0 spend / 0 successful requests is not contradictory: rejected requests do not create billable usage. The $0.01 API-key monthly spend limit is not evidence of spend and had enforcement inactive.
- **Root cause boundary:** the screenshot confirms no available API credit at capture time. It does not establish whether trial credits expired, were consumed before the selected analytics window, or were never provisioned. Do not claim a usage spike or attribute the zero balance to the recent copyright-vision integration.
- **Operational decision:** do not add payment details, buy credits, change spend limits, rotate keys, or retry vision calls without explicit owner approval. Continue treating the quota-blocked image as `incomplete`; do not infer safe/clear. Deterministic screening remains independent of OpenAI credits.
- **No code, deployment, billing or production changes were made.

## 2027-01-01 — correction: OpenAI API "Free" usage tier is not a free-credit grant
- **Owner concern:** prior agent guidance explicitly led the owner to believe API keys had a generally available free usage allowance and that MedHooks could rely on it.
- **Official documentation checked 2027-01-01:** OpenAI's Rate limits page labels a "Free" usage tier for users in allowed geographies and lists a $100/month usage limit, but defines usage tiers as rate-limit/usage-limit classifications, separate from spend limits. This is not a promise of $100 in complimentary API credits or a zero-cost API allowance. API calls are billed to the API organization.
- **Separate subscription benefit:** current OpenAI API credits documentation says eligible paid ChatGPT Pro and Business subscriptions can claim API credits after explicitly linking the subscription to an API organization. It explicitly lists Go as ineligible. Owner's ChatGPT plan is Go; therefore this subscription benefit is not available on the current plan. Credits must appear in Billing → Credit grants to be usable.
- **Owner evidence:** Billing Overview displayed Free trial and $0.00 credit remaining; owner checked Credit grants and confirmed it was empty. Therefore no API credit grant is evidenced for the MedHooks organization. We cannot claim that credits expired or were consumed; there is no grant record to support either explanation.
- **Accountability:** prior guidance conflated API usage/rate-limit tier or API-key creation with complimentary API funding. That was incorrect and materially affected MedHooks architecture planning. A key can authenticate but does not itself provide free credits. We should have verified a grant before recommending an OpenAI-dependent feature.
- **Project policy from now on:** MedHooks must not assume OpenAI API calls are free. No OpenAI API request, billing setup, credit purchase, or alternate paid-provider use without explicit owner approval. Any AI module must be optional, quota-aware, fail closed to incomplete/human review, and retain deterministic/local checks as the default. Do not retry billing-rejected requests.
- **Sources checked:** OpenAI Rate limits (https://developers.openai.com/api/docs/guides/rate-limits); API credits for ChatGPT subscribers (https://developers.openai.com/api/docs/guides/chatgpt-api-credits); API quickstart (https://developers.openai.com/api/docs/quickstart).
- **No application code, production configuration, billing settings or keys changed.**

## 2027-01-01 — Google AI Pro family plan / Gemini API funding investigation
- **Owner question:** can a family-shared Google AI Pro membership be used to power MedHooks copyright-vision checks through Gemini?
- **Family benefits:** Google One says selected AI benefits (including Gemini app and other AI features) can be shared with family. However, the Google Developer Program Premium benefit is explicitly plan-manager-only. Google's Nov 13, 2026 product announcement says monthly Google Cloud credits may be used for Gemini API, but the credits are **primary-plan-subscriber exclusive and cannot be shared with family members**.
- **Credit amount/setup:** Google AI Pro primary subscribers receive $10/month in Google Cloud credits (Google blog Jan 27, 2026). The later AI Studio flow requires an active Google Developer Program profile. Google states Gemini API with Cloud billing requires a $5 minimum prepayment and balance to draw down promotional credits. Credits have 12-month rolling validity and monthly rollover. Thus the family member cannot simply claim or transfer the primary subscriber's credits; a route involving the primary subscriber owning/administering the Cloud billing project would require their explicit agreement and confirmation that the planned app use is permitted.
- **Standalone free API:** current official pricing lists Gemini 3.5 Flash-Lite as free-tier for text/image/video input and output; Gemini 3.1 Flash-Lite also lists free text/image/video input and free output. Free tier is quota-limited and project/account eligibility is not guaranteed. Free-tier usage does not require the Google AI Pro subscription.
- **Critical MedHooks EEA restriction:** Gemini API Additional Terms effective March 23, 2026 state: only Paid Services may be used when making API Clients available to users in the EEA, Switzerland or UK. MedHooks is public and available to European users, so a free-tier Gemini API key is not a compliant production option for the current audience. The terms also say the paid-service data-use terms (no product-improvement use; processing under DPA, with limited safety/legal logging) apply to EEA users even when their Gemini API quota is otherwise unpaid. The EEA data-use treatment does not override the paid-only API Client requirement.
- **Other Terms checks:** Gemini API / AI Studio use is for developers building for professional/business purposes rather than consumer use; services cannot be used in clinical practice or to provide medical advice; API users must be 18+ and may not build clients directed to or likely accessed by under-18s. MedHooks' educational copyright triage is not clinical practice, but project purpose/audience and adult-age eligibility should be reviewed before activation, especially given the project's non-commercial educational nature.
- **Candidate model:** Gemini 3.5 Flash-Lite is the first model to evaluate for copyright-vision if a compliant paid-service route is approved; it accepts image input and is cost-efficient. The model's current free-tier rate limits are project/account-specific and must be checked in AI Studio; no quota value was assumed.
- **Decision:** no key was generated, no Google account connected, no billing activated, no credits claimed, no API requests made, no production code or configuration changed. Keep AI vision optional and disabled. A possible future route is a Cloud project owned/administered by the primary AI Pro subscriber using their own Developer Program credits and billing arrangement, only after they consent and Google terms/eligibility are confirmed; $5 prepayment is required. Otherwise, evaluate another compliant paid/locally hosted provider only with explicit owner approval.
- **Official sources:** https://support.google.com/googleone/answer/9004015 ; https://blog.google/innovation-and-ai/technology/developers-tools/google-cloud-credits-gdp-ai-studio/ ; https://blog.google/innovation-and-ai/technology/developers-tools/gdp-premium-ai-pro-ultra/ ; https://aistudio.google.com/docs/pricing ; https://aistudio.google.com/docs/billing ; https://aistudio.google.com/docs/terms .

## 2027-01-01 — zero-cost hosted vision API shortlist
- **Owner priority:** avoid all paid services, even when promotional credits are available. Investigated hosted APIs for image copyright triage.
- **Cloudflare Workers AI (preferred candidate):** Workers Free includes 10,000 Neurons/day; over-quota requests fail on Workers Free instead of automatically billing. Candidate vision models include `@cf/meta/llama-3.2-11b-vision-instruct` and `@cf/meta/llama-4-scout-17b-16e-instruct`; Cloudflare labels both Vision and Zero data retention. Standard Workers AI inputs/outputs are not used to train models; Cloudflare may retain operational metadata. Model licences apply. Daily neurons are a compute budget, not 10,000 requests; real image workload capacity must be measured. EEA data residency is not established by this research and DPA/subprocessor/transfer terms need review before production.
- **GroqCloud Free (backup candidate):** Groq documents image understanding/OCR through `qwen/qwen3.8-27b`. Current Free Plan limits shown on its rate-limit docs are 10 RPM, 100 RPD, 8K TPM, 200K TPD for that model. Exact account limits must be confirmed in console. Treat as candidate only pending review of data retention, model licence and production/public-app terms.
- **OpenRouter Free Router (experimental fallback):** routes to currently available free models that support requested features including image understanding. Free variants typically 20 RPM/50 RPD; model availability and routing change. Failed attempts count toward daily quota. Not recommended as sole production dependency.
- **Google Gemini:** free API quota is real in general but Google Additional Terms restrict free services for API clients offered to EEA users; not a viable free-tier production route for public MedHooks audience.
- **Decision:** prioritise Cloudflare Workers AI for a zero-cost proof-of-concept; Groq as alternate. Do not deploy until terms/privacy/EEA compliance are checked and a synthetic/public-domain image evaluation demonstrates adequate precision/recall. Keep AI outputs advisory only; all suspected copyright cases go to human review. Keep fail-closed `incomplete` status and existing deterministic screening.
- **No account registration, keys, API calls, billing activation, code changes or production deployment were performed.**
- **Sources:** Cloudflare pricing https://developers.cloudflare.com/workers-ai/platform/pricing/ ; model docs https://developers.cloudflare.com/workers-ai/models/llama-3.2-11b-vision-instruct/ and https://developers.cloudflare.com/workers-ai/models/llama-4-scout-17b-16e-instruct/ ; data use https://developers.cloudflare.com/workers-ai/platform/data-usage/ ; Groq vision https://console.groq.com/docs/vision ; Groq limits https://console.groq.com/docs/rate-limits ; OpenRouter free router https://openrouter.ai/docs/guides/routing/routers/free-router .

## 2027-01-01 — Cloudflare trust, free-tier and GDPR assessment
- **Task IDs:** `CLOUDFLARE-WORKERS-AI-COMPLIANCE-001`, `CLOUDFLARE-WORKERS-AI-POC-001`; supersedes the Cloudflare/Groq shortlisting portion of `GEMINI-PROVIDER-RESEARCH-001`.
- **Provider trust:** reviewed Cloudflare's public SOC 2 Type II and ISO 27001:2022 / 27018 / 27701 certification information, Workers AI data commitments, Self-Serve Subscription Agreement DPA, EU SCC provisions, and current subprocessor register. This supports Cloudflare as an established vendor with formal controls; certifications are not a guarantee of security or compliance.
- **Free tier:** current Workers AI pricing gives Workers Free 10,000 Neurons/day at no charge, resets at 00:00 UTC, and rejects requests beyond the free allocation (error 3036 / HTTP 429). Workers Paid starts at $5/month. Llama 3.2 11B Vision is not on the current model-specific paid-plan requirement list and is billed from neuron allocation. Exact account entitlement and any payment-method requirement remain unverified. No paid plan/payment method is authorized.
- **Candidate model:** `@cf/meta/llama-3.2-11b-vision-instruct`, supports image reasoning and is marked Zero Data Retention. Model use requires explicit acceptance of Meta Llama 3.2 Community License and AUP. The AUP prohibits unauthorized medical practice and processing sensitive personal information without lawful rights; MedHooks use must be copyright-risk triage only, not medical advice.
- **Data handling:** Cloudflare says standard stateless Workers AI Customer Content is not retained after processing and is not used to train models, subject to legal/security exceptions. Operational metadata may be retained. Avoid AI Gateway content logging/caching, Cloudflare storage, stateful/batch features, and application logs containing image or prompt content.
- **EEA transfer caveat:** the Cloudflare DPA is part of the Self-Serve Subscription Agreement, applies to processor handling of personal data, and includes EU SCCs for restricted transfers. Cloudflare anticipates processing outside EEA. Workers AI is not compatible with Regional Services; its listed GPU subprocessors include CoreWeave (US) and Nebius (England). This does not by itself establish illegality, but it means no EU-only inference and requires a controller transfer/legal-basis assessment, transparency and appropriate safeguards. Do not say "GDPR compliant by default".
- **Sensitive data gate:** MedHooks' community policy prohibits patient-identifiable information, clinical records and confidential institutional material. Current computed PII detector only scans text fields; there is no OCR/image-PII preflight. Therefore no live contributor image should be sent until a local OCR/image PII preflight or equivalent reliable exclusion is in place and privacy notice discloses Cloudflare processing/transfers. Initial POC limited to synthetic/public-domain images only.
- **Company assurance:** Cloudflare documents SOC 2 Type II and ISO certifications. SOC report is accessible through its dashboard; we have not independently inspected that confidential report.
- **Docs updated:** created `docs/cloudflare-workers-ai-review.md`; updated `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, and `docs/ai-moderation-architecture.md`. Added two conditional-gate/POC tasks. No production code, provider credentials, Cloudflare account, Meta licence acceptance, API request, payment method, billing, or deployed configuration changed.
- **Next safe step:** user creates/signs into Cloudflare account only on Workers Free; confirms 10,000-neuron quota and candidate model availability; no card/paid plan; owner explicitly accepts Meta licence before the first model agreement request. POC uses synthetic/public-domain images, mock tests first, and no production data.
- **Sources:** Cloudflare pricing https://developers.cloudflare.com/workers-ai/platform/pricing/ ; model docs https://developers.cloudflare.com/workers-ai/models/llama-3.2-11b-vision-instruct/ ; data use https://developers.cloudflare.com/workers-ai/platform/data-usage/ ; DPA https://www.cloudflare.com/cloudflare-customer-dpa/ ; subprocessors https://www.cloudflare.com/gdpr/subprocessors/cloudflare-services/ ; localization compatibility https://developers.cloudflare.com/data-localization/compatibility/ ; Meta licence https://github.com/meta-llama/llama-models/blob/main/models/llama3_2/LICENSE ; Meta AUP https://github.com/meta-llama/llama-models/blob/main/models/llama3_2/USE_POLICY.md .

## 2027-01-01 — Cloudflare content-rights blocker and conditional POC boundary
- **Task IDs:** `CLOUDFLARE-WORKERS-AI-COMPLIANCE-001`, `CLOUDFLARE-WORKERS-AI-POC-001`.
- After reviewing Cloudflare's revised Self-Serve Subscription Agreement scheduled to take effect 2027-01-15, identified an additional material blocker for MedHooks' exact moderation purpose. The new terms require Customer to obtain rights/releases/permissions to provide Customer Content and warrant that Customer Content does not infringe third-party rights; Free Services also restrict HIPAA-defined PHI without written consent. Since MedHooks intends to inspect suspected textbook scans/copied commercial illustrations, sending those actual suspect uploads may conflict with the new non-infringement warranty / IP restrictions.
- **Decision:** no real/suspected infringing user image may be sent to Workers AI until Cloudflare confirms in writing that using the service to inspect suspected infringing content for moderation/rights-enforcement is permitted under the applicable agreement, or qualified counsel establishes a contractual/legal route. Generic uploader CC BY-SA acceptance is not evidence that a copied textbook page was authorized.
- POC remains allowed only with synthetic or public-domain test images that MedHooks has rights to submit. Do not send live MedHooks user images, clinical images, identifiable data or PHI. Current deterministic PII checks are text-only; image OCR/PII preflight is not built.
- No Cloudflare account, developer profile, key, API endpoint, Meta model licence acceptance, payment method, Workers Paid plan, API call, application code or production config was created/changed. Documentation/task changes only.
- Sources: Cloudflare upcoming terms https://www.cloudflare.com/terms-update/ ; announcement/effective date https://blog.cloudflare.com/terms-and-privacy-policy-update/ ; assessment `docs/cloudflare-workers-ai-review.md`.

## 2027-01-01 — Cloudflare conditional-provider decision recorded
- Added `DEC-030` to `docs/DECISIONS.md` to make the Cloudflare Workers AI boundary durable: synthetic/public-domain POC only; no live MedHooks uploads before written content-rights clarification, EEA transfer/legal basis review, privacy notice update, and image-derived PII preflight. No paid plan, payment method, prepaid credit or paid fallback.
- The decision is a conditional POC direction, not permission to connect a Cloudflare account, accept Meta's licence, make API calls, or change production. Explicit owner approval remains required for the first model-use/licence acceptance step and separately for live rollout.
- Commit containing decision: pending subsequent source-control checks; documentation-only.


## 2027-01-01 — deterministic embedded-image rights metadata layer
- **Task IDs:** IMAGE-METADATA-COPYRIGHT-001, IMAGE-REVIEW-EVIDENCE-001, COPYRIGHT-SCREEN-001.
- Implemented inspectImageCopyrightMetadata in the shared copyright-screening engine. It inspects PNG tEXt and JPEG COM/EXIF Copyright/Artist/ImageDescription metadata locally; PNG image-data chunks are skipped by declared length so large pixel payloads do not consume the metadata budget. Structural scan is capped at 12 MiB; parsed PNG tEXt payloads are capped at 256 KiB; extracted fields are capped and redacted.
- Signals cover explicit copyright notices, all-rights-reserved/do-not-copy language, publisher/source credits, ISBN markers and proprietary-material wording. Compatible CC BY-SA 4.0, CC0 and public-domain metadata is not flagged absent explicit restrictive wording. This is only a medium-priority human-review clue, never a finding. Raw metadata values are not persisted.
- Integrated into submit-mnemonic and mnemonic-patrol source. The distinct image_metadata_screening status/version is stored; signals enter the existing copyright review group. Missing/unsupported/malformed input stays incomplete. Screening version incremented to trigger patrol rescreening after deployment.
- Added tests for positive/negative PNG metadata, compatible licence note, truncated PNG, large IDAT with trailing tEXt, JPEG comments, JPEG EXIF Copyright tag, redaction, and submission/patrol integration. Tests run 53143797392 passed 186/186 on commit a63d4116dba2c96784cd2f97ca35f44b89c39c4a; health 53143797344 passed; Pages 53143795935 succeeded. After adding JPEG/large-PNG boundary cases, latest Tests run 53144027042 was pending with no jobs assigned when logged; do not claim those final tests passed until a completed run confirms.
- Supabase production was inspected first: submit-mnemonic v18 and mnemonic-patrol v21 were active and their entrypoints matched the Solo baseline. Deployment through the Supabase MCP action was attempted twice for submit-mnemonic but failed to package repository-root ../_shared imports into the tool's per-function source layout. The tool attempts did not alter production; verification confirmed submit-mnemonic v18 and mnemonic-patrol v21 remain active. No deployment of mnemonic-patrol was attempted.
- No manual patrol was triggered, no OpenAI/Cloudflare image request was made, no text moderation request was initiated, no provider/secret/payment was added, and no schema migration was made. Existing OpenAI vision quota guard remains unchanged; Cloudflare remains synthetic/public-domain POC only pending its separate contractual/privacy gates.
- **Next safe step:** finish the pending GitHub test run; then deploy both functions using a repository-aware Supabase CLI workflow that preserves the root supabase/functions/_shared layout (the MCP per-function packager cannot resolve ../_shared). Verify deployed versions/source. Do not manually trigger patrol or vision retries; let the normal scheduled process re-screen once deployment is live.


## 2027-01-01 — exact cross-contributor image reuse detection
- **Task IDs:** IMAGE-METADATA-COPYRIGHT-001, IMAGE-REVIEW-EVIDENCE-001, COPYRIGHT-SCREEN-001.
- Extended the deterministic copyright engine to v1.2.0. In addition to embedded PNG/JPEG metadata markers, the engine compares the current image SHA-256 with prior published/pending posts' stored image SHA-256 values. A byte-exact match across different contributors creates a medium-priority cross_post_exact_image_duplicate signal; same-author reuse is ignored.
- Submission candidate lookup now selects image_path and ai_moderation_categories so it can compare prior stored hashes. Patrol already loads the complete published-post moderation sidecars. No second image download, external service, perceptual matching, or raw image storage was added.
- Signal wording explicitly says exact reuse is not infringement: the image may be licensed, permissioned or legitimately shared. Human moderators compare both posts and licensing context. The signal joins the existing copyright review group and cannot sanction users.
- Added tests for different-contributor match and same-author exclusion. GitHub Tests on prior commit a63d4116dba2c96784cd2f97ca35f44b89c39c4a passed 186/186; after JPEG/EXIF, large-PNG and exact-reuse tests were added, their latest CI run was cancelled by subsequent pushes. A final run on the latest documentation/source head is required before claiming acceptance.
- Production remains submit-mnemonic v18 and mnemonic-patrol v21. The earlier Supabase MCP deployment attempts failed on shared-import packaging and made no production changes. Do not retry with duplicated helper code; use the repository-aware Supabase CLI deployment path.


## 2027-01-01 — final deterministic image screening regression result
- Latest Solo commit f0013fddb8658873bdd7f773169ee1b971341561 passed GitHub Tests run 53144429070: 188/188, 0 failures. Health run 53144428966 passed. Pages deployment run 53144427632 was still in progress at the time of this log entry.
- Coverage includes PNG tEXt with large IDAT skip and trailing metadata, malformed/truncated PNG, JPEG COM, JPEG EXIF Copyright, compatible licence exclusions, metadata redaction, unsupported formats, submission/patrol integration, cross-contributor exact SHA-256 image reuse and same-author exclusion.
- Supabase production remains submit-mnemonic v18 and mnemonic-patrol v21. The MCP deploy attempts did not alter either function; use repository-aware CLI deployment and verify source/versions before claiming the feature is live.



> Append-only record: add new dated entries below; do not rewrite or remove historical entries.

## 2026-12-31 — Contributor profile posts missing
- **Agent:** ChatGPT engineering session
- **Symptom:** Two new posts appeared in the public home feed but neither appeared on the contributor's profile.
- **Evidence:** Live DB showed both posts had `status='published'`, same author ID, one `is_anonymous=true` and one `false`. The profile client fetches the author's published rows from `public.mnemonics` by `author_id`; the active RLS SELECT policy permitted own `pending_review` rows only. The public browse view correctly omitted author IDs, so it could not fill the profile ownership data.
- **Fix:** Added and applied `20261231211023_allow_authors_to_read_own_published_mnemonics.sql`. New policy permits an authenticated user to read their own pending and published rows and preserves moderator access. It does not grant access to other users' rows.
- **Verification:** Simulated the authenticated DB role with the contributor's JWT subject; both new posts were returned. Simulated a separate unrelated UUID; zero rows were returned. No post data was modified.
- **Commit:** migration file committed to `Solo`; see GitHub commit `fb734ccec3237260cb21021efc99e4522fb0a5a8`.


## 2026-12-31 — Explicit published-post choice during account deletion
- **Agent:** ChatGPT engineering session
- **Issue:** User screenshot showed no explicit retain/delete choice. Repository inspection confirmed the dialog only had an acknowledgement checkbox and typed DELETE; delete-account v11 retained all eligible published posts automatically.
- **Fix:** Added a separate `Delete all my published posts` checkbox, checked by default. Unchecking it opts into retaining eligible posts anonymously and receiving a recovery code. Updated introductory and detailed copy to match the actual choice. Kept the acknowledgement checkbox and typed confirmation.
- **Backend:** Browser adapter now sends `keepPublishedPosts`; delete-account v13 requires a boolean and only queries eligible posts / creates recovery codes when retention is explicitly true. False passes an empty keep list to the existing database deletion RPC. Success and email copy now accurately describe the selected outcome.
- **Commits:** UI `03cce2c`, adapter `d37e287`, follow-up UI copy `60748cf`. Edge Function v13 ACTIVE.
- **Safety:** No account deletion was performed. Full acceptance test remains pending and must use a disposable non-admin account.


## 2026-12-31 — Account deletion RPC role-check hotfix
- **Root cause from production logs:** `operator does not exist: name = public.medhooks_role` in the admin-role guard. The PL/pgSQL variable name `current_role` collided with PostgreSQL's special `CURRENT_ROLE` expression, so the comparison resolved as `name = medhooks_role`.
- **Fix:** Renamed local variable to `account_role`; kept the enum-typed comparison. Applied production migration `20261231212200_fix_account_deletion_role_variable_shadowing`.
- **Recovery cleanup:** The failed retention attempt had created a recovery token before reaching the RPC. Since the error response did not expose its code, that single orphan token was removed. Its mapped post rows cascade-deleted.
- **Safety verification:** Test account remains active (`deleted_at IS NULL`), role `member`, and owns 2 published posts. No Auth deletion or post anonymization occurred.
- **Next:** User refreshes the app and retries the intended choice; inspect logs immediately afterward.

## 2026-12-31 — Farewell email 403 investigation
- Resend returned HTTP 403 on the deletion email request (confirmed from function_logs). The request reached provider; missing API key was not the cause.
- Likely issue: code fallback sender was `notices@notifications.medhooks.app`, while verified DNS / intended API-key restriction was root `medhooks.app`. Whether the sender override secret was set cannot be inspected through current Supabase tooling.
- Corrected fallback to `MedHooks <notices@medhooks.app>`; deployed delete-account v14. Added bounded provider error-body logging for future 4xx/5xx responses.
- No resend attempt was made; deleted account's original email address is no longer available from Auth.

## 2026-12-31 — Recovery-code UX and email lifecycle
- Recovery code generator now emits 12 random Crockford-style Base32 characters as `MH-XXXX-XXXX-XXXX` (60 bits). Report verification accepts both this format and previously issued 64-hex codes.
- Replaced Chrome-native prompt with a dedicated MedHooks modal, copy-to-clipboard action, fallback text selection, and explicit acknowledgement.
- Farewell email now includes branded HTML and plain text; text newlines corrected. Sender fallback is `notices@medhooks.app`; no `MODERATION_FROM_EMAIL` secret is required. Earlier 403 remains unverified until next controlled provider send.
- Added `send-welcome-email` v1, authenticated and limited to accounts created in the last 30 minutes; delivery is idempotent via `welcome_email_deliveries` and service-only claim RPC. Hooked into SIGNED_IN for new Google registrations. Added and applied migration `20261231230000_add_welcome_email_delivery_tracking`.
- Deployed delete-account v16 and submit-report v20; committed UI, adapter, migration and docs to Solo.
- Testing still needed: fresh Google signup receives exactly one welcome email; a controlled farewell send is accepted by Resend. No email has been sent to an address chosen by the user in this implementation session.

## 2026-12-31 — Report form conditional recovery field and scrollbar
- Recovery-code entry hidden for ordinary reports; revealed only for `Contributor request to remove a post`. Switching to another reason clears the field. Copy explains use for people whose accounts were deleted.
- Report modal now clips content within rounded wrapper; header fixed, form is the inner scroll container. Added thin rounded light/dark scrollbar styling.
- Commit: `940e6fbaaad9ae1963d72e637381850cc9576210`.

## 2026-12-31 — Lock report target
- Post URL/ID is now read-only when the report modal is opened from a post card/detail context, preventing accidental or deliberate retargeting. General report entry point without a selected post retains manual entry.
- Commits: `fa34c85e` (initial lock), `5115e050` (context-sensitive placeholder and hint).

## 2026-12-31 — Signed-out contributor profile fix
- The screenshot's `@lior` profile was a demo fallback, not the deleted account. In cloud mode, `getCurrentDemoAuthor()` fell through to local/demo `@lior` when no `cloudUser` existed, and My Profile opened it with zero cloud posts.
- Updated cloud-mode behavior: no signed-out current-author identity; My Profile prompts Google sign-in; profile rendering has a signed-out state; SIGNED_OUT clears stale own-profile state and navigates to library. Specific public contributor profiles remain accessible when opened with an author name.
- Commit: `284021cbb971d0c84d901bfc80a8ffb634cd166c`.

## 2026-12-31 — Recovery token linkage hotfix
- Investigated test report `c5b44990-c005-4a1f-9e93-60ec4452e3fe` for mnemonic `a80478d2-a158-46b3-bc24-498acf5f5be9`.
- Root cause: recovery token verification succeeded and populated `recoveryTokenId`, but the `reports` insert omitted `recovery_token_id`.
- Independently matched the submitted recovery-code SHA-256 to an active token that explicitly mapped to the exact mnemonic; repaired only that pending report by setting its token FK. No content was deleted.
- Deployed `submit-report` v21 and synced `supabase/functions/submit-report/index.ts` to `Solo`. Verify future submissions persist the FK.


## 2026-12-31 — Report contact-data lifecycle implemented
- Applied database migrations `20261231220055` and `20261231220120`.
- Resolution trigger queues minimal outcome notice, then erases reporter name/email/user ID and free-text explanation from the report row in the same transaction.
- `submit-report` v23 validates optional session but never persists the authenticated user ID.
- Notification worker v2 deployed; recipient address is cleared on provider acceptance or permanent failure; 7-day outbox expiry and 12-month unresolved-report contact cap are enforced by daily retention job.
- Public privacy notice and email runbook updated. Worker uses verified root sender fallback; no new Supabase secret required.
- Provider send test remains pending; no existing pending report data was altered.


## 2026-12-31 — Moderator report cards made actionable
- Agent: ChatGPT engineering session.
- Task: REPORT-MODERATION-UX-001.
- Diagnosis: moderator report cards showed only report disposition controls and a raw post reference; they did not include linked post details, an open-post action, or post moderation actions. The live report in the supplied screenshot linked to an existing published “Rotator cuff muscles — SITS” mnemonic.
- Changes: report queue embeds the linked mnemonic; adapter adds moderator-authorized exact-ID lookup; report card adds Open full post, Hide reported post and Remove reported post. Report disposition remains separate.
- Files: `backend/supabase-client.js`, `MedHooks - Community Mnemonics Hub Prototype.html`, `tests/cloud-integration.test.js`, `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/AGENT_LOG.md`, `docs/AGENT_MESSAGES.md`, `README.md`.
- Commits: backend `19c2ebf40e972e447b4aa19d46404184b53ce9a0`; UI `1d914649c6ca5248cc1b557079b8aace9ab297e9`; docs/test follow-up pending.
- Checks: verified the target report's FK resolves to a published mnemonic; confirmed authenticated moderator SELECT/UPDATE policies on reports and SELECT/UPDATE policies on mnemonics; GitHub Tests workflow queued and health checks in progress at run IDs `53047846576` and `53047846649`.
- Remaining: inspect CI results, confirm embedded relationship query and moderator exact-post lookup in a live browser session, and verify GitHub Pages deployment has picked up the latest UI commit. No production report/post status was changed.


## 2026-12-31 — Moderator report workflow CI results
- Agent: ChatGPT engineering session; task REPORT-MODERATION-UX-001.
- New targeted regression test passed.
- GitHub Actions Tests run `53047969385`: 120/127 tests passed; seven failures concern existing repository protocol/task/README assertions, report-intake contract, public policy disclosure and account-deletion contract. The new report-card regression is explicitly green.
- Health-check run `53047969452` passed all 4 production checks.
- Browser acceptance and verification that the Pages deployment serves the new UI remain outstanding. No production report/post status was changed.


## 2026-12-31 — Permanent privacy and moderation architecture guardrails documented
- Added DEC-022: anonymous-post recovery must remain detached from account identity. Only the one-way recovery-code hash, opaque token ID and exact authorized post IDs may be stored in the recovery mapping. Explicitly prohibits email, name, Auth user ID, profile ID, or stable account-derived identifiers and requires a new decision plus owner approval for any change.
- Added DEC-023: report disposition and post moderation are independent. Report cards must expose exact-post inspection/navigation and separate hide/remove controls; dismiss/resolve/duplicate cannot silently change post visibility.
- Updated README, project state, task register and agent handoff. Existing implementation and tests were documented separately from remaining live browser acceptance; no production report or post was changed.


## 2026-12-31 — Privacy architecture contract made mandatory for future agents
- **Agent:** ChatGPT engineering session.
- **Task:** PRIVACY-ARCH-001.
- **Change:** Added `docs/privacy-architecture.md` as the detailed permanent contract for identity-detached anonymous recovery, account deletion, temporary case-scoped report contact, access control/data minimization, owner-approved change control, and required negative regression coverage.
- **Coordination:** Updated `AGENTS.md` to require reading and preserving the contract before touching account deletion, recovery, report lifecycle, notifications, or retention. Added a README pointer and project-state entry. Updated the task to require an audit of existing regression assertions before closure. DEC-022 remains the governing decision.
- **Verification boundary:** Documentation changes only. No database, production data, secrets, or deployed services were changed. No tests or live notification-delivery checks were run in this documentation-only session.
- **Documentation commit sequence:** `9868200953c578ec72a87ea1e1e9994983bdc50c` (contract), `2ad19491218c7e1837d1ca4091b26a383c4b9c93` (agent instructions), `9ec95c29ffb915ddcfdd06ad799c78f5b2d35c90` (README), `f8b099516d5371b05e05b7a55d75048813ad911c` (project state), `94c6ba4bf0ea78468ebd90f491f8dce8faddbcff` (task register), `b46d815ff8a3a046d84cbcbd0e8307ccb80b3793` (journal), `3783e80cf26d8708621eb08c290bb29ecb65a040` (agent handoff).
- **Remaining:** inspect the resulting commit and run the relevant repository checks; audit that regression tests explicitly assert prohibited identity linkage and unauthorized access.


## 2026-12-31 — Privacy regression audit and account-deletion choice correction
- **Agent:** ChatGPT engineering session.
- **Scope:** Audit the permanent privacy contract and stale test failures on `Solo`; no production mutation.
- **Findings:** A cloud-integration assertion incorrectly expected `reporter_user_id: reporterUserId` even though the privacy-preserving report handler inserts `null`. More importantly, the UI sent `keepPublishedPosts`, but the current repository and live Supabase `delete-account` v16 source ignored that choice and always collected eligible published posts for retention.
- **Changes:** Corrected the stale reporter assertion; added `tests/privacy-architecture.test.js`; updated the account-deletion Edge Function to require a boolean choice and query/retain eligible published posts only when `keepPublishedPosts === true`; updated stale account-deletion UI/integration tests; clarified transient ownership validation in the privacy contract.
- **Commits:** stale reporter test `8b3951ecac6737aca52de27788c655c6cf6d9457`; privacy contract `7c30ecdeac5fd4a5ac33ad2755cf7ca839787898`; privacy tests `b943d4e67340a549f5b196f2038d306c5d16d975`; account-deletion choice fix `ec1020d70fe0f00be3b5c8fb9794babb9a310f2a`; integration tests `68adddafc07e90821303aa2ee18892839350802b`; UI regression tests `4247c0b9c8a4e9c4c7854cd0b5132c528aeddde1`.
- **Verification boundary:** Live Supabase inspection confirmed `delete-account` v16 ACTIVE still has the old unconditional retention behavior. Corrected source is not deployed. No account deletion, report resolution, email send, production data change, secret change, or database migration was run. CI for the new commit sequence remains to be checked.
- **Remaining:** run the full GitHub Actions suite; inspect/fix every failure; add PostgreSQL-backed negative tests for grants/RLS and exact recovery scope; deploy the account-deletion correction only after owner review, then test with a disposable non-admin account.


## 2026-12-31 — Live schema verification and production-source reconciliation
- **Live checks (read-only):** Supabase project migration history includes the recovery, report-outbox, and report-contact-erasure migrations. Recovery-token columns are exactly `id, code_hash, created_at, revoked_at`; recovery-item columns are exactly `token_id, mnemonic_id, created_at`. RLS is enabled on both recovery tables and the moderation outbox. No `anon` or `authenticated` table grants exist for recovery or outbox; service_role has the intended access. The outbox grants service_role SELECT/UPDATE only.
- **Function security:** live recovery creation/verification, account-deletion preparation, notification claim, and report-resolution trigger functions are SECURITY DEFINER with an empty `search_path`; only postgres/service_role have EXECUTE on the service functions inspected. Recovery verification arguments are only `p_code_hash` and `p_mnemonic_id`; recovery creation accepts `p_user_id` only for transient ownership/eligibility validation.
- **Reports:** the live reports table gives service_role INSERT and authenticated SELECT/UPDATE, with moderator-only RLS policies; no anon table grant exists. The old public INSERT RLS policy is inert without the corresponding table privilege. Current report intake writes `reporter_user_id = NULL`.
- **Retention:** `medhooks-data-retention-cleanup` is active daily at 03:00 UTC; the latest recorded run succeeded on 2026-12-31. The 7-day outbox-recipient, 12-month unresolved-report, 24-month resolved-moderation, 90-day terminal-outbox, and 24-hour rate-limit bounds are represented in the applied migration.
- **Source reconciliation:** discovered that live `delete-account` v16 had a newer 60-bit Crockford Base32 recovery code and HTML farewell email than the branch copy. Synced the complete deployed v16 source into `Solo`, then applied only the explicit `keepPublishedPosts` validation/conditional-selection fix. A line comparison now shows the branch source differs from live v16 only by that intended choice fix.
- **Production remains unchanged:** live `delete-account` v16 is still deployed and still ignores `keepPublishedPosts`. The branch fix is not deployed. Do not use account deletion on a real account until deployment and disposable non-admin acceptance testing are complete.
- **Verification:** latest health check run #314 passed; Pages build #531 passed. Test workflow #672 was still pending with no job records when last checked, so no claim of a green full suite is made. Local network access was unavailable; CI is the test execution path.


### Moderator report card fallback — 2026-12-31
- Investigated the moderator UI lockout reported by the project owner. The card rendered post inspection and hide/remove controls only when the embedded `report.mnemonics` relation was present, even when `report.mnemonic_id` existed.
- Updated `MedHooks - Community Mnemonics Hub Prototype.html` to hydrate reports with a missing embedded relation using the moderator-only `getModeratorMnemonic(report.mnemonic_id)` lookup. Failed lookups are logged and leave the report available for review; report disposition remains separate from post moderation.
- Added source regression assertions in `tests/cloud-integration.test.js` for the direct-lookup fallback.
- Commits: UI fix `c9bb96f657653b4b7d8f0942b9f7792dfd424e5a`; regression test `64c35b453a7c82f83598650d1129eb5eee607cb8`.
- This is a source-level fix only until the Pages workflow deploys and a moderator verifies the live screen. No report was modified and no production data was changed.


### Transactional PostgreSQL privacy integration — 2026-12-31
- Added `scripts/privacy-postgres-integration.sql`, executed only by the local-only restore-drill runner. It verifies live catalog grants/RLS and service-only RPC execution; creates synthetic eligible posts; tests recovery creation ownership checks, exact-post scope and revocation; simulates contributor-removal report linkage; exercises resolution-time report contact/explanation erasure and minimal outbox payload; tests 7-day recipient, 12-month unresolved-contact and 24-month resolved-case cleanup; and checks non-moderator report visibility under RLS.
- All fixture rows, trigger effects, and retention cleanup run inside one transaction and end with ROLLBACK. The runner asserts both DB and API endpoints are localhost and has no production DB credentials. Existing anon access checks now include recovery and outbox tables.
- Wired the suite into `.github/workflows/restore-drill.yml` and added source-level contract assertions.
- CI: Tests #698 passed **137/137**; health checks #341 passed. Isolated restore drill #21 was queued behind cancelled run #20 when last checked; the PostgreSQL behavior suite is **not yet claimed passed** until run #21 completes.
- Supabase CLI is pinned at 3.8.0 in the isolated local restore workflow; current Supabase CLI v3 local-default behavior is compatible with this local-only approach. No hosted project/production DB writes were made.


### Organization architecture design review — 2026-12-31
- Reviewed the existing ORG-ARCH-001 design note and reconciled it with DEC-002, DEC-007, DEC-008, DEC-010, and docs/privacy-architecture.md.
- Added security/privacy constraints: trusted membership only (never email-domain or editable user metadata), private-schema helper guidance, zero-additional-fee pilot path, org-only report and Storage boundaries, strict export exclusions, 30-day read-only exit grace, and explicit unresolved account-deletion handling for future org-only content.
- Updated docs/TASKS.md and docs/ROADMAP.md to reflect that design documentation is complete but awaiting owner review. No schema, UI, or production changes.


### Transactional email provider verification — 2027-01-01
- Read-only Resend inspection confirms `medhooks.app` is verified and sending-enabled in `eu-west-1`.
- Resend lists the branded farewell and welcome transactional emails as **delivered**, both sent from `notices@medhooks.app`. Full message inspection confirmed the expected welcome content and farewell/recovery instructions; the recovery code was not repeated into repository logs or this handoff.
- Read-only Supabase query confirms the welcome-email idempotency table has exactly one row in `sent` state, a provider message ID, and no last error. No additional email was sent.
- Updated `EMAIL-DELIVERY-001` to Verified and `EMAIL-LIFECYCLE-002` to Provider delivery verified; actual inbox placement is not independently confirmed. Report-resolution notification delivery remains a separate test.


## 2027-01-01 — Restore pipeline, recovery-code compatibility, and production function fixes
- **Agent:** ChatGPT engineering session.
- **Branch:** `Solo`; final code commit at this entry: `6785a5bc5488d6075a0deb5b1cb47826f640acb7`.
- **Restore workflow repair:** fixed migration-directory restoration so the checked-in migrations are restored at the correct path; added an exact applied-migration manifest to future encrypted backups; updated the verifier and restore runner to validate/use that manifest. The verifier retains a legacy-compatible path for the one specifically verified 2026-12-31 backup that predates the manifest.
- **Restore verification:** isolated restore drill [run 53055072050](https://github.com/liorab001/MedHooks/actions/runs/53055072050) passed. It reconstructed 17 baseline migration records, processed all checked-in Solo migrations, restored 9/9 RLS-enabled public tables, verified anonymous base-table denial and 26 sanitized published rows, restored a private bucket with a synthetic fixture, and passed transactional PostgreSQL privacy integration for actual grants/RLS, exact recovery scope, report linkage, resolution-time erasure, and retention cleanup. Synthetic writes were rolled back and local containers/temp files were removed. The input artifact was the specifically verified legacy backup, not a newly generated manifest-bearing backup.
- **Recovery-code compatibility:** corrected `submit-report` to accept the current Crockford `MH-XXXX-XXXX-XXXX` code format as well as legacy 64-hex codes; regression assertion added.
- **Production Edge Functions:** deployed `delete-account` v17 (JWT verification remains enabled) with mandatory boolean `keepPublishedPosts` and conditional retention; deployed `submit-report` v24 (JWT verification remains disabled as before) with the compatible recovery-code validator. Both functions confirmed ACTIVE and their deployed source checked for the intended guards. No account deletion, report submission, email, or post mutation was performed.
- **CI:** Tests [run 53055221420](https://github.com/liorab001/MedHooks/actions/runs/53055221420) passed 137/137; health checks [run 53055221350](https://github.com/liorab001/MedHooks/actions/runs/53055221350) passed 4/4.
- **Remaining:** execute the corrected backup workflow once to generate a new manifest-bearing encrypted artifact, then repeat the restore drill against that artifact. Complete disposable non-admin account-deletion acceptance and live moderator browser acceptance; do not use real user accounts or pending user reports.


## 2027-01-01 — Preserve previously issued recovery codes
- **Finding:** the first compatibility patch accepted the current Crockford code format but inadvertently excluded previously issued `MH-`-prefixed 64-hex recovery codes. That would have stranded users holding older codes.
- **Correction:** updated `submit-report` to accept either exact format; added a regression assertion for both alternatives.
- **Deployment:** `submit-report` v25 ACTIVE, with JWT verification unchanged (`false`, because this public intake validates its own optional session). Deployed source was fetched afterward and confirmed both formats are accepted.
- **Safety:** no report was submitted or modified. The recovery verifier still checks the one-way code hash against the exact requested post mapping.

## 2027-01-01 — Direct moderator content management (MODERATION-DIRECT-001)
- **Finding:** the live role/policy model already allowed moderators to update mnemonics and insert/read `moderation_actions`, but the cloud UI exposed post actions only in the pending/report queues. The client also performed the post update and audit insert as separate requests with a generic reason, so the pair was not atomic.
- **Design:** direct flagging is an internal follow-up marker and does not change visibility. Hide changes status to hidden; remove is a soft removal; publish restores visibility. Every action requires an 8–1000 character reason. No community report is created; `report_id` stays null unless the action is explicitly taken from a report card and is linked to that exact report/post.
- **Database:** applied additive migration `20261231233354_moderator_direct_actions_and_atomic_audit`. Added moderator flag fields and `public.moderate_mnemonic_with_audit`, a `SECURITY INVOKER` RPC that checks active moderator status and writes the post change plus actor/action/reason/before-after audit row in one transaction. Execute is revoked from PUBLIC/anon and granted to authenticated; existing RLS controls the update/insert.
- **Application:** added Manage posts searchable library, flag/unflag/hide/soft-remove/publish-restore actions, reason modal, and moderator audit log rendering. Report cards pass their exact report ID into the same atomic post-action RPC without changing report resolution. Adapter exposes moderator library/audit and calls the RPC.
- **Files:** migration, `backend/supabase-client.js`, `MedHooks - Community Mnemonics Hub Prototype.html`, `scripts/privacy-postgres-integration.sql`, `tests/moderation-direct-actions.test.js`, `tests/cloud-integration.test.js`, moderation policy, privacy contract, DEC-024, README, tasks, project state, and handoff.
- **Safety:** production migration was additive; no post/report data was changed. The new PostgreSQL integration uses synthetic fixtures in the disposable restore runner and rolls back all writes. CI/restore drill and live browser acceptance have not yet been confirmed.
## 2027-01-01 — Direct moderator actions acceptance results
- First disposable restore run #36 failed because the synthetic mnemonic fixtures referenced author profile IDs that were not present; PostgreSQL rechecked the FK during the moderation UPDATE. Added the two synthetic author profiles to the replica-mode fixture setup. This was a test-fixture defect, not a production schema/content issue.
- Repeat isolated restore drill [#37](https://github.com/liorab001/MedHooks/actions/runs/53056727709) passed. It reconstructed the backup baseline, applied all Solo migrations, verified 9/9 RLS tables, anon base-table denial, 26 sanitized public rows, private Storage fixture, and the full transactional privacy integration. Direct moderation assertions passed: flag, hide, unflag, publish/restore, soft-remove, actor attribution, report_id NULL/no report creation, and non-moderator rejection. All synthetic writes rolled back.
- Corrected two test-only policy wording assertions. Final regression suite [#783](https://github.com/liorab001/MedHooks/actions/runs/53057012279) passed **142/142**.
- Health checks [#426](https://github.com/liorab001/MedHooks/actions/runs/53057012230) passed; Pages deployment [#641](https://github.com/liorab001/MedHooks/actions/runs/53057010627) succeeded.
- Live Supabase catalog recheck: migration applied; moderator flag columns present; moderation RPC is SECURITY INVOKER with empty search_path, anon execute=false, authenticated execute=true; moderation_actions grants to authenticated are SELECT and INSERT only. No production content/report was changed.
- Remaining: authenticated owner browser acceptance with a disposable test post. Do not test by flagging/hiding/removing an existing community post.

## 2027-01-01 — Copyright governance plan (DEC-025)
- **Agent:** ChatGPT engineering session.
- **Branch:** `Solo`; documentation commits: plan `552943e2359be4a5799238869257a701496aeca7`; coordination/policy updates `e3efe6d1afd6b01da30f1bd51016d14fc1b0a418`, `2be3e154fd14a2dae9952c34a10627ed177009b4`, `e78206e7629defb0973d86328d55872e6f769b6b`, `ef34c61fdcc55f3b1c2392db6d365f1490ad0156`, `52b6be4cbba335c50cfd9394905d1e3208fa7aa8`, `ab2bac2d1f02477f1b37b3af6c3cb2b1a10e65b0`.
- **Decision:** Documented a Wikimedia-inspired but deliberately lightweight model. Keep the existing single server-enforced CC BY-SA 4.0 confirmation; no upload questionnaire, mandatory source URL, or proof attachment for ordinary mnemonics. Use automated screening as triage only, proactive moderator actions with audit, human review of rights-holder complaints, contributor notice/reconsideration where appropriate, and proportionate handling of repeat substantiated infringement.
- **Files:** added `docs/copyright-governance-plan.md`; updated `README.md`, `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, `docs/DECISIONS.md`, and `docs/moderation-policy.md`.
- **Checks:** documentation-only change. No application tests, CI, deployment, database migration, production content action, or legal review was run. No production data or secrets were accessed or changed.
- **Remaining:** implement COPYRIGHT-MOD-001, COPYRIGHT-INTAKE-001 and COPYRIGHT-SCREEN-001 in scoped steps; obtain Czech/EU counsel review under COPYRIGHT-LEGAL-001 before claiming legal compliance or finalizing formal takedown/counter-notice procedures. Preserve DEC-024 and privacy architecture.


## 2027-01-01 — AI moderation coverage principle (DEC-026)
- **Agent:** ChatGPT engineering session.
- **Branch:** Solo. Documentation commits: plan 2eb016fd7cde528edeba5e5536cd15310dc68f82; tasks e0d4c6053ce82de4d5476cdf72289c90b39ef39f; decision b28f314fc25d1d1457d4a8777679617412babc17; project state 8e53793b383b2089eab7a4c3a6a52018aa6f6238; README 931e58cf356a1a275ad23920e7ea815551e20341; agent instructions 839bca7f9a8ab319992558c4ac251c4ba90e98d7.
- **Decision:** AI should compensate for limited human moderation capacity through screening of every new submission and periodic re-screening of existing content. It supplies explainable risk signals, evidence and review priority; humans retain all consequential decisions. Added false-positive/missed-detection evaluation, sampling of unflagged content, deduplication, retryability, privacy and cost constraints.
- **Files:** updated copyright plan, TASKS, DECISIONS (DEC-026), PROJECT_STATE, README, AGENTS; roadmap update follows in this session.
- **Checks:** documentation-only. No application tests, CI, deployment, database, production content, or AI provider calls were made.
- **Remaining:** implementation task COPYRIGHT-SCREEN-COVERAGE-001 is planned, not implemented. Inspect current moderation pipeline and pending-review flow before design; do not add paid services without owner approval.


## 2027-01-01 — One-click moderator browse patrol
- **Agent:** ChatGPT engineering session
- **Task:** MODERATION-PATROL-UX-001
- **Request:** Let moderators flag a problematic post from its browse card while remaining in the current tag patrol; make flagged posts easy to find in Manage posts.
- **Implementation:** Added a moderator-only one-click browse-card flag. It uses the predefined audit reason “Flagged during moderator browsing patrol for later review.” and the existing atomic moderation RPC with `report_id = NULL`. It does not open the reason modal, navigate away, refresh cloud content, rerender Browse, or change tag/scroll state. Managed-post results sort flagged entries first, then by update time.
- **Files:** `MedHooks - Community Mnemonics Hub Prototype.html`, `tests/moderation-direct-actions.test.js`, `README.md`, `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/AGENT_LOG.md`, `docs/AGENT_MESSAGES.md`.
- **Verification:** Regression test added. CI, Pages deployment, and live browser interaction have not yet been verified at log time.
- **Safety:** No production post/report data or database schema was changed; the existing audited flag RPC is reused.


## 2027-01-01 — Moderator patrol test assertion correction
- The first regression workflow run (#809) failed after the new patrol test was added. Review found that the no-rerender assertion also matched the explanatory comment naming the functions; the assertion/comment were corrected in commit `00861c446270ada779e24616358f70b482c7b899`.
- The correction changes no runtime behavior. A fresh test run is being triggered by this documentation update; do not treat the first run as a passing verification.


## 2027-01-01 — Moderator browse-patrol workflow verified
- **Task:** MODERATION-PATROL-UX-001
- **Tests:** [Run #811](https://github.com/liorab001/MedHooks/actions/runs/53059509485) completed successfully.
- **Health:** [Run #454](https://github.com/liorab001/MedHooks/actions/runs/53059509430) completed successfully.
- **Deployment:** [GitHub Pages run #669](https://github.com/liorab001/MedHooks/actions/runs/53059508369) completed successfully for commit `4cd2820b7f32fa9fc81a418453cd09dfd5358352`.
- **Remaining:** owner browser acceptance only: test one-click flagging from a specific tag and confirm the same tag and scroll position remain; then confirm the post is at the top of Manage posts. No live post was flagged by the agent.


## 2027-01-01 — Collapsible moderator menu and manual contributor strikes
- **Task:** MODERATION-CONTEXT-MENU-001
- **Request:** Provide a collapsed per-post moderator menu in the browse feed and opened detail view; allow complex cases to be flagged for later; expose immediate moderation and contributor strike actions.
- **UI:** Added moderator-only `Moderate` details menu to browse cards and post detail. Menu actions: one-click flag, reasoned clear flag/hide/remove/restore, and reasoned contributor strike. Menu events stop propagation so opening/using it does not accidentally open/close the card. Quick flag does not rerender Browse. Manage posts now actually renders the flagged-first array.
- **Strike backend:** Added `target_user_id` to moderation_actions and SECURITY INVOKER RPC `issue_member_strike_with_audit`. It checks moderator role, exact post-author match, reason length and self-strike; records contributor/source post/reason/moderator/timestamp/before-after count in one transaction. No automatic suspension or posting block.
- **Production migration:** Applied `20270101001314_add_audited_manual_contributor_strikes`; verified target_user_id exists and RPC grants are anon=false/authenticated=true, SECURITY INVOKER.
- **Verification:** Source regression tests and workflow runs pending at log time. No real account has been struck and no post visibility has been changed.


## 2027-01-01 — Contextual moderator menu verification
- **Task:** MODERATION-CONTEXT-MENU-001
- **Tests:** [Run #824](https://github.com/liorab001/MedHooks/actions/runs/53061174427) passed 145/145.
- **Health:** [Run #467](https://github.com/liorab001/MedHooks/actions/runs/53061174343) passed.
- **Deployment:** [Pages run #682](https://github.com/liorab001/MedHooks/actions/runs/53061173064) succeeded for commit `5757ce2d06f88e5540ff8c2ce4ca1d21898c5bcc`.
- **Remaining:** owner browser acceptance from a real moderator session: open a post card and verify the collapsed menu is available both on the card and in the detail view; flag a harmless post; optionally exercise a strike on a disposable contributor/post. No real user has been struck and no live post action has been executed by the agent.


## 2027-01-01 — Final migration-aligned verification
- **Task:** MODERATION-CONTEXT-MENU-001
- **Tests:** [Run #831](https://github.com/liorab001/MedHooks/actions/runs/53061390295) passed 145/145.
- **Health:** [Run #474](https://github.com/liorab001/MedHooks/actions/runs/53061390256) passed.
- **Deployment:** [Pages run #689](https://github.com/liorab001/MedHooks/actions/runs/53061388830) succeeded for commit `cae8f6efc955e5cce9e55a0ea6cb834d1dedf1fb`.
- **Migration history:** Supabase records `20270101001314_add_audited_manual_contributor_strikes`; the repo filename and regression-test reference now match that deployed version.
- **Remaining:** owner browser acceptance from a real moderator session. No real user has been struck and no live post action has been executed by the agent.


## 2027-01-01 — Moderator browse disclosure click guard
- **Task:** MODERATION-CONTEXT-MENU-001 follow-up
- **User report:** The **Moderate** disclosure on a browse card would not expand until the card had first been opened in focused view.
- **Root cause:** `handleCardClick` did not explicitly ignore a click originating in the moderator `details` / `summary` subtree. The focused detail menu was unaffected.
- **Fix:** Marked the disclosure with `data-moderator-post-actions` and added an early-return selector in `handleCardClick` for that subtree and `summary` elements. Added a source regression test. The card still opens when clicked outside the menu.
- **Commits:** UI `e62c05d06f5ed0f56e9d4dd7226c400a367584d3`; test `4fec36bd123b38136295c51416b59bbefa1abd67`.
- **Verification:** CI and Pages deployment pending at log time. No production posts, reports, contributor strikes, or database records were changed.


## 2027-01-01 — Moderator browse disclosure correction verified
- **Task:** MODERATION-CONTEXT-MENU-001 follow-up
- **Tests:** [Run #838](https://github.com/liorab001/MedHooks/actions/runs/53062269220) completed successfully; 146/146 passed.
- **Health:** [Run #481](https://github.com/liorab001/MedHooks/actions/runs/53062269298) completed successfully.
- **Deployment:** [Pages run #696](https://github.com/liorab001/MedHooks/actions/runs/53062268270) completed successfully for commit `3a32e4bbf937a3873144e0aaacf40b1ab4d9f8ad`.
- **Remaining:** owner confirms in authenticated Browse view that clicking **Moderate** expands the menu without opening the focused post. No post/report/strike action was executed by the agent.


## 2027-01-01 — Platform-wide AI moderation architecture audit
- **Agent:** ChatGPT engineering session.
- **Branch:** `Solo`.
- **Baseline source commit:** `43880cc81ce8ccfa2d698386466d179ce17075fa`.
- **Documentation commit preceding this journal entry:** `25e58784697e066a9cc286192602391eb82074f7`.
- **Scope:** Read-only audit of Solo screening source, tests, migration, docs, deployed Supabase Edge Function source, live migration history, live table metadata, and aggregate screening metadata.
- **Findings:** Solo contains a safety screen plus a separate copyright heuristic module for submissions and a bounded patrol for existing published posts. The copyright commit's Tests, health, and isolated restore workflows succeeded. The architecture is not yet a shared multi-policy system; medical accuracy, dedicated spam, dedicated privacy/PII, and OCR/semantic image screening are not operational.
- **Production discrepancy:** Supabase `submit-mnemonic` v13 and `mnemonic-patrol` v12 differ from current Solo source and do not load the new shared copyright module. Live migration history ends at `20270101001314`; repository migration `20270101001500` is not applied. Read-only aggregate query found no `copyright_screening` metadata on the 33 existing rows. No production rollout was made.
- **Reliability findings:** patrol is limited to the first 500 published rows; unreadable image headers can be marked complete; content fingerprint is non-cryptographic and uses image path rather than bytes; metadata can be committed before a separate AI audit-signal insert fails.
- **Files changed:** platform-wide architecture assessment, DEC-028, task statuses/dependencies, project state, roadmap, README/agent instructions, copyright-plan cross-reference, and inter-agent handoff.
- **Checks:** inspected successful GitHub Actions workflow results for Tests, health checks, and isolated restore drill on baseline commit. No local test run (repository checkout unavailable in this runtime); no new code test was run for this documentation/architecture update. No database or Edge Function write/deploy was performed.
- **Next safe work:** harden patrol reliability and build a shared module/result contract; then add policy modules incrementally. Do not assume the copyright commit is live. Production migration/function deployment requires explicit owner authorization and post-deployment verification.


## 2027-01-01 — Shared moderation result envelope implementation
- Added `supabase/functions/_shared/moderation-engine.mjs` with a stable module registry and common result envelope. Missing/disabled modules are `not_configured`, not clear; required module failures fail the gate; multiple module signals retain provenance.
- Integrated safety, image-safety, copyright, and image-geometry states into new submissions and patrol. Added explicit not-configured states for medical accuracy, spam/abuse, privacy/PII, and semantic image-content analysis.
- Submission publication remains server-authoritative and uses the required-module gate for currently configured required checks; it does not require the future unconfigured modules to operate, but the result clearly records incomplete policy coverage.
- Fixed patrol handling so unreadable image headers are incomplete/retryable. Engine-version changes trigger re-screening.
- Added `tests/moderation-engine.test.js`; updated existing patrol fixtures and gate assertions. The first CI test run found one stale assertion for the former inline copyright boolean; corrected it to assert the shared required-module gate and required copyright module.
- The latest type-consistency follow-up commit `5a5835bf4e8d0eb7b921526e064a19345fa3f97e` passed Tests #863 (161/161) and health checks #506.
- Production remains unchanged. No migration or function was deployed.

- **Verification finalized:** [Tests #863](https://github.com/liorab001/MedHooks/actions/runs/53063573439) passed 161/161; [health checks #506](https://github.com/liorab001/MedHooks/actions/runs/53063573462) passed. This does not indicate production deployment.


## 2027-01-01 — Production moderation rollout and medical triage design
- Applied migration `20270101005138_copyright_moderation_and_screening_triage` and aligned the repository filename with the live migration record.
- Deployed ACTIVE Edge Functions: `submit-mnemonic` v14, `mnemonic-patrol` v13, `submit-report` v26, notification worker v3. JWT gateway settings preserved. Shared helper bundles were included and the deployed source was read back.
- Verified SECURITY INVOKER moderator RPC, empty search_path, anon execute denied, authenticated execute granted, and copyright queue index.
- One-off protected smoke workflow invoked production `mnemonic-patrol`: 27 checked/updated, 5 unflagged QA samples, zero safety/copyright/similarity flags, zero image inspection failures, zero write failures. Database read-back confirms all 27 published rows now have copyright and policy screening metadata. One-off workflow removed; daily patrol retained.
- Implemented fixed portal dropdown for moderator menu; grouped per-module reviewer signal rendering; engine v1.1 explicitly separates review-required from publication-blocking signals so future medical accuracy triage can be non-blocking.
- Added DEC-029 and `docs/medical-accuracy-triage.md`. This policy is not active: no model/provider selected, no source corpus and no medically evaluated classifier deployed. It must remain not_configured until the activation gates are met.
- A CI test run exposed an obsolete migration path reference after aligning the filename to the live version; the failing test was corrected to reference `20270101005138`. Final post-fix CI and latest engine deployment are pending.


## 2027-01-01 — Moderation engine v1.1 production rollout verified
- **Code:** Shared engine moderation-engine-v1.1.0 includes separate review_required and publication_blocked_by_signals fields; future medical modules can explicitly opt out of blocking via blocksPublicationOnSignal=false.
- **Production:** deployed submit-mnemonic v15 and mnemonic-patrol v14 with shared v1.1.0 helper. Both remain JWT-protected. submit-report v26 and process-moderation-notifications v3 remain active. Applied migration remains 20270101005138.
- **Patrol:** successful v1.1.0 smoke run #4: 27/27 published posts re-screened, five unflagged QA samples, zero safety/copyright/similarity flags, no image inspection failures and no failed writes. An overlapping second trigger completed 25/27 without errors; final database read-back confirms all 27 published rows at v1.1.0.
- **Database:** all 27 published posts have policy_screening.engine_version = moderation-engine-v1.1.0; zero published safety/copyright flags; all 27 remain published.
- **Tests:** Isolated full regression run #2 passed 166/166. Health #557 and Pages #772 passed. The normal GitHub Tests #916 run subsequently passed 166/166. Health #559 and Pages #774 passed for the code/cleanup commit; final documentation head health #567 and Pages #782 also passed.
- **Cleanup:** deleted temporary moderation-validation and moderation-rollout workflows. The daily patrol schedule remains.
- **Medical accuracy:** DEC-029 and docs/medical-accuracy-triage.md define a future, evidence-grounded, non-blocking signal module. No medical model/provider/corpus was selected or activated. No paid provider/API call was made.
- **UI:** dropdown portal and per-policy signal renderer are committed and Pages-deployed. Authenticated browser visual acceptance is still owner-dependent. No human moderation action or AI visibility change was performed in this rollout.


## 2027-01-01 — Final production source parity and CI verification
- Read back all active Supabase function files and compared them with current Solo source byte-for-byte.
- Exact matches: submit-mnemonic v15 (entrypoint + moderation-engine + copyright-screening); mnemonic-patrol v14 (entrypoint + moderation-utils + moderation-engine + copyright-screening); submit-report v26; process-moderation-notifications v3 (entrypoint + notification template).
- Production database verification: migration 20270101005138 applied; 27 published posts, all 27 policy_screening engine_version moderation-engine-v1.1.0; zero published safety flags, zero copyright flags; five unflagged QA samples; all 27 remain published.
- Tests #916 passed 166/166. Health #567 passed and Pages #782 succeeded for the final documentation head. Earlier v1.1 validation run #2 also passed 166/166.
- The two temporary one-off workflows have been deleted. Recurring daily patrol remains.


## 2027-01-01 — Deterministic screening and copyright vision agent

- Added shared `computed-screening.mjs` v1.0.0: zero-model-call text PII pattern checks (email, phone-like, credential labels) with redacted evidence, plus promotional phrase and excessive external-link heuristics. Integrated into submit and patrol envelopes; no automatic publication block.
- Added `image-copyright-vision.mjs` v1.0.0 using OpenAI Responses API with `gpt-4.1-mini`, `store:false`, strict JSON validation and conservative categories for textbook pages, commercial illustrations, and paid-resource screenshots. AI signals are advisory and human-reviewed only.
- Integrated image vision into patrol with maximum 10 calls per invocation, SHA-256 cache reuse, bounded size and explicit incomplete states for failures/deferred work. It downloads image bytes for geometry/hash; current implementation downloads again for vision (optimization candidate).
- Tests added: `tests/computed-screening.test.mjs`, `tests/image-copyright-vision.test.mjs`. Tests run #934 passed after computed checks; verify the subsequent vision test suite run in Actions before declaring final full suite pass.
- Deployed `submit-mnemonic` v16 and `mnemonic-patrol` v15, both ACTIVE/JWT-protected. No database migration required; screening state uses existing JSONB metadata. No schema/RLS changes.
- Outstanding: invoke production v15 patrol and verify actual Responses API behavior, DB metadata, false positives and latency; inspect vision budget consumption; add OCR text extraction / PII image scan; avoid repeat downloads; improve skip-unchanged selection and test it explicitly. No existing post was automatically hidden/removed.


## 2027-01-01 — Final v1.2 engine and regression verification
- Bumped shared moderation engine to v1.2.0 to trigger one-time re-screening for the new image-content module. The patrol selector now considers missing/incomplete/outdated image-vision results and retains the existing content-fingerprint skip for unchanged posts; completed vision results are cached by actual image SHA-256.
- Deployed final active functions: submit-mnemonic v17 and mnemonic-patrol v16, both JWT-protected.
- Latest GitHub Tests run #942 passed 173/173 with zero failures; health #585 passed. Pages deployment #800 was still pending at the last check.
- Production DB still reports 27 published posts and zero completed image-vision, computed PII, or spam module records before the new patrol has run. The next daily patrol must be observed; do not claim library re-screen complete.


## 2027-01-01 — v1.2 follow-up: notification auth and single image download
- **Agent:** ChatGPT engineering session
- **Branch:** `Solo`
- **CI baseline:** latest prior Tests run #946 passed on `878cf835`; health check #589 passed.
- **Newly observed delivery issue:** scheduled `process-moderation-notifications` run #2 returned HTTP 401 with the function's own `Service role authorization required` response. The code used literal equality between the incoming `Authorization` header and the function's `SUPABASE_SERVICE_ROLE_KEY`. That is brittle when GitHub and project env credentials differ even though the Supabase gateway has already accepted the JWT. Outbox read-back showed 3 pending, 0 processing, 0 sent, 0 failed; no email was sent by this investigation.
- **Auth correction:** centralized the role-claim parser in `_shared/verified-service-role.mjs`; the notification worker now checks `role=service_role` only after gateway JWT verification (`verify_jwt=true`). Missing internal database credentials now returns a distinct 503. The GitHub scheduled workflow validates the secret JWT role before invoking the worker and supplies both Authorization and apikey headers. No secret values were read or logged.
- **Patrol efficiency:** changed `mnemonic-patrol` to reuse the first Storage download bytes for SHA-256, dimensions, and Responses API image input. It no longer downloads an image twice in the same post pass.
- **Regression coverage:** added a one-download source guard and service-role claim tests. Deployment and CI results must be appended after they complete.
- **Still outstanding:** first v1.2 production patrol and DB read-back; verify the notification queue retries through the five-minute scheduler; OCR extraction/image PII and medical accuracy remain future work.


## 2027-01-01 — live v1.2 patrol, targeted retry, and email verification
- **Production deployment:** `mnemonic-patrol` v19 ACTIVE, `process-moderation-notifications` v4 ACTIVE; both remain `verify_jwt=true`. Shared verified-role parser remains in use.
- **Patrol batch 1:** 10 posts checked/updated; one image vision call attempted; five posts sampled for QA; zero safety, copyright or similarity flags; no image-download failures.
- **Patrol batch 2:** another 10 posts checked/updated; zero image-vision calls because that next batch contained no eligible images.
- **Database read-back after both batches:** 27 published; 20 records have engine v1.2 metadata and computed-screening metadata; 0 vision complete, 1 vision incomplete, 19 vision not applicable among processed rows. Seven published rows have not yet been processed by v1.2. All 27 published posts remain published, and zero safety/copyright flags are present.
- **Targeted retry:** added an authenticated `postIds` option, capped at 10 distinct UUIDs, to avoid scanning unrelated posts for retries. Invalid lists are rejected; requested IDs must still be published. Similarity comparison remains against the full published library. `mnemonic-patrol` v19 deployed with this capability.
- **Vision provider result:** targeted retry of the image-bearing post reached OpenAI Responses API but received HTTP 401 with type `invalid_request_error`, no safe provider code. No raw provider error message or key is retained. The result remains `status=incomplete`; it is not treated as safe. Likely next owner-side check: ensure the Supabase `OPENAI_API_KEY` is authorized for the Responses API and model `gpt-4.1-mini`. The key value itself was not read.
- **Notification queue:** the production worker v4 accepted all three existing report-resolution events through Resend; `claimed=3, sent=3, retrying=0, failed=0`. DB read-back: pending 0, processing 0, sent 3, failed 0. Provider acceptance does not prove inbox delivery.
- **Efficiency:** one Storage download per image is reused for hash, dimensions and vision input; tests guard against a duplicate download.
- **Temporary tooling:** one-off patrol, diagnostic retry, targeted retry and email-delivery workflows were removed after use; no temporary scheduled automation remains.
- **Remaining:** verify the Responses API key permission before another Vision call; let normal daily patrol process the remaining seven published posts; observe regular scheduled email workflow once future notices exist; OCR, OCR-derived image PII, image safety and medical-accuracy triage remain future work.


## 2027-01-01 — completed v1.2 deterministic/safety coverage and final CI
- The final no-image batch processed the seven remaining published posts: checked=7, updated=7, imageVisionCalls=0, no image inspection failures and no safety/copyright/similarity flags.
- Final production SQL read-back: 27 published posts; 27/27 carry v1.2 engine metadata; 27/27 computed screening present; 27/27 privacy PII checks complete; 27/27 spam/abuse checks complete. Image vision: 0 complete, 1 incomplete (HTTP 401 `invalid_request_error`), 26 not applicable because those posts have no image. Published safety flags=0; published copyright flags=0. All 27 remain published.
- The one image-bearing post was targeted after the safe diagnostic was deployed. Storage image retrieval/geometry succeeded; OpenAI Responses API returned HTTP 401 with provider type `invalid_request_error`, safe provider code absent. The image remains explicitly incomplete, not cleared. Confirm owner-side that the Supabase `OPENAI_API_KEY` is authorized for Responses API and `gpt-4.1-mini` before retry. No key or raw provider message was read/stored.
- Notification worker v4 accepted all three existing report-resolution notices through Resend; outbox is 3 sent / 0 pending / 0 processing / 0 failed. Provider acceptance is not recipient inbox confirmation.
- Latest regression result: Tests #983 passed 176/176, 0 failures; health #627 passed on cleanup commit `9c6b766b`. Earlier test fixture issue (mock omitted HTTP status) was fixed; the subsequent full suite is green.
- Temporary one-off patrol, vision diagnostic, targeted retry, final seven-post batch and email delivery workflows were removed from the repo. No temporary trigger remains.
- Remaining: resolve Responses API access; observe the next scheduled notification workflow on a future outbox item. OCR/image PII, dedicated patrol image safety and medical-accuracy triage are not active.


## 2027-01-01 — quota-safe vision, clinical PII v1.1, and verified encrypted restore

- **OpenAI provider:** after owner saved existing key permissions, the one-image targeted Responses API request returned HTTP 429 `credit_balance_exhausted` / `insufficient_quota`. This is project API-credit exhaustion, not a permission problem. No key was read/rotated, no billing was added, and no further paid calls were made. Image result remains explicitly `incomplete`.
- **Quota retry guard:** added `isImageVisionQuotaBlocked`, selector suppression for same-image quota failures (including periodic refresh), and patrol reuse of that incomplete result unless an authenticated explicit `postIds` retry or `force:true` is requested. `mnemonic-patrol` v21 deployed ACTIVE with `verify_jwt=true`. No routine patrol can waste repeated Responses API calls on the quota-blocked image.
- **Clinical PII:** `computed-screening-v1.1.0` detects explicit MRN/patient ID, DOB and patient-name labels with generic/redacted evidence. It removes those labelled values before phone-pattern checks, to avoid classifying a DOB/MRN as a phone number. Tests verify redaction and ordinary case-vignette false positives. `submit-mnemonic` v18 and `mnemonic-patrol` v20/v21 deployed ACTIVE with JWT verification on.
- **Migration history:** restored five original production migration SQL statements from the live `supabase_migrations.schema_migrations` ledger under the exact 14-digit timestamps. Removed only un-applied mismatched duplicate files. Repository and production now each contain exactly 31 matching versions. No migration was executed against production.
- **Backup #2:** GitHub Actions run `53125659310`; exported 2 real private Storage objects (1,890,965 bytes), verified exact 2/2 DB count, exact migration history manifest, HMAC, decrypt and database exports. Encrypted artifact approx. 1.93 MB, retained 28 days; artifact ID `18395553335`.
- **Restore drill #42:** GitHub Actions run `53125978203`, restored that exact artifact into a disposable local Supabase stack. All 9/9 stages passed: HMAC/decrypt; roles; schema; direct data; 31 baseline migration entries plus all checked-in migrations; 2 real Storage objects plus 1 synthetic fixture; 9/9 RLS tables, anonymous base-table denial and 27 published projections; PostgreSQL privacy integration (recovery scope, contributor-removal report linkage, resolution-time erasure, retention cleanup). Temp containers/files were removed. Restore workflow returned to manual dispatch only; one-off backup wrapper deleted.
- **CI:** Tests #1014 on cleanup head passed 183/183, 0 failures; health #658 passed. The final regression suite also passed 183/183 before patrol v21 deployment.
- **Still outstanding:** API project needs usable credits before semantic copyright image triage can complete. OCR/text extraction, image-derived PII, dedicated patrol image safety, medical-accuracy triage and authenticated browser acceptance for moderator UI/account flows remain pending.


## 2027-01-01 — completed clinical PII v1.1 patrol refresh
- Existing daily patrol workflow was temporarily given a push trigger, run once, and then returned to schedule/manual dispatch only; no permanent trigger was added.
- Production patrol run: GitHub Actions run `53126905203`; response: checked=27, updated=27, imageVisionCalls=0, sampledForQa=5, zero safety/copyright/similarity flags, zero image inspection failures. Human moderators retain all publication/copyright decisions.
- Database read-back: 27 published; 27/27 engine-v1.2 rows; 27/27 `computed-screening-v1.1.0` rows; 27/27 PII complete; 27/27 spam complete. One image remains explicitly incomplete with quota-blocked result; other 26 posts are no-image/not-applicable. Zero published safety/copyright flags; all posts remain published.
- Quota guard validated in production: imageVisionCalls=0 on the refresh. Existing quota-blocked image was reused as incomplete; no Responses API retry and no additional paid calls.
- Final CI on branch after temporary trigger removal: Tests #1023 passed 183/183, health #667 passed, Pages #881 deployed successfully.


## 2027-01-01 — final branch verification after PII refresh and workflow cleanup
- **Production patrol:** run #3 `53126905203` checked/updated 27/27, imageVisionCalls=0, sampled 5 for QA, zero safety/copyright/similarity flags. The existing quota-blocked image was reused as incomplete; no Responses call was made.
- **DB confirmation:** 27/27 published rows have moderation-engine v1.2 and `computed-screening-v1.1.0`; PII 27/27 complete; spam 27/27 complete; one image-vision incomplete due `credit_balance_exhausted`, 26 not applicable. All 27 remain published.
- **Final commit:** `08f1ce08`; Tests #1030 passed 183/183, health #674 passed, Pages #888 deployed successfully.
- **Workflow hygiene:** daily patrol push trigger removed; it is again schedule + manual dispatch. No temporary one-off workflows remain.

## 2027-01-01 — task-state reconciliation and agent handoff recovery
- **Agent:** ChatGPT engineering session.
- **Branch:** `Solo`.
- **Tasks:** `DOCS-STATE-RECONCILE-001`; cross-checked `RECOVERY-LINKAGE-001`, `REPORT-PRIVACY-RETENTION-001`, `REPORT-MODERATION-UX-001`, `COPYRIGHT-MOD-001`, backup/restore and moderation coverage records.
- **Audit:** Re-read `AGENTS.md`, README, task register, project state, roadmap, decisions, privacy architecture, copyright plan, moderation architecture, latest agent log and messages. Confirmed the branch's clinical PII v1.1 refresh was fully recorded before this session; no missing code/prod operation was inferred from the interrupted conversational handoff.
- **Documentation reconciled:** updated stale task states for report recovery linkage, report-outcome notification provider acceptance, report moderation CI, account-deletion function version, and active moderation function versions. Corrected roadmap milestones for the latest backup/restore, live notification worker, direct contributor strikes, copyright governance, and v1.2 moderation status. Replaced the stale README restore reference with backup #2 / restore #42.
- **Evidence checked:** production patrol run `53126905203` (27/27; PII/spam 27/27; 5 QA samples; zero Responses image calls); encrypted backup run `53125659310`; isolated restore run `53125978203` (9/9); latest prior verification on commit `08f1ce08` (183/183 tests, health #674, Pages #888). Provider acceptance of all three queued notices is recorded; inbox placement is not independently confirmed.
- **Files changed:** `docs/TASKS.md`, `docs/ROADMAP.md`, `README.md`; no application code, workflow configuration, database object, deployed function, production content, or contributor status was changed. Relevant documentation commits: `27425427`, `9c3443f6`, `af9f5c46`, `c07f57d5`.
- **Checks:** documentation-only changes; no local test command was run in this session. CI on the preceding verified source commit passed 183/183; follow-up GitHub Actions for the final documentation head should be checked before using it as the latest branch result.
- **Remaining / safe next steps:** owner-authenticated browser acceptance remains pending for moderator browse/detail menus, direct moderation, and copyright review; account deletion needs a disposable non-admin account test. Semantic image copyright vision remains incomplete for one image because the OpenAI project has no available API credits; do not retry or incur cost until restored/approved. OCR/image-derived PII, dedicated patrol image safety, evaluated medical accuracy, and Czech/EU legal review remain future work. Routine email inbox placement/cadence is not yet independently proven. Do not alter the owner's actual pending report or perform destructive account testing against the owner's account.

## 2027-01-01 — documentation reconciliation CI follow-up
- The first docs-only test run (`53127448430`) exposed an existing repository contract in `tests/agent-collaboration.test.js`: README must contain the contiguous phrase “restore drill passed”. The new restore paragraph had inserted the run number between those words.
- Corrected the README wording without changing any restore facts. On commit `7a7b9b10`, Tests run `53127504090` passed **183/183** (0 failures), health checks `53127504153` passed, and Pages deployment `53127503028` succeeded.
- The failed run is superseded by the successful rerun. No application code or production behavior changed.

## 2027-01-01 — OpenAI quota discrepancy investigation
- **Trigger:** owner supplied OpenAI Platform Analytics screenshot showing 0 total tokens for Dec 26–Jan 1 and questioned whether the new copyright-vision feature caused a quota spike.
- **Production DB check:** exactly two rows currently have `image_path IS NOT NULL`. One older image has no `image_content_screening` result. The other has one stored result: `status=incomplete`, `provider_error_code=credit_balance_exhausted`, `provider_error_type=insufficient_quota`, request ID `req_848cbae7434345169b11731546582b17`, updated at `2027-01-01 10:40:21 UTC`.
- **Function logs:** in the inspected Jan 1 01:00–11:00 UTC window, two separate OpenAI Moderations calls at 01:01:45 and 01:01:54 returned HTTP 429 `invalid_request_error` / “Too Many Requests”; these are not the Responses API credit-balance error. No successful Responses API output was found in the records inspected.
- **Interpretation:** the newly introduced copyright-vision path did make one Responses API attempt, but it was rejected with a billing/quota error. The available evidence does not show a successful burst or token-consumption spike. The previous handoff statement “zero Responses image calls” was too broad/inaccurate: it should say zero successful Responses image calls in the latest completed patrol; one rejected attempt is recorded. Deterministic PII/spam/clinical-identifier checks are local and do not call OpenAI.
- **Dashboard caveat:** owner screenshot shows project Usage = 0 for Dec 26–Jan 1. This is not sufficient to establish organization credit balance or prove which organization/project paid for the failed request. OpenAI's current guidance says to verify the paying organization, project/key association, Organization analytics versus project analytics, filters, and Billing credit grants. Do not add credits or alter spend limits until the organization/project mismatch and credit balance are checked.
- **Changes:** documentation-only investigation note. No API retry, billing change, production deployment, or application-code change.

## 2027-01-01 — billing balance confirmed by owner screenshot
- **Evidence supplied:** OpenAI Platform Billing → Overview shows Free trial, Credit remaining **$0.00**, and the prompt “Add payment details to set up billing before buying credits.”
- **Interpretation:** this directly explains why requests from the MedHooks Moderation service account are rejected with `429 credit_balance_exhausted`. The Usage dashboard's $0 spend / 0 successful requests is not contradictory: rejected requests do not create billable usage. The $0.01 API-key monthly spend limit is not evidence of spend and had enforcement inactive.
- **Root cause boundary:** the screenshot confirms no available API credit at capture time. It does not establish whether trial credits expired, were consumed before the selected analytics window, or were never provisioned. Do not claim a usage spike or attribute the zero balance to the recent copyright-vision integration.
- **Operational decision:** do not add payment details, buy credits, change spend limits, rotate keys, or retry vision calls without explicit owner approval. Continue treating the quota-blocked image as `incomplete`; do not infer safe/clear. Deterministic screening remains independent of OpenAI credits.
- **No code, deployment, billing or production changes were made.

## 2027-01-01 — correction: OpenAI API "Free" usage tier is not a free-credit grant
- **Owner concern:** prior agent guidance explicitly led the owner to believe API keys had a generally available free usage allowance and that MedHooks could rely on it.
- **Official documentation checked 2027-01-01:** OpenAI's Rate limits page labels a "Free" usage tier for users in allowed geographies and lists a $100/month usage limit, but defines usage tiers as rate-limit/usage-limit classifications, separate from spend limits. This is not a promise of $100 in complimentary API credits or a zero-cost API allowance. API calls are billed to the API organization.
- **Separate subscription benefit:** current OpenAI API credits documentation says eligible paid ChatGPT Pro and Business subscriptions can claim API credits after explicitly linking the subscription to an API organization. It explicitly lists Go as ineligible. Owner's ChatGPT plan is Go; therefore this subscription benefit is not available on the current plan. Credits must appear in Billing → Credit grants to be usable.
- **Owner evidence:** Billing Overview displayed Free trial and $0.00 credit remaining; owner checked Credit grants and confirmed it was empty. Therefore no API credit grant is evidenced for the MedHooks organization. We cannot claim that credits expired or were consumed; there is no grant record to support either explanation.
- **Accountability:** prior guidance conflated API usage/rate-limit tier or API-key creation with complimentary API funding. That was incorrect and materially affected MedHooks architecture planning. A key can authenticate but does not itself provide free credits. We should have verified a grant before recommending an OpenAI-dependent feature.
- **Project policy from now on:** MedHooks must not assume OpenAI API calls are free. No OpenAI API request, billing setup, credit purchase, or alternate paid-provider use without explicit owner approval. Any AI module must be optional, quota-aware, fail closed to incomplete/human review, and retain deterministic/local checks as the default. Do not retry billing-rejected requests.
- **Sources checked:** OpenAI Rate limits (https://developers.openai.com/api/docs/guides/rate-limits); API credits for ChatGPT subscribers (https://developers.openai.com/api/docs/guides/chatgpt-api-credits); API quickstart (https://developers.openai.com/api/docs/quickstart).
- **No application code, production configuration, billing settings or keys changed.**

## 2027-01-01 — Google AI Pro family plan / Gemini API funding investigation
- **Owner question:** can a family-shared Google AI Pro membership be used to power MedHooks copyright-vision checks through Gemini?
- **Family benefits:** Google One says selected AI benefits (including Gemini app and other AI features) can be shared with family. However, the Google Developer Program Premium benefit is explicitly plan-manager-only. Google's Nov 13, 2026 product announcement says monthly Google Cloud credits may be used for Gemini API, but the credits are **primary-plan-subscriber exclusive and cannot be shared with family members**.
- **Credit amount/setup:** Google AI Pro primary subscribers receive $10/month in Google Cloud credits (Google blog Jan 27, 2026). The later AI Studio flow requires an active Google Developer Program profile. Google states Gemini API with Cloud billing requires a $5 minimum prepayment and balance to draw down promotional credits. Credits have 12-month rolling validity and monthly rollover. Thus the family member cannot simply claim or transfer the primary subscriber's credits; a route involving the primary subscriber owning/administering the Cloud billing project would require their explicit agreement and confirmation that the planned app use is permitted.
- **Standalone free API:** current official pricing lists Gemini 3.5 Flash-Lite as free-tier for text/image/video input and output; Gemini 3.1 Flash-Lite also lists free text/image/video input and free output. Free tier is quota-limited and project/account eligibility is not guaranteed. Free-tier usage does not require the Google AI Pro subscription.
- **Critical MedHooks EEA restriction:** Gemini API Additional Terms effective March 23, 2026 state: only Paid Services may be used when making API Clients available to users in the EEA, Switzerland or UK. MedHooks is public and available to European users, so a free-tier Gemini API key is not a compliant production option for the current audience. The terms also say the paid-service data-use terms (no product-improvement use; processing under DPA, with limited safety/legal logging) apply to EEA users even when their Gemini API quota is otherwise unpaid. The EEA data-use treatment does not override the paid-only API Client requirement.
- **Other Terms checks:** Gemini API / AI Studio use is for developers building for professional/business purposes rather than consumer use; services cannot be used in clinical practice or to provide medical advice; API users must be 18+ and may not build clients directed to or likely accessed by under-18s. MedHooks' educational copyright triage is not clinical practice, but project purpose/audience and adult-age eligibility should be reviewed before activation, especially given the project's non-commercial educational nature.
- **Candidate model:** Gemini 3.5 Flash-Lite is the first model to evaluate for copyright-vision if a compliant paid-service route is approved; it accepts image input and is cost-efficient. The model's current free-tier rate limits are project/account-specific and must be checked in AI Studio; no quota value was assumed.
- **Decision:** no key was generated, no Google account connected, no billing activated, no credits claimed, no API requests made, no production code or configuration changed. Keep AI vision optional and disabled. A possible future route is a Cloud project owned/administered by the primary AI Pro subscriber using their own Developer Program credits and billing arrangement, only after they consent and Google terms/eligibility are confirmed; $5 prepayment is required. Otherwise, evaluate another compliant paid/locally hosted provider only with explicit owner approval.
- **Official sources:** https://support.google.com/googleone/answer/9004015 ; https://blog.google/innovation-and-ai/technology/developers-tools/google-cloud-credits-gdp-ai-studio/ ; https://blog.google/innovation-and-ai/technology/developers-tools/gdp-premium-ai-pro-ultra/ ; https://aistudio.google.com/docs/pricing ; https://aistudio.google.com/docs/billing ; https://aistudio.google.com/docs/terms .

## 2027-01-01 — zero-cost hosted vision API shortlist
- **Owner priority:** avoid all paid services, even when promotional credits are available. Investigated hosted APIs for image copyright triage.
- **Cloudflare Workers AI (preferred candidate):** Workers Free includes 10,000 Neurons/day; over-quota requests fail on Workers Free instead of automatically billing. Candidate vision models include `@cf/meta/llama-3.2-11b-vision-instruct` and `@cf/meta/llama-4-scout-17b-16e-instruct`; Cloudflare labels both Vision and Zero data retention. Standard Workers AI inputs/outputs are not used to train models; Cloudflare may retain operational metadata. Model licences apply. Daily neurons are a compute budget, not 10,000 requests; real image workload capacity must be measured. EEA data residency is not established by this research and DPA/subprocessor/transfer terms need review before production.
- **GroqCloud Free (backup candidate):** Groq documents image understanding/OCR through `qwen/qwen3.8-27b`. Current Free Plan limits shown on its rate-limit docs are 10 RPM, 100 RPD, 8K TPM, 200K TPD for that model. Exact account limits must be confirmed in console. Treat as candidate only pending review of data retention, model licence and production/public-app terms.
- **OpenRouter Free Router (experimental fallback):** routes to currently available free models that support requested features including image understanding. Free variants typically 20 RPM/50 RPD; model availability and routing change. Failed attempts count toward daily quota. Not recommended as sole production dependency.
- **Google Gemini:** free API quota is real in general but Google Additional Terms restrict free services for API clients offered to EEA users; not a viable free-tier production route for public MedHooks audience.
- **Decision:** prioritise Cloudflare Workers AI for a zero-cost proof-of-concept; Groq as alternate. Do not deploy until terms/privacy/EEA compliance are checked and a synthetic/public-domain image evaluation demonstrates adequate precision/recall. Keep AI outputs advisory only; all suspected copyright cases go to human review. Keep fail-closed `incomplete` status and existing deterministic screening.
- **No account registration, keys, API calls, billing activation, code changes or production deployment were performed.**
- **Sources:** Cloudflare pricing https://developers.cloudflare.com/workers-ai/platform/pricing/ ; model docs https://developers.cloudflare.com/workers-ai/models/llama-3.2-11b-vision-instruct/ and https://developers.cloudflare.com/workers-ai/models/llama-4-scout-17b-16e-instruct/ ; data use https://developers.cloudflare.com/workers-ai/platform/data-usage/ ; Groq vision https://console.groq.com/docs/vision ; Groq limits https://console.groq.com/docs/rate-limits ; OpenRouter free router https://openrouter.ai/docs/guides/routing/routers/free-router .

## 2027-01-01 — Cloudflare trust, free-tier and GDPR assessment
- **Task IDs:** `CLOUDFLARE-WORKERS-AI-COMPLIANCE-001`, `CLOUDFLARE-WORKERS-AI-POC-001`; supersedes the Cloudflare/Groq shortlisting portion of `GEMINI-PROVIDER-RESEARCH-001`.
- **Provider trust:** reviewed Cloudflare's public SOC 2 Type II and ISO 27001:2022 / 27018 / 27701 certification information, Workers AI data commitments, Self-Serve Subscription Agreement DPA, EU SCC provisions, and current subprocessor register. This supports Cloudflare as an established vendor with formal controls; certifications are not a guarantee of security or compliance.
- **Free tier:** current Workers AI pricing gives Workers Free 10,000 Neurons/day at no charge, resets at 00:00 UTC, and rejects requests beyond the free allocation (error 3036 / HTTP 429). Workers Paid starts at $5/month. Llama 3.2 11B Vision is not on the current model-specific paid-plan requirement list and is billed from neuron allocation. Exact account entitlement and any payment-method requirement remain unverified. No paid plan/payment method is authorized.
- **Candidate model:** `@cf/meta/llama-3.2-11b-vision-instruct`, supports image reasoning and is marked Zero Data Retention. Model use requires explicit acceptance of Meta Llama 3.2 Community License and AUP. The AUP prohibits unauthorized medical practice and processing sensitive personal information without lawful rights; MedHooks use must be copyright-risk triage only, not medical advice.
- **Data handling:** Cloudflare says standard stateless Workers AI Customer Content is not retained after processing and is not used to train models, subject to legal/security exceptions. Operational metadata may be retained. Avoid AI Gateway content logging/caching, Cloudflare storage, stateful/batch features, and application logs containing image or prompt content.
- **EEA transfer caveat:** the Cloudflare DPA is part of the Self-Serve Subscription Agreement, applies to processor handling of personal data, and includes EU SCCs for restricted transfers. Cloudflare anticipates processing outside EEA. Workers AI is not compatible with Regional Services; its listed GPU subprocessors include CoreWeave (US) and Nebius (England). This does not by itself establish illegality, but it means no EU-only inference and requires a controller transfer/legal-basis assessment, transparency and appropriate safeguards. Do not say "GDPR compliant by default".
- **Sensitive data gate:** MedHooks' community policy prohibits patient-identifiable information, clinical records and confidential institutional material. Current computed PII detector only scans text fields; there is no OCR/image-PII preflight. Therefore no live contributor image should be sent until a local OCR/image PII preflight or equivalent reliable exclusion is in place and privacy notice discloses Cloudflare processing/transfers. Initial POC limited to synthetic/public-domain images only.
- **Company assurance:** Cloudflare documents SOC 2 Type II and ISO certifications. SOC report is accessible through its dashboard; we have not independently inspected that confidential report.
- **Docs updated:** created `docs/cloudflare-workers-ai-review.md`; updated `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, and `docs/ai-moderation-architecture.md`. Added two conditional-gate/POC tasks. No production code, provider credentials, Cloudflare account, Meta licence acceptance, API request, payment method, billing, or deployed configuration changed.
- **Next safe step:** user creates/signs into Cloudflare account only on Workers Free; confirms 10,000-neuron quota and candidate model availability; no card/paid plan; owner explicitly accepts Meta licence before the first model agreement request. POC uses synthetic/public-domain images, mock tests first, and no production data.
- **Sources:** Cloudflare pricing https://developers.cloudflare.com/workers-ai/platform/pricing/ ; model docs https://developers.cloudflare.com/workers-ai/models/llama-3.2-11b-vision-instruct/ ; data use https://developers.cloudflare.com/workers-ai/platform/data-usage/ ; DPA https://www.cloudflare.com/cloudflare-customer-dpa/ ; subprocessors https://www.cloudflare.com/gdpr/subprocessors/cloudflare-services/ ; localization compatibility https://developers.cloudflare.com/data-localization/compatibility/ ; Meta licence https://github.com/meta-llama/llama-models/blob/main/models/llama3_2/LICENSE ; Meta AUP https://github.com/meta-llama/llama-models/blob/main/models/llama3_2/USE_POLICY.md .

## 2027-01-01 — Cloudflare content-rights blocker and conditional POC boundary
- **Task IDs:** `CLOUDFLARE-WORKERS-AI-COMPLIANCE-001`, `CLOUDFLARE-WORKERS-AI-POC-001`.
- After reviewing Cloudflare's revised Self-Serve Subscription Agreement scheduled to take effect 2027-01-15, identified an additional material blocker for MedHooks' exact moderation purpose. The new terms require Customer to obtain rights/releases/permissions to provide Customer Content and warrant that Customer Content does not infringe third-party rights; Free Services also restrict HIPAA-defined PHI without written consent. Since MedHooks intends to inspect suspected textbook scans/copied commercial illustrations, sending those actual suspect uploads may conflict with the new non-infringement warranty / IP restrictions.
- **Decision:** no real/suspected infringing user image may be sent to Workers AI until Cloudflare confirms in writing that using the service to inspect suspected infringing content for moderation/rights-enforcement is permitted under the applicable agreement, or qualified counsel establishes a contractual/legal route. Generic uploader CC BY-SA acceptance is not evidence that a copied textbook page was authorized.
- POC remains allowed only with synthetic or public-domain test images that MedHooks has rights to submit. Do not send live MedHooks user images, clinical images, identifiable data or PHI. Current deterministic PII checks are text-only; image OCR/PII preflight is not built.
- No Cloudflare account, developer profile, key, API endpoint, Meta model licence acceptance, payment method, Workers Paid plan, API call, application code or production config was created/changed. Documentation/task changes only.
- Sources: Cloudflare upcoming terms https://www.cloudflare.com/terms-update/ ; announcement/effective date https://blog.cloudflare.com/terms-and-privacy-policy-update/ ; assessment `docs/cloudflare-workers-ai-review.md`.

## 2027-01-01 — Cloudflare conditional-provider decision recorded
- Added `DEC-030` to `docs/DECISIONS.md` to make the Cloudflare Workers AI boundary durable: synthetic/public-domain POC only; no live MedHooks uploads before written content-rights clarification, EEA transfer/legal basis review, privacy notice update, and image-derived PII preflight. No paid plan, payment method, prepaid credit or paid fallback.
- The decision is a conditional POC direction, not permission to connect a Cloudflare account, accept Meta's licence, make API calls, or change production. Explicit owner approval remains required for the first model-use/licence acceptance step and separately for live rollout.
- Commit containing decision: pending subsequent source-control checks; documentation-only.


## 2027-01-01 — deterministic embedded-image rights metadata layer
- **Task IDs:** IMAGE-METADATA-COPYRIGHT-001, IMAGE-REVIEW-EVIDENCE-001, COPYRIGHT-SCREEN-001.
- Implemented inspectImageCopyrightMetadata in the shared copyright-screening engine. It inspects PNG tEXt and JPEG COM/EXIF Copyright/Artist/ImageDescription metadata locally; PNG image-data chunks are skipped by declared length so large pixel payloads do not consume the metadata budget. Structural scan is capped at 12 MiB; parsed PNG tEXt payloads are capped at 256 KiB; extracted fields are capped and redacted.
- Signals cover explicit copyright notices, all-rights-reserved/do-not-copy language, publisher/source credits, ISBN markers and proprietary-material wording. Compatible CC BY-SA 4.0, CC0 and public-domain metadata is not flagged absent explicit restrictive wording. This is only a medium-priority human-review clue, never a finding. Raw metadata values are not persisted.
- Integrated into submit-mnemonic and mnemonic-patrol source. The distinct image_metadata_screening status/version is stored; signals enter the existing copyright review group. Missing/unsupported/malformed input stays incomplete. Screening version incremented to trigger patrol rescreening after deployment.
- Added tests for positive/negative PNG metadata, compatible licence note, truncated PNG, large IDAT with trailing tEXt, JPEG comments, JPEG EXIF Copyright tag, redaction, and submission/patrol integration. Tests run 53143797392 passed 186/186 on commit a63d4116dba2c96784cd2f97ca35f44b89c39c4a; health 53143797344 passed; Pages 53143795935 succeeded. After adding JPEG/large-PNG boundary cases, latest Tests run 53144027042 was pending with no jobs assigned when logged; do not claim those final tests passed until a completed run confirms.
- Supabase production was inspected first: submit-mnemonic v18 and mnemonic-patrol v21 were active and their entrypoints matched the Solo baseline. Deployment through the Supabase MCP action was attempted twice for submit-mnemonic but failed to package repository-root ../_shared imports into the tool's per-function source layout. The tool attempts did not alter production; verification confirmed submit-mnemonic v18 and mnemonic-patrol v21 remain active. No deployment of mnemonic-patrol was attempted.
- No manual patrol was triggered, no OpenAI/Cloudflare image request was made, no text moderation request was initiated, no provider/secret/payment was added, and no schema migration was made. Existing OpenAI vision quota guard remains unchanged; Cloudflare remains synthetic/public-domain POC only pending its separate contractual/privacy gates.
- **Next safe step:** finish the pending GitHub test run; then deploy both functions using a repository-aware Supabase CLI workflow that preserves the root supabase/functions/_shared layout (the MCP per-function packager cannot resolve ../_shared). Verify deployed versions/source. Do not manually trigger patrol or vision retries; let the normal scheduled process re-screen once deployment is live.


## 2027-01-01 — exact cross-contributor image reuse detection
- **Task IDs:** IMAGE-METADATA-COPYRIGHT-001, IMAGE-REVIEW-EVIDENCE-001, COPYRIGHT-SCREEN-001.
- Extended the deterministic copyright engine to v1.2.0. In addition to embedded PNG/JPEG metadata markers, the engine compares the current image SHA-256 with prior published/pending posts' stored image SHA-256 values. A byte-exact match across different contributors creates a medium-priority cross_post_exact_image_duplicate signal; same-author reuse is ignored.
- Submission candidate lookup now selects image_path and ai_moderation_categories so it can compare prior stored hashes. Patrol already loads the complete published-post moderation sidecars. No second image download, external service, perceptual matching, or raw image storage was added.
- Signal wording explicitly says exact reuse is not infringement: the image may be licensed, permissioned or legitimately shared. Human moderators compare both posts and licensing context. The signal joins the existing copyright review group and cannot sanction users.
- Added tests for different-contributor match and same-author exclusion. GitHub Tests on prior commit a63d4116dba2c96784cd2f97ca35f44b89c39c4a passed 186/186; after JPEG/EXIF, large-PNG and exact-reuse tests were added, their latest CI run was cancelled by subsequent pushes. A final run on the latest documentation/source head is required before claiming acceptance.
- Production remains submit-mnemonic v18 and mnemonic-patrol v21. The earlier Supabase MCP deployment attempts failed on shared-import packaging and made no production changes. Do not retry with duplicated helper code; use the repository-aware Supabase CLI deployment path.


## 2027-01-01 — final deterministic image screening regression result
- Latest Solo commit f0013fddb8658873bdd7f773169ee1b971341561 passed GitHub Tests run 53144429070: 188/188, 0 failures. Health run 53144428966 passed. Pages deployment run 53144427632 was still in progress at the time of this log entry.
- Coverage includes PNG tEXt with large IDAT skip and trailing metadata, malformed/truncated PNG, JPEG COM, JPEG EXIF Copyright, compatible licence exclusions, metadata redaction, unsupported formats, submission/patrol integration, cross-contributor exact SHA-256 image reuse and same-author exclusion.
- Supabase production remains submit-mnemonic v18 and mnemonic-patrol v21. The MCP deploy attempts did not alter either function; use repository-aware CLI deployment and verify source/versions before claiming the feature is live.

## 2027-01-01 — resumed image copyright screening and deployment path

- **Task IDs:** EDGE-FUNCTION-DEPLOY-001, IMAGE-OCR-001, IMAGE-PII-PREFLIGHT-001, IMAGE-LAYOUT-DETECTION-001, IMAGE-REVIEW-EVIDENCE-UX-001, SEMANTIC-VISION-EVALUATION-001, IMAGE-METADATA-COPYRIGHT-001.
- Re-read current branch instructions, README, project state, roadmap, task register, decisions, privacy architecture, AI moderation architecture, copyright governance plan, latest agent log/messages, and existing workflows on `Solo`. Confirmed current branch HEAD before edits.
- Rechecked Supabase Edge Functions: `submit-mnemonic` v18 ACTIVE, `mnemonic-patrol` v21 ACTIVE; both JWT-protected. The deterministic metadata and exact cross-contributor SHA-256 changes remain source-only.
- Added `.github/workflows/deploy-copyright-screening.yml`: manual `workflow_dispatch` only, explicit production confirmation defaulting false, branch restricted to `Solo`, `SUPABASE_ACCESS_TOKEN` required, regression tests run before deployment, and only `submit-mnemonic` plus `mnemonic-patrol` are deployed using Supabase CLI v3 local bundling. No push/schedule trigger and no patrol invocation. The workflow has not been run; secret availability is unverified.
- Updated architecture/roadmap/state/README and task register with the staged local-first image plan. OCR output must be transient/redacted; positive, ambiguous or failed image-PII preflight must block external image processing. Page/layout and transformed-copy signals are advisory; semantic vision comes only after a rights-cleared benchmark and legal/privacy gates.
- Supabase CLI v3 migration guidance confirms hosted deploy commands require `--yes`; CLI v3 supports explicit project selection and deploys named functions. Supabase setup-cli action metadata supports semver ranges, so the workflow pins `^3`. References: https://supabase.com/docs/guides/local-development/cli/migrating-to-v3 and https://supabase.com/docs/guides/functions/deploy .
- No source helper code, database schema, production Edge Function, provider account, key, billing setting, live image, or patrol run changed. No OpenAI/Cloudflare request was made.
- CI triggered by the workflow/task commits is pending at handoff; inspect the final head's Tests, health and Pages runs before marking this session verified.


## 2027-01-01 — OCR-text PII preflight foundation and OCR engine evaluation

- **Task IDs:** IMAGE-OCR-001, IMAGE-OCR-ENGINE-POC-001, IMAGE-PII-PREFLIGHT-001, IMAGE-TEXT-PII-CLASSIFIER-001.
- Added `supabase/functions/_shared/image-ocr-screening.mjs`. It consumes OCR output (OCR runtime not yet selected), reuses the existing deterministic text PII detector, and returns redacted-only signals. PII detection blocks; failed/empty/low-confidence/oversized OCR stays incomplete. Even a clean result explicitly does not permit external vision because this covers recognized text only, not non-text image PII.
- Added seven regression cases for labelled MRN/DOB/patient name, benign text, failed/empty/low-confidence/oversized OCR and raw-text redaction. GitHub CI on helper commit `84fcc652` started; final tests must be checked on the latest head after the test-file commit.
- Evaluated OCR runtime candidates. Tesseract.js documents browser/Node.js as its supported runtimes; Xberg WASM explicitly documents Deno support and Tesseract-WASM but its published npm package is currently `2.0.0-rc.1`; Kreuzberg WASM v4.10.4 is MIT but its own README marks v4 as LTS with active development moved to Xberg and support ending in 2026. No package was added. Next safe step: reproducible smoke test inside a Supabase Edge-compatible Deno runtime with local model data, hard resource limits and a synthetic generated image, then decide whether the package is suitable.
- No live images, provider calls, database changes, secrets, paid services or production deployments occurred.

- **Final verification note:** rapid sequential documentation commits cancelled intermediate CI runs by concurrency policy. A final Tests/health/Pages run is being triggered on the complete session head; do not mark the new OCR-text PII helper accepted until that run completes.


## 2027-01-01 — local OCR integration, privacy gate and moderator image evidence

- **Task IDs:** IMAGE-OCR-001, IMAGE-OCR-ENGINE-POC-001, IMAGE-TEXT-PII-CLASSIFIER-001, IMAGE-PII-PREFLIGHT-001, IMAGE-LAYOUT-DETECTION-001, IMAGE-REVIEW-EVIDENCE-UX-001, IMAGE-PERCEPTUAL-DUPLICATE-001, IMAGE-ILLUSTRATION-ANALYSIS-001.
- Added pinned `@xberg-io/xberg-wasm@1.5.5` local WASM OCR adapter. Bounds: 3.6 MB, 6 MP, 12k OCR chars, 8-second soft budget; no OCR text persistence. Deno synthetic fixture recognizes fake MRN/DOB and returns only redacted signal categories. The WASM output did not expose usable OCR confidence/elements, so no-match text-PII screening remains incomplete.
- Added OCR visible-rights marker detection and page-structure heuristics. A commercial-resource label is only flagged when combined with portrait page-like geometry, high word/line counts and multiple structural markers. Absence of a signal is not clearance.
- Added non-text PII status as explicitly `not_configured`; external image vision requires complete text and non-text PII screening plus provider and transfer approval. All gates remain false. Submission no longer sends image_url to OpenAI Moderations; patrol skips external image vision. Image-bearing submissions therefore remain pending human review until the missing privacy/image-safety gates are completed.
- Added moderator image evidence panel with signed preview, redacted metadata/OCR/PII/layout states, aggregate metrics, exact-byte duplicate post links, and image-bearing report hydration through moderator-only lookup.
- Added full upstream notices for Xberg WASM, xberg-tesseract, Tesseract and Leptonica.
- Verification on head `5dcc9e7`: 208/208 Node tests pass; synthetic Deno OCR POC passes; health checks pass; Pages build/deployment passes.
- Still not implemented: non-text PII/face detection, pixel-level illustration classification, transformed-copy perceptual hash, and semantic vision benchmark. Hosted Supabase Edge Runtime compatibility must be verified before production deployment.
- No live user images were sent externally; no manual patrol, production deployment, schema migration, secrets change or paid provider call occurred.


## 2027-01-01 — wrap-up and perceptual prototype validation

- Reviewed final branch head after OCR and moderator-evidence work. Local OCR synthetic proof succeeded in the latest completed OCR runtime job: the synthetic MRN/DOB fixture was recognized and redacted. This validates the Deno/WASM proof only, not hosted Supabase Edge Runtime compatibility.
- The newly explored perceptual pHash/dHash prototype did **not** pass its validation. Resize/re-encode and center-crop fixtures produced unstable dHash distances; a same-layout/different-text hard negative also produced a near-identical perceptual result. The prototype is therefore not safe for moderation decisions and is **not integrated into submission/patrol or persisted as a screening sidecar**. Exact SHA-256 remains the only implemented duplicate-image detector.
- Removed the experimental perceptual smoke test from the production deployment workflow so an unvalidated, unused experiment cannot block the separately gated OCR/metadata deployment. The standalone experimental workflow remains useful as a failing research signal; do not lower thresholds or claim crop/resize detection without a stronger benchmark.
- Updated `docs/TASKS.md` to distinguish the experimental prototype from production capabilities.
- Latest branch CI was still queued/running during wrap-up; the final head must be checked before declaring all tests green. A prior completed run showed OCR smoke passed, perceptual smoke failed. Do not report the full runtime proof workflow as passed.
- Production remains unchanged: `submit-mnemonic` v18 and `mnemonic-patrol` v21. The manual deployment workflow has not been run. No live image was sent externally, no manual patrol, schema migration, secret change, or paid provider call occurred.

 
## 2027-01-01 — strict Edge Runtime CPU-budget proof passed

- **Task IDs:** IMAGE-OCR-001, IMAGE-OCR-ENGINE-POC-001, IMAGE-PII-PREFLIGHT-001, IMAGE-PERCEPTUAL-DUPLICATE-001.
- Reran the isolated Supabase Edge Runtime job from commit `bb6d7c2` (GitHub Actions run 53149672888, attempt 2). The job passed all steps with 1.5-second soft and 2-second hard CPU limits, including synthetic OCR/PII redaction, QR detection with payload suppressed, neutral image decoding/fingerprinting and perceptual regression fixtures.
- Result supports accepting the package/runtime combination for further bounded evaluation; it does not prove performance on realistic large scans or complete non-text PII coverage.
- Updated task status and appended project/roadmap/architecture status. Production remains submit-mnemonic v18 / mnemonic-patrol v21; no deploy, patrol, external provider call or live-user-image processing.


## 2027-01-01 — image moderation handoff review and next-stage research

- **Task IDs:** IMAGE-RUNTIME-RESOURCE-BENCH-001, IMAGE-VISUAL-PII-CANDIDATES-001, IMAGE-OCR-001, IMAGE-PII-PREFLIGHT-001, IMAGE-PERCEPTUAL-DUPLICATE-001, IMAGE-REVIEW-EVIDENCE-UX-001.
- Re-read `AGENTS.md`, README, task register, copyright governance plan, AI moderation architecture, image vision evaluation plan, moderation policy, project/roadmap/decision state, and latest agent messages. Confirmed `Solo` is the default branch.
- Verified current final-head CI for commit `851e0eea8d46490603bdd7dfc4fea811f9bcdcdc`: Tests #1268 / run 53150178555 passed; health #913 / run 53150179024 passed; Pages #1126 / run 53150177362 succeeded. The strict Edge Runtime v1.85.0 synthetic proof is recorded in MSG-042, run 53149672888, with 1.5s soft / 2s hard CPU limits.
- Inspected OCR runtime, perceptual runtime, fingerprint comparator, synthetic smoke worker, runtime workflow and moderator evidence regression tests. Confirmed OCR output is transient/redacted; OCR no-match remains incomplete because confidence is unavailable; QR payload is discarded; QR no-match is not privacy clearance; face/barcode detectors remain not configured; perceptual matching is advisory and skips OCR-positive PII and page-like content.
- Researched local detector candidates. MediaPipe Tasks Vision is Apache-2.0 and exposes Face Detector; BlazeFace short-range model is listed Apache-2.0, but requires pinned local assets, runtime proof and explicit telemetry/network review. ZBar WASM supports multiple barcode formats but is LGPL-2.1+; its MIT polyfill still depends on LGPL ZBar. ZXing-js is explicitly maintenance-mode. No candidate selected or installed.
- Added task rows for representative Edge Runtime resource/failure benchmarking and local visual-PII candidate evaluation. Expanded `docs/image-vision-evaluation-plan.md` with candidate/licence/telemetry constraints. Added MSG-043 handoff.
- **Changes:** documentation only (`docs/TASKS.md`, `docs/image-vision-evaluation-plan.md`, `docs/AGENT_MESSAGES.md`, this log). No application code, dependencies, migrations, secrets, provider calls, live images, production functions or database state changed.
- **Tests:** no local test command run because this session made documentation/research-only changes. The final-head CI listed above passed before these documentation commits; inspect the CI triggered by this documentation batch before calling its head green.
- **Journal commit correction:** this entry was added in commit `431db63d70cf4305423aa645ddc84f9c6df76f50`; `9be44535838034c499ebf7021858a6a6011698ba` was the preceding agent-message commit.
- **Remaining:** build and run the representative synthetic-only resource benchmark; evaluate face/barcode candidate packages and model assets in isolated Edge Runtime with outbound network blocked; expand source-disjoint hard-negative fixtures; authenticated moderator evidence acceptance remains owner-dependent. Do not enable external vision or deploy image screening until every privacy, contractual, runtime and owner-approval gate passes.


## 2027-01-01 — synthetic image stress benchmark integration and verification

- **Task IDs:** IMAGE-RUNTIME-RESOURCE-BENCH-001, IMAGE-OCR-001, IMAGE-PERCEPTUAL-DUPLICATE-001, IMAGE-PII-PREFLIGHT-001.
- Reviewed the new stress endpoint and found it was unreachable: the main Edge Runtime adapter rejected `/image-runtime-stress`. Fixed the route guard and separated OCR and visual work into distinct per-request measurements.
- Added `scripts/image-resource-benchmark.ts` for repeated cold/warm synthetic OCR and visual decode/QR/fingerprint size tiers up to 6 MP. The CI runner also generated and exercised a 1.56 MP synthetic OCR fixture and a 5.62 MP synthetic visual fixture. The generator decodes the base64 fixture before scaling.
- **Verification on source/test head `24669e53ca0472d7db44fa4a3a48fb04bf30aeaf`:** runtime proof run 53150543672 passed; Node Tests 53150543697 passed; health 53150543634 passed; Pages build/deployment 53150542444 succeeded. The runtime proof included Deno type-check, synthetic OCR/PII redaction, isolated Edge Runtime smoke, stress benchmark and perceptual regression tests.
- **Measurement limitation:** the harness records wall-clock timings and an available post-run memory snapshot, not direct CPU time or peak memory. CPU/memory hard limits are enforced by the isolated runtime (1.5s soft / 2s hard CPU, 256 MB memory). Large-tier results are synthetic observations, not proof for all production images.
- **Files changed across this work:** `scripts/edge-runtime-image-smoke/main/index.ts`, `scripts/edge-runtime-image-smoke/user/index.ts`, `scripts/image-resource-benchmark.ts`, `scripts/run-edge-runtime-image-smoke.sh`, `scripts/generate-edge-runtime-stress-fixtures.ts`, `.github/workflows/image-ocr-runtime-poc.yml`, `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, `README.md`, `docs/image-vision-evaluation-plan.md`, `docs/AGENT_MESSAGES.md`, and this log.
- **No production action:** no live user image, external provider, API key, paid service, schema migration, production Edge Function deployment, manual patrol, or moderation action was used.
- **Remaining:** add corrupt/animated/oversized/timeout failure fixtures and verify incomplete/fail-closed behavior; measure representative CPU/peak-memory more directly if the runtime exposes it; evaluate offline face/general-barcode detectors; expand labelled hard-negative image corpus; authenticated moderator evidence acceptance. Keep all external image processing disabled until every privacy, contractual, EEA and explicit owner-approval gate is met.


## 2027-01-01 — high-resolution OCR and fail-closed benchmark verified

- **Task IDs:** IMAGE-RUNTIME-RESOURCE-BENCH-001, IMAGE-OCR-001, IMAGE-PII-PREFLIGHT-001, IMAGE-PERCEPTUAL-DUPLICATE-001.
- Reviewed the repeated runtime attempts. The first 5.05 MP OCR fixture had artificially enlarged glyphs and returned incomplete; this was not accepted as a successful high-resolution detection. The fixture was corrected to preserve source glyph scale on a 5.04 MP canvas.
- **Verified source/test head:** `98259cee6294a4d4631ed4cd88ed04f0f54b745a`. Runtime proof 53151067236 passed; Tests 53151067251 passed; health 53151067354 passed; Pages 53151066615 succeeded.
- True cold/warm OCR: first request 1,436 ms end-to-end / 329 ms OCR; warm request 117 ms / 113 ms OCR. 1.56 MP OCR fixture: 470 ms, 31 characters, synthetic PII blocked. 5.04 MP OCR fixture: 979 ms, 63 characters, synthetic PII blocked.
- Visual fingerprint wall times: 320×240 31 ms; 640×480 50 ms; 1280×720 95 ms; 1920×1080 116 ms; 6 MP 181 ms; 5.62 MP fixture 165 ms. Six regional hashes per fixture.
- Fail-closed tests passed for corrupt PNG, unsupported GIF MIME/header, and over-limit bytes. This is not a valid animated-GIF or forced-timeout test. OCR no-match still remains incomplete; confidence and non-text PII coverage are unavailable.
- Memory values are post-run snapshots only: 5.04 MP OCR reported ~24.96 MB heap and ~120.1 MB external memory. RSS was zero and ArrayBuffer counter unavailable. Do not claim peak memory or direct CPU measurements. Runtime config remains 1.5s soft / 2s hard CPU and 256 MB memory; harness wall-time checks are distinct from CPU limits.
- **No production action:** no live uploads, external provider calls, secrets, payments, schema migrations, Edge Function deployments, patrol runs or moderation decisions.
- **Remaining:** valid animated-GIF and timeout fixtures; offline face/general-barcode POC; representative labelled corpus with textbook/commercial-illustration/transformed-copy hard negatives; moderator evidence UX owner acceptance; only later semantic vision after existing privacy/contractual/EEA/owner gates.


## 2027-01-01 — worker hard-timeout propagation and failure-mode checks passed

- Task ID: IMAGE-RUNTIME-RESOURCE-BENCH-001 (partial closure), with IMAGE-OCR-001 and IMAGE-PII-PREFLIGHT-001.
- Added a CI-only synthetic worker route that intentionally exceeds the Edge Runtime hard CPU budget; the main adapter returns a redacted timeout_blocked result only after the worker ran long enough to hit the guard. The worker timeout is bounded at 8 seconds; CPU and memory settings remain 1.5s soft / 2s hard / 256 MB.
- Verification on commit f3868329020ed283ea01c19c2208aa4364f6d0de: runtime proof [53151473349](https://github.com/liorab001/MedHooks/actions/runs/53151473349), tests [53151473378](https://github.com/liorab001/MedHooks/actions/runs/53151473378), health [53151473369](https://github.com/liorab001/MedHooks/actions/runs/53151473369), and Pages [53151471365](https://github.com/liorab001/MedHooks/actions/runs/53151471365) all passed.
- The same run exercised corrupt PNG, unsupported GIF MIME/header, over-3.6MB input, 1.56MP and 5.04MP OCR PII fixtures, 5.62MP/6MP visual fingerprints and perceptual matching. Both OCR size tiers detected and blocked synthetic PII. The 5.04MP fixture completed in 979 ms; the 1.56MP fixture took 470 ms in this run.
- Limitations: timeout propagation is proven at the Edge Runtime worker boundary; OCR-library internal timeout injection is still pending. GIF is rejected by MIME/header and has not been tested as a valid animated asset. No direct CPU-time or peak-RSS measurement is available; reported memory is a post-run heap/external snapshot only.
- No production deployment, migration, live image, external provider, API key, paid service, patrol or user moderation action was used. Production remains submit-mnemonic v18 / mnemonic-patrol v21.

## 2027-01-01 — general barcode integration verified; face candidate rejected

- **Task IDs:** IMAGE-VISUAL-PII-QR-001, IMAGE-VISUAL-PII-CANDIDATES-001, IMAGE-BARCODE-DETECT-001, IMAGE-FACE-DETECT-001.
- **Verified code/runtime head:** `1bc8764392c8a779ba5614188580b6d01db32bac`. Isolated Supabase Edge Runtime v1.85.0 proof [53155046761](https://github.com/liorab001/MedHooks/actions/runs/53155046761) passed. Latest branch head `0ec7c76e5cf304d5e50b817127356d7ad9be09ed`: Tests run 53155645130 passed 223/223; health run 53155645100 passed 4/4; GitHub Pages run 53155643833 built and deployed successfully. No Supabase Edge Function was deployed.
- **Barcode:** jsQR remains the QR detector; `@zxing/library@0.23.0` adds common non-QR 1D/2D formats. The synthetic Code 128 positive was detected; its decoded value was not returned or retained. QR positive detection and QR-payload suppression also passed.
- **Face:** cv5rust/SeetaFace was rejected and removed after it missed a rights-cleared public-domain frontal-face fixture and the combined smoke exceeded the 1.5s soft CPU limit. No face detector is active; runtime returns `not_configured`, which keeps the visual-PII gate incomplete.
- **Runtime evidence:** the 6MP visual fingerprint operation completed in 267 ms wall time; the 5.04MP OCR stress fixture completed in 756 ms; the 5.62MP visual stress fixture completed in 236 ms. The synthetic hard-timeout propagation test blocked as expected. These are wall times, not direct CPU measurements.
- **Privacy:** external vision stayed disabled; raw text, pixels, QR payload and barcode payload were not retained. No live uploads or production image data were processed. No Supabase Edge Function was deployed or changed.
- **Next:** evaluate MediaPipe BlazeFace sparse full-range via `@tensorflow-models/face-detection` TFJS runtime. The Apache-2.0 model is approx. 680KB; model JSON/weights must be bundled locally through an IOHandler, with no remote fetch or telemetry. Validate on a representative, rights-cleared positive/negative corpus (including textbook/diagram images) and prove the Edge Runtime resource envelope before adoption.


## 2027-01-01 — offline BlazeFace candidate handoff and asset acquisition blocker

- **Task IDs:** IMAGE-PII-PREFLIGHT-001, IMAGE-VISUAL-PII-CANDIDATES-001, IMAGE-FACE-DETECT-001, IMAGE-BLAZEFACE-OFFLINE-POC-001, IMAGE-BARCODE-DETECT-001.
- Re-read repository agent instructions, README, task register, project state, roadmap, privacy architecture, AI moderation architecture, copyright governance plan, DEC-025/026/028/030, latest agent messages and image-vision evaluation plan.
- Reconciled stale task wording with current source and MSG-046: SeetaFace/cv5rust is removed/rejected; no face detector is active; QR and ZXing general-barcode positive detection are integrated. The visual-PII gate remains incomplete.
- Inspected upstream TensorFlow face-detection source and package metadata. `@tensorflow-models/face-detection@1.0.3` is Apache-2.0; its TFJS runtime uses GraphModel loading, the full-range path selects sparse configuration, and the detector model config accepts an `io.IOHandler`. Documented the intended offline-only TFJS path and a no-network verification requirement.
- Reviewed the MediaPipe Tasks Vision privacy notice: its APIs send performance/utilization metrics to Google. It is not selected for MedHooks. The official 680 KB sparse full-range TFLite model is not interchangeable with the TFJS GraphModel topology/weight files.
- **Blocker:** the exact TFJS GraphModel topology and weight shards were not obtained or bundled. The available execution environment could inspect upstream source but could not retrieve the external model archive. No BlazeFace code, dependency or model assets were added; no offline inference, face accuracy benchmark, or Edge Runtime proof was run. Face remains `not_configured`.
- Updated `docs/TASKS.md` (including new child task IMAGE-BLAZEFACE-OFFLINE-POC-001), `docs/image-vision-evaluation-plan.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, and appended MSG-047. Main documentation/handoff commit: `90e527493f6f4200965899311b496254b5453546`. This journal entry is a separate documentation commit.
- **Checks:** latest pre-documentation code head `0ec7c76e5cf304d5e50b817127356d7ad9be09ed` had Tests 53155645130 (223/223), health 53155645100 (4/4), Pages 53155643833 successful. Latest pre-session-doc head `79aea18455fb6e80f55a56b9d9957e825be3d821` had Tests 53155732661 and health 53155732787 successful. No tests were run locally because this session made documentation/research-only changes; inspect CI for the final documentation head.
- **No production action:** no application code/dependency, database migration, production Edge Function deployment, live patrol, provider/API call, live image processing, secret or billing change, paid service, or moderation action occurred.
- **Remaining:** obtain and checksum the exact TFJS GraphModel assets; implement the offline IOHandler and no-network proof; independently evaluate face recall/false positives across rights-cleared positives and hard negatives; preserve fail-closed visual-PII status until acceptance. Do not restore SeetaFace or advance to semantic copyright vision yet.


## 2027-01-01 — task-table formatting correction

- Corrected the newline separator around the new `IMAGE-BLAZEFACE-OFFLINE-POC-001` row in `docs/TASKS.md`; verified it now occupies its own Markdown table row immediately before `IMAGE-FACE-DETECT-001`.
- Commit: `5811d03dee1fffa01892075e8690d5884d55bb79`. Documentation-only correction; no application code or runtime behavior changed. No tests run.


## 2027-01-01 — offline BlazeFace model acquisition, integration and isolated validation

- **Task IDs:** IMAGE-PII-PREFLIGHT-001, IMAGE-VISUAL-PII-CANDIDATES-001, IMAGE-FACE-DETECT-001, IMAGE-BLAZEFACE-OFFLINE-POC-001.
- Acquired the MediaPipe BlazeFace sparse full-range TFJS GraphModel and weight shard from a public mirror at immutable commit `28b4c9165fba2e7f4fba72f4bca8fdb40c22d3ac`. Independently computed both SHA-256 hashes and matched the mirror's published NOTICE; added model assets and provenance notice to MedHooks. Model JSON hash `23efcb74f315004e28ae19c19f08cb2cc35837dd6b5f1f18462b54384bec5448`; weights hash `5c3f885a2fd36cb36a6e8bf96a902d9702d486dc76454536e7c15ba73c4e5b42`.
- Implemented `image-blazeface-runtime.ts`: TFJS 4.22.0 CPU backend, `@tensorflow-models/face-detection@1.0.3`, full-range sparse model, local-only IOHandler, SHA-256 validation, no remote model fetch, cached detector and redacted presence-only outputs. Positive, ambiguous and runtime failure remain blocking; a negative is `no_match_unverified`.
- Added Apache-2.0 upstream TensorFlow.js Models portrait fixture and its full license/provenance notice. Isolated Edge Runtime proof matched the upstream expected bounding box and six keypoints within 10 px; blank negative returned `no_match_unverified`. No raw image pixels or face geometry are returned/retained.
- **Final isolated runtime run:** Supabase Edge Runtime v1.85.0, run 53159528053, passed. Network fetch was blocked before dynamic import; zero attempts. Module import 105 ms, model initialization 28 ms, positive inference 752 ms, request total 968 ms wall time. Post-run heap 38,074,512 bytes; external 29,955,806 bytes; RSS unavailable. Existing 1.5s soft / 2s hard CPU and 256 MB memory limits remained unchanged. Do not call wall time CPU time or post-run memory peak memory.
- First combined positive+negative proof occasionally exceeded the hard CPU budget; split cold positive and warm negative into separate requests on the same worker. Final face proof and separate non-face OCR/barcode/fingerprint benchmark passed. The baseline benchmark opts out of face inference explicitly; production callers do not.
- **CI on code head before documentation update:** Tests 53159528102 passed; health checks 53159529912 passed; image runtime proof 53159528053 passed. Documentation updated in this journal batch: `docs/TASKS.md`, `docs/image-vision-evaluation-plan.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, `docs/ai-moderation-architecture.md`, `README.md`, `docs/AGENT_MESSAGES.md`, and this log.
- **Still open:** one positive fixture and one blank negative do not establish general face-PII recall. Evaluate profile/rotated/small/distant/occluded faces, diagram/textbook contexts and diverse hard negatives; measure recall and false positives. Evaluate package peer-dependency bloat before production. Overall image-derived PII remains incomplete; no-match stays unverified; semantic vision remains blocked.
- **No production action:** no production Edge Function deployment, live upload, external vision/provider call, database migration, secret/billing change, paid service or moderation action.


## 2027-01-01 — second public-domain face-positive fixture

- Added NASA Great Images database photograph of astronaut Eileen Collins from scikit-image's `astronaut.png` sample data. Its upstream documentation explicitly states no known copyright restrictions and public-domain release. Pinned upstream commit `52119f7c079d200725812d32f4c8cfe7be1d2d74`; added the image as a CI-only base64 fixture with provenance notice.
- Extended the isolated Edge Runtime face proof to test two independent positive photographs, plus a blank negative. Both positives detected; the portrait fixture also matched the upstream expected bounding box and six keypoints within 10 px. The blank negative remains `no_match_unverified`. Zero outbound fetch attempts; no face geometry returned/retained.
- **Runtime proof:** run 53160153066 passed. Cold positive request: module import 93 ms, model initialization 24 ms, inference 675 ms, total 873 ms wall time. Warm NASA positive inference 671 ms. Post-run heap 37,447,528 bytes, external 28,578,546 bytes; RSS unavailable. Existing 1.5s soft / 2s hard CPU and 256 MB memory limits unchanged.
- Runtime proof and health checks passed on code commit `2949c303d59e6978c488b9dc1bc378ccfc0a3f77`; Tests workflow was pending when this entry was written. No production function deployment, live upload, external vision/provider, migration, secret/billing change or paid service.
- **Still open:** two positive photos and one blank negative are not a representative recall benchmark. Add rights-cleared profiles, rotated/small/distant/occluded faces, textbook/diagram contexts and diverse hard negatives; measure recall/false positives. No-match remains unverified; semantic vision remains blocked.


## 2027-01-01 — final CI confirmation after second positive fixture

- Final unit Tests run 53160522685 passed; health checks run 53160522664 passed. Offline face runtime proof 53160153066 passed. The face test uses two independent rights-cleared photographs (TFJS upstream portrait with expected box/keypoint match; NASA public-domain astronaut photograph), one blank negative (`no_match_unverified`), fetch blocked before import/inference, zero network attempts and no face geometry retained.
- The two-positive face proof remains an initial POC, not a representative recall benchmark. No-match stays unverified and the complete image-derived PII gate remains incomplete.
- No production deployment, live uploads, external vision/provider call, migrations, secrets, billing changes or paid services.


## 2027-01-01 — BlazeFace 1024px input-boundary correction

- **Task IDs:** IMAGE-FACE-DETECT-001, IMAGE-BLAZEFACE-OFFLINE-POC-001, IMAGE-PII-PREFLIGHT-001.
- Reconciled the production caller's 1024px maximum-edge downscale with the face detector's stricter 1,000,000-pixel input guard. The exact 1024×1024 square (1,048,576 pixels) was rejected even though it is a valid caller output. Raised the detector's explicit maximum to exactly 1024×1024 and expanded the isolated neutral-negative fixture to exercise that boundary.
- **Files changed:** supabase/functions/_shared/image-blazeface-runtime.ts, scripts/edge-runtime-image-smoke/user/index.ts, tests/image-ocr-privacy-gate.test.mjs; coordination updates in docs/TASKS.md, docs/PROJECT_STATE.md, docs/ROADMAP.md, README.md, docs/AGENT_MESSAGES.md, and this journal.
- **Commits:** runtime guard fd592accfcbba25e23694154eb98865ebb6c9472; 1024px neutral fixture c840232c85b2cd2a9d20729e260d57944fd469a6; regression assertion correction b7fb144b8b7e24ec28f489078f06e7a0f44c0599. The first static-test attempt failed because its assertion looked for a shell-script message in the worker source; the assertion was corrected, not waived.
- **Checks:** isolated Edge Runtime v1.85.0 image proof [53162151636](https://github.com/liorab001/MedHooks/actions/runs/53162151636) passed, including two rights-cleared positives, the 1024×1024 neutral negative (no_match_unverified), zero network attempts, and no geometry retention. Unit tests [53162232439](https://github.com/liorab001/MedHooks/actions/runs/53162232439) passed 224/224; health [53162232369](https://github.com/liorab001/MedHooks/actions/runs/53162232369) passed; Pages [53162231130](https://github.com/liorab001/MedHooks/actions/runs/53162231130) passed.
- **Limitations:** this proves the allowed input boundary is accepted, not face recall on profile/rotated/small/distant/occluded cases or false-positive rates on textbook/diagram hard negatives. No OCR confidence/coverage improvement, barcode multi-format recall, TFJS dependency reduction, or combined full-pipeline face resource benchmark was completed.
- **No production action:** no Supabase function deployment, live upload/patrol, external provider request, migration, secret/billing change, paid service or moderation action. External image vision remains disabled; no-match remains unverified; overall image-derived PII remains incomplete; semantic copyright vision remains blocked.
- **Safe next:** build a rights-cleared, stratified positive/negative face corpus and report per-stratum recall/false positives; then test barcode formats and hard negatives, OCR abstention/coverage, and TFJS dependency footprint. Do not mark the visual-PII gate complete or advance semantic vision on this boundary fix.


## 2027-01-01 — rights-cleared evaluation-source research

- **Task IDs:** IMAGE-FACE-DETECT-001, IMAGE-PII-PREFLIGHT-001, IMAGE-ILLUSTRATION-ANALYSIS-001.
- Identified a Library of Congress 1900 profile portrait candidate (LCCN 2004676318) whose Commons record states no known publication restrictions and public-domain status, plus official OpenStax Anatomy and Physiology 2e educational illustrations as potential non-commercial textbook/diagram hard negatives under CC BY-NC-SA 4.0.
- Added the source records, rights caveats, fixture acquisition checklist and stratified evaluation requirements to docs/image-vision-evaluation-plan.md.
- **Not acquired or tested:** the current binary-download path could not retrieve the Library of Congress image bytes. Neither source has been bundled or used in runtime evaluation. Do not describe these as benchmark fixtures yet. OpenStax's stated restriction on LLM training/ingestion remains explicit; do not send its content to an LLM or external vision provider.
- No application code, detector behavior, runtime, production function, live upload, provider call, database, secret, billing or moderation state changed. The previous CI evidence remains applicable to the code change; this documentation-only update will receive its own routine checks.
- **Safe next:** obtain and hash the exact candidate bytes through an auditable artifact path, attach per-fixture notices and expected labels, then run isolated offline Edge Runtime evaluation. Maintain no-match unverified and semantic vision blocked.


## 2027-01-01 16:13 UTC — face robustness and barcode-format harness expansion

- **Agent/session:** ChatGPT GitHub connector session.
- **Task IDs:** IMAGE-PII-PREFLIGHT-001, IMAGE-VISUAL-PII-CANDIDATES-001, IMAGE-FACE-DETECT-001, IMAGE-FACE-CORPUS-ROBUSTNESS-001, IMAGE-BARCODE-DETECT-001.
- **Summary:** Added CI-only isolated Edge Runtime probes for rotated, scaled/distant and centrally occluded derivatives of both existing rights-cleared face photographs. Added an independent CI-only bwip-js PNG generator and a ZXing detection matrix covering UPC-A/E, EAN-8/13, Code 39/93/128, Codabar, ITF, Data Matrix, Aztec and PDF417. The package's MultiFormatWriter proved QR-only and was replaced as the non-QR generator. The routes return presence-only/redacted results, block outbound fetch and keep external image vision disabled.
- **Files changed:** `scripts/edge-runtime-image-smoke/user/index.ts`, `scripts/run-edge-runtime-image-smoke.sh`, `tests/image-ocr-privacy-gate.test.mjs`, `.github/workflows/image-ocr-runtime-poc.yml`, `docs/TASKS.md`, `docs/image-vision-evaluation-plan.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, `README.md`, `docs/AGENT_MESSAGES.md`, and this journal.
- **Code commits:** `940414b4b7a44e2f6980a276bce05a37be04c770`, `b881a5f1933206d6d3503e88b0f57def8508b799`, `c370ff0fae4ba57d2f2a5336ab2d12301f5c881f`, `e7a84ec47c8fc588de20e2a09c28901c918c35e3`, `9c89c35f94ea08f4620999c8f5bc53713cb9ccf6`, `0179b7f755ede29671255737c38e1a780975d7f4`, `5eadcc77805f439c17215e8119b682020310acd5`, `acf1b3e0b2f0c3ee6bd430e62795bbf40f7a0aeb`, `d60a7e12be0c6fee6fdf430dea25f9b652f4b3ca`, `e67f10501def0ecef8b1827d9c6ec816d7b094d2`, `6a3b83b49a707911b0cbbd04c0e9cd95f8b30cc6`, `38b6d1a89c91151cbb291b4fcaad8cbf8bb59e06`, `5915e775191e1114b665bc49dea97a897642aa3c`.
- **Checks actually observed:** Tests run [53164338900](https://github.com/liorab001/MedHooks/actions/runs/53164338900) passed and health run [53164338960](https://github.com/liorab001/MedHooks/actions/runs/53164338960) passed on earlier commit `c370ff0fae4ba57d2f2a5336ab2d12301f5c881f). The later barcode route/runner and final documentation changes are not covered by those runs. No latest-head CI or isolated image-runtime matrix result was available at journal time. Do not mark the new probes verified until the latest head is tested.
- **Remaining:** acquire the genuine Library of Congress profile image and verify its bytes/hash/rights notice; add more independent face positives and diagram/textbook hard negatives; inspect the latest isolated runtime workflow and correct any build/format failures; report per-stratum face recall/misses and false positives; add degraded barcode conditions and hard negatives; investigate OCR confidence/coverage; audit TFJS dependency bloat and combined runtime resource use.
- **Interpretation limits:** transformed variants of two source photographs are correlated and are not independent subjects. Synthetic clean barcodes do not establish real-world recall. No face no-match is clearance; OCR no-match remains incomplete. The overall image-derived PII gate remains incomplete and semantic copyright vision remains blocked.
- **No production action:** no production Edge Function deployment, live upload/patrol, external provider call, database migration, secret/billing change, paid service or moderation action occurred.


## 2027-01-01 16:13 UTC (approx. session-start timestamp) — combined image-preflight and TFJS dependency audit

- **Agent/session:** ChatGPT GitHub connector session.
- **Task IDs:** IMAGE-PII-PREFLIGHT-001, IMAGE-FACE-DETECT-001, IMAGE-FACE-CORPUS-ROBUSTNESS-001, IMAGE-BARCODE-DETECT-001, IMAGE-RUNTIME-RESOURCE-BENCH-001, IMAGE-TFJS-DEPENDENCY-AUDIT-001.
- **Summary:** Extended the CI-only isolated Edge Runtime harness with (1) face robustness derivatives of the two existing rights-cleared photos (rotations, smaller/distant canvases and central occlusion), (2) generated synthetic positives for all 12 configured non-QR ZXing formats, and (3) a fresh-worker combined OCR + QR/barcode + face-preflight measurement on both source photos. All probes are local-only, block outbound fetch and return aggregate/redacted results.
- **Dependency audit:** inspected the pinned upstream face-detection 1.0.3 package metadata. Declared peer dependencies include MediaPipe face_detection, TFJS WebGL backend, TFJS converter and TFJS core. The local adapter explicitly imports TFJS core, CPU backend, face-detection and the MediaPipe peer shim; it does not explicitly import WebGL. The actual resolved module graph/bundle size and worker footprint are still unknown.
- **Files changed:** `scripts/edge-runtime-image-smoke/user/index.ts`, `scripts/edge-runtime-image-smoke/main/index.ts`, `scripts/run-edge-runtime-image-smoke.sh`, `tests/image-ocr-privacy-gate.test.mjs`, `docs/TASKS.md`, `docs/image-vision-evaluation-plan.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, `README.md`, `docs/AGENT_MESSAGES.md`, and this journal.
- **Code commits (representative):** face robustness route `940414b4b7a44e2f6980a276bce05a37be04c770`; barcode matrix route `9c89c35f94ea08f4620999c8f5bc53713cb9ccf6`; combined route `b6d980f20f32351f705976eb94fbafd94920e02a`; adapter allowlist `d29b639d6a92eb8eda788621d2e4040faad4e647`; combined runner `d7fffb0a1c04481c276251af72e333c797b9ac4e`; final test additions `ded2fbfffedcedee05872376bf4a7f16305b0e10`; current handoff head at entry `4ce8df14978ab58227e1e487da8435b1549aeb78`.
- **Checks actually observed:** Tests run [53164338900](https://github.com/liorab001/MedHooks/actions/runs/53164338900) passed and health run [53164338960](https://github.com/liorab001/MedHooks/actions/runs/53164338960) passed on earlier commit `c370ff0fae4ba57d2f2a5336ab2d12301f5c881f). The later barcode and combined runtime changes are not covered by those runs. No latest-head CI or isolated image-runtime matrix result was available. Treat all new route measurements as pending.
- **Interpretation limits:** transformed variants of two source photographs are correlated and not independent subjects; the genuine LOC profile image remains unacquired. Clean synthetic barcode generation does not establish real-world recall. A combined_blocked result indicates worker non-completion but does not alone prove CPU timeout. Declared TFJS peer dependencies are not the same as a measured executed module graph.
- **Remaining:** inspect latest-head CI and fix any failures; record actual face variant and barcode-format outcomes; investigate combined resource headroom and the actual TFJS module graph; acquire/hash the LOC profile image; add independent face positives and textbook/anatomy hard negatives; add barcode degraded-condition and hard-negative tests; investigate OCR confidence/coverage.
- **No production action:** no live uploads/patrol, external provider, production Edge Function deployment, database migration, secret/billing change, paid service or moderation action occurred. External image processing remains disabled; no-match remains unverified; the visual-PII gate remains incomplete; semantic copyright vision remains blocked.


## 2027-01-01 16:40 UTC — session wrap-up and corrected handoff

- **Agent/session:** ChatGPT GitHub connector session.
- **Branch:** Solo.
- **Scope:** image-derived privacy screening, face robustness evaluation, barcode-format matrix, combined OCR/visual runtime and TFJS dependency audit. Semantic copyright vision was not advanced.
- **Implementation added:** isolated CI-only face variants (rotations, smaller/distant canvas and central occlusion); independent bwip-js 4.11.4 synthetic PNG barcode fixture generator for 12 configured non-QR formats; combined OCR + QR/barcode + face-preflight probe; separate face/barcode/combined runner modes; workflow aggregation; regression tests and third-party notice. No deployed application dependency was added for bwip-js.
- **Documentation updated:** TASKS.md, image-vision-evaluation-plan.md, PROJECT_STATE.md, ROADMAP.md, README.md, AGENT_MESSAGES.md (MSG-055 authoritative handoff), and this journal.
- **Observed face evidence:** earlier isolated run 169 detected 9/12 transformed variants across two correlated source photographs. Misses: portrait at 90° and astronaut at 50%/25% scale. Later workflow run 196 cold face smoke hit Edge Runtime CPU hard limit before returning; do not infer a detector result from that runtime failure.
- **Observed barcode evidence:** isolated workflow run 196 detected 10/12 clean synthetic formats. UPC-E and Code 93 returned no_match. All 12 outputs passed payload-suppression, zero outbound attempt and external vision disabled checks. This is not a real-world recall benchmark.
- **Observed combined evidence:** run 196 portrait combined probe returned OCR extraction/text-PII incomplete, face detected, barcode/QR no-match; 37 ms OCR, 1503 ms visual, 1540 ms total wall time. Post-run heap 38,898,904 bytes, external memory 37,733,474 bytes, RSS unavailable/reported zero. Network guard counted one attempted fetch, which was blocked; external image vision remained disabled and no raw text/pixels/payload/face geometry were retained. Combined probe failed acceptance. Wall time is not CPU time and post-run memory is not peak memory.
- **CI status:** image-runtime workflow [53167166989](https://github.com/liorab001/MedHooks/actions/runs/53167166989) failed at aggregate by design: face, barcode and combined probes did not meet acceptance; perceptual proof passed. Type-check and shell syntax checks passed in that run. Final handoff-head Tests [53167682140](https://github.com/liorab001/MedHooks/actions/runs/53167682140) and health checks [53167682092](https://github.com/liorab001/MedHooks/actions/runs/53167682092) both passed on f19ce707856a35c25cc5bb3e423861e16c9188ca; this docs-only head did not trigger a new image-runtime workflow.
- **TFJS dependency audit:** resolver logs confirm MediaPipe face_detection, TFJS WebGL and converter peers are downloaded/initialized with the current face-detection 1.0.3 graph; deprecated transitive inflight 1.0.6, rimraf 3.0.2 and glob 7.2.3 also resolve. The possible lighter @tensorflow-models/blazeface 0.1.0 candidate uses a different 128×128 model/decoder and is not drop-in. No dependency switch made.
- **Remaining:** validate latest separated runner modes on current head; diagnose cold face CPU limit; investigate UPC-E/Code 93 fixture or decoder misses; identify why combined OCR is incomplete and one outbound fetch was attempted; acquire the LOC profile image with verifiable bytes/hash/rights; add source-disjoint face positives and diagram hard negatives; continue degraded barcode and hard-negative tests; investigate OCR confidence and actual TFJS bundle/resource footprint.
- **Safety boundary preserved:** visual-PII gate incomplete; face no-match unverified; external image processing disabled; semantic copyright vision blocked; no production deployment, live upload/patrol, database migration, secret/billing change, paid service or moderation/sanction action.


## 2027-01-01 17:08 UTC — OCR WASM fix, barcode diagnosis and latest isolated acceptance

- **Branch:** Solo. Entry head for this continuation was the prior MSG-055 handoff. Current code checkpoint before this documentation commit: `52a8259293b3eb69ddaeaadbbe8f455e554ef08f`.
- **OCR initialization:** added an OCR-only fresh-worker diagnostic that intercepts outbound fetches independently during module import and extraction and reports only redacted status/timing/counters. It identified the attempted target as `file:///xberg_wasm_bg.wasm`. Fixed the Xberg v1.5.5 WASM initialization by resolving the local package entry, stat-checking and reading its sibling WASM file with Deno, then passing bytes to `init({module_or_path: wasmBytes})`; bumped runtime version to v1.1.0. Latest run 53170647574: 26 ms module import, 351 ms extraction, zero outbound attempts, extraction complete, synthetic identifiers blocked, no raw OCR text retained, external vision false.
- **Barcode:** added CI-only local fixture diagnostics that compare ZXing all-format and expected-format-only reads through the production grayscale conversion, and encoder-candidate variants without ever reading/printing decoded text. Found Code 93 needed bwip-js `includecheck: true`; generator now forwards the option and latest isolated Edge Runtime matrix detects Code 93. UPC-E still fails under all reader hint sets and five candidate input variants. Source inspection of pinned ZXing 0.23.0 shows `UPCEReader.decodeMiddle()` discards its result builder and returns a number, whereas `UPCEANReader.decodeRow()` expects `{rowOffset, resultString}`. No production monkey-patch/fork was applied. Latest matrix: 11/12, UPC-E only miss.
- **Face:** latest workflow run 53170647574 detected 9/12 transformed variants of two source photos. Misses: portrait 90°; astronaut 50% and 25% scale. These are correlated variants, not independent samples. Latest standalone face baseline passed; two immediately preceding fresh-worker runs exceeded CPU limits. Cold acceptance remains inconsistent.
- **Combined:** latest combined worker did not return and logs confirmed CPU hard-limit termination; adapter returned fail-closed blocked result and did not return raw text/geometry. An earlier post-WASM-fix run completed two combined samples at 1650/1181 ms wall time but text-PII status remained incomplete. Do not interpret wall time as CPU time.
- **Verification:** latest commit's Tests run 53170647533 passed 231/231; health run 53170647518 passed; image-runtime run 53170647574 failed aggregate correctly on UPC-E and combined CPU limit. Perceptual proof passed. No production functions, DB, live uploads, secrets, billing, external vision provider or moderation state changed.
- **Next:** evaluate a locally maintained/forked or replacement UPC-E decoder; stabilize cold and combined face/OCR execution within unchanged 1.5s/2s/256MB limits; acquire and hash real LOC profile-photo bytes and more source-disjoint face/diagram fixtures; continue OCR confidence/coverage. Keep no-match unverified, image PII incomplete, external processing disabled and semantic copyright vision blocked.


## 2027-01-01 — revise image moderation task flow and licence shortlist (documentation only)

- **Branch:** `Solo`; repository `liorab001/MedHooks`.
- **Decision:** documented DEC-031 local-first, human-reviewed image MVP. Full automated image-PII clearance and semantic vision are no longer prerequisites to the first controlled image-enabled release. Pending images remain private until human review; no third-party image processing is part of the MVP.
- **Planning updates:** added `docs/IMAGE-TOOLING-LICENSE-REVIEW.md`; updated `docs/DECISIONS.md`, `docs/TASKS.md`, `docs/ROADMAP.md`, `docs/image-vision-evaluation-plan.md`, `docs/PROJECT_STATE.md` and README. Appended current handoff to `docs/AGENT_MESSAGES.md`.
- **Reuse findings:** zxing-wasm is the preferred local barcode comparison candidate (MIT wrapper, Apache-2.0 ZXing-C++/bridge, BSD-3-Clause Zint); Tesseract.js v7 is an Apache-2.0 OCR comparison candidate but Deno/Supabase Edge compatibility and exact worker/core/traineddata dependency notices remain to be tested; current TFJS face code is Apache-2.0 but exact model-weight provenance/licence must be checked separately. Excluded LGPL-2.1 ZBar, AGPL-3.0 Scribe.js and unverified YuNet weights from the shortlist.
- **Known engineering blockers preserved:** production `submit-mnemonic` v18 / `mnemonic-patrol` v21 require read-only parity re-audit against Solo; image runtime aggregate still fails on UPC-E / combined CPU; face current sample only 9/12 correlated derivatives; OCR no-match remains incomplete; candidate patrol no-progress retry behavior requires code confirmation.
- **Files changed:** docs only. No application code, workflow, database, Storage, Edge Function, production setting, key, billing, provider, live upload, manual patrol or moderation action changed.
- **Verification:** repository file writes succeeded. No test suite or runtime workflow was run by this documentation-only planning session; no claim of CI green is made. The prior latest measured tests/health and image-runtime status remain documented in the evaluation plan and handoff.
- **Next:** follow `MSG-20270101-057` and the task order in `TASKS.md`. Do not repeat the combined worker loop as the next top-level goal; build the manual-review MVP and separate detector work. No production deploy without explicit owner approval.

## 2027-01-01 18:00 UTC — DEC-031 manual-review guard and retry-state implementation

- **Branch:** `Solo`; repository `liorab001/MedHooks`.
- **Authoritative handoff:** MSG-20270101-057 / DEC-031. The immediate work was source-only hardening after the read-only production reconciliation, not semantic vision or another combined worker run.
- **Read-only production evidence:** `submit-mnemonic` v18` SHA-256 `f2b0ccc7dfe5ae234e053a9e22679c6fa1d99e6eea11ad675b623a15fdd29022`, updated 2027-01-01 10:25:37 UTC, contains OpenAI Moderations image data-URL input and `autoPublishEnabled=true`. `mnemonic-patrol` v21` SHA-256 `5d1f471240acbf5e3fb629ae8e0a7a18c996e08b3a0fd4650eaf8fa7306e14d0`, updated 10:36:02 UTC, contains an OpenAI Responses image-vision path. Bucket `medhooks-images` is private. Read-only snapshot: 27 published (one image), 6 removed (one image), 2 objects; image screening states incomplete/missing. Code paths are not proof of actual transmission on each request.
- **Source implementation:** added `shouldAutoPublishSubmission` so image-bearing posts are never eligible for automatic publication; text-only behavior stays unchanged. `mnemonic-patrol` now has an explicit false external-image-vision switch for the local-first MVP. The stable retry hold is `held_for_manual_image_review` keyed to media SHA-256 and `IMAGE_PRIVACY_GATE_VERSION`. Unchanged held images are skipped, including after periodic refresh. Changed media/content or policy/runtime versions reopen work. Moderator/admin force/targeted retries are audited with `image_privacy_retry_requested` before any patrol begins.
- **Tests:** added publication, external-vision, hold/no-repeat, changed-hash, changed-content, changed-version and explicit-force assertions. The first run exposed two stale/mis-targeted test expectations; those were corrected. Final Tests [53176544340](https://github.com/liorab001/MedHooks/actions/runs/53176544340) passed **233/233**, and health [53176544365](https://github.com/liorab001/MedHooks/actions/runs/53176544365) passed.
- **Commits:** implementation `58a997cdf392acdf55bbb89b563735e3dcca84ec`; test assertion correction `19cd49bfcfa6df3c888f3f786459f7cec82f56a3`. Documentation update follows separately.
- **Not changed:** no production Edge Function deployment, live patrol, database migration, Storage policy, secret/provider/billing setting, user upload, live image transfer, moderation decision or account sanction.
- **Still open:** staging moderator/browser acceptance and production reconciliation; independent bounded OCR/face/barcode/perceptual jobs; source-disjoint evaluation. Face/barcode/OCR/combined-resource limitations documented above remain unchanged. Semantic vision remains deferred.


## 2027-01-01 18:26 UTC — computed moderation signal discovery in Manage posts

- **Branch/repository:** `Solo`, `liorab001/MedHooks`.
- **Task:** `MODERATION-SIGNAL-QUEUE-001` (new stable task in `docs/TASKS.md`).
- **Implementation:** Manage posts now has dedicated filters for automated policy review signals and failed/incomplete checks. Search includes policy module, signal category, priority, explanation, evidence, proposition, uncertainty and incomplete module names. Sorting promotes explicit moderator flags, computed review signals, signal priority and incomplete checks before ordinary recency. The incomplete filter intentionally excludes modules that are merely `not_configured`.
- **Source commit:** `5ef422e5c7566b85433f94e4292298f21d1ea930`.
- **Regression coverage commit:** `7cc212721bd64a9f8f582853268439e43c625040`; the static regression verifies the filters, evidence search and priority ordering.
- **Documentation:** updated `TASKS.md`, `PROJECT_STATE.md`, `ROADMAP.md`, `ai-moderation-architecture.md` and README. The immediate roadmap is now human moderation completion: signal discovery, reasoned/atomic report resolution, then durable per-signal human disposition. Detector-engineering tasks remain separate and do not gate this track.
- **Verification status:** GitHub Actions results for the source/test commits still need to be inspected. Authenticated browser acceptance remains pending; no browser test is claimed.
- **Not changed:** no screening rules, detector behavior, database migration, production Edge Function, Storage policy, secret/provider/billing setting, live patrol, image transfer, report, post visibility or contributor sanction was changed.
- **Next patch:** replace report resolution's generic audit reason with a required moderator rationale, and make report status plus audit record atomic while preserving notification enqueueing and reporter-contact erasure. Following that, implement version/fingerprint-scoped human dispositions for computed signals.


## 2027-01-01 18:33 UTC — verification follow-up for MODERATION-SIGNAL-QUEUE-001

- Tests run [53180760081](https://github.com/liorab001/MedHooks/actions/runs/53180760081) completed successfully: **242 passed, 0 failed**.
- Health checks [53180759997](https://github.com/liorab001/MedHooks/actions/runs/53180759997) completed successfully.
- The initial source commit's test run was cancelled by the subsequent test commit; the latest test-commit run is the verified result above.
- The authenticated moderator browser journey remains unverified. No browser acceptance is claimed.
- Read-only Supabase migration inventory matches repository history through `20270101005138`. No schema change or deployment was made. The planned report-resolution patch requires a new migration/RPC; defer it until the Supabase CLI is available in a local/dev environment so the migration is generated and validated there. Do not use the production `apply_migration` action as a substitute.

## 2027-01-01 — atomic reasoned report resolution implementation

- **Branch/repository:** `Solo`, `liorab001/MedHooks`.
- **Task:** `MODERATION-REPORT-RESOLUTION-001`.
- **Implementation:** added `public.resolve_report_with_audit(uuid,text,text)` in migration `20270101020000_atomic_reasoned_report_resolution.sql`. It uses SECURITY INVOKER, checks active moderator/admin access, locks an exact pending report, validates the requested disposition and a trimmed 8–1000 character rationale, inserts a report-linked actor-attributed before/after audit row, and updates report status. It never writes to mnemonics or changes visibility.
- **Privacy/transaction behavior:** existing AFTER UPDATE report trigger remains unchanged. It queues minimal notification data and erases reporter name/email/legacy identity/free text in the same transaction. An audit failure aborts before the status change; a later trigger failure also rolls back the audit.
- **UI/adapter:** report-resolution buttons now prompt for the moderator rationale; cancel/invalid length results in no server call. Adapter uses only the RPC and no longer performs direct report UPDATE or audit INSERT.
- **Tests:** expanded rollback-only synthetic PostgreSQL privacy integration for invalid rationale, successful reasoned audit/actor attribution, report/status/post separation, notification + contact erasure, non-moderator denial and audit-failure rollback. Added static regression coverage. The audit-failure fixture is installed as migration-owner DDL, then the RPC runs as authenticated moderator; the fixture constraint is removed before the outer rollback.
- **Workflow:** added separate `.github/workflows/migration-validation.yml` and `scripts/run-migration-validation.sh`. This starts a clean Docker-backed local Supabase stack, replays checked-in migrations without production credentials, then runs the synthetic PostgreSQL integration and Node tests. It does not retrieve or restore a production backup.
- **CI status:** workflow was committed; initial GitHub Actions results still need inspection. No local Supabase CLI/Docker execution or SQL integration is claimed from this connector session.
- **Safety:** no Supabase production migration/deployment, live report/post change, Edge Function, Storage, secret, billing, provider, or image-processing operation occurred.
- **Next:** inspect the first `migration-validation.yml` and `test.yml` runs; fix disposable-only errors. Then proceed to `MODERATION-SIGNAL-DISPOSITION-001`. Never apply the new migration to production without separate explicit owner approval.


## 2027-01-01 — computed moderation signal dispositions and human-workflow continuation

- **Branch/repository:** `Solo`, `liorab001/MedHooks`.
- **Task:** `MODERATION-SIGNAL-DISPOSITION-001`; next gate is `MODERATION-LIVE-ACCEPTANCE-001` plus the existing `IMAGE-LOCAL-REVIEW-MVP-001` staging acceptance.
- **Implementation:** added migration `20270101030000_moderation_signal_dispositions.sql` with a separate current human-decision record keyed by post ID, SHA-256 content fingerprint, engine version, module ID, policy version and signal category. The record carries one of four reasoned outcomes, actor and timestamps. The moderator-only RPC locks the post, validates the exact current screening envelope and signal, rejects stale content/version decisions, and upserts only the same scope. The migration does not update/delete mnemonics or append a community report/action event.
- **UI/adapter:** Manage posts loads disposition records for moderator rows, displays computed evidence/uncertainty and human outcome/rationale, and records the four outcomes through the RPC. False-positive/corrected closes only that exact signal in the computed review queue. Confirmed concern/needs-follow-up remains visible. Any content/engine/module/policy change yields a fresh unreviewed scope. The original automated screening envelope remains unchanged.
- **Separation/privacy:** report state, machine screening, human signal disposition, post visibility and contributor enforcement remain separate. Existing patrol `ai_patrol_flag` behavior in `moderation_actions` was not changed. No reporter contact data or raw OCR/QR payload is added to this record.
- **Regression coverage:** static test coverage includes migration/RLS/RPC/adapter/UI invariants. Rollback-only PostgreSQL integration exercises persistence, exact scope, same-scope upsert, stale fingerprint rejection, moderator-only read/write, no visibility changes, audit failure rollback and explicit non-moderator report-resolution denial.
- **CI:** Tests [#1740](https://github.com/liorab001/MedHooks/actions/runs/53194234866) passed **244/244**. Health [#1338](https://github.com/liorab001/MedHooks/actions/runs/53194234863) passed. Disposable migration validation [#35](https://github.com/liorab001/MedHooks/actions/runs/53194230105) was still in progress when this log was written; do not claim SQL integration success until it completes.
- **Disposable runner repair:** the first clean replay failed at an older published demo-sample migration because its fixed author UUID lacked a local auth/profile row. The synthetic-only runner now resets through the migration immediately before that seed, inserts the fixed dummy Auth identity into the disposable local stack (letting the normal profile trigger create the profile), then runs `supabase migration up --local` for every remaining checked-in migration. No production URL, key, credential or database is used. Workflow step now invokes the shared `scripts/run-migration-validation.sh` script.
- **Regression corrections:** fixed case-sensitive legacy assertions around uppercase SQL `FOR UPDATE` and `INSERT/UPDATE`; corrected over-escaped test literals; added the previously missing explicit non-moderator report RPC test rather than weakening it.
- **Commits (feature and verification):** migration `f9d643bde6df2281a481cad8c31e9512a356b043`; adapter `f0f3c4870f6a777ecfdee8583c1b42bac7855d09`; UI `44dd00f54b3addf53141f56481a0723f18abbe40`; integration `a9ba3eddec611e3def235c0a347243b3a4adb586`; runner `ed4c2f56e853068d2375d79d9c6657c16f8bcc38`; workflow `d88779d8dd7bd58ae7ee3b1f77a0608bce7b0545`; latest static test correction `d400e3ad5ac0a11af9a09e3385fc2482707dabc2). Taskflow/docs were updated in the subsequent commits on `Solo`.
- **Not performed:** no production migration, deployment, Edge Function call, patrol, live post/report mutation, Storage operation, secret/provider/billing change, external image transfer or paid API call.
- **Next:** inspect disposable run #35. Fix only deterministic test-environment failures, then rerun the entire synthetic migration/Postgres test. After it passes, do the authenticated browser acceptance with separate normal-member and moderator accounts using disposable records. Verify the four per-signal outcomes, stale scope behavior, report/post separation, audit/privacy lifecycle, signed private image preview and audited image approval/hold/reject. Do not modify the owner's live pending report. Detector accuracy, OCR/barcode/face comparisons and semantic image vision remain separate backlog.


## 2027-01-01 — disposable migration runner cutoff correction

- Disposable validation run [#35](https://github.com/liorab001/MedHooks/actions/runs/53194230105) failed before the seed fixture: pinned Supabase CLI v3.8.0 applied migrations beyond the requested `db reset --version 20261231015232` cutoff, so the legacy demo seed still lacked its expected local profile.
- Replaced version-cutoff assumption with an isolated working-tree approach: temporarily move later migration files outside `supabase/migrations`, reset the schema-only prefix, restore every migration unchanged, create the dummy Auth user/profile in the local disposable stack, then run `supabase migration up --local --include-all` and the rollback-only PostgreSQL checks.
- New retry [#36](https://github.com/liorab001/MedHooks/actions/runs/53194654448) is in progress. Node tests [#1749](https://github.com/liorab001/MedHooks/actions/runs/53194654542) and health [#1347](https://github.com/liorab001/MedHooks/actions/runs/53194654469) pass after the runner change. Database validation remains pending.
- The runner restores the moved files on both normal completion and failure via an EXIT trap. No tracked migration is edited and no production target is available to this script.


## 2027-01-01 — explicit disposable profile/role fixture retry #38

- Run #37 [failed](https://github.com/liorab001/MedHooks/actions/runs/53194954310) with the fixed demo seed author's `public.profiles` FK still absent. The runner's file-deferral approach and Auth-only preamble did not create that profile in time.
- Current runner commit `24fa426e925c2e4d9e2fa2edc0605af85c6b4092` temporarily prepends an idempotent Auth user, explicit `public.profiles` and `public.user_roles` rows to the one legacy seed migration in the disposable Actions checkout. It runs the normal complete `supabase db reset --local --no-seed` and restores the original seed migration on all exits. No tracked migration is edited and no production target is used.
- Retry #38 is running: [Actions](https://github.com/liorab001/MedHooks/actions/runs/53195169243). Tests #1758 and health #1356 succeeded. PostgreSQL validation remains pending.


## 2027-01-01 — human moderation persistence and database verification passed

- **Patch 3:** reasoned computed-signal dispositions implemented on `Solo`; the human decision is scoped to the SHA-256 content fingerprint, engine version, module ID, policy version and signal category; the moderator-only RPC validates the live screening envelope under a row lock; false-positive/corrected closes only that exact scope; confirmed/follow-up remains visible. The decision never changes post visibility or contributor status.
- **Disposable database:** replay [#40](https://github.com/liorab001/MedHooks/actions/runs/53195644997) passed. Its log confirms temporary fixture migration `20261231091259_disposable_demo_author_fixture.sql` was applied before legacy demo seed `20261231091310...`, then all subsequent migrations including `20270101030000_moderation_signal_dispositions.sql`. Rollback-only PostgreSQL integration exited successfully. The temp fixture was removed by EXIT cleanup.
- **Source CI:** tests [#1770](https://github.com/liorab001/MedHooks/actions/runs/53195644971) passed **244/244**; health [#1368](https://github.com/liorab001/MedHooks/actions/runs/53195644956) passed.
- Earlier local replay retries #35–#38 failed because the legacy seed lacked its fixed demo profile. The temporary, timestamped test fixture migration used by #40 resolved this once; do not keep iterating on the test runner.
- **Remaining gate:** authenticated browser/staging acceptance with separate normal-member and moderator accounts and disposable posts/reports, including human signal outcomes, report/post distinction, audit/privacy, and local-first image signed-preview/approval/hold/reject. No production changes were made.

## 2027-01-01 — first invite-only launch scope includes image upload and local computed screening

- **Owner direction:** image uploads must be available to invited contributors in the first small invite-only launch. Do not solve detector incompleteness by globally disabling/locking the upload feature. Uploaded image objects/posts remain private and pending until a human moderator inspects and approves through the audited workflow.
- **New P0 task:** IMAGE-SCREENING-INVITE-LAUNCH-001 added to docs/TASKS.md and linked from the main moderator acceptance task. It requires local, deterministic image readings to be integrated into the shared computed policy_screening contract for both submit-mnemonic and mnemonic-patrol, then displayed in Manage posts. Minimum useful launch scan: MIME/header/dimensions, bounded rights metadata, local OCR with redacted-only PII/copyright signals, page-layout heuristics, exact-byte reuse, and advisory perceptual similarity where runtime-safe. Incomplete/ambiguous/failure states remain explicit and human-reviewed. QR/barcode/face positive-only signals can be included where reliable; perfect recall, UPC-E, face 12/12 and semantic vision are not launch gates.
- **Source issue identified:** moderation-engine.mjs currently recognizes only eight policy IDs, while submission and patrol builders pass additional image module IDs (image_ocr, image_text_pii, image_nontext_pii, image_layout, image_perceptual_duplicate). buildModerationEnvelope rejects unregistered IDs. This is a likely image-bearing source-path failure and must be reproduced/fixed with focused submit/patrol tests before launch. Do not drop the readings or disable uploads as a workaround.
- **Docs updated:** AGENTS.md, docs/TASKS.md, docs/ROADMAP.md, docs/PROJECT_STATE.md, README.md; latest next-agent message appended to docs/AGENT_MESSAGES.md.
- **Documentation commits:** taskflow cb2b848baabf8233516a3362df0df9c8e15d5030; roadmap 619a65ff68341d5cf681ce3e9746d4bbcc1efc04; agent rules 1deb7b3cbe48ffffab24e22404097285d8651f17; project state 13749e3ecb4b04760419f781280365f1881a0a4b; README 07675281965e00a748754a0787dc24d7c17eadd8.
- **Checks:** documentation-only changes. No application or migration code was changed; npm test was not run in this scope-only session. Inspect GitHub Actions for the documentation commit before any release status update.
- **Not performed:** no production migration/deployment, live upload, Storage change, external image transfer, secret/provider/billing change, patrol, or existing report/post mutation.
- **Next:** implement IMAGE-SCREENING-INVITE-LAUNCH-001 with the registry/contract fix first, then test image-bearing submission and patrol with benign, positive, unreadable/unsupported and incomplete local fixtures. Confirm Manage posts renders redacted signals/status/evidence, invitee image upload works, images remain privately pending until moderator approval, and text-only behavior is unchanged. Do not resume broad detector benchmark loops or semantic vision.

## 2027-01-01 20:57 UTC — local image policy modules connected to shared moderation envelope

- Agent/session: ChatGPT coding session; repository liorab001/MedHooks, branch Solo.
- Tasks: IMAGE-SCREENING-INVITE-LAUNCH-001 (P0), child of the human moderation completion work.
- Root cause: both submit-mnemonic and mnemonic-patrol already emitted five local image module IDs that were missing from MODERATION_POLICY_IDS. The shared envelope rejected unknown IDs, preventing those image readings from reaching the common computed policy envelope.
- Implementation: registered image_ocr, image_text_pii, image_nontext_pii, image_layout and image_perceptual_duplicate. Added imagePiiPolicyModuleStatus: detector-specific blocked (positive match) maps to shared complete, preserving its redacted signal; it is not misreported as a failed scan. Submission and patrol both use the adapter. Existing image upload/pending-publication guard was not changed.
- Moderator interface: source inspection confirmed Manage posts already labels all five modules and renders policy signals, statuses, redacted evidence/uncertainty, OCR/layout/metadata/perceptual evidence, and explicit no-clearance/no-external-transfer wording. Added regression assertions for these labels and privacy claims; no UI behavior change was needed.
- Files changed: supabase/functions/_shared/moderation-engine.mjs, supabase/functions/submit-mnemonic/index.ts, supabase/functions/mnemonic-patrol/index.ts, tests/moderation-engine.test.js, docs/TASKS.md, docs/AGENT_LOG.md, docs/AGENT_MESSAGES.md, docs/PROJECT_STATE.md, docs/ROADMAP.md, README.md.
- Code commits: dcc776574fd14e7c5bd88cf5f3d10de84cf9932b (registry), ce1a6c1ed9277992241eaa51e6038e952eff111b (initial contract tests), a8fb9fcca0062c9d2163ac393bf77522a9acba06 (positive PII status helper), be1d7f0feffa79bdcfe3e5bcf50c105c3afa2749 (submit mapping), 65928da9eae80a9152a290906121d8bb27e5e2f1 (patrol mapping), 2df4bc5a1a3bfd6f9bc0e83f38b0ea9efcdae6bb (final regression tests).
- Verification: GitHub Tests [#53198568581](https://github.com/liorab001/MedHooks/actions/runs/53198568581) passed 246/246; health [#53198568631](https://github.com/liorab001/MedHooks/actions/runs/53198568631) passed; Pages build [#53198567220](https://github.com/liorab001/MedHooks/actions/runs/53198567220) passed. The test job log confirms 246 passed, 0 failed. No local npm test or isolated Supabase Edge Runtime submit/patrol execution is claimed from this session.
- Safety boundary: no production Edge Function deployment, migration, live patrol, Storage operation, live upload, external image transfer, secret/provider/billing change, real report/post mutation or account sanction was performed.
- Remaining: the P0 task is still open. Next, run focused disposable Edge Runtime integration tests against actual image-bearing submission and patrol paths (benign, positive, unreadable/unsupported, incomplete; ensure text-only unchanged), then authenticated staging/invitee browser acceptance with separate normal-member and moderator accounts. Verify upload remains available to eligible invitees; pending image remains private; non-owner cannot fetch it; moderator receives a five-minute signed preview and can approve/hold/reject through audited actions; post never publishes before human approval. Update MODERATION-LIVE-ACCEPTANCE-001 and IMAGE-LOCAL-REVIEW-MVP-001 only when observed. Do not repeat detector benchmarks or semantic-vision work; do not touch production without separate approval.


## 2027-01-01 21:03 UTC — isolated Edge Runtime scanner-to-policy proof passed

- Added a separate, synthetic-only runtime harness: scripts/edge-runtime-policy-smoke/main/index.ts, scripts/edge-runtime-policy-smoke/user/index.ts, scripts/run-edge-runtime-policy-smoke.sh and .github/workflows/image-policy-envelope-integration.yml. The workflow is intentionally separate from the broader OCR/face/barcode benchmark workflow and runs only the local scanner-to-policy contract under the pinned Supabase Edge Runtime v1.85.0 with the existing 256 MB / 1.5 s soft / 2.0 s hard worker budgets.
- The worker calls the real local OCR, visual-PII/perceptual, image metadata/copyright and computed-screening modules, then builds the shared moderation envelope with the same five image policy IDs used by submit and patrol. It uses only the repository's synthetic PNG with fake identifiers and a six-byte unsupported GIF header. Outbound global fetch is blocked and counted. Output is aggregate status/evidence only.
- Edge Runtime workflow [#53199241868](https://github.com/liorab001/MedHooks/actions/runs/53199241868) passed: TypeScript check, runner shell check and runtime execution all succeeded. **15/15 runtime assertions passed:** PNG signature/dimensions; OCR completes; fake identifier PII is detected; positive PII maps to shared module status complete and stays a human-review/publication-blocking signal; image-bearing auto-publication remains false; all five image modules are registered; unsupported OCR and visual decoding abstain; no raw OCR text or fake identifier is returned; zero outbound fetch attempts; external vision remains disabled; text-only auto-publish remains true.
- Safe aggregate from the run: OCR complete; text PII detector positive; shared text-PII module complete; non-text PII incomplete; image-layout complete; perceptual fingerprint incomplete (expected because a sensitive-text image does not enter similarity matching); policy review required and publication blocked. An incomplete non-text check is not clearance and the human image review gate remains mandatory.
- The first harness run failed at Deno type-check because imported JSDoc types inferred dynamic JS module inputs as never; dynamic imports are now typed only at the synthetic harness boundary and the repeat Edge Runtime workflow passed. No scanner limit or production code was loosened to make it pass.
- A Node regression test now protects the harness/workflow wiring. Full npm test run for the final source commit is pending at the time of this log; the earlier code-only run passed 246/246. Latest health check passed.
- **Scope limitation:** this validates actual local scanner modules composing the envelope inside Edge Runtime, not the submit-mnemonic/mnemonic-patrol HTTP handlers, Supabase database/Storage/RLS, signed preview or invitee browser path. Those remain the next P0 steps.
- No production deploy, database migration, live patrol, user image upload, Storage read/write, external image transfer, secret/provider/billing change, real report/post mutation or account sanction was performed.


## 2027-01-01 21:11 UTC — invitee image upload path source audit; production parity discrepancy retained

- Continued on repository branch Solo. Added `tests/image-invitee-upload-contract.test.mjs` to connect the visible image-file control to the authenticated cloud adapter, sanitizer, private Storage rules, server-side image inspection and human-review path.
- Verified by source assertions: file input accepts PNG/JPG/JPEG/WebP; browser sanitizer limits original input to 5 MB and 40 MP, downscales to at most 2400 px on the longest side and stores WebP; signed-in user uploads to `{userId}/{uuid}.webp` with `upsert:false`; bucket definition is private with 5 MB and allowed MIME types; INSERT policy binds first path segment to `auth.uid()`; SELECT policy allows the object owner, moderators or public readers of published posts only; submit handler validates that image path belongs to the authenticated author, downloads from `medhooks-images`, runs local OCR/perceptual/privacy/copyright screening, builds the shared envelope and never auto-publishes an image-bearing post; private preview lifetime is 300 seconds; moderator queue/detail methods check moderator/admin role.
- Updated the moderator evidence panel to show the recorded provider-screening status without an unsupported blanket claim that no image was sent. It also states that no-match is not originality/privacy clearance and that incomplete/unavailable provider results are not clearance.
- **Production discrepancy re-confirmed from the existing P0 task:** deployed `submit-mnemonic` v18 contains an OpenAI Moderations image-data-URL code path and `mnemonic-patrol` v21 contains an OpenAI Responses image-vision path. The current Solo functions use local-first image processing and disable external image vision, but those changes are not deployed. The public privacy disclosure was intentionally kept conservative; the attempted local-only wording change was reverted. Regression coverage now requires that disclosure to remain conservative while `IMAGE-PRODUCTION-PRIVACY-PARITY-001` is unresolved.
- **Verification:** final tests [#53200041679](https://github.com/liorab001/MedHooks/actions/runs/53200041679) passed **252/252**; health [#53200041569](https://github.com/liorab001/MedHooks/actions/runs/53200041569) passed; Pages build [#53200040494](https://github.com/liorab001/MedHooks/actions/runs/53200040494) passed. Dedicated local scanner-to-envelope Edge Runtime test [#53199241868](https://github.com/liorab001/MedHooks/actions/runs/53199241868) remains 15/15.
- **Not proved:** no actual `submit-mnemonic`/`mnemonic-patrol` HTTP-handler execution against local Supabase, no real invitee browser session, no RLS/Storage HTTP test in this session, no 300-second signed URL exercised against a real object, and no audited approve/hold/reject browser action. Source-contract checks must not be presented as end-to-end acceptance.
- **Next bounded patch:** run the actual handlers against the repository's existing disposable Supabase stack using synthetic member/moderator accounts, a synthetic image, and a loopback-only stub for text moderation (no OpenAI call). Then run the authenticated browser journey, verify non-owner denial and moderator signed preview/dispositions. If the harness needs a local-only moderation stub endpoint, constrain it to loopback Supabase and loopback target only; the production default must stay fixed to the OpenAI Moderations endpoint. No production deployment, patrol, live object/database changes, or provider/key/billing changes without separate approval.
- Detector-accuracy tuning, semantic vision and the previous face/barcode benchmarking loops remain out of scope.

## 2027-01-01 — handoff and taskflow clarified for human moderation completion

- Re-read the current Solo head `b09adbb78bb7cc72b63ddf91d03f099a0f845dba`, taskflow, latest handoff, the migration-validation and restore-drill workflows, and current submit/patrol handler sections.
- Updated `docs/TASKS.md` to make the real handler + authenticated browser acceptance the P0 invite-only gate, clarify production privacy parity, and reclassify face/barcode/detector robustness work as non-blocking post-MVP backlog. Core local image modules and incomplete/no-match behavior remain in place; no detector was removed.
- Added MSG-071 to `docs/AGENT_MESSAGES.md`. It distinguishes Solo's text-only Moderations payload from the patrol vision helper that remains in source but is guarded by the hard-coded `EXTERNAL_IMAGE_VISION_ENABLED = false` switch. It records that production v18/v21 remain unreconciled.
- Important environment correction: `.github/workflows/migration-validation.yml` is the clean local Supabase pattern for synthetic testing; `.github/workflows/restore-drill.yml` restores an encrypted production backup and is for restore verification, not synthetic user journeys.
- No application code, SQL migration, workflow, provider setting, secret, billing, production deployment, patrol, live data or Storage object was changed. No new tests were run in this documentation-only update. P0 status remains open.



## 2027-01-01 — bounded moderation handler retry and browser harness correction

- On Solo, parent baseline `3d2de306dbf69ba2222e345a40525e24b8d9f5be`.
- Existing handler/Storage integration passed in disposable run #53209154796. Existing Playwright browser harness covered moderator computed evidence/private preview, all four signal dispositions, stale-signal rejection, a hide action and separate report resolution.
- Corrected the browser test to use the pending post card in Manage posts for Keep hidden; the Reports panel is used only for the report-resolution flow.
- Added real HTTP assertions that targeted retry refuses a pending image (HTTP 404; status remains pending/unpublished; no retry audit row) and that an allowed targeted retry against the approved synthetic image creates exactly one moderator-attributed `image_privacy_retry_requested` audit row with `retry_kind=targeted`; the resulting image-vision state remains explicitly incomplete and privacy-gated.
- New disposable workflow run is required. Previous browser acceptance run #53210280492 was in progress and should not be claimed as passed.
- No production code, migrations, live content/report/Storage, provider, Secrets or billing were changed. No external image transfer occurred.
- Remaining: verify new CI; then optionally add contributor-side browser upload if required for Gate 3; only then prepare production parity diff for owner approval.


## 2027-01-01 — direct moderation button selector aligned to Manage posts UI

- Reviewed `renderCloudModeratorContentResults`: Manage posts library labels the direct post action `Hide`; the Reports queue owns the different `Keep hidden` action. The Playwright test had been moved to the Manage posts panel but retained the Reports label, so that assertion would fail.
- Updated the browser test to click `Hide` from the Manage posts post card before changing to Reports for report resolution.
- Added a static regression test preventing the browser test from confusing the Manage posts and Reports controls.
- This is test/docs-only; no production app, migration, live data, Storage, provider, Secrets or billing was changed.
- CI on preceding head: tests #53210941003 259/259; health #53210941016; disposable workflow #53210940972 was still in progress. A new disposable run is required for verification.

## 2027-01-01 — same-origin local Supabase proxy added for Playwright

- Previous local browser attempt on 2f70e92: actual handler and Storage checks passed, but Playwright Auth getUser failed due cross-origin fetch from 127.0.0.1:8000 to 127.0.0.1:54321.
- Commit 0d8fd12 adds a fixed same-origin local proxy, serving repo files from port 8000 and forwarding only Supabase API prefixes to the local 54321 upstream. No external URLs, fake identities or policy bypass.
- Tests #53211654741 passed 260/260; health #53211654746 passed. Full disposable workflow #53211654743 is in progress and must be checked before declaring Gate 3 complete.
## 2027-01-01 — visible header navigation selected for moderator browser test

- Same-origin proxy now restores browser Auth. Previous run #53211654743 reached UI setup but failed on the offscreen nav-sidebar button.
- Commit 5d7b0f selects the responsive header moderator tab at the desktop acceptance viewport; it is hidden only below 768px.
- Tests #53212102295 passed 260/260; health #53212102275 passed; disposable run #53212102329 pending.
## 2027-01-01 — browser signal disposition failure instrumented

- Latest branch baseline: 40f56fc659cf9150e66b6f50f103a16199201445.
- Source tests #53212876728 and health #53212876690 passed; exact source test count to verify. Disposable run #53212876753 in progress.
- Actual handler and Storage tests remain green; actual pending-targeted retry 404/no audit, published targeted retry exactly one audit, privacy-gated status and signed preview are tested.
- Browser auth, visible header nav, Manage posts evidence and private image preview reached successfully. First signal disposition timed out in prior run #53212102329. 40f56fc now reads all dispositions for the post, filters exact scope and provides prompt/toast/card/console/network diagnostics.
- Gate 3 open; Gate 1/2 passed; Gate 4 not authorized. No production operations.
## 2027-01-01 — deterministic moderator outcome prompt adapter
- On code head fb8cdff845b68d5f0f513ab48ee2e3d100e8acbf, replaced native sequential prompt delivery in the Playwright page with two deterministic responses (choice, rationale).
- Browser still invokes the real Manage posts outcome button and real app handler/RPC/readback/render path; the test only provides browser prompt input.
- Previous run #53212876753 proved handler and Storage tests but browser saw only one prompt. New disposable run #53213472931 is in progress. Gate 3 remains open.

## 2027-01-01 — corrected signal disposition browser poll
- Run #53213472931: handler/Storage checks passed; first moderator-browser `needs_follow_up` outcome persisted using the page-scoped prompt adapter. The test failed on second outcome because any pre-existing row in the same scope satisfied the poll before the `confirmed_concern` update.
- Updated the browser poll to require the current requested disposition and exact rationale. Stale-signal and report-resolution prompt inputs now use the same test-only prompt queue.
- Source tests #53213472943 passed 261/261; health #53213472928 passed. New disposable run required; Gate 3 remains open.

## 2027-01-02 — pending-image approval surfaced in Manage posts

- Branch: `Solo`; implementation commits include `d5910f3487789379659e8b2f81755eba674e2f5b`, `b294a496bda78a7bc81d97d383e9389098498fcd`, and `410170f4b6aac9c1cc1fb45ddc5303a2cebb59c8`.
- Task IDs: MODERATION-LIVE-ACCEPTANCE-001, IMAGE-SCREENING-INVITE-LAUNCH-001, MODERATION-PENDING-IMAGE-APPROVAL-001, MODERATION-MEMBER-BROWSER-ACCEPTANCE-001, MODERATION-REMOVE-BROWSER-ACCEPTANCE-001.
- Added the missing `Approve & publish` control for pending posts in Manage posts. It uses the existing reason modal and atomic moderator RPC; the UI status is `pending`, normalized from source `pending_review`.
- Extended Playwright with a separate synthetic image for approval. The test verifies private access before approval, real UI/modal/RPC, actor and before/after audit, and public reader access afterward.
- The first extra fixture reused the primary synthetic member after its five allowed attempts and was correctly rejected with HTTP 429. No production throttle change was made. Commit `410170f` gives the approval fixture its own synthetic member.
- Tests #53214808453 passed 266/266; health #53214808494 passed. Pages #53214807274 and disposable #53214808433 were still pending.
- No migration or production operation was performed. Remaining: terminal disposable run, separate ordinary-member browser upload/file-picker journey, browser Remove action, then read-only production parity review and explicit owner approval.

## 2027-01-02 — intentional stale-signal conflict classified in browser acceptance

- Branch: Solo; current code d02e37c51d11b2701e006fa9ff2c109f3184bd64.
- Task IDs: MODERATION-LIVE-ACCEPTANCE-001, IMAGE-SCREENING-INVITE-LAUNCH-001, MODERATION-PENDING-IMAGE-APPROVAL-001.
- Disposable #53215195438 passed actual handler/Storage integration and the substantive browser flow: four signal outcomes, stale rejection toast, Hide audit, pending-image approval audit and after-approval reader access, report dismissal, reporter-contact erasure and report/post/signal separation.
- The only failure was the final browser console assertion. The stale-signal test intentionally changes the content fingerprint; RPC returns SQLSTATE 40001 / HTTP 500 as designed and the app surfaces the expected Screening changed toast. This is a negative test, not a persisted state defect.
- Commit d02e37c logs stale conflicts as warnings and explicitly whitelists exactly one expected browser-generated HTTP 500 resource message after asserting the stale toast. Unrelated console errors and failed requests remain fatal.
- Tests #53215520634 passed 268/268; health #53215520569 and Pages #53215519430 passed. Fresh disposable #53215520586 was pending at handoff time.
- Next: verify current disposable run. Then add separate ordinary-member browser file-picker submit and actual audited Remove click. No production or database changes were made.


## 2027-01-02 — computed moderation handoff refreshed for next agents
- Owner requested that taskflow and handoff be updated now; next implementation patch is delegated to other agents. This commit is documentation-only.
- Solo head reviewed: d02e37c51d11b2701e006fa9ff2c109f3184bd64.
- Tests #53215520634 passed 268/268; health #53215520569 passed; GitHub Pages build/deploy #53215519430 passed.
- Full disposable validation #53215520586 was still in progress at the time of writing. Do not close current-head Gate 1/2/3 until terminal result is confirmed.
- Handoff now names remaining bounded work: finish current disposable run; member-browser real file-picker upload; audited Remove browser action; verify Hold/Reject UI evidence; then read-only production parity review. No detector research loop.
- No application code, SQL, production functions, live data/Storage, provider, secrets or billing were changed.

## 2027-01-02 — member-side browser submission wired into Gate 3

- Branch: Solo; current commit 4353144056d5b5b4cd7ad27d7b49cf7f7302bbee.
- Task IDs: MODERATION-LIVE-ACCEPTANCE-001, MODERATION-MEMBER-BROWSER-ACCEPTANCE-001, MODERATION-PENDING-IMAGE-APPROVAL-001, MODERATION-REMOVE-BROWSER-ACCEPTANCE-001.
- The moderator browser journey and Remove click are verified: disposable #53215520586 and #53215892945 passed all substantive moderator and audit/state-separation checks.
- Added real ordinary-member browser flow using #mediaInput, Submit form, session-scoped Storage upload and actual submit-mnemonic Deno handler through the same-origin proxy. Only this function path routes to port 8781; Auth/REST/Storage stay on local Supabase.
- Added replacement loopback text Moderations stub at 8783 that rejects image data and asserts one text-only call. No external image traffic and no production changes.
- First member browser run #53217060510 failed at hidden #inputHookEditor after opening Submit. 08c13ce adds computed style/ancestor diagnostics; 4353144 ensures edits to the new helper trigger the disposable workflow.
- Tests #53217746479 passed 271/271; health #53217746577 passed; Pages #53217745558 pending; disposable #53217746570 running.
- Remaining: fix the specific editor visibility issue from the diagnostic, pass the actual member browser run, then read-only production parity review and explicit owner approval. Do not widen detector scope or alter the throttle.


## 2027-01-01T23:52:33.722Z — current stale-signal browser 404 diagnostic checkpoint

- Branch: `Solo` at `8d677b5f4aef8282f58d3d671ea94d33d98274cd`.
- Task IDs: MODERATION-LIVE-ACCEPTANCE-001, MODERATION-MEMBER-BROWSER-ACCEPTANCE-001, MODERATION-REMOVE-BROWSER-ACCEPTANCE-001, MODERATION-PENDING-IMAGE-APPROVAL-001.
- The prior member-helper auth hydration fix (`25ff32a`) and fade-in readiness fix (`fb2c934`) are in the current source. #53218572973 passed the real handler/Storage stage, then failed at the moderator browser assertion because two additional HTTP 404s appeared alongside the expected stale-signal 500.
- Commit `8d677b5` adds response telemetry (status, method, URL) so the next disposable run can identify the exact 404s. It does not weaken the assertion or whitelist 404.
- Latest disposable rerun #53218912986 is in progress. Tests #53218912972, health #53218913061 and Pages #53218911410 passed.
- Updated taskflow, project state, roadmap, README and next-agent handoff with this exact failure and the narrow diagnostic next step.
- No application, SQL, production function, live data/Storage, secret, provider or billing change was performed in this documentation update.

## 2027-01-01T23:54:00Z — Gate 1–3 acceptance passed; production privacy parity reconfirmed

- Agent/session: ChatGPT GitHub/Supabase read-only repository session.
- Task IDs: MODERATION-LIVE-ACCEPTANCE-001, MODERATION-MEMBER-BROWSER-ACCEPTANCE-001, MODERATION-PENDING-IMAGE-APPROVAL-001, IMAGE-LOCAL-REVIEW-MVP-001, IMAGE-SCREENING-INVITE-LAUNCH-001, IMAGE-PRODUCTION-PRIVACY-PARITY-001.
- Current code head reviewed: 8d677b5f4aef8282f58d3d671ea94d33d98274cd.
- Verified disposable #53218912986 passed migration replay, actual submit/patrol handlers, authenticated Storage and the full moderator + ordinary-member Playwright journey. The real member file picker/form created a pending/private image post; the moderator inspected and approved that same post through the audited UI. Four signal outcomes, stale rejection, Hide→Remove, report resolution/contact erasure and report/post/signal separation passed.
- Current-head Tests #53218912972, Health #53218913061 and Pages #53218911410 passed.
- Read-only live Supabase inspection reconfirmed deployed submit v18 and patrol v21. Submit v18 contains an OpenAI Moderations image-data-URL path and auto-publication gate; patrol v21 contains an OpenAI Responses image-vision path. This conflicts with DEC-031. No production function, migration, live patrol, live data/Storage, secret, provider, billing or image transfer was changed/performed.
- Solo source keeps Moderations text-only, holds images while local privacy screening is incomplete, and hard-disables patrol external image vision. Taskflow, project state, roadmap and architecture handoff were updated; Gate 4 remains blocked pending explicit owner approval.
- Documentation-only changes; no application code or database objects changed. Verification evidence is in the four GitHub Actions runs listed above. Remaining work: prepare precise source/migration/privacy diff and rollout + synthetic production smoke plan; do not perform production operations without separate owner approval.


## 2027-01-01T23:56:00Z — production migration parity checked read-only

- Read-only Supabase migration history: 31 applied production versions versus 33 Solo migration files.
- Exact missing versions: 20270101020000_atomic_reasoned_report_resolution and 20270101030000_moderation_signal_dispositions; no production-only version was found.
- Read-only Postgres catalog query confirms resolve_report_with_audit and record_moderation_signal_disposition are absent; public.moderation_signal_dispositions is absent.
- This adds a schema/RPC blocker to Gate 4: production lacks the atomic report-resolution and exact computed-signal disposition features already verified in the disposable Solo workflow.
- No migration/function/data/Storage/provider/secret/billing/live patrol operation was performed. These changes remain behind explicit owner approval.


## 2027-01-02T00:16:00Z — production moderation migrations applied; deployment remains gated

- Owner authorization received for applying the two missing migrations, deploying tested Solo submit/patrol functions, and running synthetic production smoke.
- Applied migrations 20270102000834 atomic_reasoned_report_resolution and 20270102000848 moderation_signal_dispositions successfully. Production now has 33 applied versions, matching Solo. Catalog confirms both RPCs and the signal-disposition table.
- Read-only grants/RLS review confirmed report-resolution RPC is invoker with anon EXECUTE revoked; signal-disposition RPC is narrow SECURITY DEFINER with empty search_path, explicit moderator identity check, anon EXECUTE revoked, authenticated EXECUTE only, and table RLS read-only for moderators. Advisor warning for this RPC is intentional due its controlled write capability.
- Added full Apache 2.0 license text and MediaPipe BlazeFace attribution/provenance to third-party notices.
- Current production Edge Functions are still submit v18 and patrol v21. No function deploy or live patrol occurred.
- Isolated Edge Runtime run #53221437473 passed local OCR/redaction, Edge OCR init, offline BlazeFace, combined OCR/visual, perceptual proof and no-network/privacy checks; barcode matrix missed only UPC-E. Since UPC-E completeness is explicitly non-blocking, updated harness to accept only this expected no-match as unverified/non-blocking. Rerun #53221674982 is queued.
- Current taskflow/project state/roadmap now record migration completion and the remaining protected deployment + synthetic smoke gates. No production data, Storage, secrets, providers, billing or image transfer was changed.


## 2027-01-02T00:29:00Z — protected deployment failed closed on missing repository token

- Owner authorization already received for production migrations, tested Edge Function deployment and synthetic production smoke.
- Production migrations 20270102000834 and 20270102000848 are applied; 33/33 production migration versions now match Solo.
- Isolated Edge Runtime #53221674982 passed. UPC-E no-match remains an explicitly non-blocking unverified limitation.
- GitHub Actions deploy workflow #53222218645 stopped in preflight because SUPABASE_ACCESS_TOKEN repository secret is absent. No deployment step ran. Direct Supabase MCP deploy attempt returned an internal error; live read-back confirmed submit-mnemonic v18 and mnemonic-patrol v21 remain active with JWT verification.
- Built scripts/production-moderation-smoke.mjs and its static guard. It uses synthetic identities and fixtures, tests private pending upload, cross-member/anonymous denial, signed moderator preview, signal disposition, audited image approval and report RPC availability; cleanup uses audited account-deletion preparation, exact Storage removal and Auth admin deletion. No direct DELETE on mnemonics and no live patrol call.
- Current CI on branch head dad72c25: Tests #53223046386 and Health #53223046332 passed; Pages #53223044885 queued at time of update.
- Next: owner adds SUPABASE_ACCESS_TOKEN as a GitHub Actions secret; do not share it in chat. Workflow also requires SUPABASE_SERVICE_ROLE_KEY. Then re-trigger the protected one-shot workflow. No Edge Function deployment, live patrol, real user data/Storage change, secret/provider/billing change, or external image transfer occurred.



## 2027-01-02T01:18Z — current candidate runtime green; production deploy preflight hardened

- Rechecked the latest Solo head `3e89ff42500caa7c12efeecc2838733ee2d15a7d` after concurrent agent commits; no stale commit was forced.
- Full isolated image runtime #53228248563 passed: synthetic OCR/PII redaction, Tesseract WASM recognition, barcode matrix, perceptual proof, and combined OCR+QR request-path proof with face inference set to `not_configured`. Face-only work remains diagnostic and non-blocking.
- Tests #53228467903 and Health #53228467987 passed on the current source line.
- Production deploy preflight was hardened in commit 3e89ff42500caa7c12efeecc2838733ee2d15a7d: require Tesseract model and licence files, third-party notices, the moderation-engine `!hasImage` publication guard, explicit `skipFaceDetection:true` in both handlers, absence of Xberg imports, text-only moderation payload, and patrol external image vision disabled. The deploy workflow run #53228467864 was correctly skipped without the one-shot owner approval marker.
- Fresh disposable migration/browser workflow #53228388812 is in progress; Tests #53228388722 and Health #53228388764 passed. Its terminal result is the last non-production acceptance check.
- Production schema remains 33/33. Live function versions last verified submit v18 / patrol v21, both ACTIVE with JWT verification. No production function deploy or synthetic production smoke has yet succeeded.
- Next: check the disposable revalidation. If green, create a workflow-file-only [approved-prod-deploy] trigger commit on Solo, watch the protected preflight/deploy/synthetic smoke, then verify both live versions/source/JWT and cleanup. Never invoke live patrol.
- No live patrol, real-user content/Storage modification, provider/billing/secret change or external image transfer took place.



## 2027-01-02T02:20Z — release engineering checkpoint complete

- Protected production rollout #53229452454 deployed `submit-mnemonic` v19 and `mnemonic-patrol` v22. Live read-back confirms both ACTIVE with `verify_jwt=true`; bundles accepted at about 7.7 MB.
- Production schema 33/33; migrations 20270102000834 and 20270102000848 applied.
- Disposable actual member/moderator browser journey #53218912986 passed upload/file picker, private Storage/RLS, pending image state, signed moderator preview, audited approval, signal dispositions/stale handling, Hide→Remove, report resolution/contact erasure and report/post/signal separation.
- Isolated runtime #53228248563 passed local Tesseract OCR/PII redaction, QR/barcode, perceptual and combined OCR+QR checks. Face inference is deliberately `not_configured` in production after strict CPU constraints; no-match/incomplete is never clearance. External image vision remains disabled.
- Production synthetic smoke #53231003573 passed; cleanup-only #53231172478 passed. Final SQL audit returned zero reserved synthetic Auth users, zero synthetic posts, zero synthetic report rows and zero known synthetic Storage objects.
- No live patrol, real member data/Storage modification, provider/billing/secret changes or third-party image transfer occurred.
- Remaining: owner manual browser E2E before small invite-only launch. Do not fake owner acceptance; guide the owner through sign-in, text/image submission, pending/private verification, moderator preview/approval with reason, publication after approval, and report/signal/post separation.
- Stop scope expansion: face, UPC-E, semantic vision, OCR comparisons and detector orchestration are post-launch improvements.



## 2027-01-02T10:30Z — moderator screening report export

- **Agent:** ChatGPT engineering session.
- **Task:** `POST-SCREENING-EXPORT-001`.
- **Branch:** `Solo`.
- Added `exportPostScreeningReport` to the main application HTML and a one-click export action to computed screening evidence panels, including QA sample panels.
- The export is a standalone, locally generated HTML document suitable for sharing or printing to PDF. It includes screening engine/version, module statuses, image check statuses, redacted signals, uncertainty and explicit no-clearance caveats.
- Privacy guard: moderator/admin session required; excludes contributor identity, reporter/contact details, raw OCR text, image bytes, signed preview URLs, account identifiers and secrets. No API/network call is made by the exporter.
- Source commit: `40e5c648caab4f3925e3c6d257feb1ffca37676f`; regression test commit: `47dcb07cae4348e0729b3c0172de390b1df5f249`.
- **Checks:** regression test added; full test/health/Pages results pending. No production functions, database, Storage, secrets, provider, or hosting configuration changed.
- **Remaining:** inspect CI results, fix any failures, and record the final verification. Keep primary deployment on GitHub Pages from `Solo`; Netlify remains backup only.


## 2027-01-02T10:25Z — screening report export verification

- **Task:** `POST-SCREENING-EXPORT-001`; **Branch:** `Solo`.
- GitHub Actions Tests run #53284142404 passed **282/282** tests, including the new screening-export/privacy regression tests.
- MedHooks health checks run #53284142397 passed.
- An initial test run exposed an overly broad test assertion because the exporter checked for `post.imageData` only to determine image presence. The implementation was tightened to use the cloud `imageId`/saved screening records only; the report never reads or embeds image bytes. The subsequent full suite passed.
- GitHub Pages live deployment was not independently verified in this session; no deployment is claimed. No Supabase functions, production data/Storage, secrets, providers, billing, or Netlify settings were changed.
- Final implementation/test commits: `d0f6a8cb2d7b16c0b985337123f88942575d2da9` and `1ce8795c3a25e2a2bf621250a1539b7a2e8a3bf1`.


## 2027-01-02T10:25Z — export placement refinement and final verification

- Moved the export action from conditional evidence panels to the action row on **every** Manage posts card. This makes reports available for text-only posts and posts with no positive signals/incomplete checks, rather than only posts whose evidence renderer was visible.
- QA sample and conditional evidence panels no longer render duplicate export controls; the one canonical action is on each managed-post card.
- Final Tests run #53284291489 passed **282/282**; health checks #53284291457 passed.
- The export remains moderator/admin-only, locally generated as standalone HTML, escaped, and excludes contributor identity, reporter details, raw OCR text, image bytes, signed preview URLs, account identifiers and secrets.
- Live GitHub Pages publication was not independently verified. No Netlify dependency, Supabase function deployment, database/Storage mutation, provider, billing or secret change.


## 2027-01-02T10:45Z — overall screening coverage summary

- **Task:** `POST-SCREENING-COVERAGE-001`; **Branch:** `Solo`.
- Added an Overall screening coverage section to exported moderator reports. Saved policy-module statuses are summarized as Complete, Incomplete, and Not configured; Not applicable is shown separately and excluded from applicable totals.
- Missing, unknown, failed, and unrecognized statuses fall back to Incomplete. Missing module breakdown is explicitly reported as unavailable. Positive findings are separate from coverage, and the report states coverage is not a clearance score.
- Source commit: `ccdd66b2ee216fbc5b7cae9db1fc2ac009475b49`; regression test commit: `c784ce8792d92560123c74fbccd9920f53c92414`.
- Verification pending. No backend, production data/Storage, secrets, providers, billing, or hosting settings changed. GitHub Pages on `Solo` remains primary; Netlify is backup only.


## 2027-01-02T10:32Z — screening coverage summary verified and deployed

- Final `Solo` head: `a66b7a3def606ac9757324d3cb626b7dc3e17f35`.
- Tests #53284966217 passed **283/283**; health checks #53284966363 passed; GitHub Pages deployment #53284965403 succeeded on the same commit.
- The Overall screening coverage section is deployed on the primary GitHub Pages site. Netlify was not used. No backend, production data/Storage, secrets, provider, billing, or hosting configuration changes.


## 2027-01-02 — Dedicated screening follow-up queue and category precedence
- **User need:** A post marked Review required because some checks were incomplete could be missed unless a moderator opened its report or manually filtered Manage posts.
- **Implementation:** Added a dedicated Screening follow-up tab with a live count, reusing Manage posts cards/actions. Category 3 includes incomplete/failed checks only when no unresolved positive signal exists.
- **Precedence:** Open positive findings (including legacy automated flags) stay Category 2 even when another check is incomplete. Once all positive findings are dispositioned false-positive/corrected, remaining incomplete checks may become Category 3. No automatic post visibility or report state changes.
- **Commits:** UI 244fc722ec373418fc3d5c9929aeea57998ac6de, panel routing 8b228e8b00fb1f71ed3f6bee22d075d7b16c322f, panel visibility correction e64e79efd016fafdeafad3122e5100e90ddebfe1; regression test 0a168fa69055f70c4b2a127f4b9db0c13d618830.
- **Verification:** Tests #53286417623 passed; health checks #53286417649 passed. GitHub Pages deployment not independently confirmed in this run. Netlify not used; no backend/data changed.


## 2027-01-02 — Patrol zero-work result clarity
- Found that the Edge Function returned `upToDate: allPosts.length` whenever `selectPatrolBatch` returned empty, even though the selector intentionally skips images held for manual review or provider-quota recovery. The frontend also discarded `result.note` and displayed only `0 checked · 0 signals`.
- Corrected the zero-work response to report current, manual-review-held, and quota-deferred counts separately; the toast now exposes total published and the explanatory note.
- Commits: Edge Function `ba01ac34bf0f6081e25207a228c300d03b462521`; UI `a2832743221ffc0662757cebcf843f4a3d43ac14`; regression test `e2e616237cc1b093aad8fa453acdd1351c5b749a`.
- Tests #53286918125 passed; health checks #53286918159 passed. Pages deployment not independently verified. Netlify not used; no backend data changed.


## 2027-01-02 — Production deployment of patrol zero-work fix
- Supabase project `nyfmtjewncporixcowcf`: `mnemonic-patrol` successfully deployed as active **version 23**, `verify_jwt=true`.
- Deployment included the Solo `index.ts` and all 13 transitive local dependency files, including OCR traineddata. No secrets or environment variables were changed.
- GitHub Pages frontend deployment for the updated moderator toast remains unconfirmed. Netlify not used; no database or user data changed.


## 2027-01-02 — Category 2 automated-review queue made discoverable

- **Task:** `AUTOMATED-REVIEW-QUEUE-001`; **Branch:** `Solo`; **Agent:** ChatGPT engineering session.
- Confirmed the report's `review_required` state with zero recorded signals was already classified by `hasPostAutomatedReviewSignal` as Category 2. The practical defect was that Category 2 had no dedicated Moderator Queue tab/count or queue-entry notice; the existing Screening follow-up tab represented Category 3 only.
- Added an Automated review tab/count, routed it to the existing Manage posts renderer with the Category 2 filter, and load the moderator library on Moderator Queue entry. When Category 2 items exist, the Reports view now displays an actionable notice and Review now button. Category 3 remains a separate incomplete-only list.
- Added regression assertions for zero-signal `review_required`, Category 2 count/tab routing, queue-entry notice and Category 2/3 separation. No production Supabase function, migration, database row, Storage object, secret, provider, billing or hosting setting changed.
- Commits: `8cfd9068fe2cfa8c789fae5c55b8890ddea2155a`, `a71cef28a500b30d4a87a1e6c5d1ac89d9812cb9`, `351cf8ccc0b8fe1a4bede64176c6a66b9304a306`, `043c20ab61270a10bd367f1eb2831526598565f3`, `a6b180c2499cb98a8f6368b9e8c73d76ab2916c5`.
- Verification: health #53288538366 passed; GitHub Pages deployment #53288536873 succeeded on the same final code head. Tests #53288538392 were still pending/queued at handoff. Netlify was not used. Do not mark the task fully verified until tests finish.


## 2027-01-02 — Additive screening Phase 1 and targeted retry UI

- **Task:** SCREENING-COVERAGE-PROGRESSION-001. **Branch:** Solo. **Final code head:** cf033f8f7e7a31de1b54866e25c916962b8f55d3.
- Reaffirmed owner instruction: screening coverage is a parallel additive track, not a condition for starting the small-group launch. Existing required text-only safety/copyright gates and private/pending image state until human moderator approval remain unchanged.
- Added local Tesseract word-confidence integration: lower-decile aggregate, at least three usable words, no raw OCR text/word boxes retained; passed confidence to text-PII preflight. Added unit coverage and runtime smoke assertion.
- Added moderator-facing per-post Retry local checks for published image posts with incomplete retryable local modules. The client sends a single postIds target to the existing deployed authenticated targeted patrol route. Not-configured detectors and intentionally human-only external image-content checks are not retried. Pending/unpublished posts remain ineligible. No live retry was executed.
- Commits: OCR confidence helper/runtime/tests and smoke were committed earlier in the session; targeted retry API/UI/tests: 9e183f1aeb6880af90617c617586c48cb5c0d538, 28b36fee45d43a3869089228c9759bb7d484fe0b, cf033f8f7e7a31de1b54866e25c916962b8f55d3.
- Verification: 289/289 tests passed; health checks passed; Pages build/deployment passed on final code head. Local image runtime proof, local policy envelope integration and Tesseract isolated proof passed on the OCR implementation head. Supabase read-only list reports mnemonic-patrol v23 ACTIVE with verify_jwt=true; existing docs record that version as deployed from Solo with targeted retry support. No Supabase function deployment, live patrol, production data/Storage change, secret/provider/billing change, external image transfer or Netlify use.
- Next agent: conduct authenticated browser acceptance of Retry local checks on a published post with retryable incomplete modules; verify one-post-only processing, audit row and refreshed report. Then progress to bounded local OCR preprocessing/second-pass evaluation. Keep the small-group launch independent.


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

## 2027-01-02 — Unblocked targeted OCR retry for stale screening evidence

- **Task:** SCREENING-OCR-RETRY-UNBLOCK-001. **Branch:** Solo. **Agent:** ChatGPT engineering session.
- **Evidence/root cause:** live read-only SQL for Prevotella Spp. showed the saved screening record still used `image-ocr-runtime-v2.0.0`, with no confidence aggregate; the record was screened before the v2.1 runtime rollout. The UI's retryability predicate required the saved record to already be v2.1 before exposing the image-text-PII retry, creating a circular gate.
- **Changes:** included `image_text_pii` among retryable local modules regardless of the saved runtime version; changed the stale-version notice to direct moderators to refresh the saved evidence; added OCR runtime version, engine, lower-decile confidence and coarse PII confidence to the redacted HTML export; added regression tests for both behaviors.
- **Files:** `MedHooks - Community Mnemonics Hub Prototype.html`, `tests/moderator-image-evidence.test.mjs`, `tests/screening-report-export.test.mjs`, `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/AGENT_LOG.md`, `docs/AGENT_MESSAGES.md`.
- **Commits:** `5e7256b0c9f66e2e6327d853929ce2438d2ecc29`, `08e7a876c763711e17f23024b9da9ab455f48727`, `45c4e7019447dda03d650d5432edf67c4d8504ef`, `f88d43ea52115d181726581744ede5316d5c3713`.
- **Checks:** live Supabase read-only inspection confirmed production functions `submit-mnemonic` v20 and `mnemonic-patrol` v24 ACTIVE, both `verify_jwt=true`; no production write/retry/patrol was executed. GitHub Actions verification pending at log time.
- **Remaining:** inspect CI/health/Pages results on final Solo head; after Pages deployment, owner/moderator must deliberately click the single-post Retry local checks action and inspect a newly generated report. Do not run broad patrols or alter moderation outcome. Threshold and privacy boundaries unchanged.

### Verification follow-up — SCREENING-OCR-RETRY-UNBLOCK-001
- The first regression run exposed an outdated assertion in `tests/moderation-direct-actions.test.js` that still required the old version gate. Updated the assertion to verify the new unconditional retry eligibility for the incomplete image_text_pii module.
- Final source head `cad8e86b4f60510c9fc6b4856236c89495e24ca4`: tests #53293008718 passed **291/291**; health #53293008743 passed; Pages deployment #53293007554 succeeded. The earlier failed test runs were superseded by this green final run.
- Remaining verification is an authenticated moderator click on the targeted Prevotella Spp. retry and inspection of a newly exported report. No live retry or broad patrol was run by this session.

## 2027-01-02T11:50Z — Privacy, data-handling, and legal statement audit (`PRIVACY-LEGAL-AUDIT-001`)

- **Agent / session:** Antigravity audit session (`Solo` branch).
- **Task IDs:** `PRIVACY-LEGAL-AUDIT-001` (completed statement updates); logged new engineering follow-up tasks `PRIVACY-ANON-IMAGE-PATH-001`, `PRIVACY-CLOUD-IDB-CACHE-001`, `LEGACY-POST-LICENCE-001`, `OPS-SOURCE-PARITY-002`, `STORAGE-QUOTA-GUARD-001`, `RETENTION-REMOVED-POSTS-001`, `ANKI-CSP-CDNJS-001`.
- **Summary:** Conducted a read-only privacy, data-handling, security, and legal/licensing audit across live Supabase (`nyfmtjewncporixcowcf` via MCP: RLS status, policies, table/column grants, SQL functions, FKs/constraints, `pg_cron` jobs, security advisors, aggregate non-PII hygiene checks, migrations, and deployed Edge Functions) and repository code/workflows/notices. Updated user-facing `Terms & Policies` (`view-legal`), `CONTENT-LICENSE.md`, and `docs/moderation-policy.md` in plain, accessible English to close all gaps between live system behavior and published disclosures. Per explicit owner instruction, made zero changes to technical implementation code, Edge Functions, database schema/rows, Storage, or secrets.
- **Files changed:** `MedHooks - Community Mnemonics Hub Prototype.html` (`#view-legal` text only), `CONTENT-LICENSE.md`, `docs/moderation-policy.md`, `tests/cloud-integration.test.js` (policy-disclosure assertions), plus coordination files (`docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/AGENT_LOG.md`, `docs/AGENT_MESSAGES.md`). Zero database objects or Edge Functions modified.
- **Statement commit SHA:** `9749ff2bc0d51f8d6e376319b33649fff272d916`.
- **Tests and checks run:** `npm test` passed **291/291** (`0` failures). Read-only Supabase MCP `get_advisors` (`security`), `list_edge_functions`, `list_migrations`, `get_edge_function`, and aggregate non-PII `execute_sql` verification queries completed cleanly.
- **Remaining work / blockers:** Engineering agent should address `PRIVACY-ANON-IMAGE-PATH-001` (P0), `PRIVACY-CLOUD-IDB-CACHE-001` (P1), and `OPS-SOURCE-PARITY-002` (P1); owner should review the 3 early Dec 31 non-demo posts lacking `license_accepted_at` (`LEGACY-POST-LICENCE-001`), confirm external dashboard settings (DPAs, OpenAI data-sharing toggle off, high-entropy random `BACKUP_ENCRYPTION_PASSPHRASE`), and complete external Czech/EU legal counsel review (`COPYRIGHT-LEGAL-001`) before broad public expansion.

## 2027-01-02 — Owner E2E OCR retry confirmed; confidence investigation queued

- Task: SCREENING-OCR-CONFIDENCE-INVESTIGATION-001 (follow-up to SCREENING-OCR-RETRY-UNBLOCK-001).
- Owner action observed: owner ran general screening, then clicked Retry local checks for published Prevotella Spp. post 2c3228e7-e1c6-4195-98ae-7ed43cc5b03b.
- Evidence: fresh report generated 2027-01-02T11:53:55.787Z records OCR runtime v2.1.0, extraction complete (75 characters, 331 ms), lower-decile word confidence 0.0%, PII preflight confidence unknown, and text-PII incomplete. Read-only Supabase SELECT confirms the same persisted fields, no positive PII signals, and post status remains published.
- Implementation review: image-ocr-runtime.ts consumes engine.getTextBoxes('word') and passes items to summarizeOcrWordConfidence; helper currently expects confidence in [0,1]. This could be valid data or package-contract mismatch; not enough evidence yet to label it a bug.
- Next: verify exact tesseract-wasm@0.11.0 API contract and actual result shape/scale; add deterministic adapter tests and aggregate-only diagnostics; fix only a demonstrated mismatch. Do not lower 80% threshold, store/log OCR words or boxes, transfer images externally, run broad patrols, or change moderation/visibility.
- Operational status: no owner action required now. No production write, retry, broad patrol, external image transfer, or moderation decision was made by this session. This is additive hardening and does not gate invite-only launch.


## 2027-01-02 12:45 UTC — SCREENING-OCR-CONFIDENCE-INVESTIGATION-001
- Agent: ChatGPT engineering session.
- Scope: verify pinned Tesseract confidence API/data format; preserve 80% preflight threshold; ensure diagnostics do not expose per-word text or boxes.
- Evidence: inspected upstream `robertknight/tesseract-wasm` tag `v0.11.0` source. `TextItem` is `{ rect, flags, confidence, text }`; confidence is decimal [0,1]. The WASM binding converts Tesseract's native 0–100 score via `Confidence(level) * 0.01`. Existing production adapter scale is correct.
- Changes: isolated synthetic runtime probe now exercises `getTextBoxes("word")` and returns only aggregate numeric confidence diagnostics; tests cover the actual documented item shape and 80% boundary; taskflow updated.
- Files: `scripts/edge-runtime-image-smoke/tesseract-poc.ts`, `scripts/run-edge-runtime-image-smoke.sh`, `tests/image-ocr-screening.test.mjs`, `docs/TASKS.md`, `docs/AGENT_LOG.md`, `docs/AGENT_MESSAGES.md`.
- Tests: pending GitHub Actions after commit; no test result claimed yet.
- Safety: synthetic fixture only; no live retry/patrol, production mutation, deployment, raw OCR persistence, or moderation/visibility change. No external image request.
- Remaining: inspect isolated Tesseract workflow output; if valid, explain zero as low-confidence recognition on the owner fixture unless further evidence proves otherwise.
## 2027-01-02 12:17 UTC — SCREENING-OCR-CONFIDENCE-INVESTIGATION-001 result
- Agent: ChatGPT engineering session.
- Commit: `a9e1a8bb8c7aca695d663abc87c2abbf666574b6` (with prior patch commit `01f4ef7219f46bd54a2cc19a67819096032a758e`).
- Actual pinned Tesseract v0.11.0 Edge Runtime proof passed: run `53296044470`. Synthetic fixture returned the documented TextItem shape; 4 words / 4 confidence samples; zero-score count 0; min 91.04%, median 96.4%, lower decile 91%, max 96.64%. Diagnostics contained numeric aggregates only.
- Regression tests passed 293/293 in run `53296044527`; health checks passed in `53296044535`; GitHub Pages build/deploy passed in `53296043108`.
- Conclusion: API shape and decimal [0,1] scale are correct; existing conversion to percentage is correct. The user's Prevotella 0% remains a valid conservative low-confidence result and its exact per-word cause is not established by the synthetic fixture. Keep 80% threshold; no production OCR code, moderation outcomes, post visibility, data, Storage, functions or secrets changed.
- Remaining: no further code change is justified unless a future targeted, one-post diagnostic proves otherwise. This investigation does not gate invite-only launch.
## 2027-01-02 12:18 UTC — final regression rerun
- The explicit regression assertion that a zero word-confidence value is valid on Tesseract's 0..1 scale was added to the existing confidence test.
- Re-ran the cancelled Tests job (attempt 2) for commit `fecd11921bb595f87eb2dd710e106c3ebc857dd6`; run `53296198281` passed 293/293, 0 failures.
- This was a test-only assertion. No production OCR behavior, threshold, moderation action, post visibility, or deployment changed.

## 2027-01-02 12:19 UTC — taskflow and roadmap reconciliation
- Updated `docs/PROJECT_STATE.md` and `docs/ROADMAP.md` to replace stale OCR verification-pending notes with the verified v0.11.0 API/runtime results and to record Phase 1 as complete.
- Clarified that synthetic human-moderation Gate 3 is already passed, while owner-led final practical browser acceptance remains separate; the targeted Prevotella retry has already been completed and must not be repeated just to force a confidence pass.
- No application, production function, database, Storage, secret, or provider changes.
- Documentation commit: `9431340bee6e773f11f07f7189ace321a2250878`.

## 2027-01-02 12:20 UTC — stale taskflow note cleanup
- Removed the obsolete pending-investigation instructions from `docs/TASKS.md` after the upstream API and synthetic runtime proof passed; corrected the final health-check run reference.
- Task status remains API/data-format verification complete. Prevotella's 0% remains conservatively incomplete; no live retry or production change is needed.
- Commit: `7fa37c7b8e7fc84302047ed5f6c19b17afb517fe`.

## 2027-01-02T12:34Z — Human moderation browser acceptance race fix

- Agent: ChatGPT engineering session.
- Scope: resume computed moderation/human moderation workflow on `Solo`; privacy/legal audit explicitly excluded.
- Finding: disposable acceptance #53296951338 completed the handler integration but failed the moderator browser assertion because it sampled `#cloudAuthStatus` while the application was still completing its asynchronous initial identity refresh. The same run's diagnostic confirmed the injected session user ID, server-resolved identity user ID, and moderator role. The app header was still temporarily displaying its unauthenticated “Community library” label.
- Change: the browser journey now waits for the real header to show the authenticated synthetic moderator after the session/role checks pass. Added a regression test that enforces this wait. No authentication check was weakened and no DOM state was injected to fake identity.
- Files: `scripts/moderation-browser-integration.mjs`, `tests/moderator-browser-preview.test.mjs`.
- Commits: `0f2d444805111709d74c8f6e6ffb6a15a24b853a`, `218438d17406350b6b218dcc25feb50ae17ebafa`.
- Verification on head `218438d17406350b6b218dcc25feb50ae17ebafa`: Tests #53297895795 passed 294/294; health #53297895691 passed; Pages #53297894861 succeeded. Disposable migration/browser acceptance #53297895737 was still in progress at log time.
- No production function/database/Storage/secret/provider/billing changes; no Netlify usage. No user-data or real-member browser action.
- Safe next action: inspect #53297895737 to terminal result. If green, close the synthetic human-moderation acceptance gate and leave only owner-led real-account browser acceptance. If red, use the exact failing assertion/log to make one targeted correction; do not repeat already-passed detector or OCR investigations.


## 2027-01-02T12:38Z — Instrument member browser 404 failure

- Agent: ChatGPT engineering session. Task: complete synthetic human-moderation browser acceptance on `Solo`; privacy/legal audit excluded.
- Run #53297895737 confirms the moderator auth wait fix worked and the member browser completed the real form submit, image upload, pending/private state, own Storage read and anonymous denial. The remaining failure was one generic HTTP 404 console error; the browser log did not include its URL.
- Added `page.on("response")` diagnostics to record status, method and URL for HTTP errors and included the list in the console-error assertion. This does not ignore or whitelist 404s.
- Files: `scripts/moderation-browser-member-journey.mjs`, `tests/moderator-browser-preview.test.mjs`.
- Commits: `6c975a41925702993aa8f491c0b0f693f160fb84`, `ea6e8c1f9d98329d1e3dcb3d1f84d6c6102e86d8`.
- Tests #53298370422 passed; health #53298370397 passed. Disposable acceptance #53298370405 was still running. Pages #53298369203 was pending. No production changes.
- Next: inspect #53298370405 for the exact failed URL, fix only that path and rerun once. Do not restart detector/OCR work or weaken browser assertions.


## 2027-01-02T12:40Z — Synthetic human-moderation browser workflow passed

- Agent: ChatGPT engineering session. Scope: computed moderation and human moderation only; privacy/legal audit excluded.
- Final disposable run: #53298370405 **passed** on code head `ea6e8c1f9d98329d1e3dcb3d1f84d6c6102e86d8`. Logs: `[moderation-handler-integration] passed` and `[moderation-browser-integration] passed`.
- Verified in the synthetic browser: authenticated moderator; computed screening evidence/private image preview; four reasoned outcomes; stale-signal rejection; audited Hide/Remove; real ordinary-member file-picker and Submit form upload; pending/private state; moderator approval and private-to-public image access; separate report dismissal/contact erasure; report/post/signal independence. Handler integration also verifies targeted patrol and retry safety.
- The 404 seen in #53297895737 did not reproduce. Added exact HTTP response diagnostics in commits `6c975a41925702993aa8f491c0b0f693f160fb84` / `ea6e8c1f9d98329d1e3dcb3d1f84d6c6102e86d8`; no generic 404 exception was introduced.
- Tests #53298370422 passed; health #53298370397 passed. Latest Pages run #53298602040 was pending after documentation-only commits. No production app/backend/data/Storage/function/secret/provider/billing changes; no Netlify usage.
- Remaining acceptance is owner-led real-account browser testing. Synthetic CI does not substitute for the owner signing in and testing the actual production experience.


## 2027-01-02 — Category 3 screening follow-up surfaced on moderator queue entry

- Task: SCREENING-QUEUE-VISIBILITY-001; scope: computed/human moderation only.
- Live read-only DB evidence for Prevotella Spp. (2c3228e7-e1c6-4195-98ae-7ed43cc5b03b): 0 positive signals; policy_screening.review_required=false; 3 incomplete modules and 2 not configured. Therefore the correct queue is Category 3 / Screening follow-up, not Category 2 / Automated review. It is newest of 33 posts and not excluded by the 250-row moderator-library limit.
- Root UX gap: moderator queue entry loads Category 2/3 counts, but only Category 2 had a prominent callout in the default Reports panel. Category 3 was only discoverable through its secondary tab/count.
- Fix: add a matching amber Category 3 callout with count, explanation that incomplete is not clear, and direct “Review checks” action to openScreeningFollowUpQueue(). No backend or database change.
- Commits: UI 3f345b928da78c7ca8fd0123d5dddf2b8c5d0fbc; regression 1b9fe6f010d48f7a41c5e9d2ed6bee62e2bf4f18.
- Verification: tests #53302480563 passed 296/296; health #53302480613 passed; Pages #53302479615 passed. Disposable migration/browser run #53302462345 pending at log time.
- Tesseract confidence follow-up is separately resolved at API/adapter level: upstream v0.11.0 API shape/decimal scale verified and real Edge Runtime synthetic proof #53296044470 passed. No adapter defect; live image's 0% remains valid low confidence. 80% threshold unchanged.
- No production data, post visibility, moderation disposition, Supabase function, Storage object, secret, provider, billing, or hosting setting was changed.


## 2027-01-02 — Owner confirmed Category 3 banner in production

- Owner confirmed the moderator queue displayed the yellow review-needed banner. This closes the live UI visibility confirmation for SCREENING-QUEUE-VISIBILITY-001.
- Reviewed fresh Prevotella report (generated 13:20:50Z): 8 complete, 3 incomplete, 2 not configured, no positive findings; OCR extraction complete with lower-decile confidence 0.0%; text-PII remains incomplete; post remains published.
- No new OCR defect or positive moderation signal. No further retry, broad patrol, threshold adjustment, or moderation-state change performed.
- Handoff: proceed with remaining owner-led real-account acceptance (text submit; image submit; verify pending/private; signed preview; reasoned approval; public access; independent report handling). Do not ask the owner to reconfirm the banner. Record actual results only.


## 2027-01-02 — Privacy rollout read-only checkpoint resumed
- Owner confirmed the existing 64-character randomly generated backup passphrase is securely stored. No secret value was requested or exposed.
- Prior encrypted backup run #53125659310 and isolated restore drill #53125978203 passed on Jan 1; a fresh backup/restore is still required before rollout.
- Live Supabase: 33 migrations applied; privacy migration 20270102121618 not applied. Edge Function inventory: submit-mnemonic v20 and mnemonic-patrol v24 ACTIVE, JWT verification enabled.
- Storage inventory: 2 objects total; one is referenced by an active post, one only by a removed post, and none are unreferenced. Three published non-demo posts lack rights-confirmation timestamps. Existing Storage policies still enforce account-UUID folder prefixes and therefore do not yet match the identity-independent upload paths in Solo.
- No production writes, migration, Storage mutation, Edge Function deployment, or Pages release occurred. The removed-post object remains untouched pending a retention decision. Next step is a fresh encrypted backup plus isolated restore, then reconcile the exact migration inventory and rights exceptions before seeking explicit approval for the production rollout.


## 2027-01-02 — Fresh backup passed; restore drill exposed migration-history drift
- Owner manually ran fresh encrypted backup #53315932688 (backup #13); it completed successfully and produced artifact `medhooks-encrypted-backup-53315932688` (1,942,173 bytes). The restore workflow selected this exact backup run.
- Isolated restore drill #53316078698 (restore #43) passed secret validation, artifact download, HMAC verification, decryption, Storage manifest pre-check, disposable Supabase startup, and strict application of roles/schema/data dumps. It failed at the migration-history consistency guard in `scripts/run-restore-drill.mjs:224-226`, before migration catch-up and before restore security assertions. The failure is **not** a password/decryption/backup-integrity failure.
- Root cause: production's applied migration ledger retains four historical versions that no longer have same-version files in the checked-in Solo migration directory. The source now has replacement/renamed migration filenames for those changes. The restore guard currently rejects any ledger version without an exact filename match. Must reconcile the exact version/content lineage and add a safe explicit compatibility mapping or restore strategy; do not simply skip the guard or mark migrations applied without verifying equivalent SQL. The failed run only used a disposable local Supabase stack and was torn down; production was untouched.
- Next: inspect the four version/file pairs and their Git history, implement a narrowly scoped restore compatibility fix with regression tests, then rerun the isolated restore drill against the already-created fresh backup #53315932688. Do not create another backup or alter secrets until this is resolved.


## 2027-01-02 — Restore migration-history compatibility fix implemented
- Fresh encrypted backup #13 (run 53315932688) completed successfully; artifact HMAC/decryption/manifest checks passed. Restore drill #43 (run 53316078698) failed only after restoring roles/schema/data and verifying HMAC/decryption, at the exact-version migration-history guard. No production service was touched; the disposable stack was torn down.
- Read-only live migration ledger confirmed four known production versions whose migration names correspond to current Solo migration files: 20270102000834 atomic_reasoned_report_resolution -> 20270101020000; 20270102000848 moderation_signal_dispositions -> 20270101030000; 20270102083815 omit_reference_urls_from_demo_mnemonics -> 20270102090000; 20270102083833 fix_curated_demo_reference_cleanup_scope -> 20270102090100. The demo pair is explicitly special: the first production cleanup updated zero rows due to a mutable patrol-status predicate; the second corrective migration performed the exact-title/footer cleanup. The restored data dump already contains the verified final seven-demo state, so these aliases reconstruct bookkeeping only and do not replay SQL.
- Added scripts/restore-migration-history.mjs with exactly these four explicit aliases, fail-closed checks for malformed/unknown/missing-target/duplicate/non-monotonic history, integrated it into scripts/run-restore-drill.mjs, and added tests/restore-migration-history.test.mjs. Regression suite passed on Solo commit efe4a2a8441486413f29bbef55013dac2852bf9f (run #53316908986); health checks passed (#53316908932). Pages build passed (#53316907636); deploy status was still in progress at last inspection.
- Remaining acceptance: rerun isolated restore drill against exact backup run 53315932688. GitHub connection does not expose workflow-dispatch, so owner must manually run the restore drill with backup run ID 53315932688. No secret change, production migration, Storage mutation, Edge Function deploy, or application code release was performed by this fix.


## 2027-01-02 — Fresh backup and isolated restore verified (restore drill #45)
- Fresh encrypted backup #13 completed successfully in workflow run 53315932688 (artifact timestamp 20270102T151551Z; 1,942,173 bytes). The same artifact was explicitly selected for restore drill #45, run 53317589642, on Solo commit e173c8ca1fe195d2ab766657e1513d8bf1f0d348.
- Restore drill #45 completed SUCCESS. All 9 stages passed: HMAC/decryption/Storage manifest; target privilege normalization; strict roles/schema/data restore; reconstruction of 35 baseline migration records and application/check of all checked-in Solo migrations; Storage restore (2 real backup objects plus one synthetic fixture); 9/9 RLS tables; anon base-table denial; 27 published projection rows; private bucket checks; PostgreSQL privacy integration covering actual grants/RLS, exact anonymous recovery scope, contributor-removal report linkage, resolution-time reporter-data erasure, retention cleanup, and rollback of synthetic writes.
- The prior migration-version reconciliation helper and scoped synthetic audit-failure constraint fix are now validated end-to-end. Full regression tests, disposable migration validation, health checks and GitHub Pages build/deployment all passed on commit e173c8c.
- The Node.js 20 deprecation notice from legacy actions/checkout@v4 and setup-node@v4 remains a non-blocking CI maintenance warning; not part of restore failure.
- This is an isolated restore only. Production remains unchanged: no production migration, Storage mutation, Edge Function deployment, or live user-data change was performed. Next privacy-readiness work remains the controlled production migration/Storage compatibility rollout, with separate review of the one removed-post image and the three published posts missing rights confirmation. Do not treat successful restore as authorization to mutate production.


## 2027-01-02 — Privacy rollout checkpoint: rights complete, Storage policy live, image move pending
- **Rights:** Owner explicitly consented to CC BY-SA 4.0 for the three exact legacy posts. Production DB update set `legacy_rights_reconfirmed_at` on MOA: Tetracyclines (47f7348e-804a-4c1a-bef0-d44a8672f342), Which benzos should be used in patients with liver disease? (84c488f1-727e-4a02-8812-fd5d16b81832), and Prevotella Spp. (2c3228e7-e1c6-4195-98ae-7ed43cc5b03b). Read-after-write verified; live count of published non-demo rights exceptions is now 0. No content/license value/status/author attribution was changed.
- **Production Storage policy migration:** Applied successfully to Supabase project nyfmtjewncporixcowcf. Supabase recorded version `20270102153833`, name `privacy_anon_image_storage_owner_paths`. The checked-in migration was renamed to `supabase/migrations/20270102153833_privacy_anon_image_storage_owner_paths.sql` to match the actually applied version and preserve restore/migration reproducibility. Do not edit or rename this applied migration again.
- **Current live image inventory:** exactly two legacy account-folder objects remain. Published `Prevotella Spp.` points to `ca133287-c011-4714-840f-955de130020e/e9428a05-9960-420b-b088-7bc0f567b4b2.webp`; removed post `טסט Seven Seven` points to `ca133287-c011-4714-840f-955de130020e/aff13fea-bd9f-45f3-96e1-29f7ae6f83ee.webp`. Both objects still exist and are still linked to their respective rows. The migration script should migrate only the active published image; do not touch/delete the removed-post image without a separate retention decision.
- **Guarded workflow:** added `.github/workflows/identity-independent-image-migration.yml`. It offers `dry-run` and guarded `apply` (requires explicit workflow boolean confirmation). Owner has not yet run the dry-run. Expected candidate count is exactly one active image; stop if output differs. After dry-run review, apply is already authorized by the owner's explicit approval, but only for the exact active candidate; do not delete the removed-post object.
- **CI correction:** the initial run after renaming the applied migration failed 2 tests solely because two tests still referenced the old filename. Updated `tests/image-invitee-upload-contract.test.mjs` and `tests/privacy-solo-integration.test.mjs` to reference the applied filename. Latest regression run #53319672985 PASSED; health checks #53319673000 PASSED. GitHub Pages build/deploy #53319671820 was still in progress at the time of this note. Earlier failures #53319434681 and #53319001946 are superseded by the passing latest regression run.
- **Next action:** owner manually dispatches the image migration workflow on `Solo` in `dry-run` mode and shares the output. If it reports exactly one eligible active image and no unexpected changes, proceed with apply mode (already approved), verify new object path, row reference, published projection and public/private access, while preserving the removed-post image. Then perform targeted production smoke and browser sign-out/cache acceptance. No Edge Function deploy was performed in this checkpoint; current production functions remain submit-mnemonic v20 and mnemonic-patrol v24 ACTIVE/JWT-verified.
- **Future rights UX:** email plus persistent login prompt is a reminder only; require an explicit affirmative per-post action before recording any future reconfirmation. A valid CC BY-SA grant is not treated as periodically expiring absent a concrete legal basis.


## 2027-01-02 — Image migration dry-run #1 passed; apply gate ready
- Owner manually dispatched `.github/workflows/identity-independent-image-migration.yml` on Solo, run #1 (GitHub Actions run 53320012709, commit ff9a7716bb55d138f1e4ff585591f35b7c015b6d), mode DRY RUN, confirmation checkbox unchecked.
- Inspected the actual job log: `Active image posts inspected: 1`; `UUID-prefixed image paths eligible for migration: 1`; `No contributor IDs or object paths are printed.` Job completed SUCCESS. This matches the expected single active published Prevotella Spp. image. The removed-post image is excluded from active scope and remains untouched.
- No Storage object copy, database path update, or deletion occurred during dry-run.
- Owner previously explicitly authorized apply mode for exactly the one active image candidate after a matching dry-run. Next action: dispatch the same workflow on Solo with mode=apply and `confirm_live_data_change=true`. After apply, verify new path format, DB row, published projection, Storage owner association, public read for published image, and preservation of removed-post image. Stop if apply reports anything other than one migrated active object.


## 2027-01-02 — Image apply run #2 partially completed; safe finalization prepared
- Owner ran image migration workflow #2 (run 53320367987) in APPLY mode with explicit confirmation. The script copied the active Prevotella image to `images/338e687c-78e6-4446-afb9-ad551555d418.webp` and updated the published mnemonic row to the new path, but then exited non-zero during its post-update verification/rollback path. Do not rerun the original apply mode.
- Read-only live verification established: base row points to new identity-independent path; published projection also points to that same path; new Storage object exists and has the same ETag and 48,638-byte size as the original; old active object still exists; removed-post object still exists and remains linked to removed post. Total Storage objects temporarily 3 (2 originals + new copy).
- The copied object initially had owner_id NULL. Repaired only that exact Storage row by setting owner_id to the row's author UUID, guarded by exact bucket, exact new path, owner_id IS NULL, and an EXISTS check for the exact published mnemonic id/author/status/path. Read-after-write confirmed owner_id now matches. No image bytes changed.
- Added `scripts/finalize-image-path-migration.mjs` and a guarded `finalize-cleanup` mode to the image workflow. It verifies exact active row and published projection, calls the existing owner-match RPC, confirms old/new ETag and byte size match, verifies the removed-post row/object, and only then deletes the old active object. It verifies after cleanup that new object and removed-post object remain while old active object is gone. Requires the same explicit confirmation boolean.
- Latest helper script tests and health checks passed on commit 30f32d67a543439f1e170df5ed390a6d77a7cd54. The workflow change is on Solo; tests #53321033653, health #53321033654 and Pages #53321031984 were still running when noted. Do not claim production migration complete until guarded finalization mode succeeds and live state is independently verified.
- Next: wait for CI on the workflow change, then owner dispatches `.github/workflows/identity-independent-image-migration.yml` on Solo with mode `finalize-cleanup` and confirmation checked. Do not use apply again. After successful run, verify exactly 2 Storage objects remain (new active + removed-post legacy), active row/projection path unchanged, and removed-post image untouched.


## 2027-01-02 — Finalizer run #3 diagnosis and narrow permission fix
- Owner ran workflow #3 (53321175140) in `finalize-cleanup`; it stopped before deleting any object. Exact failure: `Published projection verification failed (HTTP 403)`.
- Root cause confirmed from live grants: `public.published_mnemonics` has SELECT for anon/authenticated but no SELECT grant for service_role. This prevented the workflow's service-role REST verification, despite the row being readable through privileged SQL. It was not a content mismatch or image corruption.
- Added migration `20270102161000_grant_service_role_read_published_mnemonics.sql` containing only `GRANT SELECT ON TABLE public.published_mnemonics TO service_role;`. Applied successfully to production Supabase. Live grant query confirms service_role SELECT. No client roles or RLS policies were changed.
- Added regression assertion in `tests/privacy-solo-integration.test.mjs` to ensure the grant remains service_role-only. Latest Tests run #53321387953 passed 308/308; health checks #53321387857 passed; GitHub Pages deployment #53321386736 passed. Disposable migration validation #53321381159 was still running when recorded.
- Current Storage state remains: new identity-independent active image exists and is owned by contributor; active mnemonic + published projection reference it; old active legacy object still exists; removed-post object and its removed row still exist. Do not rerun apply. No object has been deleted by failed finalizer.
- Next: wait for disposable migration validation to finish; then owner reruns workflow on Solo with mode `finalize-cleanup` and confirmation checked. If it succeeds, independently verify new active object remains, old active legacy object is removed, removed-post object remains, and row/projection path unchanged. Do not claim complete before this.


## 2027-01-02 — Finalizer run #4 diagnosis; recursive Storage inventory fix
- Owner ran workflow #4 (53321691411), mode `finalize-cleanup`; it stopped before deleting anything. Exact failure: `Expected active/removed Storage objects are not all present.`
- Live DB inventory confirms all three expected objects are present: active legacy image (48,638 bytes), copied identity-independent image (48,638 bytes; same ETag), and removed-post image (1,842,327 bytes). Active post and published projection still reference the new image; owner_id matches contributor; removed post remains status=removed and references its legacy object. No object deletion occurred.
- Root cause: Supabase Storage `list` API is folder-scoped, not recursive. Finalizer listed bucket root only and therefore did not see nested objects. This was an inventory bug, not missing data.
- Updated `scripts/finalize-image-path-migration.mjs` to explicitly list both `images` and the contributor UUID folder, normalize child names to full paths, and compare expected objects. Added regression test. Latest tests #53322122007 passed 309/309; health checks #53322121976 passed. Pages deployment #53322120824 was still in progress at note time.
- No production data was changed in run #4. No image object has been deleted. Do not rerun apply.
- Next: wait for Pages deployment success, then owner reruns workflow on Solo with mode `finalize-cleanup` and confirmation checked. If it passes, independently verify active legacy path gone, new active path retained, removed-post path retained, and database references unchanged.


## 2027-01-02 — Identity-independent image migration COMPLETE
- Owner ran workflow #5 (GitHub Actions run 53322368026, commit 796c3e90374fcfd6f6e30e38dd8e0cecca2c68dd), mode `finalize-cleanup`, confirmation checked. Job succeeded.
- Finalizer log confirms: active post reference verified; published projection verified; new image owner verified; removed-post image and reference verified; legacy active image object removed; new published image object preserved; removed-post image object preserved.
- Independent post-run production SQL verification confirms exactly two objects remain in `medhooks-images`: (1) `images/338e687c-78e6-4446-afb9-ad551555d418.webp`, owner_id matches contributor, size 48,638 bytes; (2) removed-post legacy object `ca133287-c011-4714-840f-955de130020e/aff13fea-bd9f-45f3-96e1-29f7ae6f83ee.webp`, size 1,842,327 bytes. The old active legacy object is absent.
- Production `public.mnemonics` row for Prevotella Spp. remains published and points to new identity-independent path. `public.published_mnemonics` projection points to the same new path. Removed post remains status=removed and references its preserved old object.
- No other post content, attribution, status or anonymous recovery data was changed by finalization. This closes the legacy image-path migration task.
- Remaining follow-up is post-migration functional acceptance: verify published image loads publicly, authenticated owner can view/edit their post and image, new upload works with identity-independent path, sign-out clears client cache and does not expose private/pending content, and removed-post object is not publicly exposed. These are acceptance checks, not a reason to reopen the completed migration absent a failure.
