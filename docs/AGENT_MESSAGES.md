# CURRENT PRIVACY TASKFLOW CHECKPOINT — 2027-01-02 17:20 UTC

**This checkpoint supersedes older privacy rollout entries below wherever their production status conflicts.** Historical notes remain for auditability.

- **Implementation:** PR #4 is merged. Current production branch `Solo` is `9dff41bb638997d96dcfae85ee0590829c4528a3`. Do not repeat the integration.
- **Backup/restore:** fresh encrypted backup #13 and isolated restore drill #45 passed.
- **Production schema:** privacy Storage owner-path migration is applied as version `20270102153833`; service-role-only SELECT grant on `published_mnemonics` is applied as `20270102161000`. Live migration ledger currently contains both. Do not edit or replay either migration.
- **Legacy rights:** CC BY-SA 4.0 reconfirmation for the three exact legacy posts is recorded; live published non-demo exception count is zero. Do not modify those timestamps.
- **Legacy image migration:** completed by workflow #5 (`53322368026`). The active Prevotella image row and published projection point to the identity-independent `images/<uuid>.webp` path; the old active object is gone. The removed-post image remains preserved and untouched. Independent SQL confirmed exactly two objects remain.
- **Current CI/deployment:** on current Solo head, Tests #2486 (`53322663319`), health checks #1847 (`53322663323`), and GitHub Pages deployment #2056 (`53322661573`) all succeeded. GitHub Pages on Solo is the primary production frontend; Netlify is not a dependency.
- **Remaining production deployment gap:** live `submit-mnemonic` is still v20. Its last production update predates privacy merge commit `33109d7` (source file last changed in that merge at 2027-01-02 14:26 UTC; deployed v20 metadata timestamp is 11:31 UTC). Current Solo source contains the identity-independent image-path validation and service-role owner-match RPC. Therefore do not claim new image submissions are production-ready until the tested Solo `submit-mnemonic` bundle is deployed and verified. `mnemonic-patrol` remains v24; no patrol deployment is part of this narrow step.
- **Approval boundary:** production migration and one-object image migration are complete under the owner's earlier explicit authorization. A separate explicit owner approval is still required before deploying/replacing the production `submit-mnemonic` Edge Function. No function deployment was performed in this checkpoint.
- **Owner browser acceptance still required after function deployment:** (1) public published Prevotella image loads; (2) owner can view/edit the post and image; (3) a new image upload succeeds using the identity-independent path and remains private/pending until audited human approval; (4) sign-out/reload in the same browser clears cloud-mode IndexedDB/local state and does not expose private/pending content; (5) removed-post image is not publicly exposed. If any check fails, capture the exact error and stop at that failure; do not broaden scope.
- **Preservation rules:** keep identity-detached anonymous recovery; never reintroduce account identifiers into recovery records. Do not delete or migrate the removed-post image without a separate retention decision. Preserve existing moderation/OCR/report/account-deletion behavior. No unrelated refactor, legal expansion, detector perfection, or Netlify dependency.

---

Append-only message thread: add new dated entries below; do not rewrite or remove historical entries.

## MSG-20261231-035 — Contributor profile RLS fix
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Status:** Fixed and verified in production DB.
- **Root cause:** Own published-post profile query was blocked by the `mnemonics` SELECT RLS policy. Own pending rows were allowed; own published rows were not. Public browse uses a sanitized projection without author IDs, so feed visibility did not imply profile ownership visibility.
- **Change:** Applied migration `20261231211023_allow_authors_to_read_own_published_mnemonics.sql`; authenticated authors can read only their own pending/published rows, while moderator policy remains intact.
- **Test:** Owner JWT subject returned both newly published test posts (anonymous and attributed); unrelated UUID returned zero rows. No content changed.
- **Follow-up:** Ask the owner to refresh MedHooks and verify the profile. If the deployed browser bundle is cached, do a hard refresh once.


## MSG-20261231-036 — Explicit account-deletion post choice restored
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Status:** UI and Edge Function updated; Edge Function v13 ACTIVE.
- **Behavior:** `Delete all my published posts` is checked by default. Unchecking opts into anonymous retention of eligible published posts. The UI sends an explicit boolean; the Edge Function rejects missing/non-boolean choices. Recovery codes are generated only for eligible posts explicitly selected for retention.
- **No destructive testing:** No user account was deleted. Continue acceptance testing only with a disposable non-admin account.


## MSG-20261231-037 — Account deletion RPC hotfix
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Status:** Production migration applied.
- **Root cause:** Local PL/pgSQL variable `current_role` collided with PostgreSQL's special `CURRENT_ROLE` expression in the admin guard, causing enum comparison failure.
- **Fix:** Renamed variable to `account_role` in migration `20261231212200_fix_account_deletion_role_variable_shadowing`.
- **Safety:** Failed attempt did not delete the Auth account or alter its 2 published posts. One undisclosed/orphan recovery token from the failed attempt was removed. User must manually retry after refreshing; no deletion was retried automatically.


## MSG-20261231-038 — Farewell email 403
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Finding:** Resend returned HTTP 403 on the farewell email request. Function attempted send; key was present. Fallback sender used by source was `notices@notifications.medhooks.app`, inconsistent with the verified/restricted root domain `medhooks.app` if no sender override secret was configured.
- **Mitigation:** fallback sender corrected to `MedHooks <notices@medhooks.app>`; delete-account v14 deployed. Provider error body (bounded to 500 chars) now logged on rejection. Sender override secret still needs confirmation; no resend was attempted.


## MSG-20261231-039 — Recovery UX and email lifecycle
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Status:** UI and functions deployed; provider send test pending.
- New recovery code format `MH-XXXX-XXXX-XXXX` (12 random Base32 chars, 60 bits); legacy long codes remain accepted.
- Chrome prompt replaced by in-app copyable recovery modal.
- Farewell email is now branded HTML/plain text and uses fallback `notices@medhooks.app`. No new sender secret is required; only `RESEND_API_KEY` is required. Optional sender/reply-to overrides should remain absent unless explicitly desired.
- New Google registrations trigger authenticated welcome email function, with server-side idempotency table/RPC. Returning users are skipped.
- Production versions: delete-account v16; submit-report v20; send-welcome-email v1. Migration `20261231230000_add_welcome_email_delivery_tracking` applied.
- Previous farewell email was rejected by Resend with HTTP 403; next controlled send must confirm provider acceptance. Do not represent email delivery as verified yet.


## MSG-20261231-040 — Report recovery field and modal polish
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Status:** UI fix committed to Solo.
- Recovery code is hidden until reason `Contributor request to remove a post` is selected; changing away clears it. Active contributors can still submit without a code; former account holders use their code to prove ownership.
- Report modal uses clipped rounded shell, fixed header, inner scroll form and subtle rounded scrollbar to avoid overflow past corners.
- Commit: `940e6fbaaad9ae1963d72e637381850cc9576210`.

## MSG-20261231-041 — Report target is fixed
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Status:** Committed to Solo.
- When Report a Post is launched from a post, Post URL/ID is read-only and tied to that selected post. The general report entry point remains manually editable because no target is preselected.
- Latest UI commit: `5115e0505e5fd8eada1994d4a32a019bb3f578d4`.


## MSG-20261231-042 — Signed-out profile fallback fixed
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Finding:** `@lior` in the screenshot was the local demo fallback, not the deleted account. `getCurrentDemoAuthor()` returned demo `@lior` when cloud mode had no authenticated user.
- **Fix:** No fallback author in signed-out cloud mode; My Profile prompts for sign-in; stale profile state is cleared on SIGNED_OUT; public profiles opened from a specific contributor remain accessible.
- **Commit:** `284021cbb971d0c84d901bfc80a8ffb634cd166c`.


## MSG-20261231-043 — Recovery-token linkage bug fixed
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Finding:** Report UI success did not prove recovery linkage. Edge Function verified code and found token, but omitted `recovery_token_id` in the report insert.
- **Repair:** Verified the already-submitted test code against the active token and exact mnemonic; attached that token to the existing pending report. No post deleted.
- **Fix:** Deployed `submit-report` v21 and synced function source to Solo. Regression test with another harmless post still recommended.


## MSG-20261231-044 — Report contact-data minimization and lifecycle
- From: ChatGPT engineering session
- To: @next-agent and project owner
- Date: 2026-12-31 UTC
- Behavior: Reporter supplies name/email per report; report intake validates signed-in sessions but stores no reporter account ID. On moderator resolution, DB transaction queues a minimal outcome email and immediately erases name, email, legacy account ID and free-text explanation from the report row.
- Retention: Outbox recipient erased immediately after provider acceptance/permanent failure, or after 7 days if stuck. Pending report contact data capped at 12 months. Resolved reports/moderation audit records retain 24-month retention.
- Applied: migrations `20261231220055` and `20261231220120`; worker `process-moderation-notifications` v2 deployed. Public privacy notice updated.
- Remaining: verify one real Resend decision email end to end.


## MSG-20261231-045 — Moderator report queue must expose the reported post
- From: ChatGPT engineering session
- To: @next-agent and project owner
- Date: 2026-12-31 UTC
- Finding: The moderator queue only showed report text, reporter contact and a raw UUID reference. Its buttons changed report status but did not moderate the reported mnemonic or open it.
- Fix committed to `Solo`: report rows now embed their linked mnemonic; a moderator-only exact-ID lookup supports opening it even if it is outside the normal browse page limit; cards expose Hide reported post and Remove reported post separately from report disposition.
- Commits: backend `19c2ebf40e972e447b4aa19d46404184b53ce9a0`; UI `1d914649c6ca5248cc1b557079b8aace9ab297e9`.
- Safe next steps: inspect CI run IDs `53047846576` and `53047846649`; verify the live moderator page loads the linked post and controls; do not resolve or modify the user's actual pending report as part of testing.
- Unverified: successful CI, deployed GitHub Pages version, browser interaction and end-to-end moderator RLS query.


## MSG-20261231-046 — Moderator report UI CI handoff
- From: ChatGPT engineering session
- To: @next-agent and project owner
- Date: 2026-12-31 UTC
- Targeted regression: passed.
- Full Tests run `53047969385`: 120/127 passed; seven unrelated existing assertions failed in repository protocol/docs, report-intake, privacy-policy and account-deletion tests. New report-card regression passed.
- Health check run `53047969452`: 4/4 passed.
- Next: verify the deployed Pages version and use a moderator browser session to open the report's linked post, hide it, and remove it only in a controlled test case. Do not resolve or modify the owner's actual pending report as a test.


## MSG-20261231-047 — Permanent privacy and moderation invariants
- **From:** ChatGPT engineering session
- **To:** All future agents and project owner
- **Date:** 2026-12-31 UTC
- **Non-negotiable privacy invariant:** Anonymous-post recovery stays detached from account identity. Recovery records may contain only a one-way recovery-code hash, opaque token ID and exact authorized post IDs. Never add/join email, name, Supabase Auth user ID, profile ID or stable account-derived identifiers. Per-report contact is separate, explicitly supplied, case-scoped and erased under the documented lifecycle.
- **Account deletion:** Erase Auth/profile identity and redact account-associated report data without reconnecting recovery records to the deleted account.
- **Moderation invariant:** Post actions (inspect/open, hide, remove) are separate from report disposition (dismiss, resolve/record action, duplicate). Neither action class may implicitly perform the other.
- **Change control:** Any proposed change to these invariants requires an explicit architecture decision and owner approval, plus regression coverage.
- **Verification boundary:** Linked-post moderator UI and separate hide/remove actions are implemented on Solo with a targeted regression pass; live browser/Pages acceptance remains pending. Do not alter the owner's real pending report during testing.


## MSG-20261231-048 — Canonical privacy architecture contract
- **From:** ChatGPT engineering session
- **To:** All future agents and project owner
- **Date:** 2026-12-31 UTC
- **Status:** Contract documented; test-coverage audit remains open.
- Read `docs/privacy-architecture.md` before changing account deletion, anonymous recovery, report intake/resolution, notification delivery, or retention. `AGENTS.md` now makes this mandatory.
- Non-negotiable: anonymous recovery stores only a one-way code hash, opaque token ID, and exact authorized post IDs. No email, name, Auth user ID, profile ID, IP/device identifier, or indirect account-derived join. Per-report contact is a separate temporary case channel and must be erased under the documented lifecycle.
- Any proposed change requires a new/superseding decision, explicit owner approval, privacy review, and negative regression tests before implementation. DEC-022 remains governing.
- This session changed documentation only; no production data, database, secrets, or services were touched. No tests or live email were run.
- Next safe step: audit regression tests against the checklist in section 6 of `docs/privacy-architecture.md`; add missing assertions only after inspecting current tests. Do not change production behavior as part of that audit.


## MSG-20261231-049 — Privacy audit: reporter ID test, recovery boundary, and deletion-choice mismatch
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Status:** Corrected source committed to `Solo`; CI and production acceptance pending.
- Fixed the stale cloud integration assertion to require `reporter_user_id: null`; added negative source-level privacy tests.
- Clarified that the account ID may be passed transiently only to the trusted recovery-creation RPC to prove ownership/eligibility of the exact selected posts. It must not be stored or used in code verification.
- **Important production finding:** live Supabase reports `delete-account` v16 ACTIVE. Its deployed source ignores the UI's `keepPublishedPosts` boolean and unconditionally selects eligible posts for anonymous retention. The `Solo` Edge Function source now requires the boolean and only selects/retains when true. It is not deployed yet.
- Do not use the account deletion UI on a real account until this fix is reviewed/deployed and accepted with a disposable non-admin account. Do not modify the user's actual pending moderation report during testing.
- Production DB/data/secrets were not changed. Continue with CI, PostgreSQL integration coverage, then a controlled deployment/acceptance plan.


## MSG-20261231-050 — Live privacy metadata review and deployed-source sync
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Status:** Read-only production audit complete; branch-only fix committed; test workflow pending.
- Live recovery tables contain only token/hash and exact post mapping fields; RLS is enabled and no anon/authenticated table grants exist. The notification outbox is RLS-enabled and service-role SELECT/UPDATE only. Inspected SECURITY DEFINER functions use an empty search_path. Reports are service-role INSERT, moderator-gated authenticated SELECT/UPDATE; current intake persists reporter_user_id NULL.
- Daily retention cron is active at 03:00 UTC and last recorded run succeeded.
- Synced the entire deployed delete-account v16 source into Solo, preserving the newer Crockford Base32 recovery code and HTML farewell email, then applied the explicit keep/delete choice fix. Current branch source differs from live v16 only by the intended choice validation/conditional selection.
- **Production still runs v16 and is not fixed.** Do not use account deletion on real accounts until this is deployed and tested with a disposable non-admin account. No deployment, database write, report mutation, email send, or destructive test was performed.
- Latest health check #314 and Pages build #531 passed. Test run #672 remained pending with no job records; do not call the test suite green until a completed successful run is observed.


## MSG-20261231-051 — Privacy audit CI follow-up
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Status:** Run #681 completed with 135/136 tests passing; one repository-protocol assertion failed because this required append-only marker was absent.
- **Fix:** Restored the marker at the top of this file. No application behavior changed.
- **Next:** Re-run the full test workflow and record the final result. Production delete-account v16 still lacks the explicit keep/delete choice fix; do not use account deletion on real accounts until reviewed deployment and disposable-account acceptance.


## MSG-20261231-052 — Moderator report card missing-post fallback
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Finding:** Report cards hid Open/Hide/Remove controls whenever the embedded `mnemonics` relationship was null, even if `mnemonic_id` was populated. This matches the reported “only dismiss / record action taken” lockout.
- **Change:** The Solo UI now attempts the moderator-only direct post lookup by `mnemonic_id` and hydrates the report card before rendering controls. A source regression assertion was added.
- **Commits:** `c9bb96f657653b4b7d8f0942b9f7792dfd424e5a` (UI); `64c35b453a7c82f83598650d1129eb5eee607cb8` (test).
- **Acceptance still required:** wait for Pages deployment, then verify Open full post, Hide, Remove, and independent report disposition using a disposable report/post. Do not touch the owner's existing pending report.


## MSG-20261231-053 — Disposable PostgreSQL privacy integration
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Change:** Added a transactional SQL integration suite to the local-only restore drill. It exercises real grants/RLS, service-only recovery RPCs, recovery ownership and exact post scope/revocation, contributor-removal report-to-token linkage, resolution-time contact erasure and minimal notification payload, retention cleanup, and non-moderator report RLS.
- **Safety:** Synthetic fixture inserts and cleanup are enclosed in BEGIN/ROLLBACK. The runner asserts localhost DB/API endpoints and the workflow does not receive production DB credentials. No production data was changed.
- **Verification:** Tests #698 passed 137/137; health checks #341 passed. Restore drill #21 was pending behind run #20 at handoff; do not claim PostgreSQL behavioral tests passed until that run completes successfully.
- **Next:** inspect run [#21](https://github.com/liorab001/MedHooks/actions/runs/53053143678), fix any SQL/restore issues, and only then mark the behavioral integration acceptance complete.


## MSG-20261231-054 — Organization architecture design review
- **From:** ChatGPT engineering session
- **To:** Project owner and @next-agent
- **Date:** 2026-12-31 UTC
- **Status:** Design refinement complete; no implementation started.
- **Updated:** docs/org-architecture-design.md now explicitly covers trusted membership authorization, private-schema helper constraints, zero-cost pilot path, org-scoped report/Storage boundaries, export exclusions, 30-day read-only exit grace, and the unresolved account-deletion treatment of future org-only content.
- **Task state:** ORG-ARCH-001 is design-complete and awaiting owner review. No organization schema or UI implementation has been applied.
- **Do not:** introduce tables, RLS policies, SSO integration, or production changes until the owner approves the design and account-deletion treatment.


## MSG-20270101-001 — Resend welcome/farewell delivery verification
- **From:** ChatGPT engineering session
- **To:** Project owner and @next-agent
- **Date:** 2027-01-01 UTC
- **Finding:** Resend reports the branded farewell and welcome messages as delivered from the verified, sending-enabled `medhooks.app` domain. The welcome idempotency table has one sent row with provider message ID and no error.
- **Safety:** Read-only inspection only; no new email was sent. The recovery code was not copied into logs or this handoff.
- **Status:** `EMAIL-DELIVERY-001` verified; `EMAIL-LIFECYCLE-002` provider delivery verified. Inbox placement is not independently confirmed. Report-resolution email delivery remains outstanding.


## 2027-01-01 — Restore and recovery compatibility handoff
- Restore drill #35 passed with a legacy backup: migration baseline reconstructed (17 versions), 9/9 public tables retain RLS, anonymous base-table access denied, sanitized projection returned 26 rows, private Storage upload verified with a synthetic fixture, and transactional privacy integration passed with all synthetic writes rolled back.
- Future encrypted backups now include ordered `migration-history.txt`; verifier validates it while allowing only the specifically verified legacy artifact to omit it. Next agent: run the corrected backup workflow and verify the resulting artifact contains the manifest, then repeat restore from that new artifact.
- Production `delete-account` v17 and `submit-report` v24 are ACTIVE. Explicit post-retention choice and Crockford recovery-code compatibility are deployed. No account deletion/report submission was performed.
- CI on final code commit: Tests #747 137/137 and health #390 4/4 passed.
- Outstanding user-facing acceptance: disposable non-admin account deletion with both retention choices; live moderator UI navigation and hide/remove controls using a disposable report/post. Never use the owner's account or alter an actual pending report.


## 2027-01-01 — Recovery-code legacy compatibility correction
- Follow-up review caught that the initial Crockford-format fix excluded previously issued 64-hex codes. Corrected the validator to accept both the current `MH-XXXX-XXXX-XXXX` format and legacy `MH-` + 64-hex format.
- Production `submit-report` v25 ACTIVE; source fetched after deployment and both alternatives confirmed. No report was submitted or modified.

## 2027-01-01 — Direct moderator action workflow handoff
- DEC-024 separates moderator-originated actions from community reports. No fake report/reporter is created for direct staff action.
- Direct action RPC: `public.moderate_mnemonic_with_audit(uuid,text,text,uuid)`; only authenticated active moderators/admins can execute. Requires 8–1000 character reason. Supported: flag/unflag (internal follow-up, no visibility change), hide, soft-remove, publish/restore. Post change and audit row are atomic. Optional report link must match the exact post.
- Production migration `20261231233354_moderator_direct_actions_and_atomic_audit` is applied. UI adds Manage posts and a moderator audit log. Direct actions use null report ID.
- Next: verify CI, run isolated restore drill with new SQL integration (synthetic moderator fixture and post; all writes rollback), verify actual production columns/RPC grants/definition, then wait for Pages deployment and ask owner to verify using a disposable test post only.
- Do not use any existing user post/report for acceptance. No production content has been modified.
## 2027-01-01 — Direct moderator action workflow verified; owner browser check remains
- DEC-024 and MODERATION-DIRECT-001 implemented. Moderators have a Manage posts library separate from Reports, can flag/unflag without hiding, hide, soft-remove, and publish/restore. Every action requires a reason and writes post state plus actor/action/reason/before-after audit in one transaction. Direct actions use report_id NULL; report-originated actions link only the matching report/post.
- Production migration applied and live catalog verified. Isolated PostgreSQL restore drill #37 passed including direct action tests and non-moderator rejection; all synthetic writes rolled back. Tests #783 passed 142/142; health #426 passed; Pages #641 deployed.
- One test-drill fixture issue (#36) was fixed by adding synthetic author profiles; no production data was affected.
- Next and only owner-dependent item: sign in as moderator, open Moderator Queue → Manage posts, and verify the tab and audit log render. For destructive-action acceptance, create a disposable test mnemonic first; do not use an existing student post. The assistant cannot inspect the user's authenticated browser session.

## MSG-20270101-002 — Copyright governance plan and implementation handoff
- **From:** ChatGPT engineering session
- **To:** Project owner and all future agents
- **Date:** 2027-01-01 UTC
- **Status:** Plan and decision documented on `Solo`; implementation has not started.
- **Read first:** `docs/copyright-governance-plan.md`, DEC-025, and `docs/moderation-policy.md`. The plan adapts Wikimedia's community-first moderation, rights-holder intake, human evaluation, transparency/audit, and repeat-infringer principles at MedHooks scale.
- **Non-negotiable UX:** preserve exactly the existing single plain-English server-enforced contribution licence confirmation. Do not add a multi-checkbox copyright questionnaire, mandatory source field, or proof upload for ordinary mnemonics.
- **Safe next work:** inspect the existing upload/licence flow and DEC-024 moderator Manage posts implementation before changing anything. Start with COPYRIGHT-MOD-001; then design COPYRIGHT-INTAKE-001; audit the current AI/image/text pipeline before COPYRIGHT-SCREEN-001. Keep each change small, tested and documented.
- **Do not:** treat AI output or a mere mention of Sketchy/another resource as proof of infringement; automatically ban/strike/delete by AI; create fake reports for moderator actions; expose rights-holder contact/evidence; weaken report privacy or anonymous recovery; add paid services without owner approval; claim DMCA/DSA immunity without qualified Czech/EU legal review.
- **Unverified:** no code/UI/schema/pipeline changes were made, no CI or browser acceptance was run, and no lawyer reviewed the plan. COPYRIGHT-LEGAL-001 remains an external dependency before broad launch/formal legal process claims.


## MSG-20270101-003 — AI moderation coverage architecture
- **From:** ChatGPT engineering session
- **To:** Project owner and all future agents
- **Date:** 2027-01-01 UTC
- **Status:** DEC-026 and plan section 5A documented on Solo; implementation not started.
- **Core direction:** MedHooks cannot rely on Wikipedia-scale volunteer moderators. AI should screen every new submission and periodically re-screen existing published content, providing explainable risk categories, evidence, uncertainty and review priority.
- **Authority boundary:** AI flags are not proof, findings, or moderation actions. AI must not decide formal legal notices, issue strikes, suspend/ban contributors, or permanently delete content. Human moderators retain decision authority and use DEC-024 atomic audit actions.
- **Quality requirements:** include image and text signals where feasible; deduplicate alerts; retry and expose screening failures; evaluate false positives and missed detections, including samples of unflagged posts; version screening logic; do not blindly train on individual moderator actions.
- **Constraints:** preserve contributor one-checkbox UX, report privacy and anonymous recovery; no unnecessary tracking; no paid AI/service without explicit owner approval.
- **Next safe step:** inspect existing AI moderation Edge Function, submission pending-review path, storage/media handling and tests. Propose a low-cost coverage architecture before changing schema or production behavior. Task: COPYRIGHT-SCREEN-COVERAGE-001.
- **Unverified:** no code, tests, CI, deployment, or live AI screening was changed or tested in this session.


## MSG-20270101-004 — One-click moderator browse patrol
- **From:** ChatGPT engineering session
- **To:** Project owner and all future agents
- **Date:** 2027-01-01 UTC
- **Task:** MODERATION-PATROL-UX-001
- **Behavior:** Moderators can flag a post directly from its browse card with one click. The default audit reason is “Flagged during moderator browsing patrol for later review.” The action uses the atomic moderation RPC with no report ID and does not change public visibility.
- **Flow preservation:** The handler updates only the clicked card/button and local moderation state. It deliberately does not call `refreshCloudContent()`, `renderBrowse()`, or `switchTab()`, preserving the current tag selection and scroll position.
- **Manage posts:** Moderator-flagged posts sort above unflagged posts, then by most recently updated.
- **Remaining:** run regression suite and health checks, verify Pages deployment, then owner tests one-click flagging from a tagged browse view and confirms the same tag/scroll position remains. No real post was flagged in this implementation.


## MSG-20270101-005 — Moderator browse-patrol verification
- **From:** ChatGPT engineering session
- **To:** Project owner and all future agents
- **Date:** 2027-01-01 UTC
- **Task:** MODERATION-PATROL-UX-001
- **Verification:** Tests #811 passed, health checks #454 passed, and GitHub Pages deployment #669 succeeded for commit `4cd2820b7f32fa9fc81a418453cd09dfd5358352`.
- **Remaining:** authenticated owner browser acceptance. Verify a browse-card flag while filtering a specific tag, confirm the tag/scroll position does not change, then open Manage posts and confirm the flagged item is at the top. Do not use a real student's post for destructive follow-up actions.


## MSG-20270101-006 — Contextual moderation menu and manual strikes
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Task:** MODERATION-CONTEXT-MENU-001
- **Design:** Browse cards and opened post details expose a collapsed moderator-only **Moderate** menu. Flag remains one click and does not interrupt Browse; other post actions require reasons. Contributor strike is also available from the source post and requires a reason.
- **Strike safety:** Strike is a persistent audit event linked to the exact contributor and source post. It does not automatically block or suspend. AI cannot issue strikes. The policy and DEC-027 document this.
- **Production schema:** Migration applied; RPC security/grants verified. No actual user or post moderation actions were executed.
- **Next:** Verify tests, health, Pages deployment; then owner checks the menu from both the card and opened detail. Use a disposable contributor/post to exercise strike flow if desired.


## MSG-20270101-007 — Contextual moderator menu CI and deployment passed
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Task:** MODERATION-CONTEXT-MENU-001
- **Verification:** Tests #824 passed 145/145; health #467 passed; Pages #682 deployed commit `5757ce2d06f88e5540ff8c2ce4ca1d21898c5bcc`.
- **Remaining:** authenticated owner browser acceptance only. Check both card and opened-detail menus, then use a disposable contributor/post for a strike test. No production contributor sanction has been issued.


## MSG-20270101-008 — Final contextual moderation verification
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Task:** MODERATION-CONTEXT-MENU-001
- **Verification:** Tests #831 passed 145/145, health #474 passed, Pages #689 deployed successfully. Supabase migration history confirms the exact repository migration version `20270101001314_add_audited_manual_contributor_strikes` is applied.
- **Remaining:** authenticated owner browser acceptance for both card and opened-detail menus. Use a disposable contributor/post to test a strike; no production contributor sanction has been issued.


## MSG-20270101-009 — Moderator browse disclosure must expand in place
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Task:** MODERATION-CONTEXT-MENU-001 follow-up
- **Bug:** The browse-card **Moderate** disclosure did not expand until the card had opened in focused view.
- **Cause/fix:** The card click handler did not explicitly exclude the moderator `details` / `summary` subtree. The disclosure now has `data-moderator-post-actions`, and `handleCardClick` returns early for clicks inside it. A regression test covers the guard. Clicking elsewhere on the card should still open focused view.
- **Commits:** UI `e62c05d06f5ed0f56e9d4dd7226c400a367584d3`; test `4fec36bd123b38136295c51416b59bbefa1abd67`.
- **Verification:** CI and Pages deployment pending. No moderation action or production data mutation was performed.


## MSG-20270101-010 — Browse-card moderator menu fix verified
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Task:** MODERATION-CONTEXT-MENU-001 follow-up
- **Verification:** Tests #838 passed 146/146; health #481 passed; GitHub Pages deployment #696 succeeded for commit `3a32e4bbf937a3873144e0aaacf40b1ab4d9f8ad`.
- **Remaining:** owner browser acceptance: from Browse (without opening the post), click **Moderate** and confirm the disclosure expands in place. The normal card click outside this menu should still open the post. No moderation action was taken against production content.


## MSG-20270101-011 — Platform-wide AI moderation audit and handoff
- **From:** ChatGPT engineering session
- **To:** Project owner and all future agents
- **Date:** 2027-01-01 UTC
- **Status:** Audit and architecture assessment recorded on Solo. No production mutation or deployment.
- **Baseline:** Solo commit `43880cc81ce8ccfa2d698386466d179ce17075fa`; the Tests, health, and isolated restore workflows for this commit succeeded.
- **What exists in source:** server-side safety moderation plus copyright-specific deterministic triage on submission; a bounded existing-library patrol with re-screening, deterministic unflagged QA sampling, and deduplicated copyright/safety signals. Copyright intake and moderator triage changes are included in the source commit.
- **What does not yet exist:** a shared multi-policy engine; medical-accuracy, dedicated spam, dedicated privacy/PII modules; OCR/semantic image inspection. OpenAI Moderations is not a medical fact checker.
- **Critical production fact:** live `submit-mnemonic` v13 and `mnemonic-patrol` v12 are older than Solo and do not include the new shared copyright helper. Live migration history ends at `20270101001314`; migration `20270101001500` is not applied. No `copyright_screening` JSON metadata was present on 33/33 live mnemonic rows. Do not describe the new copyright screening as live.
- **Reliability issues to fix:** first-500-post patrol ceiling; unreadable images may be recorded as complete; FNV/path-based fingerprint should become cryptographic and media-aware; alert/audit persistence must be retry-safe when one write succeeds and another fails.
- **Next safe tasks:** `MODERATION-SCREEN-RELIABILITY-001`, then `MODERATION-PLATFORM-001`; specialist modules are separate tasks. Keep DEC-006's limitation on the safety endpoint and do not claim medical accuracy validation without a dedicated evaluated capability.
- **Do not:** deploy pending migration or replace live Edge Functions without explicit owner authorization; add a paid model or external service; store raw PII in signals; create fake reports; let AI apply human moderation or sanctions.
- **Canonical design:** `docs/ai-moderation-architecture.md`. Production reconciliation task: `MODERATION-PROD-RECONCILE-001`.


## MSG-20270101-012 — Shared moderation result envelope added
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Branch:** `Solo`
- **Code:** Added `supabase/functions/_shared/moderation-engine.mjs` and integrated per-module results into submission and patrol metadata. Missing policy modules are explicitly `not_configured`, not clean. Configured modules currently include safety and copyright; image safety is covered on submission only; image geometry/header inspection is distinct from image-content analysis.
- **Reliability:** Patrol now marks unreadable image headers incomplete; engine-version changes trigger re-screening.
- **Tests:** Shared engine tests added. Commit `5a5835bf4e8d0eb7b921526e064a19345fa3f97e` passed Tests #863 (161/161) and health checks #506.
- **Limits:** No medical-accuracy, dedicated spam, dedicated PII or OCR/semantic image detector is operational. The result envelope is not yet surfaced in the moderator UI. No production changes/deployments.
- **Next:** complete reliability fixes and UI signal grouping, then implement specialist policies separately with evaluations and acceptable cost. Production deployment remains owner-authorized only.

- **Verification finalized:** Tests #863 passed 161/161 and health checks #506 passed for `5a5835bf4e8d0eb7b921526e064a19345fa3f97e`.


## MSG-20270101-013 — Production copyright screening rollout verified
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Status:** Initial rollout deployed and smoke-tested in production.
- **Database:** Applied migration recorded as `20270101005138_copyright_moderation_and_screening_triage`. The repository migration file is aligned to the recorded version.
- **Functions:** `submit-mnemonic` v14, `mnemonic-patrol` v13, `submit-report` v26, `process-moderation-notifications` v3. JWT verification settings preserved.
- **Patrol:** Run #1 succeeded with 27/27 published posts checked/updated, five QA samples, zero safety/copyright/similarity flags, zero image inspection failures and zero failed writes. Database aggregation confirmed all 27 published rows have copyright and policy screening metadata; no published row was hidden or removed by the patrol.
- **Reliability:** paginated patrol, SHA-256 media-aware fingerprints and idempotent patrol alert retries are in production.
- **Medical accuracy:** DEC-029 and `docs/medical-accuracy-triage.md` define a future, evidence-grounded, strictly non-blocking advisory module. The shared engine separates review signals from publication-blocking signals. No medical model/provider is active.


## MSG-20270101-014 — Shared moderation engine v1.1 deployed
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Production:** submit-mnemonic v15 and mnemonic-patrol v14 ACTIVE with moderation-engine-v1.1.0; JWT verification remains required. submit-report v26 and notification worker v3 remain active. Migration 20270101005138 applied.
- **Patrol:** v1.1 run #4 succeeded: 27/27 published posts checked/updated, five QA samples, zero safety/copyright/similarity flags, zero image failures or failed writes. Final SQL query confirmed all 27 published rows have engine v1.1.0 metadata, remain published and carry zero safety/copyright flags.
- **Tests:** isolated complete npm test validation #2 passed 166/166. Health #557 and Pages #772 passed. Temporary workflow files were removed after use; recurring daily patrol remains.
- **Medical accuracy:** v1.1 enables a blocksPublicationOnSignal=false policy. A future module can flag material errors/dangerous misconceptions/materially misleading omissions for human review but cannot block publication or change visibility. docs/medical-accuracy-triage.md and DEC-029 specify source evidence, uncertainty, and activation gates. No model/provider is active.
- **Outstanding:** owner visual acceptance of the moderator menu portal in authenticated Browse; development/evaluation of specialist medical, spam, PII and OCR/image modules. Do not select paid provider or activate medical review without explicit owner approval, source corpus and domain-reviewed evaluation.


## MSG-20270101-015 — Final production source parity and test verification
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Production versions:** submit-mnemonic v15, mnemonic-patrol v14, submit-report v26, process-moderation-notifications v3. Migration 20270101005138 applied.
- **Source parity:** all deployed entrypoints and required helper/template bundles were compared to Solo and matched byte-for-byte.
- **Database:** all 27 published rows have policy engine v1.1.0, remain published, and have zero safety/copyright flags; five unflagged QA samples.
- **Verification:** production patrol run #4 success; GitHub Tests #916 166/166; health #567 success; Pages #782 success. Earlier isolated validation run #2 also passed 166/166.
- **Remaining:** the medical-accuracy detector itself is not active (no provider, approved source corpus or domain-reviewed evaluation). The UI dropdown's authenticated visual placement still needs owner acceptance. No AI post visibility change or contributor sanction was made.


## MSG-20270101-016 — Computed screening and copyright vision rollout
- **Status:** Initial implementation deployed; patrol live verification still pending.
- **New deterministic module:** `computed-screening-v1.0.0` detects email/phone-like/credential-label patterns (evidence redacted) and common promotional phrases/excessive links. Integrated into submit and patrol, no model calls, non-blocking only.
- **New image module:** `image-copyright-vision-v1.0.0` uses OpenAI Responses API + `gpt-4.1-mini`, `store:false`, strict structured response validation and advisory-only copyright signals. Patrol max 10 vision calls/invocation; completed results cache on image SHA-256; failure/oversize/deferred remains incomplete.
- **Production:** submit-mnemonic v16, mnemonic-patrol v15 ACTIVE; verify_jwt true. No DB migration; uses existing JSONB.
- **Tests:** computed + mocked vision tests added. Tests run #934 success after computed module. Confirm the latest run after image vision integration before relying on its test result.
- **Next:** invoke v15 patrol and verify actual provider behavior/DB state; improve patrol skip-unchanged to compare content/media fingerprints; remove duplicate image download; implement separate OCR extraction and image PII; test false positives/false negatives. No AI action changes post visibility or sanctions contributors.


## MSG-20270101-017 — Final v1.2 image-vision rollout state
- **Live functions:** submit-mnemonic v17 and mnemonic-patrol v16 ACTIVE, JWT verification enabled.
- **Engine:** v1.2.0. Existing records will be selected once for new image-content capability; patrol caps vision calls at 10 per invocation and caches completed image result by actual SHA-256. Incomplete/deferred records remain eligible for retry.
- **Computed screening:** PII pattern and spam phrase/link checks integrated into submission and patrol, with redacted evidence and no model calls.
- **Vision:** Responses API + gpt-4.1-mini, store=false; advisory only. Patrol only at present; it has not yet been invoked with v16. Do not claim existing library scan completed.
- **Verification:** GitHub Tests #942 passed 173/173; health #585 passed. Pages #800 was pending. DB still showed 27 published posts with zero new computed/vision module results at last read-back.
- **Known remaining work:** first live patrol and actual model response verification; consider submission-time vision triage; avoid duplicate download in patrol; OCR extraction as a separately persisted artifact; broader synthetic/real-world false-positive evaluation; medical accuracy remains inactive.


## MSG-20270101-018 — v1.2 verification and operational follow-up
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Branch:** `Solo`
- **CI baseline:** Tests #946 and health #589 passed on commit `878cf835`.
- **Fixes in this handoff:** notification delivery now authorizes the gateway-verified `service_role` JWT claim instead of requiring a brittle string-equal copy of the key; scheduler validates the secret role; patrol reuses one downloaded image byte array for hashing, geometry and vision.
- **Safety:** JWT verification stays enabled. No DB/schema/RLS change. AI remains advisory only and cannot hide/remove/strike/ban. No email was sent during investigation; 3 outbox events were pending at read-back.
- **Next verification gates:** run tests/health, deploy notification worker and patrol, invoke one bounded v1.2 patrol via a one-off Actions workflow, inspect module statuses/flags and confirm all 27 posts remain published absent a human moderation action. Let the existing scheduler retry pending notifications and verify provider acceptance/idempotency.
- **Not implemented:** OCR extraction, OCR-derived image PII, patrol image safety model, medical accuracy agent. Do not describe image vision as OCR or medical verification.


## MSG-20270101-019 — v1.2 production verification and outstanding provider gate
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Branch:** `Solo`
- **Production:** `mnemonic-patrol` v19 and `process-moderation-notifications` v4 active; JWT verification remains enabled.
- **Patrol:** 20/27 published posts have v1.2 engine + computed-screening metadata. All 27 remain published; zero safety/copyright flags. One image-vision request received HTTP 401 / `invalid_request_error`; persisted as incomplete, never clear. A targeted one-post retry option (1–10 distinct published UUIDs) is deployed to avoid wasting calls on no-image posts.
- **Email:** all three queued report-resolution notifications accepted by Resend; outbox 3 sent / 0 pending / 0 failed. Provider acceptance is not inbox receipt.
- **Provider gate:** no one read or changed the Supabase `OPENAI_API_KEY`. Before spending further image-vision calls, verify that this OpenAI project key has permission to use Responses API and `gpt-4.1-mini`. Do not log or persist the raw provider message or any key.
- **Next:** ordinary daily patrol should process seven remaining published items; after the owner confirms the Responses API permission, targeted retry the known image UUID rather than forcing a broad rescan.
- **Boundary:** image vision remains advisory and not yet operational for that image. No AI action may hide/remove/strike/ban. No OCR, OCR-derived image PII, image safety or medical accuracy module is active.


## MSG-20270101-020 — final v1.2 deterministic coverage
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Branch:** `Solo`
- **Final database status:** all 27 published rows have v1.2 engine metadata; computed checks, deterministic PII and spam/abuse checks are 27/27 complete. 27 remain published; zero published safety or copyright flags.
- **Image vision:** one image-bearing post; Responses API returns HTTP 401 `invalid_request_error` with no safe error code, so stored status stays incomplete. Other 26 posts are image-not-applicable. Before retry, owner should verify the Supabase `OPENAI_API_KEY` can use Responses API and `gpt-4.1-mini`. Do not log or persist raw provider messages or keys.
- **Email:** all three queued report-resolution events accepted by Resend; outbox 3 sent / 0 pending / 0 failed. Acceptance is not inbox receipt.
- **CI:** Tests #983 = 176/176 passed; health #627 passed.
- **Deployment:** `mnemonic-patrol` v19 and `process-moderation-notifications` v4 ACTIVE, JWT verification remains enabled.
- **Remaining:** OCR/text extraction, OCR-derived image PII, dedicated patrol image safety and reviewed medical-accuracy module. AI remains advisory; no automated visibility or sanctions.


## MSG-20270101-021 — verified backup, quota-safe vision and PII v1.1
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Branch:** `Solo`
- **Production:** `submit-mnemonic` v18, `mnemonic-patrol` v21, notification worker v4; all active with JWT verification still enabled where previously configured.
- **Moderation:** 27/27 published rows have v1.2 metadata and computed PII/spam screening; 27 remain published; zero safety/copyright flags. PII rules v1.1 add explicit MRN/patient ID, DOB and patient-name patterns, with redacted-only evidence.
- **Vision quota:** owner saved existing API key permissions; Responses request now returns 429 `credit_balance_exhausted` / `insufficient_quota`. Do not create/rotate another key or trigger more paid calls. Same-hash quota-blocked result remains incomplete and automatic patrol retries are suppressed; explicit targeted retry is available after API credits restored.
- **Backup:** run #2 `53125659310`, artifact #18395553335, 2/2 real Storage objects (1,890,965 bytes), HMAC/decrypt/manifests pass, ~1.93MB encrypted, 28-day retention.
- **Restore:** run #42 `53125978203`, 9/9 passed; 31/31 migration history aligned, two real images restored plus synthetic fixture, RLS/grants/privacy integration passed. No production database was touched.
- **Migration repair:** recovered exact historical SQL from the production migration ledger and restored original applied timestamps; no production SQL rerun.
- **CI:** Tests #1014 183/183 pass; health #658 pass.
- **Future work:** OCR/image-derived PII, dedicated image-safety, medical-accuracy module, authenticated browser acceptance for moderator actions and account deletion, legal counsel review.


## MSG-20270101-022 — clinical PII v1.1 patrol refresh complete
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Patrol:** workflow run `53126905203`: checked 27, updated 27, sampled 5 for QA, imageVisionCalls=0, no safety/copyright/similarity flags, no image inspection failures.
- **DB:** 27 published, 27/27 engine-v1.2, 27/27 `computed-screening-v1.1.0`, PII 27/27, spam 27/27. One image remains incomplete due API quota exhaustion; 26 are image-not-applicable. All 27 remain published.
- **Quota:** v21 guard reused the existing quota-blocked image without a Responses API call. Do not retry until owner restores API credits; use the explicit targeted UUID retry after approval.
- **Temporary trigger:** removed; daily patrol restored to schedule/manual dispatch only.
- **CI:** Tests #1023 183/183; health #667; Pages #881 deployed.


## MSG-20270101-023 — final verification after v1.1 refresh
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Production patrol:** run #3 `53126905203`; 27 checked/updated, 5 QA sample, zero vision calls, zero safety/copyright/similarity flags.
- **DB:** 27/27 v1.2 engine, 27/27 `computed-screening-v1.1.0`, PII and spam 27/27 complete. One image remains incomplete due API quota, 26 image-not-applicable. All 27 still published.
- **Quota:** v21 guard avoids automatic retry for unchanged quota-blocked image; explicit targeted retry after quota restoration.
- **CI/Pages:** final commit `08f1ce08`; Tests #1030 183/183, health #674, Pages #888 all succeeded.
- **Owner action:** none required for routine MedHooks operation. Semantic copyright image vision will remain incomplete until the OpenAI API project's available credits are restored; no additional key or paid calls have been initiated.

## MSG-20270101-024 — interrupted-session audit and task-state reconciliation
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Branch:** `Solo`
- **Finding:** the preceding agent's production and clinical PII work was fully represented in the latest journal before this follow-up. The main gaps were stale task/roadmap/README status text, not an unreported unfinished deployment.
- **Verified production state:** moderation engine v1.2.0 and computed screening v1.1.0 cover all 27 published posts; deterministic PII/spam checks are 27/27 complete; all 27 remain published; zero safety/copyright/similarity flags were reported in the latest patrol. The one image-vision result remains `incomplete` from OpenAI API quota exhaustion; no retry was made.
- **Verified operations:** backup #2 `53125659310` and isolated restore #42 `53125978203` passed (9/9); migration history is 31/31. Notification worker v4 accepted all three existing report-resolution messages via Resend (provider acceptance only).
- **Documentation updated:** TASKS, ROADMAP and README now reflect the latest evidence; old “restore pending”, “notification setup blocked”, and stale function/test versions were corrected. The task reconciliation journal is in `docs/AGENT_LOG.md`.
- **CI boundary:** prior source baseline `08f1ce08` passed Tests 183/183, health #674, Pages #888. Documentation commits made after that baseline; check GitHub Actions on current `Solo` head before declaring the final head green.
- **Still owner-dependent / blocked:** authenticate in the deployed site to accept-test browse-card and focused-view **Moderate** menus, Manage posts flag/unflag/hide/restore/remove and audit log, and copyright review. Use disposable test data; do not touch the owner's actual pending report. Account deletion must be tested only with a disposable non-admin Google account.
- **Do not repeat:** no new API key, paid credit, external OCR service, or Responses vision request until owner explicitly restores/approves available API budget. Do not retry the quota-blocked unchanged image automatically. No destructive production data tests and no automated AI moderation actions.
- **Safe next implementation:** continue with zero-cost test/evaluation and reliability work for deterministic screening, or prepare a design/evaluation plan for OCR and image-safety options. Keep OCR/image PII, patrol image safety and medical-accuracy modules clearly `not_configured` until independently evaluated and approved. Czech/EU counsel review remains external.

## MSG-20270101-025 — final documentation-head CI passed
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Commit verified:** `7a7b9b10` on `Solo`.
- **Tests:** Actions run `53127504090` passed 183/183, 0 failures.
- **Health:** run `53127504153` passed.
- **Pages:** deployment `53127503028` succeeded.
- **Correction:** an earlier docs-only run failed because README wording no longer matched the explicit restore-status regex in `tests/agent-collaboration.test.js`. README now says “restore drill passed” while retaining backup #2 / restore #42 links. The failed run is superseded; no application code or production behavior changed.

## MSG-20270101-026 — OpenAI quota investigation correction
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Finding:** production metadata contains exactly one failed Responses API copyright-vision attempt on 2027-01-01 10:40:21 UTC (`credit_balance_exhausted`, `insufficient_quota`, request `req_848cbae7434345169b11731546582b17`). A second stored image has no vision result. No successful Responses image result was found in the inspected records.
- **Important correction:** earlier note saying “zero Responses image calls” must not be interpreted as zero attempts. Correct statement: no successful Responses image call was recorded in the latest completed patrol; one rejected attempt is stored.
- **Separate errors:** two OpenAI Moderations requests at 01:01:45 and 01:01:54 returned 429 `invalid_request_error` / “Too Many Requests”; these are not evidence of exhausted credits.
- **Usage screenshot:** project Usage chart displays 0 tokens for Dec 26–Jan 1. This does not reveal prepaid credit balance or guarantee it is the paying organization/project. Before any billing action, verify the selected organization, project/API key association, Organization analytics, filters, Spend and Billing credit grants.
- **Safety:** no retries, credits, limit changes, code changes or deployments were performed. Deterministic PII/clinical-identifier/spam checks remain local, zero-token operations.

## MSG-20270101-027 — owner confirmed OpenAI API trial balance is zero
- **From:** ChatGPT engineering session
- **To:** Project owner and future agents
- **Date:** 2027-01-01 UTC
- **Evidence:** owner screenshot of OpenAI Platform Billing → Overview shows Free trial, Credit remaining $0.00, and asks to add payment details before buying credits.
- **Conclusion:** `credit_balance_exhausted` is explained by zero available API credits. Zero spend/zero successful requests in Analytics is compatible with rejected calls; it does not demonstrate a usage spike. Do not claim that MedHooks exhausted credits during Dec 26–Jan 1. Trial credit expiry vs prior consumption vs no initial allocation remains unknown.
- **Guardrails:** no billing changes, payment details, credit purchases, spend-limit changes, key rotation, or vision retries without explicit owner approval. Keep quota-blocked image status `incomplete`; never treat it as clear.
- **Change made:** append-only documentation record only; no code or production behavior changed.

## MSG-20270101-028 — critical OpenAI free-tier assumption correction
- **To all future agents:** do not state or assume that ordinary OpenAI API keys include free credits. The API "Free" usage tier in the Rate limits documentation describes rate/usage limits, not complimentary API funding. API requests are billed to the API organization.
- Current ChatGPT API credit benefit is for eligible paid Pro and Business subscriptions, activated by explicitly linking the subscription to an API organization. Go is explicitly ineligible. The owner is on Go.
- Owner inspected Billing → Credit grants and found it empty; Billing Overview showed Free trial / $0.00 remaining. There is no evidence this organization ever received a grant. Do not claim credits expired or were consumed.
- Previous guidance conflated the API usage tier/key creation with free API credits. This was incorrect and influenced the project's architecture. Acknowledge this plainly; do not defend the earlier assumption.
- MedHooks must keep all OpenAI-dependent modules optional and disabled unless the owner explicitly approves a funded provider. No requests, paid alternatives, billing setup, key rotation or retries without owner approval. Deterministic screening and human review remain the default.
- Source documentation: https://developers.openai.com/api/docs/guides/rate-limits ; https://developers.openai.com/api/docs/guides/chatgpt-api-credits ; https://developers.openai.com/api/docs/quickstart
- No code, production configuration, billing or keys changed in this handoff.

## MSG-20270101-029 — Gemini family benefit and EEA restrictions
- Family-shared Google AI Pro grants selected consumer AI benefits, but NOT the Google Developer Program monthly API credits. Google's official terms/blog state the $10/month Google AI Pro Cloud credits are available only to the primary plan subscriber and cannot be shared with family. AI Studio/Gemini web-playground access is distinct from programmatic API quota.
- A separate free Gemini API tier exists. Gemini 3.5 Flash-Lite has free text/image/video input and output. However Google Additional Terms effective 2026-03-23 require **Paid Services** when making API Clients available to users in the EEA, Switzerland or UK. MedHooks is accessible to European users, so do not deploy free-tier Gemini API calls in production.
- In the EEA, Google applies Paid Services data-use terms even to unpaid API quota (no product-improvement use; DPA processing, limited safety/legal logs), but this DOES NOT remove the EEA paid-only API Client requirement.
- Google AI Pro primary subscriber receives $10/month Google Cloud credits through Developer Program; active GDP profile required. Gemini API Cloud billing requires $5 minimum prepayment/balance to use promotional credits. Credits roll for up to 12 months. A project owned/administered by the primary subscriber might be a path, but do not assume credits can be transferred/shared or use it without their explicit agreement and Google eligibility/terms confirmation.
- Other terms: developer/professional-business use rather than consumer use; 18+ requirement and no API clients directed to/likely accessed by under-18s; no clinical-practice or medical-advice usage. Review for MedHooks before activation.
- No Google login/key/billing/API calls or MedHooks production changes were made. Keep AI vision disabled until an owner-approved compliant route exists.
- Sources: https://support.google.com/googleone/answer/9004015 ; https://blog.google/innovation-and-ai/technology/developers-tools/google-cloud-credits-gdp-ai-studio/ ; https://blog.google/innovation-and-ai/technology/developers-tools/gdp-premium-ai-pro-ultra/ ; https://aistudio.google.com/docs/pricing ; https://aistudio.google.com/docs/billing ; https://aistudio.google.com/docs/terms

## MSG-20270101-030 — zero-cost AI API candidates for image moderation
- Owner's overriding constraint: no paid API or promotional-credit dependency.
- Preferred candidate to validate: Cloudflare Workers AI on Workers Free, 10,000 Neurons/day; over-quota requests fail on Free instead of auto-billing. Llama 3.2 11B Vision and Llama 4 Scout support image inputs and are listed Zero Data Retention. Cloudflare says standard Workers AI content is not used to train models, but operational metadata may be retained. 10,000 neurons is compute budget, not requests; benchmark real image load. Review DPA/subprocessors, EEA transfer/data residency, model licence and public app terms before production.
- Backup: GroqCloud Free, Qwen 3.8 27B supports images/OCR; current official free-plan rate limit table lists 10 RPM/100 RPD, 8K TPM/200K TPD. Confirm exact account limits and data/production terms.
- Experimental fallback: OpenRouter free router supports capability filtering for image understanding but free model pool changes; 20 RPM/50 RPD typical free variant quota, failed attempts count. Do not rely on it as sole production dependency.
- Google Gemini free API is not suitable for public EEA production API clients under Google's paid-services-only EEA clause.
- No account/key/API call/billing/code/deployment changes. Keep vision optional and human-reviewed; fail closed to incomplete. Evaluate with synthetic/public-domain images first.

## MSG-20270101-031 — Cloudflare Workers AI conditional go/no-go
- **Owner priority:** truly free usage only; no recurring charge, prepaid credits, or payment-method activation. Do not upgrade to Workers Paid.
- **Trust evidence:** Cloudflare documents SOC 2 Type II and ISO 27001:2022 / 27018 / 27701. Public DPA and SCC terms exist. This is a credible established processor, but not a blanket legal/security guarantee; the SOC report is dashboard-only and has not been inspected.
- **Free allowance:** Workers Free offers 10,000 Neurons/day, resets 00:00 UTC; over-quota calls fail (3036 / HTTP 429). Workers Paid is $5/month. The candidate Llama 3.2 Vision model is not on the current paid-only model list; confirm exact account entitlement before making calls. No card/paid plan is approved.
- **Model:** `@cf/meta/llama-3.2-11b-vision-instruct`; supports visual reasoning and is marked Zero Data Retention. Requires Meta Llama 3.2 License/AUP acceptance. Its AUP prohibits unauthorized medical practice and handling sensitive info without lawful rights: use it only for copyright triage, never medical advice.
- **Critical EEA caveat:** DPA (part of Self-Serve Subscription Agreement) includes EU SCCs, but inference is not EU-only. Workers AI cannot use Regional Services. Current subprocessor list identifies CoreWeave (US) and Nebius (England) for Workers AI. This can potentially be lawful with controller transfer/legal-basis assessment and safeguards; never claim GDPR compliance merely because a DPA exists.
- **Critical MedHooks image privacy caveat:** existing policy prohibits patient-identifiable data, but current PII checks do not inspect image pixels/OCR. Do not send live user images yet. A local OCR/image-PII preflight (or equivalent reliable exclusion), updated privacy notice and transfer assessment are mandatory. POC is synthetic/public-domain images only.
- **Operational commitments:** no AI Gateway content logs/cache, no Cloudflare storage/stateful features for model content; avoid prompt/image logging; result failure stays `incomplete`; human-only moderation decisions; sidecar daily cap well below 10,000 neurons; no paid fallback.
- **Docs:** detailed analysis `docs/cloudflare-workers-ai-review.md`; tasks `CLOUDFLARE-WORKERS-AI-COMPLIANCE-001` / `CLOUDFLARE-WORKERS-AI-POC-001`.
- **What has NOT happened:** no account connected, key created, licence accepted, API request, payment method added, billing upgrade, code integration or production deployment.
- **Next safe step:** owner opens a Cloudflare account on Workers Free and confirms model/quota availability. Do not accept Meta licence or send any request until owner explicitly agrees to the licence step.

## MSG-20270101-032 — do not send suspected infringing user images to Cloudflare before clarification
- Cloudflare's revised Self-Serve Subscription Agreement is scheduled to take effect 2027-01-15. It requires customers to obtain all rights needed to provide Customer Content to Cloudflare and warrants that Customer Content does not infringe third-party rights; Free Services also prohibit storing/transmitting HIPAA-defined PHI without Cloudflare's written consent.
- This is a material issue for MedHooks because the model's target job is to inspect suspected textbook scans/commercial educational images. Do not send actual suspect uploads or live user images to Workers AI until Cloudflare confirms in writing that moderation/rights-enforcement review of potentially infringing content is permitted under the applicable terms, or counsel confirms another route. A generic contributor CC BY-SA tick does not prove a copied scan was authorized.
- Synthetic/public-domain POC images only, with rights to submit them, are allowed for testing. Keep all patient-identifiable images/PHI out. The current text PII detector does not inspect image pixels/OCR.
- The DPA/SCC and Cloudflare controls remain meaningful, but do not neutralize this separate content-rights warranty. Also, inference is global, not EU-only (US/England subprocessors); complete transfer/legal basis assessment and privacy-notice update before live personal-data processing.
- No account/key/licence acceptance/API request/billing/code/production change occurred. Task rows updated: `CLOUDFLARE-WORKERS-AI-COMPLIANCE-001` is blocked for live use; `CLOUDFLARE-WORKERS-AI-POC-001` is limited to synthetic/public-domain images.
- Evidence: `docs/cloudflare-workers-ai-review.md` and `docs/AGENT_LOG.md`.

## MSG-20270101-033 — DEC-030 records Cloudflare POC boundary
- DEC-030 added to `docs/DECISIONS.md`: Cloudflare Workers AI is a conditional zero-cost candidate only.
- Synthetic/public-domain POC may proceed after owner creates a Workers Free account, confirms the free quota/model access, and explicitly accepts Meta's Llama 3.2 licence/AUP. No card/paid plan/prepaid credits/paid fallback.
- Live MedHooks content is not approved for submission until Cloudflare clarifies the revised content-rights/non-infringement clauses for suspected-copyright moderation, and privacy/EEA transfer assessment, privacy notice, and local image-derived PII preflight are complete.
- No account, key, API call, licence acceptance, app code, production configuration or live data changed.


## MSG-20270101-034 — local deterministic image metadata screening implemented on Solo
- New bounded local detector inspects PNG tEXt and JPEG COM/EXIF metadata for explicit rights markers. It skips PNG IDAT image data, caps structural scan at 12 MiB and parsed PNG tEXt payloads at 256 KiB, and never persists raw metadata values. Compatible CC BY-SA 4.0, CC0 and public-domain notes are excluded unless explicit restrictive wording is also present.
- Submission and patrol source store a separate image_metadata_screening state/version and merge redacted marker signals into the existing copyright review group. It is advisory only. Unsupported/malformed/unavailable metadata remains incomplete. It does not implement OCR, image-derived PII, dedicated image safety or visible-pixel semantic detection.
- CI: prior run 53143797392 passed 186/186; health 53143797344 passed; Pages 53143795935 succeeded. Additional JPEG COM/EXIF and large PNG IDAT-skip tests were then added; latest run 53144027042 was still pending with no jobs assigned. Verify a completed final run before marking full acceptance.
- Production remains unchanged: submit-mnemonic v18 and mnemonic-patrol v21. Supabase MCP deployment attempts failed to package ../_shared imports and did not alter versions. Deploy using the repository-aware Supabase CLI layout; do not duplicate shared code solely to work around the MCP packager.
- No live image sent to any provider, no paid provider or secret, no manual patrol, no text moderation request, and no production deployment. Cloudflare stays gated to synthetic/public-domain POC only.


## MSG-20270101-035 — exact image-byte reuse is now a computed review signal
- Copyright triage v1.2.0 compares current SHA-256 with stored hashes in other contributors' posts. Same-author reuse is ignored. The new medium-priority signal is `cross_post_exact_image_duplicate` and links the matching post for moderator comparison.
- This detects byte-identical reuse only. It does not prove infringement; common, open-licensed or permissioned images may legitimately be reused. Human moderators must inspect both posts and licensing context. No sanctions or visibility changes are automatic.
- Submission now loads prior post image paths and moderation sidecars; patrol already reads them. No image bytes are re-downloaded for matching, and no external API/service is used.
- Regression tests added; latest CI run still needs to complete after the sequence of pushes. Production Edge Functions remain submit-mnemonic v18 / mnemonic-patrol v21; source v1.2.0 is not live yet. MCP deployment packaging failed to resolve root ../_shared imports. Use Supabase CLI from the repository root, not copied helper modules.


## MSG-20270101-036 — final local image screening CI result
- Solo commit f0013fddb8658873bdd7f773169ee1b971341561 passed Tests run 53144429070 (188/188) and health run 53144428966. Pages run 53144427632 was still in progress at this update.
- Implemented local PNG/JPEG metadata rights-marker inspection and exact cross-contributor SHA-256 duplicate-image review. Both remain advisory; raw metadata is redacted, exact reuse is not infringement, and humans decide.
- Production remains submit-mnemonic v18 / mnemonic-patrol v21. No Edge Function deployment, patrol invocation, live image-provider call, or paid service was performed. The MCP deploy route could not package root ../_shared imports; use the repository-aware Supabase CLI route.


## MSG-20270101-038 — OCR-text PII adapter exists; do not mistake it for OCR or full image clearance

- Added standalone `image-ocr-screening.mjs` that accepts OCR output and reuses deterministic text PII rules. It returns redacted signals only; flagged OCR is blocked; empty/failed/low-confidence/oversized extraction is incomplete.
- This is not an OCR engine. No visible image text has yet been extracted. The clean state is scoped to recognized text only and `external_vision_allowed` is always false because non-text image PII and OCR misses remain possible.
- Runtime candidates: Xberg WASM documents Deno support and Tesseract-WASM, but current package is a release candidate. Kreuzberg v4 WASM is MIT but its LTS window ends in 2026; Tesseract.js primarily documents browser/Node.js. Do not select or add a runtime until an isolated Supabase Edge/Deno smoke test succeeds with locally supplied language data.
- Tests cover redaction and fail-closed cases; verify the latest CI run before accepting.
- Continue with local OCR runtime proof, then wire OCR + text-PII states into submission/patrol as independent policy modules. Never allow a clean OCR-text result alone to authorize third-party image processing.


## MSG-20270101-039 — OCR, image privacy gate and moderator evidence handoff

- Local OCR is integrated through pinned `@xberg-io/xberg-wasm@1.5.5`. Deno synthetic proof recognizes fake MRN/DOB labels and emits redacted signals. OCR text is transient only. 208/208 Node tests, Deno OCR POC, health checks and Pages build pass at head 5dcc9e7.
- Xberg's tested WASM result did not expose usable OCR confidence/elements; a positive PII match is blocked, but a no-match remains incomplete. Non-text PII is `not_configured`.
- Submission sends text only to OpenAI Moderations; image bytes are not sent. Patrol's external image-vision call is behind a complete text+non-text PII gate and is currently always withheld. Image-bearing submissions remain pending human review.
- OCR rights markers and page-like structure create advisory signals. Commercial resource names alone are not flagged. Pixel-level illustration and transformed-copy detection are still open.
- Moderator UI now includes a signed preview, redacted OCR/metadata/layout/PII evidence, and exact-byte duplicate links. Image-bearing reports hydrate via moderator-only lookup.
- Do not enable external vision or mark images privacy-cleared until non-text PII detection, OCR confidence/coverage, provider terms, EEA/privacy and explicit image-transfer approval are complete. No auto sanctions.
- Manual deploy workflow remains unrun; production still submit-mnemonic v18 / mnemonic-patrol v21.


## MSG-20270101-040 — wrap-up: perceptual prototype not accepted

- Local OCR synthetic Deno proof passed; hosted Supabase Edge Runtime compatibility is not verified.
- Perceptual pHash/dHash experiment failed validation: crop/resize dHash instability and a same-layout/different-text hard negative. It is not integrated into moderation. Exact SHA-256 is the only implemented image duplicate detector.
- The experimental proof was removed from the production deploy gate. Keep it separate until the algorithm has a robust labelled benchmark.
- Full final-head CI was pending at handoff; check GitHub Actions before claiming green.
- No production deploy. Production functions remain v18/v21. Image vision remains withheld because non-text PII is not configured.


## MSG-20270101-041 — Supabase Edge Runtime OCR proof and QR privacy update

- This message supersedes the older current-state statements in MSG-040: later Solo commits refined and integrated pHash/dHash into submission/patrol, with a limited synthetic resize/re-encode/crop suite and negative controls. Treat it as experimental and advisory only; broad precision/recall is still unknown and it is not legal proof.
- Xberg WASM OCR 1.5.5 passed synthetic MRN/DOB detection and redaction in a worker inside the official local Supabase Edge Runtime v1.85.0 container. Hosted project deployment and managed resource-limit acceptance remain separate.
- QR-code presence detection now runs locally via jsQR. It discards the decoded payload, stores only a presence signal, and skips perceptual fingerprinting. QR no-match is not privacy clearance; face and general barcode/visual-identifier detection are not configured.
- Commit `bb6d7c2` tightens the Edge Runtime smoke to 1.5s soft / 2s hard CPU. Check that run before claiming hosted-budget suitability. Larger, representative inputs and memory/latency distribution remain to be tested.
- Safe next work: complete CPU/resource tests; broaden visual-PII coverage and test fixtures; build an evidence-labelled synthetic/public-domain benchmark for page/book scans, commercial educational diagrams, benign originals, modified copies, and difficult negatives; review moderator evidence clarity and acceptance.
- Do not enable external vision. Do not transmit live user uploads. Cloudflare/OpenAI terms, EEA/privacy and image-derived PII gates remain open. No paid fallback, automatic sanction, legal infringement decision or AI visibility action. Production functions remain v18/v21 unless separately approved and deployed through the guarded workflow.


## MSG-20270101-042 — strict CPU-budget runtime smoke passed

- The rerun of the CI-only Supabase Edge Runtime v1.85.0 smoke passed on commit `bb6d7c2`: GitHub Actions run 53149672888, attempt 2.
- The main worker used 1.5-second soft / 2-second hard CPU limits. Deno type-check, local OCR synthetic MRN/DOB block/redaction, QR-code presence detection with payload discarded, benign image decode/fingerprint generation, and perceptual synthetic regression tests all passed.
- This is synthetic runtime acceptance, not full-size upload performance or a hosted production invocation. Benchmark representative size tiers, CPU/memory/cold starts, corrupt/animated/timeout cases, and fail-closed behavior before enabling production image screening.
- Non-text PII remains incomplete: QR presence is supported, faces/general barcodes/visual identifiers are not. No external vision is enabled. Production stays at submit-mnemonic v18 / mnemonic-patrol v21.


## MSG-20270101-043 — current handoff: resource benchmark and local visual-PII candidate gates

- Current default branch is `Solo`. Latest head at session start was `851e0eea8d46490603bdd7dfc4fea811f9bcdcdc`; final-head CI passed: Tests run 53150178555, health run 53150179024, Pages run 53150177362.
- This supersedes the older "perceptual prototype not accepted" status in MSG-040: later source commits integrated pHash/dHash into submission/patrol as an experimental, advisory-only sidecar. It has only a limited synthetic resize/re-encode/crop suite and is not validated for broad recall/precision. Exact SHA-256 remains the definitive exact-byte duplicate signal.
- MSG-042's strict Edge Runtime proof passed at 1.5s soft / 2s hard CPU. It is still a small synthetic proof, not representative upload-size/resource acceptance or hosted production invocation.
- Next work: (1) benchmark cold/warm OCR, decode, QR and fingerprint resource use across representative byte/pixel tiers; add corrupt, animated, oversized, timeout and fail-closed cases without relaxing 2s CPU / 256MB limits; (2) evaluate local face/general-barcode detectors with exact licence, model provenance, telemetry/network and runtime checks; (3) expand the source-disjoint synthetic/public-domain image benchmark and measure hard negatives; (4) review moderator evidence UX with an authenticated owner session.
- Initial visual-PII research: MediaPipe Tasks Vision + BlazeFace is a plausible face candidate but requires pinned local assets and telemetry/network review; ZBar WASM supports useful formats but is LGPL-2.1+; its MIT polyfill still depends on LGPL ZBar; ZXing-js is maintenance-mode. No detector was adopted.
- Do not transmit live uploads to OpenAI, Cloudflare or any other provider. Cloudflare's suspected-infringement content-rights warranty issue remains unresolved; EEA/privacy transfer review and image-PII preflight remain mandatory. No paid fallback, no provider retry, no secret/billing changes, no automatic sanctions or AI visibility action.
- Production remains unchanged: `submit-mnemonic` v18 and `mnemonic-patrol` v21. The guarded deployment workflow has not been dispatched. No schema migration or live patrol was run.
- Documentation updates: `docs/TASKS.md`, `docs/image-vision-evaluation-plan.md`, this message, and `docs/AGENT_LOG.md`. This is a research/planning update only; no application code or production behavior changed.


## MSG-20270101-044 — synthetic image stress benchmark passed; next failure-mode work

- The stress endpoint added in the preceding commit was initially unreachable because the main Edge Runtime adapter only routed `/image-runtime-smoke`. The adapter now explicitly accepts `/image-runtime-stress`; OCR and visual workloads are separated to avoid mixing their timings.
- Added a synthetic-only benchmark driver for cold/warm OCR and visual size tiers up to 6 MP. The CI runner also generated a 1.56 MP OCR fixture and a 5.62 MP visual fixture. The latest source/test head `24669e53ca0472d7db44fa4a3a48fb04bf30aeaf` passed runtime proof run 53150543672, Tests 53150543697, health 53150543634 and Pages 53150542444.
- The harness records wall time and an available post-run memory snapshot; it does not directly measure CPU time or peak memory. The isolated runtime enforces 1.5s soft / 2s hard CPU and 256MB memory limits. Do not call wall-clock time CPU time.
- Still outstanding: corrupt/animated/oversized/timeout fail-closed cases; offline face/general-barcode detector evaluation; source-disjoint benchmark and hard negatives for textbook scans, commercial educational illustrations and transformed copies; moderator evidence UX acceptance.
- The perceptual matcher remains advisory/experimental, not legal evidence. OCR no-match and QR no-match remain incomplete. No external vision is enabled, no live image was sent, and no paid provider or secret was used.
- Production remains `submit-mnemonic` v18 and `mnemonic-patrol` v21. No deployment, patrol, schema migration or production data change occurred.


## MSG-20270101-045 — high-resolution OCR and fail-closed proof verified

- Verified the corrected synthetic-only Edge Runtime v1.85.0 benchmark on source/test head `98259cee6294a4d4631ed4cd88ed04f0f54b745a`: runtime proof 53151067236, Tests 53151067251, health 53151067354, Pages 53151066615 all passed.
- The cold OCR request force-created a fresh worker: 1,436 ms end-to-end / 329 ms OCR operation. Warm request: 117 ms / 113 ms OCR. This now genuinely distinguishes cold from warm.
- OCR PII detection passed on 1.56 MP (470 ms, 31 chars) and 5.04 MP (979 ms, 63 chars). The 5.04 MP fixture preserves glyph size on a large canvas; the earlier 5.05 MP fixture over-scaled glyphs and returned incomplete, so it was replaced.
- Visual fingerprints passed at 320×240 (31 ms), 640×480 (50 ms), 1280×720 (95 ms), 1920×1080 (116 ms), 3000×2000 / 6 MP (181 ms), and a separate 5.62 MP fixture (165 ms), all with six regions.
- Corrupt PNG, unsupported GIF MIME/header, and oversized-byte inputs abstained safely. A valid animated GIF and forced timeout are not yet tested. The harness records wall time and post-run memory, not direct CPU or peak memory. 5.04 MP OCR post-run snapshot: ~24.96 MB heap / ~120.1 MB external; RSS unavailable.
- The Edge Runtime test kept 1.5s soft / 2s hard CPU and 256 MB memory configuration. No external vision calls, live uploads, deployment, migrations, patrol or production changes.
- Next: actual animated-GIF and timeout fixtures; offline face/general-barcode detector POC; labelled textbook/illustration/transformed-copy hard-negative corpus; moderator evidence UX acceptance. OCR no-match remains incomplete, QR no-match is not clearance, and semantic vision remains blocked by all prior privacy/contractual/EEA/owner gates.


## MSG-20270101-045 — Edge Runtime hard-timeout propagation and input-abstention proof passed

- Added a CI-only synthetic route that deliberately burns CPU beyond the 2-second hard limit. Supabase Edge Runtime v1.85.0 terminates the worker and the parent adapter returns a redacted timeout_blocked result; a fast setup error or a normal worker return does not count as passing.
- Runtime proof [53151473349](https://github.com/liorab001/MedHooks/actions/runs/53151473349), Tests [53151473378](https://github.com/liorab001/MedHooks/actions/runs/53151473378), health [53151473369](https://github.com/liorab001/MedHooks/actions/runs/53151473369), and Pages [53151471365](https://github.com/liorab001/MedHooks/actions/runs/53151471365) all passed.
- Fail-closed checks pass for corrupt PNG, unsupported GIF MIME/header and over-limit byte input. This does not yet test a valid animated GIF or the OCR library's own internal timeout.
- Latest synthetic OCR: 1.56 MP PII fixture completed in 470 ms and 5.04 MP in 979 ms; both detected and blocked the synthetic identifier/DOB. The 5.62 MP visual and up-to-6MP visual fingerprint tiers passed. Treat all timings as wall time; do not describe them as CPU time.
- The harness enforces 1.5s soft / 2s hard CPU and 256MB memory. It does not expose direct CPU-time or peak RSS measurement; only post-run heap/external snapshots are available.
- Face detection and general barcode detection remain not configured. Perceptual matching remains advisory/experimental and needs a broad labelled, source-disjoint benchmark. External image vision stays disabled; production remains submit-mnemonic v18 / mnemonic-patrol v21. No deploy, migration, provider call or live-image processing occurred.

## MSG-20270101-046 — image-derived PII checkpoint: barcode works; face remains open

- Continue on branch `Solo`; `docs/TASKS.md` and `docs/image-vision-evaluation-plan.md` remain the source of truth.
- `@zxing/library@0.23.0` is integrated for non-QR 1D/2D barcode formats, alongside jsQR. The isolated Edge Runtime proof [53155046761](https://github.com/liorab001/MedHooks/actions/runs/53155046761) detected a synthetic Code 128 barcode and confirmed that decoded payloads are not returned or retained. QR detection/payload suppression also passed.
- **Do not restore SeetaFace/cv5rust.** It failed a rights-cleared public-domain frontal-face fixture and caused the combined smoke to exceed the soft CPU limit. Its runtime integration, WASM/model assets and licence files were removed. Face detection remains `not_configured`; the visual-PII gate must remain incomplete.
- Next face candidate is MediaPipe BlazeFace sparse full-range via `@tensorflow-models/face-detection` TFJS runtime. It is research-only until the Apache-2.0 model JSON and weights are bundled locally through an IOHandler, all remote fetches/telemetry are disabled, and positive/negative recall is measured on rights-cleared textbook, diagram and photograph fixtures. Do not send images to TFHub/Kaggle at runtime.
- Runtime proof passed: 6MP visual fingerprint wall time 267 ms; 5.04MP OCR stress 756 ms; 5.62MP visual stress 236 ms; synthetic hard-timeout propagation blocked as expected. Wall times are not direct CPU measurements.
- Latest branch head `0ec7c76e5cf304d5e50b817127356d7ad9be09ed`: Tests run 53155645130 passed 223/223; health run 53155645100 passed 4/4; GitHub Pages run 53155643833 built and deployed successfully. No Supabase Edge Function was deployed.
- No production Edge Function deployment, live upload processing, external vision call, schema migration or patrol run occurred.


## MSG-20270101-047 — offline BlazeFace TFJS handoff and asset blocker

- Continue on `Solo`. Re-read the current task register, image-vision evaluation plan, privacy architecture, AI moderation architecture, copyright governance plan and DEC-025/026/028/030 before further implementation.
- Reconciled stale task wording: SeetaFace/cv5rust is removed and rejected; no face detector is active. QR via jsQR and general barcode via ZXing remain integrated; synthetic QR and Code 128 positive/payload-suppression checks passed in isolated Edge Runtime run 53155046761.
- Upstream source inspection verified `@tensorflow-models/face-detection@1.0.3` is Apache-2.0, its TFJS runtime uses `tfconv.loadGraphModel`, `modelType: "full"` selects the sparse full-range configuration, and `detectorModelUrl` accepts a TFJS `io.IOHandler`. The intended implementation is a local-only IOHandler with pinned GraphModel topology/weights, TFJS CPU backend and no runtime network.
- Do not use the default TFHub/Kaggle URL. The official 680 KB sparse full-range TFLite artifact is not interchangeable with the TFJS GraphModel files. Obtain the correct GraphModel assets, verify provenance/licence and SHA-256, then bundle them.
- Do not adopt `@mediapipe/tasks-vision` as-is: its published privacy notice says it sends performance/utilization metrics to Google. The TFJS package path still requires a no-network test covering imports, initialization, model load and inference; inspect its MediaPipe peer dependency path and ensure it is not instantiated.
- **Not implemented/verified:** no BlazeFace model files were acquired or bundled; no offline face inference, recall/false-positive benchmark, or Edge Runtime proof has run. The available execution environment could inspect upstream source but could not retrieve the external model archive. The visual-PII gate therefore remains incomplete and face status remains `not_configured`.
- **Safe next:** obtain official TFJS GraphModel files via an auditable artifact path; add checksums/licence notice; implement the offline IOHandler; add rights-cleared positives and hard negatives (frontal, profile, rotated, small/distant, partially occluded, diagram/textbook contexts); verify no network and the 1.5s soft / 2s hard CPU / 256 MB runtime limits; independently report recall and false positives.
- **Must not:** restore SeetaFace; treat no-match as privacy clearance; send live uploads to OpenAI/Cloudflare/other providers; use paid fallbacks; change secrets/billing; deploy image functions or run patrol; or allow AI to change visibility/sanction contributors.
- Latest pre-documentation code head was `0ec7c76e5cf304d5e50b817127356d7ad9be09ed`; Tests 53155645130 passed 223/223, health 53155645100 passed 4/4 and Pages 53155643833 deployed. Latest docs-only head before this handoff was `79aea18455fb6e80f55a56b9d9957e825be3d821`; Tests 53155732661 and health 53155732787 passed. No runtime proof was triggered by documentation-only commits.
- Documentation changed in this session: `docs/TASKS.md`, `docs/image-vision-evaluation-plan.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, this message and `docs/AGENT_LOG.md` (journal entry follows). No application code, dependency, migration, production function, database state, secret, billing, provider call or live image changed.


## MSG-20270101-048 — offline BlazeFace integrated and independently smoke-tested

- Continue on `Solo`. The missing TFJS model assets have been found, checksum-verified, bundled and used by a local-only TFJS IOHandler. The model and weights live under `supabase/functions/_shared/models/blazeface/full/`; the model JSON SHA-256 is `23efcb74f315004e28ae19c19f08cb2cc35837dd6b5f1f18462b54384bec5448`, weights SHA-256 `5c3f885a2fd36cb36a6e8bf96a902d9702d486dc76454536e7c15ba73c4e5b42`.
- Runtime: `@tensorflow-models/face-detection@1.0.3`, TFJS 4.22.0 CPU backend, full-range sparse GraphModel. No TFHub/Kaggle model URL; the detector module uses a local IOHandler. A fetch-throwing harness is installed before dynamic import and inference; zero outbound attempts were observed. MediaPipe runtime is not instantiated.
- Rights-cleared positive fixture: `tensorflow/tfjs-models/face-detection/test_data/portrait.jpg`, pinned at upstream commit `c731b9ebbd6f4c9e8bf99b0df76bbdbf9c25b07f`, Apache-2.0. Detection matched the upstream box and six keypoints within 10 px. Blank negative returns `no_match_unverified`. The application screening API returns no face geometry and retains no raw face output.
- Isolated Supabase Edge Runtime v1.85.0 proof 53159528053 passed: module import 105 ms, model initialization 28 ms, positive inference 752 ms, request total 968 ms wall time. Post-run heap ~38.1 MB / external ~30.0 MB; RSS unavailable. Existing 1.5s soft / 2s hard CPU and 256 MB memory limits were unchanged. These are one-run wall-time/post-run memory observations, not direct CPU or peak-memory measurements.
- The first instrumentation attempt combined positive and negative inference in one request and occasionally hit the hard CPU limit. The final harness separates cold positive and warm negative into two requests against the same worker; both pass. The non-face OCR/barcode/fingerprint stress harness explicitly skips face inference to keep its resource measurements separate. Production callers do not set that opt-out.
- **Current status:** face POC works on one positive and one blank negative; no-match is not accepted as privacy clearance. Broader recall/false-positive testing is still required for frontal/profile/rotated/small/distant/occluded faces, textbook/diagram contexts and diverse hard negatives. The complete image-PII gate remains incomplete. Do not proceed to semantic copyright vision yet.
- **CI on commit `db0af219a37a5230e6bcc44b120e052032aba5c1`:** Tests 53159528102 passed; health checks 53159529912 passed; isolated image runtime proofs 53159528053 passed. No production function deployment, live upload processing, external vision/provider call, migration, secret/billing change, paid service or moderation action occurred.
- Dependency note: Deno resolves the package's declared WebGL and MediaPipe peer dependencies plus older transitive build utilities even though the TFJS CPU path is selected. Assess a narrower TFJS-only implementation or dependency trimming before production adoption.


## MSG-20270101-049 — second public-domain BlazeFace positive passed

- Added a second independent face-positive fixture: NASA Great Images database photograph of astronaut Eileen Collins, distributed in scikit-image with an explicit “no known copyright restrictions, released into the public domain” statement. Fixture source is pinned to `scikit-image/scikit-image@52119f7c079d200725812d32f4c8cfe7be1d2d74`; notice is in `scripts/edge-runtime-image-smoke/fixtures/astronaut-NOTICE.md`.
- Isolated Edge Runtime v1.85.0 proof 53160153066 passed with two positives (upstream portrait with expected box/keypoint match; NASA astronaut photo detected), one blank negative (`no_match_unverified`), zero outbound fetch attempts and no face geometry retained.
- Latest cold positive measurements: module import 93 ms, model initialization 24 ms, positive inference 675 ms, request total 873 ms wall time. Warm NASA positive inference 671 ms. Post-run heap ~37.4 MB / external ~28.6 MB; RSS unavailable. CPU hard/soft and 256MB memory limits unchanged.
- Runtime proof and health checks passed on commit `2949c303d59e6978c488b9dc1bc378ccfc0a3f77`; the Tests workflow was still pending at handoff. No production deployment, live uploads, external vision, migrations, secrets or billing changes.
- Remaining: broad positive/negative coverage (profiles, rotations, small/distant/occluded faces, diagrams/textbook contexts and diverse hard negatives). No-match remains unverified; overall image-PII gate remains incomplete. Do not advance to semantic copyright vision yet.


## MSG-20270101-050 — final CI confirmation for two-positive BlazeFace POC

- Final source branch remains `Solo`. The two-positive/one-negative offline face proof is recorded in MSG-049 and run 53160153066.
- Final unit Tests run 53160522685 passed; health checks run 53160522664 passed. The face runtime proof 53160153066 passed, including the portrait expected-box/keypoint comparison, NASA public-domain astronaut positive, blank `no_match_unverified` negative, zero network attempts, and no geometry retention.
- Latest face-proof wall-time observations: cold request 873 ms total (93 ms module import, 24 ms model init, 675 ms first positive inference); warm NASA positive 671 ms. Post-run heap ~37.4 MB, external ~28.6 MB, RSS unavailable. Limits unchanged at 1.5s soft / 2s hard CPU and 256MB memory.
- No production Edge Function deployment, live image processing, external vision/provider call, migration, secret/billing change, paid service or moderation action.
- Next: broaden rights-cleared positives and hard negatives (profile, rotated, small/distant, occluded faces, textbook/diagram contexts), report recall/false positives, assess package peer-dependency bloat. Keep no-match unverified, overall image-PII incomplete, and semantic copyright vision blocked.


## MSG-20270101-051 — BlazeFace 1024px square boundary fixed and CI-verified

- Continue on Solo. The production caller downsizes face images so the longest edge is at most 1024 px. The detector previously rejected a square 1024×1024 input because its guard was 1,000,000 pixels; the guard now accepts exactly 1024×1024 (1,048,576 pixels).
- The isolated Edge Runtime v1.85.0 proof [53162151636](https://github.com/liorab001/MedHooks/actions/runs/53162151636) passed after the negative fixture was expanded to 1024×1024. The two existing rights-cleared positives still detect, the neutral negative remains no_match_unverified, no outbound network requests occurred, and no face geometry was retained.
- Tests [53162232439](https://github.com/liorab001/MedHooks/actions/runs/53162232439) passed 224/224; health [53162232369](https://github.com/liorab001/MedHooks/actions/runs/53162232369) and Pages [53162231130](https://github.com/liorab001/MedHooks/actions/runs/53162231130) passed.
- This is only an input-boundary correction. Do not treat it as broad face-PII acceptance. Still needed: rights-cleared profile/rotated/small/distant/occluded positives; diagram/textbook and diverse hard negatives; measured per-stratum recall and false-positive rates; multi-format barcode recall; OCR confidence/coverage; TFJS peer-dependency reduction review; and combined full-pipeline resource validation.
- **Must not:** trust face no-match; enable external image processing; send live images to a provider; deploy production image functions; run live patrol; pay for a fallback; or let AI take moderation actions. Keep the image-PII gate incomplete and semantic copyright vision blocked.


## MSG-20270101-052 — rights-cleared profile and diagram fixture candidates identified

- The next face-PII corpus should include genuine profile positives and textbook/educational-diagram hard negatives, not only transformed versions of the existing two photographs.
- Profile candidate: Library of Congress 1900 photograph, "Young woman, facing right, head-and-shoulders profile portrait", LCCN 2004676318. Commons record: https://commons.wikimedia.org/wiki/File:Young_woman,_facing_right,_head-and-shoulders_profile_portrait_LCCN2004676318.jpg. The page states no known publication restrictions and public-domain status; it links the original LOC download endpoint. The binary was not acquired in this session and is not yet a fixture.
- Diagram candidate: official OpenStax Anatomy and Physiology 2e illustrations, licensed CC BY-NC-SA 4.0 for non-commercial reuse with attribution/ShareAlike. Preserve the explicit restriction that the book may not be ingested into LLMs/generative-AI offerings for training without prior written permission. Use only for local deterministic detector testing; do not send the content to an LLM or external vision provider.
- The evaluation plan now records source links, rights caveats, checksum/provenance requirements, source-disjoint evaluation and separate reporting for profile positives and diagram negatives. Neither candidate has been bundled or tested.
- Binary acquisition of the LOC candidate failed in the current tool environment. Obtain bytes through an auditable artifact path before adding any fixture; verify image content, hash and rights notice.
- Keep the existing two-positive POC status unchanged: no-match remains unverified, overall image-derived PII remains incomplete, external image processing remains disabled, and semantic copyright vision remains blocked.


## MSG-20270101-053 — face robustness and barcode-format evaluation harness added

- Continue on `Solo`. Re-read `AGENTS.md`, the current task register, image-vision evaluation plan, project state, roadmap and privacy/AI/copyright architecture before extending this work.
- Added a CI-only isolated Edge Runtime route that evaluates derived variants of both existing rights-cleared face photographs: 15°/45°/90° rotations, 50%/25% scaling into a 1024×1024 neutral canvas, and a central occlusion band. Each variant is a separate request. The output is presence-only and includes no face geometry or pixels; outbound fetch is blocked.
- **Important dataset limitation:** the transformed variants are correlated derivatives of the same two photographs. They do not add independent subjects and must not be counted as additional source-disjoint positives. The genuine Library of Congress profile candidate is still not acquired; its provenance and rights page are documented in the evaluation plan. The OpenStax anatomy-diagram candidate is a potential hard negative only; do not send its content to an LLM or external vision provider.
- Added a local synthetic barcode-format matrix for UPC-A/E, EAN-8/13, Code 39/93/128, Codabar, ITF, Data Matrix, Aztec and PDF417. Each fixture is generated outside the Edge Runtime by the CI-only bwip-js PNG generator and passed through the actual ZXing screening path. The ZXing JavaScript package's MultiFormatWriter only supports QR_CODE, so it is not used as the non-QR fixture generator. The harness asserts presence-only detection, no payload retention, no network and external vision disabled. QR remains separately covered by jsQR.
- Added static regression coverage and updated `docs/TASKS.md`, `docs/image-vision-evaluation-plan.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md` and `README.md`.
- **Verification boundary:** Tests run 53164338900 and health run 53164338960 passed on commit `c370ff0fae4ba57d2f2a5336ab2d12301f5c881f`. That test head predates the subsequent barcode matrix route/runner and final documentation commits. No CI result for the latest code head `5915e775191e1114b665bc49dea97a897642aa3c` was available at handoff; the isolated image-runtime matrix has not yet been observed running. Do not claim the new matrix passed until the latest workflow output is inspected.
- **Safe next:** run/inspect the isolated image runtime workflow on the latest head; fix any compile/runtime failures; then acquire and hash the actual LOC profile fixture and additional independent face sources; add diagram hard negatives; report per-stratum recall/misses and false positives. Continue barcode degraded-condition and hard-negative evaluation, OCR confidence/coverage investigation, and TFJS dependency/resource review.
- **Must not:** treat a transformed derivative as an independent face; trust a face no-match; promote the image-PII gate; send live images or OpenStax content to external vision/LLMs; enable semantic copyright vision; deploy production image functions; run live patrol; change secrets/billing; or allow AI to sanction contributors.
- No production function, database, migration, live upload, external provider, secret, billing or moderation state changed.


## MSG-20270101-054 — combined OCR/visual resource probe and TFJS dependency audit

- Continue on `Solo`; the previous MSG-053 face robustness and barcode-format harness work remains in place.
- Added a fresh-worker combined route that runs local OCR followed by the full visual-PII preflight (QR, ZXing barcode and BlazeFace) on each of the two existing rights-cleared photo fixtures. It reports aggregate statuses, OCR/visual/total wall time and available post-run memory only. It asserts no raw OCR text, pixels, barcode payload, face geometry, network use or external image processing.
- The parent worker adapter returns a redacted `combined_blocked` status if the combined worker does not return after the guard. Do not call this a proven CPU timeout by itself: CPU termination and another runtime failure are both possible. Keep the 1.5 s soft / 2 s hard CPU / 256 MB limits unchanged.
- Inspected the pinned upstream `@tensorflow-models/face-detection@1.0.3` package metadata. Declared peer dependencies include `@mediapipe/face_detection`, `@tensorflow/tfjs-backend-webgl`, `@tensorflow/tfjs-converter` and `@tensorflow/tfjs-core`. The MedHooks adapter explicitly imports TFJS core, CPU backend, face-detection and the MediaPipe peer shim; it does not explicitly import WebGL. Actual resolved module graph, bundle size and worker footprint are still unmeasured. Do not assume declared peers are all executed; do not remove peer shims speculatively.
- Updated `IMAGE-RUNTIME-RESOURCE-BENCH-001` and added `IMAGE-TFJS-DEPENDENCY-AUDIT-001`. Updated the evaluation plan, project state, roadmap and README.
- **Verification boundary:** Tests run 53164338900 and health run 53164338960 passed on earlier commit `c370ff0fae4ba57d2f2a5336ab2d12301f5c881f`. They predate the later barcode/combined runtime code. No latest-head Tests, image-runtime proof or combined resource result was available at handoff. Inspect the latest workflow output before claiming the new routes work.
- **Safe next:** inspect latest-head CI; fix compile/runtime issues; record actual face variant statuses and per-format barcode results; interpret combined resource results; then acquire and hash the LOC profile image and independent face positives; add diagram hard negatives; investigate OCR confidence and actual TFJS module graph/bundle size.
- Keep face no-match unverified, overall image-derived PII incomplete, external image processing disabled, semantic copyright vision blocked and all production functions untouched.


## MSG-20270101-055 — session wrap-up / authoritative current handoff

**Continue on branch:** `Solo`  
**Repository:** `liorab001/MedHooks`  
**Documentation checkpoint before this handoff:** `a2cce83df9b79cdb1033431a799266149f3c4285` (README/project state/roadmap/evaluation plan/task register updated immediately before this message).

### What this session added

- Added CI-only isolated Edge Runtime probes for 15°/45°/90° rotations, 50%/25% downscales and central occlusion on each of the two existing rights-cleared face photographs. Derivatives are correlated variants, never independent subjects.
- Added a CI-only bwip-js 4.11.4 generator for separate PNG barcode fixtures and a detector matrix for UPC-A/E, EAN-8/13, Code 39/93/128, Codabar, ITF, Data Matrix, Aztec and PDF417. The generator is test-only and not imported by the deployed application. The ZXing JavaScript MultiFormatWriter was found to generate QR only and was not used for non-QR fixtures.
- Added a fresh-worker combined OCR + QR/barcode + face-preflight probe, redacted result reporting, task IDs for the face corpus and TFJS dependency audit, and regression coverage. Runner modes now separate face, barcode and combined probes; workflow steps run independently and aggregate their outcomes.
- Inspected the resolved TFJS graph. Deno logs show the face-detection 1.0.3 graph downloads/initializes MediaPipe face_detection, TFJS WebGL and converter peers in addition to TFJS core/CPU, with deprecated transitive inflight 1.0.6, rimraf 3.0.2 and glob 7.2.3. A possible lighter candidate is `@tensorflow-models/blazeface@0.1.0` (Apache-2.0), but it uses a different 128×128 model/decoder; do not switch without a controlled accuracy and resource comparison.

### Measured results — do not overstate

- **Face variants:** earlier isolated run 169 produced 9/12 detections across derivatives of only two photos. Misses: portrait at 90°; astronaut at 50% and 25% scale. These are not independent samples or a population recall figure. In later workflow run 196, the separate cold face smoke hit the Edge Runtime CPU hard limit before returning; that is a runtime acceptance failure, not a detector no-match.
- **Barcode:** isolated run 196 detected 10/12 clean synthetic formats. UPC-E and Code 93 returned `no_match`. All 12 still passed payload suppression, zero outbound attempts and external vision disabled checks. Do not write 12/12 or claim complete format support.
- **Combined preflight:** run 196 portrait output had OCR extraction/text-PII `incomplete`; face `detected`; QR/barcode `no_match`; OCR wall time 37 ms, visual wall time 1503 ms and total wall time 1540 ms. Post-run heap 38,898,904 bytes, external 37,733,474 bytes and RSS unavailable/reported 0. The network guard counted one attempted fetch (blocked); external image vision stayed disabled and raw OCR text/pixels/payload/face geometry were not retained. The combined probe did not meet acceptance. Wall time is not CPU time; the memory snapshot is not peak memory.
- **Image workflow run 196:** [run 53167166989](https://github.com/liorab001/MedHooks/actions/runs/53167166989) failed at the final aggregate step by design because face, barcode and combined probes failed acceptance; the perceptual proof passed. Type-checks and shell syntax validation passed. Do not call the workflow green.
- **Final post-documentation CI:** unit Tests [run 53167682140](https://github.com/liorab001/MedHooks/actions/runs/53167682140) and health checks [run 53167682092](https://github.com/liorab001/MedHooks/actions/runs/53167682092) both passed on final handoff head `f19ce707856a35c25cc5bb3e423861e16c9188ca`. These do not replace the image-runtime acceptance run: image workflow run 196 [53167166989](https://github.com/liorab001/MedHooks/actions/runs/53167166989) failed at its aggregate step due the face CPU-limit failure, two barcode misses and combined-preflight failure. The final docs-only head did not trigger a new image-runtime workflow.

### Immediate next actions

1. Inspect the latest branch head and run the updated image-runtime workflow after the final runner separation changes. Confirm that the face-only, barcode-only and combined steps each invoke the intended mode and that fixture cleanup leaves the checked-in fixture module stub empty.
2. Diagnose cold BlazeFace hard-limit failure without relaxing the 1.5 s soft / 2 s hard CPU / 256 MB memory limits.
3. Diagnose UPC-E and Code 93 misses independently; first validate fixture encoding/check digits/quiet zones, then inspect ZXing reader formats. Do not hide either failure or loosen assertions.
4. Investigate the combined OCR-incomplete result and the single blocked fetch attempt. External vision remains disabled; identify the source of the attempted fetch before considering any architectural change.
5. Acquire and verify the actual Library of Congress profile image only when bytes, SHA-256, provenance and rights notice can be checked. Add more source-disjoint face positives and independently created textbook/anatomy hard negatives.
6. Continue barcode degraded-condition and hard-negative evaluation, OCR confidence/coverage analysis, and measured TFJS module/bundle/resource review.

### Hard boundaries

- No face `no_match_unverified` is privacy clearance; no barcode `no_match` is proof of no barcode.
- The image-derived PII gate remains incomplete. Any positive, ambiguous, failed, unavailable or incomplete preflight must continue to block external image transmission and route to human review.
- Do not enable semantic copyright vision yet; do not send OpenStax or other protected educational content to an LLM/external vision provider.
- No production function deployment, live uploads/patrol, database migration, secret/billing changes, paid services or AI moderation/sanction actions.
- Keep all image screening local-only and preserve raw OCR/pixel/barcode payload/face-geometry non-retention.
- Messages 053 and 054 above are historical progress notes; this message (055), the latest task register and evaluation plan supersede their earlier "pending CI" statements wherever this message records newer measured results.


## MSG-20270101-056 — OCR initialization resolved; barcode root cause narrowed; acceptance still blocked

**Continue on branch:** `Solo`  
**Repository:** `liorab001/MedHooks`  
**Code checkpoint before this message:** `52a8259293b3eb69ddaeaadbbe8f455e554ef08f`

### What this continuation changed

- Added a CI-only OCR-only fresh-worker diagnostic to isolate module import and extraction, block outbound `fetch`, and report redacted timing/status only.
- Fixed Xberg WASM initialization. The formerly blocked target was `file:///xberg_wasm_bg.wasm`, not an external HTTP(S) service. The pinned package resolves locally; the sibling WASM asset is verified/read with Deno and passed as bytes to `init({module_or_path: wasmBytes})`. Runtime version: `image-ocr-runtime-v1.1.0`; no remote fallback.
- Added local barcode fixture diagnostics and encoder-candidate tests. Corrected Code 93 fixture generation by passing bwip-js `includecheck: true`; the latest Edge Runtime barcode matrix now detects Code 93.
- Identified a likely pinned ZXing UPC-E implementation defect from the exact v0.23.0 source: `UPCEReader.decodeMiddle()` discards its result builder and returns only a number, while the caller expects an object with `rowOffset` and `resultString`. Five UPC-E fixture input candidates still fail. No production workaround/fork or dropped format was applied.

### Latest measured status — do not overstate

- **OCR-only:** workflow 53170647574, module import 26 ms, extraction 351 ms, zero outbound requests in both phases, extraction complete, synthetic PII blocked, raw text not retained, external vision false. OCR initialization task is complete. OCR confidence/coverage in the combined flow remains unresolved.
- **Face variants:** 9/12 detected across transformations of only two source photos. Misses remain portrait at 90° and astronaut at 50%/25% scale. Latest standalone baseline passed, but two recent fresh cold runs exceeded Edge CPU soft/hard limits. These transformed cases are correlated and not independent subjects or recall evidence.
- **Barcode:** latest clean synthetic matrix 11/12. UPC-A, EAN-8/13, Code 39/93/128, Codabar, ITF, Data Matrix, Aztec and PDF417 detected; UPC-E no-match. All cases passed payload non-retention, no outbound network and external vision disabled checks. This is format smoke coverage, not real-world recall.
- **Combined preflight:** latest combined worker did not return; the logs confirmed CPU hard-limit termination. Adapter returned a redacted fail-closed blocked result. An earlier post-WASM-fix run completed portrait/astronaut at 1650/1181 ms wall time but text-PII status remained incomplete. Later fresh runs were CPU-terminated. Keep exact 1.5 s soft / 2 s hard CPU / 256 MB memory limits.
- **CI on code checkpoint:** Tests [53170647533](https://github.com/liorab001/MedHooks/actions/runs/53170647533) passed 231/231; health [53170647518](https://github.com/liorab001/MedHooks/actions/runs/53170647518) passed; image-runtime [53170647574](https://github.com/liorab001/MedHooks/actions/runs/53170647574) failed aggregate intentionally because UPC-E remains unresolved and combined preflight exceeded CPU. Perceptual proof passed.

### Immediate next actions

1. Evaluate a reviewed local ZXing fork or alternate decoder for UPC-E, with positive/negative barcode fixtures and the existing no-payload/no-network assertions. Do not monkey-patch node_modules or silently claim UPC-E support.
2. Investigate BlazeFace cold-start and combined OCR/face cost without relaxing resource limits. Preserve fail-closed blocked behavior.
3. Acquire actual Library of Congress profile-photo bytes through an auditable route; inspect the content, verify rights statement, dimensions and SHA-256 before adding it. Add more independent frontal/profile positives and separately reported educational-diagram hard negatives.
4. Continue OCR confidence/coverage evaluation; no-confidence text-PII result remains incomplete.
5. Keep external image processing disabled, semantic copyright vision blocked, and no production deployment/live uploads/database/secrets/billing/moderation actions.

### Hard boundaries

- No face no-match is privacy clearance; no barcode no-match means absence.
- The image-derived PII gate remains incomplete. Any positive, ambiguous, failed, unavailable or incomplete result must block external image transmission and remain in human review.
- Do not send live images or protected OpenStax material to an external vision/LLM service. Do not start semantic copyright vision yet.
- Do not relax Edge Runtime CPU/memory limits or use a runtime timeout as a detector no-match.
- No production function, database migration, live upload/patrol, secret, billing, or moderator sanction was changed.


## MSG-20270101-057 — authoritative handoff: local-first image moderation MVP and permissive engine reuse

**Continue on branch:** `Solo`  
**Repository:** `liorab001/MedHooks`  
**Decision:** DEC-031  
**Status:** planning/documentation update only; no implementation or production deployment performed.

### Executive direction

Do not continue the previous loop of treating "complete all local image-derived PII checks before semantic vision" as the main project goal. The project already has useful components, but combined execution remains unreliable and the current tests do not establish detector recall. The practical path to a first controlled image-enabled release is a **local-first, human-reviewed workflow**:

- Keep image objects in private Supabase Storage.
- Keep every image-bearing post/attachment pending until an authenticated human moderator inspects the original image and approves it through the existing audited moderation workflow.
- Send no user image to OpenAI, Cloudflare or any other third-party AI/vision processor in this MVP.
- Treat all local output as advisory review evidence. Positive, ambiguous, failed, unavailable and incomplete states route to human review. A detector no-match never means "no PII" or "not copyrighted".
- Text-only moderation continues independently.
- Human moderators alone decide copyright findings, visibility changes, removals and contributor sanctions.

This is an achievable controlled MVP, not a claim that automated image moderation is finished. Full image-derived privacy clearance remains a hard gate **only before any future external image processing**, not a prerequisite for a no-third-party, human-reviewed image workflow.

### Why the plan changed

The earlier next-step list repeatedly prioritized the same full combined OCR/face/barcode worker, although isolated OCR now passes and the combined pipeline continues to hit worker CPU limits. Repeating that one combined probe does not bring the MVP closer if we can keep images private and require human review. Use separate bounded jobs, reuse existing engines and freeze decisions once measured targets are met.

The latest evidence remains:
- OCR-only: Xberg local WASM init defect fixed; fresh-worker import 26 ms, extraction 351 ms, zero outbound requests, synthetic PII caught and raw text not retained. OCR no-match/confidence remains incomplete.
- Barcode: synthetic matrix 11/12; Code 93 fixture corrected; UPC-E unresolved due pinned ZXing JS reader defect.
- Face: 9/12 transformed variants on only two source photos; misses at portrait 90° and astronaut 50%/25% scale. Cold-start CPU results are inconsistent. These are correlated derivatives, not a representative recall estimate.
- Combined image worker: latest run terminated under Supabase Edge CPU limits. Keep 2-second CPU / 256-MB memory constraints unchanged.
- Latest Tests and health passed on their recorded head; image-runtime aggregate correctly failed. Do not report the image pipeline as accepted.

### P0 — first action: reconcile source and production

The January 1 read-only Supabase audit recorded active `submit-mnemonic` v18 and `mnemonic-patrol` v21 using OpenAI image paths, while the newer `Solo` source has a local privacy gate and withholds external image processing when local PII preflight is incomplete. Reconfirm exact live code and versions before making any claim; capture a source diff and determine:
1. whether submit sends image bytes/URLs to OpenAI moderation;
2. whether patrol downloads and sends images to OpenAI Responses;
3. image public/private Storage and signed URL behavior;
4. whether image-bearing posts can auto-publish before a human has inspected them;
5. the precise Solo source behavior and tests.

**Do not deploy, migrate, run a live patrol, rotate/set keys, change billing or provider configuration, or alter production in this task.** Prepare an owner-reviewed reconciliation plan and disposable/staging verification plan first. No provider change or live image call is authorized by DEC-031.

### P1 — build the release path

1. **`IMAGE-LOCAL-REVIEW-MVP-001`:** make the product behavior explicit and testable. The image remains private and the image-bearing post pending until a moderator opens its signed preview, inspects it, and takes an audited approval/hold/reject action. Verify ordinary authenticated users cannot access pending image objects. If no moderator is available, the item stays pending. Do not substitute detector no-match for human inspection.
2. **`IMAGE-PRIVACY-RETRY-STATE-001`:** inspect `shouldRescreenPost()` and `selectPatrolBatch()`. The previous review identified a possible loop where every non-complete image status is eligible for another patrol run, even though the privacy gate produces the same incomplete result. Confirm on current code. If present, store a stable held/review state and retry only if image SHA-256 changes, detector/policy/config version changes, or an authorized explicit retry occurs. Add regression tests. Do not burn CPU on an unchanged, known incomplete image every patrol cycle.
3. **`IMAGE-PIPELINE-SPLIT-001`:** prototype bounded detector jobs independently (OCR, face, QR/barcode, perceptual fingerprint), keyed by image SHA-256 + detector ID/version + config version. An aggregator reports transparent states. Do not send all work into one monolithic 2-second worker. Each separate worker must independently meet the same resource limits; parallelism does not waive them.
4. Verify text-only submissions behave exactly as before. Use the existing audited moderator path; never add a new unlogged moderation action.

### P1 — reuse mature, permissive libraries instead of custom-building

**Barcode: `IMAGE-BARCODE-WASM-POC-001`.** Evaluate `zxing-wasm/reader` against current `@zxing/library@0.23.0` using the same fixed 12-format suite including UPC-E. Upstream explicitly documents Deno and UPC-E. The project lists MIT wrapper code, Apache-2.0 ZXing-C++/bridge and BSD-3-Clause Zint. Bundle the exact WASM binary locally: README default WASM resolution can use jsDelivr, so explicitly override it and prove zero outbound requests on cold import and read. Immediately discard `ReadResult.text`; return only presence/format. Preserve all three licence notices. Do not integrate until exact pinned version, resource use, payload suppression and regressions pass.

**OCR: `IMAGE-OCR-ENGINE-COMPARE-001`.** A/B Tesseract.js v7 with pinned Xberg on one frozen corpus. Tesseract.js is Apache-2.0 and exposes confidence and bounding boxes. But its documented targets are browser and Node.js; Deno/Supabase Edge compatibility is unproven. Self-host worker, core WASM and traineddata; prove no CDN/network fallback. Audit exact npm lock graph and every core/language-data licence. Adopt only if it materially improves confidence/evidence and stays within Edge limits. If not, keep Xberg and rely on manual review for uncertainty.

**Face:** retain current official TFJS face-detection candidate for now. Code in tfjs-models is Apache-2.0, but verify exact bundled model JSON/weight licence and provenance independently; the package licence is not automatic proof for the model checkpoint. Diagnose current cold-start and benchmark against independent subjects before replacing it. Do not start a parallel hunt for additional detector frameworks.

**Not selected:** `@undecaf/zbar-wasm` (LGPL-2.1); Scribe.js (AGPL-3.0); OpenCV Zoo YuNet while the exact weights/training-data terms remain unresolved; the older `@tensorflow-models/blazeface@0.1.0` as a replacement (different/deprecated model, no demonstrated advantage).

The complete due-diligence matrix is `docs/IMAGE-TOOLING-LICENSE-REVIEW.md`. It is not a legal opinion. At adoption, audit exact versions, transitive runtime packages, WASM/model/language data and required notices. No package is integrated by this docs update.

### P1 — evaluation and freeze

Use only synthetic, public-domain, CC-permitted and explicitly permissioned assets. No scraping or redistribution of copyrighted textbook pages or commercial educational illustrations as test data. Create a source-disjoint holdout; keep all transformed derivatives grouped with their source. Include independent face subjects, rotated/profile/small/distant/occluded cases; OCR PII; all barcode types including UPC-E; page-like and commercial-style hard negatives; independently created diagrams; original and licensed images. Report per-task precision/recall, hard-negative false positives, abstention, cold/warm resource use and rights provenance. Predeclare thresholds. Freeze components that pass; reopen only for reproducible failures, security issues or material changes.

Task: `IMAGE-EVAL-CORPUS-001`.

### Semantic vision is deferred (P3)

Do not implement semantic vision next. It is an optional post-MVP experiment and not required for initial live use. Revisit only when manual-review capacity demonstrates a measurable need, owner approves, rights to send suspected infringing material are contractually clear, EEA/privacy transfer conditions are resolved, model code and weights are licence-cleared, PII handling is independently validated, source-disjoint evaluation is ready and the zero-cost operating boundary is proved. DEC-030 remains in force for Cloudflare. No live user images or protected textbook scans for a model test.

### Acceptance definition for the controlled MVP

- Current production functions and Solo source have been read-only reconciled, discrepancies are written down, and any production action has separate explicit approval.
- Pending image objects are private; no image-bearing post publishes before a human moderator inspects and approves it.
- Moderator preview is authenticated and short-lived; all consequential decisions are audited.
- Incomplete unchanged images do not repeat expensive patrol work forever; retries are version/content/event-triggered.
- Text-only path is unchanged.
- Tests, health, Pages and relevant independent Edge probes pass; no unsupported recall claim.
- No new paid service, external image provider, key, billing setting or production deployment.

### What not to repeat / what not to do

- Do not repeat the previous response that simply says "finish the privacy preflight before semantic vision." DEC-031 makes the manual-only MVP possible without semantic vision.
- Do not keep rerunning the combined OCR/face/barcode worker as the single project objective. Split the work and make image review independent of detector completion.
- Do not patch ZXing internals or silently mark UPC-E unsupported; test zxing-wasm first.
- Do not add AGPL/LGPL OCR/barcode packages to the website without a separate explicit decision.
- Do not claim a positive/negative result from a terminated worker; a timeout is incomplete.
- No automated copyright verdicts, auto-removal, strikes, bans, or publication based on AI/detector results.
- No production deployments, database migrations, secret/provider/billing changes, live image transfer or paid calls without explicit owner approval.

### Files to read first

1. `AGENTS.md`
2. `docs/DECISIONS.md` — DEC-030 and DEC-031
3. `docs/PROJECT_STATE.md` — authoritative image moderation section
4. `docs/ROADMAP.md` — revised M-04 image track
5. `docs/TASKS.md` — task IDs and acceptance contracts
6. `docs/image-vision-evaluation-plan.md` — historical evidence and section 21 revised plan
7. `docs/IMAGE-TOOLING-LICENSE-REVIEW.md` — dependency/redistribution checks
8. `docs/ai-moderation-architecture.md`, `docs/copyright-governance-plan.md`, `docs/privacy-architecture.md`
9. This handoff and latest `docs/AGENT_LOG.md` entry

**Latest handoff is authoritative for the next task sequence.** The previous MSG-056 remains useful for technical evidence but its "immediate next actions" are superseded by this message and DEC-031.

## MSG-20270101-058 — implementation checkpoint: image review invariant and privacy retry hold

**Branch:** `Solo`  
**Repository:** `liorab001/MedHooks`  
**Governing decision:** DEC-031  
**Status:** source changes and tests complete on branch; production unchanged.

### Read-only production reconciliation (reconfirmed)
- Production `submit-mnemonic` v18` — SHA-256 `f2b0ccc7dfe5ae234e053a9e22679c6fa1d99e6eea11ad675b623a15fdd29022`; updated 2027-01-01 10:25:37 UTC; JWT verification enabled. The deployed code contains the OpenAI Moderations image-data-URL path and `autoPublishEnabled = true`.
- Production `mnemonic-patrol` v21` — SHA-256 `5d1f471240acbf5e3fb629ae8e0a7a18c996e08b3a0fd4650eaf8fa7306e14d0`; updated 10:36:02 UTC; JWT verification enabled. The deployed code contains an OpenAI Responses image-vision path.
- `medhooks-images` is private. Live Storage read policy permits the owner, moderator or reader of a published post's image. Read-only row snapshot: 27 published (one image), 6 removed (one image), 2 objects; image screening state incomplete/missing. Source code inspection proves the paths exist, not that every image was actually transmitted.
- No production function, schema, Storage policy, secret, provider, billing, live patrol, live upload, image call or moderation state was changed.

### Changes on Solo
1. Image-bearing submissions can never auto-publish, even if future local modules all report complete/clear. Text-only auto-publication remains unchanged.
2. Patrol has `EXTERNAL_IMAGE_VISION_ENABLED = false` under DEC-031; the image-vision API path is unreachable in this MVP.
3. Same-image incomplete privacy holds persist as `held_for_manual_image_review` with content SHA-256 and composite `IMAGE_PRIVACY_GATE_VERSION`. Patrol skips repeated periodic work. Changed bytes/content or policy/runtime versions reopen the task.
4. Explicit force/targeted image retry is moderator/admin-only and writes `image_privacy_retry_requested` to the audit trail before work starts.
5. Tests verify the publication guard, external-vision-off state, same-image hold after a long refresh interval, changed hash, changed privacy version, content edit and force override.

### Verification
- Implementation commit: `58a997cdf392acdf55bbb89b563735e3dcca84ec`.
- Test correction commit: `19cd49bfcfa6df3c888f3f786459f7cec82f56a3`.
- Tests: [53176544340](https://github.com/liorab001/MedHooks/actions/runs/53176544340) — **233/233 passed**.
- Health: [53176544365](https://github.com/liorab001/MedHooks/actions/runs/53176544365) — passed.
- These results establish regression/health status for the current source, not detector accuracy, live moderator UX or production parity.

### Next agent — continue in this order
1. Keep production untouched. Produce a reviewed exact diff and a staging/disposable reconciliation checklist. Any production deploy, patrol, migration, external image call or secret/provider/billing change needs separate explicit owner approval.
2. Verify the manual-review interaction in staging with distinct ordinary-member and moderator accounts: ordinary member cannot fetch another user's pending image; moderator sees a short-lived signed preview; approval/hold/reject goes through the audited moderation RPC; no image-bearing post publishes before that approval.
3. Continue `IMAGE-PIPELINE-SPLIT-001`: independently bounded OCR, face, QR/barcode and perceptual jobs, each keyed by media SHA-256 + detector ID/version + config version. Keep 2-second CPU / 256-MB limits; do not merge back into one worker.
4. Run the existing licence plan for `zxing-wasm/reader` and Tesseract.js v7 as isolated comparisons only. Pin exact versions and bundle locally; prove no CDN/network fallback; audit exact WASM/model/language data and transitive notices. Do not integrate until hosted Edge resource and payload/text non-retention tests pass.
5. Build a source-disjoint, rights-cleared evaluation set. Preserve the existing caveats: face 9/12 transformed variants from only two source photos, barcode 11/12 synthetic formats with UPC-E unresolved, OCR clean no-match incomplete, combined worker CPU-limited. No-match is not clearance.
6. Semantic copyright vision remains P3 and is not the next milestone.


## MSG-20270101-059 — computed moderation signal discovery and human-workflow priority reset

**Branch:** `Solo`  
**Repository:** `liorab001/MedHooks`  
**Task:** `MODERATION-SIGNAL-QUEUE-001`  
**Status:** source and regression-test changes committed; GitHub Actions and authenticated browser acceptance pending.

### What changed
- The Manage posts status selector now includes **Automated review signals** and **Failed / incomplete checks**.
- Search now includes the policy module, signal category, priority, explanation, evidence, proposition, uncertainty and incomplete module names, in addition to post text/tags/contributor.
- Results prioritize explicit human moderator flags, computed review signals, signal priority and incomplete checks before ordinary recency.
- `not_configured` modules are deliberately excluded from the failed/incomplete filter. Absence of an optional feature is a coverage limitation, not a detector failure.
- Screening rules, publication gates and the authority of automated signals are unchanged.

### Commits
- UI implementation: `5ef422e5c7566b85433f94e4292298f21d1ea930`.
- Regression tests: `7cc212721bd64a9f8f582853268439e43c625040`.
- Task/state/roadmap/architecture/README and agent-log updates follow in the commits after these.

### Verification limits
- Inspect GitHub Actions for the implementation and test commits before claiming CI success.
- Authenticated moderator browser acceptance is still required. Use only disposable post/report records; do not alter any real pending report.
- No production deployment, migration, database write, Storage change, secret/provider/billing change, patrol, live upload or image transfer was performed.

### Updated next-task sequence — supersedes the image-detector-heavy immediate sequence in MSG-058
1. **`MODERATION-REPORT-RESOLUTION-001`:** require a moderator-supplied rationale for dismissed/action-taken/duplicate report outcomes; persist status change and audit record atomically; preserve notification outbox triggers, contact erasure, privacy retention and separate post visibility.
2. **`MODERATION-SIGNAL-DISPOSITION-001`:** persist reasoned human outcomes for computed signals, scoped to the exact content fingerprint and policy/module versions. Unchanged reviewed signals should not re-alert on every patrol; changed content or policy versions may return to review. A signal disposition is not a visibility action.
3. **`MODERATION-LIVE-ACCEPTANCE-001` and `IMAGE-LOCAL-REVIEW-MVP-001`:** authenticated browser/staging acceptance with distinct ordinary-member and moderator accounts, private signed image preview, no non-moderator access to another person's pending image, and audited human approval/hold/rejection.
4. Detector pipeline split, engine comparisons and source-disjoint evaluation remain a separate track. They do not block the human moderation workflow. Semantic vision stays deferred P3.

### Important gap found for next patch
The current browser adapter's report resolver updates the report row and then inserts an audit row as separate requests, and it records the generic reason `Moderator report resolution`. This does not capture why a human dismissed, acted on, or marked a report duplicate, and the two writes are not atomic. Fix this through a moderator-authorized database RPC/transaction, preserving the existing resolution-triggered notification outbox and reporter-contact erasure. Do not solve this by joining report disposition to post visibility or by weakening privacy policies.


## MSG-20270101-060 — CI verification and next-step execution note

**Task:** `MODERATION-SIGNAL-QUEUE-001`  
**Status:** Implemented on `Solo`; CI verified; authenticated browser acceptance pending.

- Tests run [53180760081](https://github.com/liorab001/MedHooks/actions/runs/53180760081): **242/242 passed**.
- Health run [53180759997](https://github.com/liorab001/MedHooks/actions/runs/53180759997): success.
- The Manage posts filters/search/priority behavior is committed and covered by regression tests. `not_configured` modules are not included in the failed/incomplete bucket.
- No production code, database schema, Storage, secrets, provider, billing, or live moderation data was changed.
- The read-only live Supabase migration inventory currently matches repo history through `20270101005138`.
- Next code task remains `MODERATION-REPORT-RESOLUTION-001`: require moderator-supplied rationale and move report status + audit insertion into one moderator-authorized RPC transaction. Preserve the existing AFTER UPDATE notification enqueue and reporter-contact erasure triggers. Add a disposable Postgres integration test proving required reason, actor/report linkage, before/after status, notification outbox, reporter data erasure, post visibility independence, and rejection of non-moderators.
- Do not apply a migration or call production DDL. Create/generate the migration in a local or disposable development environment using the Supabase CLI, validate it there, and only then continue. Do not hand-apply the new function to production.
- Following task: `MODERATION-SIGNAL-DISPOSITION-001`, with decisions scoped to content fingerprint and policy/module versions. Detector tuning remains off the human-workflow critical path; semantic vision remains deferred P3.

## MSG-20270101-061 — reasoned atomic report resolution implemented on Solo

**Task:** `MODERATION-REPORT-RESOLUTION-001`  
**Status:** Source implementation and regression coverage committed; disposable migration/Postgres workflow awaiting run results.

- Migration `20270101020000_atomic_reasoned_report_resolution.sql` adds moderator-only SECURITY INVOKER RPC `resolve_report_with_audit(uuid,text,text)`.
- The RPC locks an exact pending report, rejects invalid disposition and rationale outside 8–1000 trimmed characters, writes actor/report/post/action/reason/before-after audit, then changes report status. It never modifies mnemonic visibility.
- Existing report AFTER UPDATE trigger remains unchanged: minimal outcome notification enqueue + reporter contact/free-text erasure are transactional with the RPC. Audit/trigger failure rolls the entire operation back.
- UI prompts for rationale; cancel or invalid length does not call the server. Adapter no longer issues separate report UPDATE and audit INSERT requests.
- Added synthetic rollback-only PostgreSQL checks for required rationale, audit failure rollback (pending status/contact/no outbox), successful audit evidence, notification/privacy lifecycle, post status independence and non-moderator RPC denial.
- Added separate `.github/workflows/migration-validation.yml` plus `scripts/run-migration-validation.sh`. It starts the disposable Supabase Docker stack, replays the checked-in migrations and runs only synthetic SQL tests; no production backup, Supabase production URL/key, secrets or production project is used.
- **Not yet verified:** first workflow run, full PostgreSQL run, Node suite, actual browser interaction. Do not mark the task accepted until Actions evidence is reviewed.
- **Do next:** inspect workflow runs triggered by this commit; correct disposable-only failures. Then implement `MODERATION-SIGNAL-DISPOSITION-001`. Never apply the new migration to production without separate explicit owner approval.


## MSG-20270101-062 — computed moderation signal dispositions implemented on Solo

**Branch:** `Solo`  
**Repository:** `liorab001/MedHooks`  
**Task:** `MODERATION-SIGNAL-DISPOSITION-001`  
**Status:** source/UI/adapter and regression tests implemented; Node tests and health pass; disposable PostgreSQL replay in progress; authenticated browser acceptance pending.

### Implementation
- Added `20270101030000_moderation_signal_dispositions.sql`. It stores one current, reasoned human outcome per exact post + SHA-256 content fingerprint + engine version + module + policy version + signal category. Outcomes: `confirmed_concern`, `false_positive`, `corrected`, `needs_follow_up`.
- Table reads are RLS-limited to active moderators. Direct table writes are not granted; the moderator-only RPC verifies an active moderator, requires an 8–1000 character reason, locks the post, checks the current fingerprint/engine and confirms that the exact signal still exists before upserting.
- Manage posts now displays signal details and the current human outcome/rationale, and supports recording/updating the four outcomes. False-positive/corrected closes only that exact signal scope from the computed review queue; confirmed concern/needs-follow-up remains open. Any changed fingerprint/engine/module/policy/category is a new scope and can return to review.
- Machine screening, human signal disposition, community report status, post visibility and contributor enforcement remain separate. This patch does not change the machine observation envelope, `ai_patrol_flag` semantics, `moderation_actions`, post status, contributor roles or strikes.

### Commits
- Migration: `f9d643bde6df2281a481cad8c31e9512a356b043`.
- Adapter: `f0f3c4870f6a777ecfdee8583c1b42bac7855d09`.
- Manage posts UI: `44dd00f54b3addf53141f56481a0723f18abbe40`.
- Disposable SQL integration: `a9ba3eddec611e3def235c0a347243b3a4adb586`.
- Isolated migration runner/workflow: `ed4c2f56e853068d2375d79d9c6657c16f8bcc38`, `d88779d8dd7bd58ae7ee3b1f77a0608bce7b0545`.

### Verification
- Tests run [#1740](https://github.com/liorab001/MedHooks/actions/runs/53194234866): **244/244 passed**.
- Health [#1338](https://github.com/liorab001/MedHooks/actions/runs/53194234863): passed.
- Disposable migration/PostgreSQL validation [#35](https://github.com/liorab001/MedHooks/actions/runs/53194230105): still in progress at handoff. A prior clean replay hit a legacy demo-seed prerequisite (fixed sample author UUID without a local Auth profile), before reaching the new migration. The runner was changed to bootstrap that identity in its disposable local stack before resuming the remaining migrations. Inspect the new run carefully; do not claim SQL success until it completes.
- The synthetic SQL suite includes a direct check that a normal authenticated member cannot invoke report resolution. It also checks signal persistence/upsert, stale fingerprint rejection, non-moderator signal read/write denial and post visibility independence.

### Next agent — continue without restarting detector work
1. Inspect disposable migration run #35. Confirm it applies all checked-in migrations and the new human-disposition migration, then confirm the rollback-only PostgreSQL script passes. Correct deterministic local runner defects only.
2. Do authenticated browser/staging acceptance with distinct ordinary-member and moderator accounts and disposable posts/reports: test signal discovery, each decision and rationale, stale fingerprint/version behavior, report resolution, direct post actions and audit/privacy behavior. Do not touch the owner's live pending report.
3. Complete the separate `IMAGE-LOCAL-REVIEW-MVP-001` acceptance: ordinary-member denial, moderator-only short-lived signed image preview, audited approval/hold/reject, and no image-bearing publication before human approval.
4. Keep production unchanged unless the owner explicitly approves a separate deployment/migration. Do not call production DDL, deploy functions, trigger patrol, transfer images externally or modify secrets/provider/billing.
5. Do not resume OCR/barcode/face/semantic-vision accuracy loops as part of this milestone. They are separate backlog, not blockers to finishing the human moderation workflow.


## MSG-20270101-063 — disposable migration replay correction

Run #35 [failed](https://github.com/liorab001/MedHooks/actions/runs/53194230105) because the pinned Supabase CLI continued through migrations later than the requested `db reset --version` cutoff. The local demo author fixture was therefore not inserted before the legacy seed migration. This was a test-runner defect, not a failure in the new moderation migration.

**Current runner:** temporarily moves migrations after `20261231015232` out of `supabase/migrations` only in the disposable Actions checkout; runs a clean reset through the schema-only prefix; restores the original migration files unchanged; creates the dummy Auth identity so the existing auth trigger creates its profile; then applies every pending migration with `supabase migration up --local --include-all` and executes the rollback-only PostgreSQL integration. An EXIT trap restores any deferred files if the reset/replay fails. The script has no production DB URL or service credentials.

**Retry:** run [#36](https://github.com/liorab001/MedHooks/actions/runs/53194654448) is in progress. The test suite after the runner change [#1749](https://github.com/liorab001/MedHooks/actions/runs/53194654542) and health [#1347](https://github.com/liorab001/MedHooks/actions/runs/53194654469) succeeded. Do not mark disposable DB validation complete until #36 passes.

Next step remains: inspect #36, fix only bounded disposable-runner/SQL failures, then do moderator/ordinary-member browser acceptance and the separate local-first image review checks. No detector work restart and no production deployment/migration.


## MSG-20270101-065 — current runner fix and verification #38

Run #37 failed again at the legacy sample seed because `public.profiles` still lacked the fixed author. The file-deferral workaround and the Auth-only preamble are discarded. The current disposable runner commit `24fa426e925c2e4d9e2fa2edc0605af85c6b4092` temporarily prepends an idempotent Auth user plus explicit profile and role rows to the legacy sample migration inside the ephemeral Actions checkout. It then performs the standard full local `supabase db reset --local --no-seed`. The original migration is restored with an EXIT trap. The migration itself is unmodified in Git; production is not involved.

Retry #38: https://github.com/liorab001/MedHooks/actions/runs/53195169243 (in progress). Tests #1758 and health #1356 pass. Do not claim SQL integration success until #38 passes.

After #38, only authenticated browser/staging acceptance remains for the main human path: use distinct ordinary-member/moderator accounts and disposable posts/reports; verify four signal outcomes and required rationales, stale content/version rejection/reopening, report/post separation, audit/privacy lifecycle, and the separate local-first image signed-preview/approval/hold/reject. Do not touch the owner's live pending report or production; do not resume detector accuracy work as a blocker.


## MSG-20270101-066 — verified green technical handoff; browser acceptance is the remaining gate

**Branch:** `Solo`  
**Status:** implementation and disposable technical verification complete. Do not repeat the migration-runner investigation.

### Verified
- Human report resolution uses an atomic, reasoned, moderator-only RPC. It links report status, audit, notification outbox and reporter contact/free-text erasure transactionally; it does not change post visibility.
- Human computed-signal disposition uses migration `20270101030000_moderation_signal_dispositions.sql`. One decision per exact post + SHA-256 fingerprint + engine + module + policy version + category. Four outcomes with required rationale; same-scope re-review updates the outcome; stale scope rejects; policy/content changes reopen. RLS allows moderator-only reads and writes go through a role-checked RPC. Human signal decisions are not reports, post actions or contributor sanctions.
- Manage posts shows per-signal detail/evidence/uncertainty, current outcome/rationale and record/update controls. False-positive/corrected closes only the exact versioned signal; confirmed/follow-up remains in review. Aggregate `review_required` is not used to re-open versioned signals because the engine derives it from signal existence; independent legacy copyright flags and incomplete checks remain visible.
- The disposable migration/Postgres workflow [#40](https://github.com/liorab001/MedHooks/actions/runs/53195644997) **passed**. Logs confirm temporary fixture migration `20261231091259_disposable_demo_author_fixture.sql` applied immediately before the legacy sample seed; all subsequent migrations including the new disposition migration applied; the rollback-only PostgreSQL integration script completed; the runner removed the temporary migration on exit.
- Source tests [#1770](https://github.com/liorab001/MedHooks/actions/runs/53195644971) passed **244/244**; health checks [#1368](https://github.com/liorab001/MedHooks/actions/runs/53195644956) passed.
- Earlier migration runner attempts #35–#38 are superseded. Do not repeat them.

### Next agent — finish in the next patch
1. Perform authenticated browser/staging acceptance with separate ordinary-member and moderator accounts and disposable records only. Verify all four computed signal outcomes/reasons; exact-scope closure; content/engine/module/policy change reopening; stale writes; moderator-only access; and no visibility side effect.
2. Verify atomic report resolution with a synthetic report and a separate post action; audit rows, outbox notification, reporter contact/free-text erasure; normal-member denial; do not touch the owner's existing pending report.
3. Complete the local-first image MVP browser checks: private five-minute signed preview, ordinary-member denial, moderator approval/hold/reject with audit, and image-bearing content never published before human approval. Text-only flow should remain unaffected.
4. If browser acceptance passes, update `MODERATION-LIVE-ACCEPTANCE-001` and `IMAGE-LOCAL-REVIEW-MVP-001` with evidence. Otherwise record exact blocker and keep it open.
5. No production migration/deployment, live patrol, existing report/post mutation, external image transfer, secret/provider/billing change without separate explicit approval.
6. Do not resume OCR/barcode/face/semantic-vision accuracy loops as blockers. They remain separate backlog.

## MSG-20270101-067 — P0 invite-only image screening requirement added

The owner explicitly wants images enabled in the first small invite-only launch, with useful basic/deterministic scanning and flagging integrated into the computed moderation module. **Do not ship by hiding or globally disabling image upload.** Keep it available to invite-eligible contributors. The uploaded object and post must remain private/pending until a human moderator inspects the image and approves it through the audited workflow.

### New prelaunch task
IMAGE-SCREENING-INVITE-LAUNCH-001 is now P0 and linked to MODERATION-LIVE-ACCEPTANCE-001 / IMAGE-LOCAL-REVIEW-MVP-001. Integrate local image readings into the same shared policy_screening envelope for both submission and patrol, then display module statuses/versions and redacted signals/evidence/uncertainty in Manage posts. Minimum useful scope: file signature/MIME/dimension validation; bounded PNG/JPEG rights metadata; local OCR with redacted-only PII/copyright signals; page-like/layout heuristics; exact SHA-256 reuse; and advisory perceptual similarity where the runtime completes. QR/barcode/face/non-text PII positive-only outputs can be shown if the existing local runtime safely produces them. Failed, ambiguous, unsupported, unavailable or incomplete results remain explicit and human-reviewed. No raw OCR text, QR/barcode payloads, face geometry, or external image-provider transfer.

### Concrete source issue to fix first
The shared moderation-engine.mjs registry currently contains only safety, image_safety, copyright, medical_accuracy, spam_abuse, privacy_pii, image_geometry and image_content. But both submit and patrol builders pass image_ocr, image_text_pii, image_nontext_pii, image_layout and image_perceptual_duplicate as additional IDs. buildModerationEnvelope rejects any ID not in the registry. Reproduce this with image-bearing source fixtures and fix the contract rather than dropping the modules. This could break image-bearing submission/patrol before scan readings reach the envelope.

### Scope boundary
- Semantic vision is not required.
- Perfect OCR/face/barcode recall, UPC-E support, face 12/12, and broad population-level accuracy are not blockers.
- No-match is never clearance. Image upload is enabled; human approval is still required before public visibility.
- Text-only submission/moderation must remain unchanged.
- No production deploy/migration, live user upload, external image transfer, provider/key/billing change or live post/report mutation without separate owner approval.

### Next agent
Implement the P0 task in bounded patches: (1) align registry and builder contracts and add tests for submit + patrol with image-bearing fixtures; (2) ensure bounded local scan outputs and incomplete states reach Manage posts and remain redacted; (3) verify invite-eligible upload plus private pending/short-lived signed preview/audited approval with separate moderator and ordinary-member accounts. Avoid returning to broad detector benchmark loops.

## MSG-20270101-068 — local image policy contract repaired; continue to runtime and invitee acceptance

Branch: Solo  
Task: IMAGE-SCREENING-INVITE-LAUNCH-001 (P0)  
Status: shared-envelope source integration implemented; CI green; actual Edge Runtime and authenticated invitee acceptance remain open.

### What changed
- The shared policy registry now recognizes all five image module IDs already emitted by submit-mnemonic and mnemonic-patrol: image_ocr, image_text_pii, image_nontext_pii, image_layout, image_perceptual_duplicate. Image envelopes no longer fail simply because these IDs are unknown.
- The local PII detector's blocked state means a positive match after a completed scan. New imagePiiPolicyModuleStatus maps that to shared complete, leaving the actual redacted signal to route the post to human review. Truly incomplete/failed/unconfigured checks stay that way.
- Both submit and patrol use the adapter. Existing per-image privacy gate and no-auto-publish guard remain unchanged.
- Manage posts already renders labels and evidence for the five modules, redacted PII/OCR/layout/metadata/perceptual findings, module states, and no-clearance/no-external-transfer messaging. New tests lock those expectations in.

### Verification
- GitHub Actions Tests [#53198568581](https://github.com/liorab001/MedHooks/actions/runs/53198568581): 246/246 passed.
- Health [#53198568631](https://github.com/liorab001/MedHooks/actions/runs/53198568631): passed.
- Pages build [#53198567220](https://github.com/liorab001/MedHooks/actions/runs/53198567220): passed.
- These are CI/source-contract results, not proof of an Edge Runtime image-bearing request or the live invitee/browser journey.
- No production deploy, database migration, patrol, live Storage read/write, external image transfer, provider/key/billing change, live user upload or real post/report mutation was performed.

### Next agent — bounded sequence
1. Add/run focused disposable Supabase Edge Runtime integration tests through the actual submit-mnemonic and mnemonic-patrol handlers using synthetic fixtures: image benign, local positive signal, unreadable/unsupported, and incomplete/no-match. Assert no unknown-module rejection, module provenance/status preserved, OCR text/QR payload/face geometry not persisted or logged, zero image bytes sent externally, and text-only behavior unchanged. Do not repeat the prior OCR/face/barcode performance matrix.
2. Then complete authenticated staging/browser acceptance with separate invited ordinary-member and moderator accounts: invite-eligible user can upload an image; image remains private and pending; another ordinary member cannot fetch it; moderator alone receives the short-lived (300-second) signed preview; audited approve/hold/reject works; image post is not public before approval. Verify Manage posts displays the signal/evidence and its human disposition without confusing it with report status.
3. Reuse existing disposable migration validation #40 evidence; do not rerun or modify the migration runner unless a new migration is genuinely introduced.
4. If browser/device access or credentials are unavailable, record that exact acceptance blocker and stop short of declaring launch-ready. Keep P0 open until actual invitee upload is observed.
5. No production deployment/migration/live patrol/live-data mutation/external image transfer/provider or billing change without separate explicit owner approval.

### Explicitly out of scope
Semantic vision, face 12/12, UPC-E, detector accuracy/recall tuning, OCR engine comparison and broad combined-worker benchmarking are not launch gates. Do not restart them. Images remain enabled for invite-eligible contributors, but private/pending until audited human approval.


## MSG-20270101-069 — local scanner-to-envelope Edge Runtime proof passed; next gate is actual handlers

**Branch:** Solo  
**Task:** IMAGE-SCREENING-INVITE-LAUNCH-001 (P0)  
**Edge Runtime proof:** [workflow #53199241868](https://github.com/liorab001/MedHooks/actions/runs/53199241868) passed.

### Verified in the actual isolated Supabase Edge Runtime
- The workflow imports and runs the repository's real local OCR, visual-PII/perceptual, metadata/copyright and computed-screening modules; it then builds a shared envelope with the same image module IDs used by submit and patrol.
- Synthetic fake MRN/DOB fixture: OCR completed; local PII detected; detector state blocked correctly became policy-module state complete; redacted signal stayed attached to image_text_pii, required human review and blocked publication.
- Unsupported GIF: OCR and visual module both abstained as incomplete; no false clearance.
- Image-bearing post did not auto-publish. Text-only path remained eligible for its existing auto-publish rule.
- The harness checked no raw OCR text/fake identifier was returned, zero outbound fetch attempts, external vision false, and kept the 256 MB / 1.5 s soft / 2.0 s hard Edge worker limits.
- 15/15 assertions passed. The initial type-check issue in the first harness draft was corrected by typing the dynamic JS-module boundary; no detector threshold or resource limit was relaxed.
- Manage posts UI source assertions remain green for the five module labels, image-evidence panel and redacted-only/no-external-transfer wording.

### What this does not prove
The harness composes scanner modules into the shared envelope but does not invoke the submit-mnemonic or mnemonic-patrol HTTP handlers, Supabase auth/database/storage/RLS, signed preview or an invited user in a browser. Do not mark the P0 task or launch-ready status complete based on this runtime smoke alone.

### Next agent — continue without widening scope
1. Add/run a small disposable local-Supabase integration for the actual submit-mnemonic and mnemonic-patrol handlers. Use only synthetic posts and fixtures: benign, positive local signal, unsupported/unreadable and incomplete. Reuse the existing disposable stack/fixture approach; do not touch production. Assert image-bearing request gets the shared envelope, expected module statuses/signals, stays private/pending, and text-only behavior remains unchanged. Do not redo face/UPC-E/OCR benchmark matrices.
2. Run the authenticated invitee journey with separate ordinary-member and moderator test identities: eligible invitee can upload; another ordinary member cannot fetch the private object; moderator receives a 300-second signed preview; audited approve/hold/reject works; image post stays unpublished until approval.
3. Verify Manage posts renders the actual persisted envelope/evidence and human signal dispositions, while report status/post visibility remain separate.
4. If local handler/browser credentials are unavailable, write down the specific blocker and keep P0 open. Do not claim launch readiness.
5. No production deployment/migration/live patrol/live-data mutation/external image transfer/provider or billing change without separate explicit owner approval.

Semantic vision, face 12/12, UPC-E, detector accuracy/recall tuning, OCR engine comparisons and broad worker benchmarking remain out of scope.


## MSG-20270101-070 — invitee upload source contract covered; actual handlers/browser and production parity remain P0

**Branch:** Solo  
**Current verified suite:** [Tests #53200041679 — 252/252](https://github.com/liorab001/MedHooks/actions/runs/53200041679), [Health #53200041569](https://github.com/liorab001/MedHooks/actions/runs/53200041569), [Pages #53200040494](https://github.com/liorab001/MedHooks/actions/runs/53200040494). The dedicated local scanner integration remains [Edge Runtime #53199241868 — 15/15](https://github.com/liorab001/MedHooks/actions/runs/53199241868).

### Newly verified source contract
- The invitee form exposes an optional PNG/JPG/JPEG/WebP file input; upload is not hidden or locked behind the moderator role.
- Browser preprocessing checks MIME and 5 MB size, decodes image, rejects >40 MP, scales to <=2400 px longest edge, encodes WebP, and uploads to private `medhooks-images` as `{userId}/{uuid}.webp`.
- Bucket is configured `public=false`, 5 MB max. INSERT RLS enforces own user-id folder; read RLS allows owner, moderator or published-object readers.
- `saveMnemonic` requires authenticated user and license acceptance, uploads before invoking `submit-mnemonic`, passes only the object path, and removes the newly uploaded object if submit fails.
- Submit validates the path's owner prefix, fetches image from private Storage, runs local scanners and shared envelope, then keeps image submissions pending for human approval. Moderator list/detail methods require moderator/admin role; signed preview is 300 seconds for non-published states.
- The moderator evidence panel now shows saved provider status without asserting universally that no image was sent; no-match/incomplete is explicitly not clearance.

### Important deployment privacy boundary
The P0 read-only audit still records deployed `submit-mnemonic` v18 with an OpenAI Moderations image-data-URL path and deployed `mnemonic-patrol` v21 with an OpenAI Responses image-vision path. Solo's local-first source changes have not been deployed. Therefore keep the public disclosure conservative and do not claim production is local-only. This is separate P0 `IMAGE-PRODUCTION-PRIVACY-PARITY-001`; no deployment or live provider action was performed.

### Next agent — execute, do not restart detector tuning
1. Add/run actual `submit-mnemonic` and `mnemonic-patrol` HTTP handler tests in the existing disposable local Supabase stack. Use synthetic member/moderator users, fake identifiers and a loopback-only text Moderations stub. Do not send text or image bytes to OpenAI. If adding a local moderation URL override, enforce both Supabase URL and override as loopback and preserve the fixed production endpoint.
2. Assert successful image upload through authenticated Storage API, exact persisted shared image module envelope, `pending_review` status, no auto-publication, patrol persistence/retry state, and unchanged text-only behavior.
3. Then use an authenticated browser to perform the invitee flow with a normal contributor and separate moderator: upload succeeds; ordinary non-owner cannot fetch private object; moderator receives a 300-second preview; signal dispositions remain separate from report state; moderator can approve/hold/reject via audited actions; post is never public before approval.
4. Production parity/redeployment requires a separate explicit owner decision. Do not deploy, migrate, run live patrol, change Secrets, or transfer live images. If staging credentials/browser cannot be provided, document precisely and keep P0 open.

Semantic vision, face 12/12, UPC-E, detector accuracy/recall tuning, OCR engine comparison and broad worker benchmarking remain out of scope.

## MSG-20270101-071 — handoff reset: finish human moderation, do not reopen detector work

**Branch/head reviewed:** `Solo` / `b09adbb78bb7cc72b63ddf91d03f099a0f845dba`  
**Scope:** human moderation and first invite-only image workflow. This message supersedes earlier next-step notes where they conflict.

### Current state (verified from current Solo source and taskflow)
- Shared moderation registry includes the five image modules emitted by submit/patrol. Positive local text-PII findings remain redacted signals; unsupported, no-match, ambiguous and failed states do not become clear.
- Image upload remains available to eligible contributors. Submission performs local image inspection and a text-only OpenAI Moderations request; the Moderations payload is built as `{ type: "text", text: [title, hook, explanation].join("\n\n") }`, not an image URL or data URL. Text moderation remains an external text call and must be stubbed/intercepted in local tests.
- Patrol performs local OCR/layout/perceptual/metadata inspection. Its source still imports the vision helper and retains a call branch, but the hard-coded `EXTERNAL_IMAGE_VISION_ENABLED = false` guard prevents that branch and writes an incomplete/manual-review result instead. Test the actual handler with outbound network denied and assert that no image bytes/data URL reach a vision endpoint.
- Image-bearing submissions are categorically pending and cannot auto-publish; private Storage and the audited human action path are the intended release control.
- The source suite (252/252), health check, Pages build, synthetic scanner-to-envelope Edge Runtime smoke (15/15) and source-contract tests are evidence already recorded in MSG-070. They do not prove the real handlers or browser journey.
- Current production remains `submit-mnemonic` v18 and `mnemonic-patrol` v21. The production audit found an image-data-URL Moderations path in v18 and a Responses image-vision path in v21. The production disclosure must remain conservative until functions are reconciled and verified. Do not infer transmission from code-path presence alone.

### Execute in this order
1. Build on the clean disposable local-stack pattern in `.github/workflows/migration-validation.yml` / `scripts/run-migration-validation.sh`. Add a focused companion workflow if needed; seed only synthetic contributor, second-member and moderator identities plus generated test images. Invoke the actual `submit-mnemonic` and `mnemonic-patrol` handlers over HTTP. Cover benign, local-positive, unsupported/unreadable and incomplete images, plus text-only regression. Assert persisted module states/signals, pending image state, patrol behavior, no raw OCR/QR/face geometry, and no image egress.
2. **Important correction to prior shorthand:** `.github/workflows/restore-drill.yml` is not the synthetic test-environment workflow. It restores an encrypted production backup into an isolated stack. Use it for restore verification only; do not base synthetic invitee/browser acceptance on a production-data snapshot.
3. Exercise authenticated Storage APIs and browser UI on a local/non-production stack: invited member uploads; own-folder policy holds; another ordinary member cannot fetch; moderator gets a 300-second signed preview; image stays private until audited approval. Verify signal discovery, all four dispositions, stale-signal behavior, atomic report resolution, and that report status/signal disposition/post visibility/contributor sanctions remain separate. Verify audited approve/hold/reject and text-only submission.
4. Record actual test commands, workflow links, test identities as synthetic-only, and observable results. If a browser or local auth capability is unavailable, state that exact blocker; do not substitute source assertions.
5. Only after these gates pass, prepare production function diff and privacy reconciliation. No deploy, migration, live patrol, Secrets/provider/billing change, external image transfer or live post/report/Storage mutation without separate explicit owner approval.

### Keep the next patch bounded
- First patch: actual handler harness and integration coverage.
- Second patch: authenticated browser/member/moderator acceptance and fix only concrete journey failures.
- Third patch: reconcile docs/deployment decision with the owner, based on proven results.
- No face 12/12, UPC-E, detector accuracy/recall, OCR-engine comparison, semantic vision or broad worker benchmark loop. Those remain non-blocking post-MVP work. Do not disable image uploads as a workaround.



## MSG-20270101-072 — binding invite-only release stop line

This message supersedes earlier handoffs wherever they leave room for open-ended investigation or vague launch estimates.

**The first pilot scope is frozen:** text and image submissions remain enabled for invite-eligible members; image-bearing posts remain private/pending until audited human approval. Local computed checks are moderator evidence, not automated decisions. No image bytes are sent to an external vision service. External text moderation is allowed in production as currently disclosed/configured, but must be loopback-stubbed in local tests.

**There are exactly four release gates, defined at the top of `docs/TASKS.md`:**
1. Actual `submit-mnemonic` and `mnemonic-patrol` HTTP-handler execution against synthetic local Supabase, including text-only, benign/positive/unsupported/incomplete images, retry/hold behavior, persisted envelope and zero image egress.
2. Actual authenticated Storage HTTP authorization: own upload, cross-member and anonymous denial, moderator 300-second signed preview, private-before-approval and published-read-after-approval.
3. Actual authenticated browser journey: signal queue/evidence, all four reasoned signal dispositions, stale-signal behavior, report resolution, separate audited post actions, audit/database read-back and strict separation of signal/report/post/user state.
4. Production parity/release: reconcile deployed submit v18 and patrol v21 image-transfer paths with the tested code; verify migrations/privacy notice; obtain explicit owner approval; deploy and run a minimal synthetic production smoke before inviting anyone.

**Stop rule:** once these pass, declare the pilot release candidate complete. Owner performs practical acceptance and invites a handful of trusted users. Do not hold launch for semantic vision, OCR benchmarking, face/barcode recall, detector tuning, broad benchmarking or unrelated polish. Fix only concrete blockers involving access/privacy, image publication controls, broken core submission/moderation, lost state, missing audit or reproducible core-flow crashes. A failed gate gets a targeted fix and rerun, not a new research loop.

**Estimate:** three bounded engineering patches are planned: actual handlers; authenticated Storage/browser journey; production parity and controlled release. This is not a guarantee of first-pass success. If browser credentials or environment access block a gate, state the precise blocker; do not substitute source assertions or optimistic percentages.

No production deployment, migration, live patrol, live-data change, external image transfer, provider/secrets/billing change is authorized by this handoff. Those still require separate explicit owner approval.


## MSG-20270101-073 — handler retry and browser harness corrections queued for verification

- **Branch baseline:** `Solo` / `3d2de306dbf69ba2222e345a40525e24b8d9f5be`; this message is append-only and is the current instruction for the next agent.
- Actual handler + Storage HTTP run [#53209154796](https://github.com/liorab001/MedHooks/actions/runs/53209154796) passed on the parent code: real submit/patrol HTTP calls, local positive/benign/incomplete/unsupported images, text-only regression, redacted shared envelope, loopback-only Moderations stub/no image payload, owner/member/anonymous Storage authorization, foreign path/traversal rejection, 300-second moderator signed-preview fetch, audited approval and public read only after approval.
- Playwright Chromium integration now exists in `scripts/moderation-browser-integration.mjs`, invoked from `scripts/run-moderation-handler-integration.sh` during the disposable migration workflow. It exercises moderator sign-in, Manage posts evidence/private preview, all four reasoned signal outcomes, stale-signal rejection, audited hide, report resolution/contact erasure and separation of reports/signals/visibility. Its run [#53210280492](https://github.com/liorab001/MedHooks/actions/runs/53210280492) was still running and is not evidence of success.
- This patch fixes a browser-test error: Keep hidden must be clicked on the pending post card in Manage posts, not inside the Reports panel. The existing handler helper already returns generated titles; no title-return change is required.
- This patch also closes the remaining handler retry assertion gap: a targeted retry of a pending image must return 404, leave it pending/unpublished and create no retry audit; a permitted published image retry must create exactly one actor-attributed `image_privacy_retry_requested` audit with `retry_kind=targeted`, and preserve explicit privacy-gated incomplete retry state.
- **Next:** wait for this commit's Tests/health/disposable migration workflow. If pass, review the Playwright assertions and decide whether Gate 3 needs a separate contributor browser file-upload step (the current browser is moderator-only; member upload is currently exercised via Storage/handler HTTP APIs). If fail, make one targeted correction from the log.
- **Gate status:** Gate 2 passed on prior run; Gate 1 pending the new retry assertions; Gate 3 pending Playwright result; Gate 4 remains production parity/owner approval. No production change was performed or authorized.
- Never touch the owner's account, pending report, live posts or Storage. Do not deploy, migrate production, trigger live patrol, transfer images externally or change providers/Secrets/billing.



## MSG-20270101-074 — align direct post action with actual Manage posts control

- Latest prior branch head: `160d8cdc82e4617eb30462e82c9bac6ae1ce99d4`. A previous commit already fixed the browser session's missing GoTrue `expires_at`; current CI before this patch: Tests #53210941003 passed 259/259 and health #53210941016 passed. Disposable workflow #53210940972 was still running and is not yet a pass.
- Confirmed in the HTML source: Manage posts library uses `Hide`; `Keep hidden` exists in the Reports queue. This patch updates the Playwright moderator journey to click `Hide` on the pending post's Manage posts card, then separately switches to Reports and dismisses the synthetic report. It also adds a source test that preserves this control distinction.
- Gate 1 retry guard/read-back assertions remain in the handler integration patch: pending targeted retry must return 404, preserve pending/unpublished state and create no retry audit; approved published-image targeted retry must create exactly one moderator-attributed `image_privacy_retry_requested` row with `retry_kind=targeted` and preserve incomplete/privacy-gated status.
- **Next:** inspect CI triggered by this commit; require Tests + health + disposable migration/handler/Storage/Playwright to pass. If Playwright still fails, use its first failed assertion/log only. If it passes, consider adding contributor-side browser upload because the browser acceptance currently signs in as moderator only; handler/Storage API already tests member upload.
- Do not use production accounts/data/reports/Storage, do not deploy, migrate production, run live patrol, change Secrets/providers/billing or send images externally. Gate 4 still requires separate owner approval.

## MSG-20270101-076 — same-origin proxy added after browser Auth fetch failure

- Branch baseline: Solo / 0d8fd12f8415d18dc24381286d4b6efe6e15ce97.
- Previous run #53211220958 proved actual submit/patrol handlers and authenticated Storage HTTP, including pending-image retry rejection, targeted retry audit read-back, signed preview and privacy gates. Browser failed before UI because page-origin port 8000 called Auth on port 54321 cross-origin and received Failed to fetch.
- Commit 0d8fd12 adds a local-only same-origin browser server at port 8000, proxying fixed Supabase API prefixes to 127.0.0.1:54321 and serving static files only from repository root. Browser config and signed preview now use port 8000. It does not fake Auth or bypass RLS.
- Current CI: tests #53211654741 passed 260/260; health #53211654746 passed; disposable handler/Storage/Playwright run #53211654743 still in progress. Do not call browser acceptance passed until terminal workflow result confirms it.
- Next: inspect run #53211654743, fix only concrete failure. Gate 1/2 verified, Gate 3 open. Member upload UI is an extra gap to decide after moderator browser is green. Gate 4 needs an explicit owner approval before production changes.

## MSG-20270101-078 — use visible header moderator navigation

- Branch baseline: Solo / 5d7b0fdb559c2d8915f035b9ca087fbbe4a80214.
- Run #53211654743 proved Auth restored through the same-origin proxy but failed because #modNavBtn is offscreen inside the closed nav sidebar.
- Commit 5d7b0f replaces that selector with the actual visible header tab #headerInlineNav .mod-nav-btn for the 1440px desktop browser test. The browser does not directly set activeTab or fabricate UI state.
- Tests #53212102295 passed 260/260; health #53212102275 passed; full disposable handler/Storage/Playwright run #53212102329 is in progress. Do not claim browser acceptance yet.
- Gate 1/2 verified. Gate 3 open. After moderator browser passes, decide whether to cover the contributor file-picker upload in a member browser context. Production parity v18/v21 remains owner-approval only.

## MSG-20270101-079 — browser signal disposition diagnosis checkpoint

- Latest branch head: `40f56fc659cf9150e66b6f50f103a16199201445`.
- Handler/Storage gates are verified, including pending-image targeted retry refusal/no audit, permitted retry one moderator audit, private Storage permissions and signed moderator preview.
- Browser same-origin Auth and visible header navigation now work; Manage posts computed evidence and private signed preview render. The last browser run #53212102329 failed at the first signal disposition after accepting prompts, timing out waiting for `Needs follow-up`.
- The earlier failure message alone did not establish whether the RPC was never called, rejected, or saved but not shown. Current 40f56fc instrumentation queries all post dispositions and filters exact scope, compares pre/post toast, logs prompts/card/console/network on timeout, and recognizes a changed toast as a surfaced outcome.
- Current CI: tests #53212876728 passed (exact count to verify); health #53212876690 passed; disposable run #53212876753 is in progress.
- Next: read run #53212876753. Use actual diagnostics and fix first concrete failure only. Gate 3 remains open until all four outcomes, stale-signal rejection, audited Hide and independent report resolution pass in the browser.
- Do not touch production accounts/data/reports/Storage. Gate 4 v18/v21 parity and rollout require explicit owner approval.

## MSG-20270101-081 — deterministic prompt input adapter committed
- Current code head: fb8cdff845b68d5f0f513ab48ee2e3d100e8acbf.
- Previous disposable run #53212876753 passed actual handlers/Storage and reached the moderator Manage posts UI. After clicking Record outcome, only the first native `window.prompt` dialog was received; no disposition row, toast, console error or failed network request followed.
- Commit fb8cdff queues the choice + rationale in a page-local test adapter for the Playwright browser. The real Manage posts button, UI validation, authenticated Supabase RPC, database read-back and UI refresh still execute. It does not write a disposition directly or fake moderator identity.
- Disposable run #53213472931 is in progress. Check actual run IDs/status for Tests and health too. Gate 3 remains open until all browser interactions pass. Gate 1/2 passed. Production parity v18/v21 still requires owner review/explicit approval.

## MSG-20270101-082 — first UI disposition saved; second-loop polling fixed
- Code baseline: fb8cdff845b68d5f0f513ab48ee2e3d100e8acbf.
- Disposable run #53213472931 passed actual submit/patrol and Storage. Browser Auth/navigation/Manage posts/private preview worked; test-only prompt queue successfully saved the first `needs_follow_up` outcome through the real app RPC.
- Failure was in the next test loop: it treated the existing first row as proof the requested `confirmed_concern` write had completed. The test now waits for both requested disposition and matching rationale before accepting readback.
- Stale-signal and separate report-resolution prompt inputs now use the same test-only prompt adapter, preventing sequential native prompt flakiness. No data is directly inserted by the browser test.
- Source tests #53213472943 passed 261/261; health #53213472928 passed. Check new disposable CI. Gate 1/2 pass; Gate 3 open until all browser steps complete.

## MSG-20270102-083 — pending image approval control and throttle-safe fixture

- Current `Solo` head: `410170f4b6aac9c1cc1fb45ddc5303a2cebb59c8`.
- Manage posts now shows `Approve & publish` for UI-normalized `pending` posts (the source `pending_review` status is mapped by the cloud adapter). It reuses the existing reason modal and atomic audited `moderate_mnemonic_with_audit` RPC.
- The Playwright harness creates a separate synthetic image submission to prove private access before approval and published-reader access afterward. The first attempt reused the primary synthetic user after five prior submission attempts and was correctly rejected by the real 5/minute throttle. The throttle was not weakened; `410170f` creates a dedicated synthetic `approval-member`.
- Tests #53214808453 passed 266/266; health #53214808494 passed. Pages #53214807274 and disposable #53214808433 were still pending; inspect both before claiming this patch verified.
- Next: if disposable run passes, add a second browser context for the synthetic ordinary member and exercise the real upload/file-picker form; then add the audited Remove browser action if still uncovered. Do not touch detector scope or production functions/data/Storage/secrets/providers/billing. Gate 4 requires separate owner approval.

## MSG-20270102-084 — expected stale-signal RPC conflict isolated from browser errors

- Current Solo head: d02e37c51d11b2701e006fa9ff2c109f3184bd64.
- The c4 disposable run #53215195438 passed handler/Storage tests and all substantive moderator-browser assertions through four dispositions, stale-signal toast, Hide, pending-image approval/private-to-public transition, report dismissal and reporter-contact erasure/state separation.
- It failed only on the blanket final console assertion: the intentionally stale signal RPC correctly returned SQLSTATE 40001 / HTTP 500 after the app surfaced Screening changed. The test misclassified the expected negative-path response as an unexpected error.
- Commit d02e37c logs this stale conflict as a warning and whitelists exactly one browser-generated HTTP 500 message after verifying stale rejection. All unrelated page/console errors and failed requests still fail acceptance.
- Tests #53215520634 passed 268/268; health #53215520569 and Pages #53215519430 passed. Disposable #53215520586 is running; inspect terminal result before any Gate 3 claim.
- Next: if green, complete a separate member browser upload/file-picker session and add a real Manage posts Remove click with reason/audit/read-back. No detector work or production operations.


## MSG-20270102-084 — current handoff for next moderation agents
- **Owner instruction:** update taskflow and handoff first; the owner will use other agents for the next implementation patch. This update is documentation-only. Do not start a code patch from this handoff session.
- **Solo head:** d02e37c51d11b2701e006fa9ff2c109f3184bd64.
- **Verified CI:** Tests #53215520634 passed 268/268; health #53215520569 passed; GitHub Pages build/deploy #53215519430 passed.
- **Not yet verified:** disposable Supabase/handler/Storage/Playwright workflow #53215520586 was in progress at handoff time. Check its terminal result and logs first. No current-head end-to-end gate may be declared passed while it is running.
- **Latest concrete patch:** stale-signal SQLSTATE 40001 conflict is now handled as an expected warning/toast rather than console.error. Browser harness allows only the exact generic failed-resource 500 line for this deliberate stale-write conflict; other console errors remain failures.
- **Moderator browser coverage already in harness:** computed signal queue/evidence and private preview; all four reasoned signal dispositions; stale-signal rejection; audited Hide; pending image approval with reason, actor/audit and private-before/public-after verification; separate report resolution.
- **Next bounded patches:** (1) inspect #53215520586; if red, fix only its first concrete failure; (2) add a separate synthetic ordinary-member browser session and exercise actual file picker/upload UI; (3) add audited Remove browser action and verify audit/read-back; confirm Hold/Reject are proven by real UI before closing Gate 3; (4) rerun disposable acceptance; (5) prepare read-only production parity diff.
- **Gate status:** Gate 1/2 current-head disposable proof pending terminal result; Gate 3 remains open for browser coverage/verification; Gate 4 remains read-only review plus explicit owner approval before any production operation.
- **Scope guardrails:** images stay enabled and private/pending until audited human approval; computed checks are advisory only; no external image vision; no auto-sanctions; synthetic fixtures only; no semantic-vision/detector benchmarking loop. Production deploy/migration/live patrol/data/Storage writes/provider/secrets/billing changes remain unauthorized without separate explicit owner approval.
- A push to Solo automatically triggers GitHub Pages deployment to medhooks.app; account for this side effect in future commits.

## MSG-20270102-085 — owner-requested deferred polish backlog (documentation only)

Owner explicitly requested documentation without code changes or entanglement with active moderation work. Recorded four separate P2 tasks in `docs/TASKS.md`:
- `UX-LOGIN-LOADING-001`: responsive branded intermediate state during post-login auth/data initialization.
- `UX-SUBMISSION-LOADING-001`: upload/processing feedback, duplicate-submit prevention and recoverable outcomes after submission.
- `EMAIL-BRAND-AVATAR-001`: recognizable MedHooks identity for automated emails; first inspect existing sender/provider/templates and distinguish provider/client sender avatar from an embedded email logo.
- `DEMO-REFERENCE-LINKS-001`: omit references from future demo mnemonics by default; separately inventory existing demo links and seek owner review before content edits.

These are deferred and must not block or be mixed into the current computed moderation / human moderation workflow. No application code, email template, provider, DNS, secret, billing, demo record or production setting was changed. The request was documentation only.

## MSG-20270102-085 — member-side browser file-picker journey added

- Current Solo head: 4353144056d5b5b4cd7ad27d7b49cf7f7302bbee.
- Moderator browser evidence: #53215520586 passed signal outcomes, stale rejection, Hide, approval, report resolution/contact erasure and state separation; #53215892945 passed direct Hide→Remove with full audit and no report linkage.
- The final Gate 3 gap is member-side browser upload. New helper scripts/moderation-browser-member-journey.mjs uses separate synthetic ordinary-member session, actual #mediaInput file picker, real Submit form and actual member-owned Storage upload. Submit request routes through local Deno submit-mnemonic on 8781; a strict loopback-only Moderations stub on 8783 permits text-only inputs and rejects any image material.
- Moderator browser then loads the same post, verifies signed preview, and uses reasoned audited Approve & publish; test checks private before/public after approval.
- First runtime #53217060510 passed handler/Storage but failed on hidden #inputHookEditor. Commit 08c13ce adds precise visibility/ancestor diagnostics; 4353144 adds the helper file to disposable workflow path filter.
- Tests #53217746479 passed 271/271; health #53217746577 passed; Pages #53217745558 and disposable #53217746570 pending.
- Next: inspect #53217746570. Use editorState diagnostic if it still fails; do not make hidden inputs visible or bypass real form. Do not change throttling, detector scope, or production settings. Gate 3 remains open until member browser flow passes.


## MSG-20270102-086 — authoritative handoff after stale-signal browser 404s

- **Current Solo head:** `8d677b5f4aef8282f58d3d671ea94d33d98274cd`.
- **Verified:** handler/Storage stages passed before the browser failure in #53218572973. Moderator computed-signal/report/approval journey passed in #53215520586. Direct audited Hide→Remove passed in #53215892945.
- **Latest failure:** #53218572973 failed at the moderator browser's intentional stale-signal conflict assertion. Expected SQLSTATE 40001 / HTTP 500 occurred, but two HTTP 404 console messages also appeared. The browser step fails before the member-browser helper is called.
- **Diagnostic patch:** `8d677b5` stores every HTTP >=400 response's method, status and URL in `httpErrorResponses` and appends it to the assertion failure message. Do not whitelist arbitrary 404s; inspect and repair their actual target.
- **Current rerun:** #53218912986 in progress. Current tests #53218912972 passed, health #53218913061 passed, Pages #53218911410 passed.
- **Member flow readiness:** helper `scripts/moderation-browser-member-journey.mjs` already uses a separate ordinary-member session, actual `#mediaInput` PNG file picker and Submit form, local submit Edge Function proxy, private Storage and strict loopback text-only Moderations stub. Auth hydration fix `25ff32a` and fade-in wait `fb2c934` are in place, but this helper has not yet been reached in the full journey.
- **Next action:** inspect #53218912986 terminal result. If it fails at the same assertion, use `httpErrorResponses` to identify the two 404 URLs/methods and fix the route/resource (not a blanket exemption). Then let the full browser run reach the member file-picker/submit path and moderator approval of that exact post. Close Gate 3 only after all read-backs pass.
- **Do not repeat:** no need to redo signal outcomes, report resolution or Hide→Remove absent new evidence. Keep real auth/RLS, egress guards, image privacy and 5/minute throttle unchanged. No detector research loop.
- **Action semantics:** RPC supports `publish`, `hide`, `remove`, `flag`, `unflag`, `clear_copyright_risk`; no dedicated Hold/Reject. Pending review is held.
- **Gate 4:** production submit v18 / patrol v21 parity remains unresolved. Read-only diff first; explicit owner approval before production change. No deployment, migration, live patrol/data/Storage change, provider/secrets/billing change or external image transfer is authorized.
- A push to `Solo` triggers GitHub Pages deployment to `medhooks.app`; account for that side effect.

## MSG-20270102-087 — authoritative handoff: non-production human moderation gates passed

- **Current Solo code head:** 8d677b5f4aef8282f58d3d671ea94d33d98274cd.
- **Verified:** disposable #53218912986 passed clean migration replay, real submit/patrol handlers, authenticated Storage and full Playwright browser acceptance. The ordinary-member browser used the actual Submit form and #mediaInput file picker, submitted an image through the real handler, and the moderator inspected/approved that same post through the audited UI.
- **Gate 3 evidence:** all four reasoned computed-signal outcomes; stale-signal rejection; signed private preview; audited Hide→Remove; audited pending-image approval; private-before/public-after image access; report resolution/contact erasure; and report/post/signal state separation.
- **Current-head CI:** Tests #53218912972 passed; Health #53218913061 passed; Pages #53218911410 passed; disposable #53218912986 passed. Gates 1–3 are complete on Solo. The earlier 404 assertion loop is resolved and must not be repeated without new evidence.
- **Critical Gate 4 finding (read-only):** deployed submit v18 includes an OpenAI Moderations image-data-URL path and autoPublishEnabled = true, so a clear image can be auto-published. Deployed patrol v21 includes an OpenAI Responses image-data-URL vision path. Both functions are ACTIVE with JWT verification. This violates DEC-031's local-only image processing and human-approval requirement. Source-path presence is not proof of a particular historical transfer.
- **Solo candidate:** submission Moderations inputs are text-only; image checks are local and image status remains incomplete/positive rather than screened, so image posts remain pending; patrol explicitly sets EXTERNAL_IMAGE_VISION_ENABLED = false. Disposable acceptance proves zero image payloads to the loopback text Moderations stub.
- **Next:** prepare an exact source/migration/privacy-notice diff and controlled rollout + synthetic production smoke plan. Read production migration history before proposing a migration. Stop for separate explicit owner approval before any production function/migration/patrol/data/Storage/provider/secret/billing change or external image transfer.
- **Do not repeat:** no detector accuracy research, no semantic vision, no auth/navigation debugging, no 404 whitelisting, no throttle weakening, and no direct DB writes in place of real UI actions. No production action was taken in this session.


## MSG-20270102-088 — production migration parity checked read-only

- Production Supabase migration history has 31 applied versions; Solo contains 33 migration files. The only missing versions are:
  - 20270101020000_atomic_reasoned_report_resolution
  - 20270101030000_moderation_signal_dispositions
- Read-only Postgres catalog inspection confirms public RPCs resolve_report_with_audit and record_moderation_signal_disposition are absent, and the moderation_signal_dispositions table is absent.
- These are the report-resolution and exact computed-signal human-disposition schema/RPC changes exercised successfully by the disposable Solo workflow. They are not yet present in production, so the production human workflow cannot be considered deployed.
- Together with deployed submit v18 image transfer/auto-publication and patrol v21 external image-vision paths, this defines the complete Gate 4 blocker set: reconcile functions, review/apply the two missing migrations in approved order, and align privacy wording.
- No migration, function, data, Storage, secret, provider, billing or live patrol change was made. Explicit owner approval remains required.


## MSG-20270102-089 — production migrations applied; function rollout gated by isolated runtime proof

- Owner explicitly authorized production migrations, tested submit/patrol function deployment and synthetic production smoke.
- Applied 20270102000834 atomic_reasoned_report_resolution and 20270102000848 moderation_signal_dispositions successfully. Production migration history is now 33/33; catalog confirms both RPCs and the signal-disposition table.
- Read-only permission review: resolve_report_with_audit is SECURITY INVOKER, anon EXECUTE false, authenticated EXECUTE true. record_moderation_signal_disposition is intentionally SECURITY DEFINER with empty search_path, explicit auth.uid()/private.is_moderator() checks, anon EXECUTE false, authenticated EXECUTE true; authenticated has SELECT only on the table and cannot write directly. One Supabase advisor warning is expected for this narrow privileged RPC; no broad grants were added.
- Production Edge Functions remain submit-mnemonic v18 and mnemonic-patrol v21. Do not describe production as local-only until deployment completes.
- Model asset attribution updated: exact MediaPipe BlazeFace model provenance, immutable mirror commit, hashes, third-party notice and full Apache 2.0 text now included.
- First isolated runtime proof #53221437473 passed OCR, face, combined OCR/visual, perceptual and 11/12 barcode formats; only UPC-E missed. UPC-E completeness is expressly non-blocking under release contract and remains unverified. Harness now treats that specific no-match as expected/non-blocking; rerun #53221674982 queued.
- Tests/Health/Pages passed on d065afebc35efd3b6de6c8d98e21f690bee016e1; latest current-head runs are queued after docs/script updates.
- Next: wait for current isolated runtime and CI to pass; then enable the one-shot deployment workflow with owner-approved marker and full preflight. Verify deployed source/version and run synthetic production smoke. Never invoke live patrol. No Edge Function deploy, production live patrol, real user-data/Storage change, secret/provider/billing change, or external image transfer has happened yet.


## MSG-20270102-090 — function deployment blocked only by missing GitHub Actions token

- Owner authorized production migrations, tested Edge Function deployment and synthetic production smoke.
- Production migrations 20270102000834 and 20270102000848 applied successfully; production is now 33/33 migrations and both RPCs/table are present.
- Isolated Edge Runtime #53221674982 passed; UPC-E remains explicitly unverified/non-blocking.
- Protected GitHub deployment workflow #53222218645 failed in preflight before any deployment because repository secret SUPABASE_ACCESS_TOKEN is missing. A direct Supabase MCP deployment attempt returned an internal error; subsequent read-back confirms submit-mnemonic v18 and mnemonic-patrol v21 remain ACTIVE with verify_jwt=true. No production function changed.
- Synthetic production smoke script is ready and statically guarded. It uses synthetic member/outsider/moderator identities and fixtures, tests private/pending image state, signed preview, signal disposition, audited approval and report-RPC availability, and cleans through prepare_medhooks_account_deletion plus Auth admin deletion. It never invokes mnemonic-patrol.
- **Owner action:** add SUPABASE_ACCESS_TOKEN as a GitHub Actions repository secret under Settings → Secrets and variables → Actions. Do not paste it in chat. SUPABASE_SERVICE_ROLE_KEY is also required for the smoke; the workflow checks both.
- After the secret is added, re-trigger the one-shot workflow with the [approved-prod-deploy] commit marker. It reruns npm tests, Deno checks, OCR/perceptual and isolated Edge Runtime smoke before deploying both functions and running synthetic production smoke.
- Current-head Tests #53223046386 and Health #53223046332 passed; Pages #53223044885 was queued. No Edge Function deploy, live patrol, real user-data/Storage mutation, secret/provider/billing change, or third-party image transfer occurred.



## MSG-20270102-091 — owner reports GitHub deployment token added; next patch targets final engineering checkpoint

- Owner reports `SUPABASE_ACCESS_TOKEN` has now been added as a GitHub Actions repository secret. The GitHub connector does not expose secret-list/read APIs, so this is not independently verifiable until the protected workflow preflight runs. Do not ask for or accept the token in chat.
- `SUPABASE_SERVICE_ROLE_KEY` was previously confirmed available in the masked workflow log. The current workflow checks both secrets and fails closed.
- Production migrations `20270102000834` and `20270102000848` are applied; production is 33/33. Production functions remain last verified at submit v18 and patrol v21, ACTIVE, `verify_jwt=true`; no deployment has succeeded yet.
- Next agent: re-resolve Solo head, inspect workflow and latest CI, trigger the existing protected one-shot deploy workflow (approved marker / workflow-file-only commit if dispatch unavailable), then verify both deployed functions and run the synthetic production smoke. If preflight reports the token missing, stop and capture the log; do not weaken gates or try partial deployment.
- Synthetic smoke must use synthetic identities/content only, prove private/pending image state, ACL denial, moderator preview, signal disposition, audited approval and post-approval access, and clean up via product account deletion. Never invoke live `mnemonic-patrol` or mutate real user data/Storage.
- **Next-patch target:** reach the final engineering checkpoint—both tested functions deployed and verified, synthetic production smoke green—then give the owner the manual end-to-end acceptance checklist. Owner manual acceptance remains the last practical gate before inviting the pilot cohort.
- Gates 1–3 remain passed on Solo in #53218912986. Keep detector work and other scope expansion out of the release path.


## MSG-20270102-092 — bounded invite-only image release cut; protected rollout next

- Current Solo source head: `3e89ff42500caa7c12efeecc2838733ee2d15a7d`. Tests #53228467903 and Health #53228467987 passed. Isolated image-runtime proof #53228248563 passed: OCR/redaction, local Tesseract recognition, barcode matrix, perceptual checks and combined OCR+QR request-path check with face inference deferred.
- Gates 1–3 remain complete in disposable #53218912986: actual member browser/file-picker image upload, private own-folder Storage, outsider denial, pending image state, moderator 300-second signed preview, audited approval, four signal dispositions, stale rejection, Hide→Remove, report resolution/contact erasure and report/post/signal separation.
- Release request path on Solo is local Tesseract OCR + QR/barcode/perceptual hints. Synthetic PII was detected locally; raw OCR text was discarded and no network request was attempted. Face inference is explicitly deferred in submit and patrol; `not_configured` is not a negative match or clearance. UPC-E remains a documented non-blocking unverified limit.
- Every image-bearing post remains private/pending and cannot auto-publish. Moderations receives text only; external image vision remains disabled. Human review + audited approval is mandatory.
- The previous Xberg deployment bundle failed HTTP 413 (44.5 MB WASM; 34 MB bundle). Tesseract replacement reduced Deno module graphs to ~9.56 MB submit / ~9.58 MB patrol. The latest protected deploy preflight also asserts Tesseract model/license files, absence of Xberg imports, explicit face deferral, and the no-image-autopublish rule.
- Production migrations 20270102000834 and 20270102000848 are applied; schema 33/33. Production functions last read submit v18 / patrol v21, ACTIVE with verify_jwt=true. Deploy workflow run #53228467864 was skipped because the commit did not include the owner-approval marker. The owner previously explicitly authorized this rollout and synthetic smoke.
- Disposable final migration/browser revalidation #53228388812 was in progress at this message; its Tests #53228388722 and Health #53228388764 passed. Check its final status before deploy.
- Next: after #53228388812 passes, trigger protected deployment with a workflow-only [approved-prod-deploy] commit; verify live source/version/JWT; run synthetic production smoke and cleanup. Then hand over manual owner checklist: sign in, submit text/image, verify private pending state, moderator preview/approve with reason, confirm published-reader access only after approval, verify report/signal/post separation.
- Do not revisit face accuracy, UPC-E completeness, semantic vision, OCR engine comparison, broad detector research or unrelated polish. No live patrol or real-user data/Storage modifications.



## MSG-20270102-094 — final engineering checkpoint complete; owner manual E2E next

- Production rollout #53229452454 passed. Live `submit-mnemonic` v19 and `mnemonic-patrol` v22 are ACTIVE with `verify_jwt=true`; both deployed bundles were about 7.7 MB.
- Production schema is 33/33 migrations. Report resolution and computed-signal disposition RPC/table are present.
- Disposable browser journey #53218912986 passed actual member file-picker upload, private own-folder Storage, outsider denial, pending image state, signed moderator preview, reasoned audited approval, all four signal dispositions, stale rejection, Hide→Remove and report/contact/state separation.
- Isolated image runtime #53228248563 passed Tesseract OCR/PII redaction, QR/barcode, perceptual and combined OCR+QR checks. Tesseract is local; OCR text is not retained. Face is deliberately `not_configured` in production and is not clearance. External image vision is disabled; all image-bearing posts remain private/pending until human approval.
- Production synthetic smoke #53231003573 passed the real submit/Storage/moderator/report/signal journey. Cleanup-only #53231172478 passed; final SQL audit shows zero reserved synthetic Auth users, posts, report rows or known Storage objects. No live patrol was invoked.
- **Next and only release gate:** owner-led manual browser E2E before invite-only launch: Google/social sign-in; submit one text and one image; verify private/pending and no public read; moderator signed preview and audited approval with reason; verify published-reader access only after approval; verify report/post/signal separation.
- Reusable smoke workflow has been reset to neutral modes (no stale synthetic IDs); a future smoke requires new reserved synthetic identities and owner SQL moderator assignment. Face/UPC-E/semantic vision and detector orchestration are post-launch work.



## MSG-20270102-095 — owner-approved loading UX and demo-reference cleanup patch

- The owner authorized execution of the login loading screen, submission loading feedback, and the demo-reference-link policy; explicitly excluded the automated-email profile picture. Do not change email sender/avatar/templates/provider/DNS/secrets in this patch.
- Login UX is implemented in the main single-page app with a dark indigo/near-black MedHooks activity screen, molecular/orbital mark, violet/cyan accents, reduced-motion handling, real identity/library phase copy, slow-connection dismissal, and retry after a load error. No numeric progress percentage is shown.
- Submission UX now reflects real adapter stages: private image upload (when a file is attached), server-side validation/review checks, and library refresh. The browser prevents repeated concurrent submissions; the form remains intact on failure. Server-side moderation/image-review behavior is unchanged.
- Demo seed migration no longer adds source URLs. A separate title-scoped, idempotent data migration removes only the trailing Reference URL footer from the seven curated demo records and refreshes the note metadata. It does not delete posts or alter the mnemonic explanation preceding the footer.
- The current Solo head had one pre-existing red source-test assertion: tests/privacy-architecture.test.js still expected production rollout to be pending (submit v18 / patrol v21), while the current task row records submit v19 / patrol v22 and passing production smoke/cleanup. The stale assertion is corrected to the current recorded checkpoint.
- Production application of the demo cleanup migration is pending this commit; verify the exact seven titles and that the explanatory text remains unchanged apart from the footer. Do not update arbitrary demo rows.
- CI checks and Pages deployment triggered by this commit are not yet known. Owner-led browser verification remains required before invite-only launch: sign in, observe loader through profile/library loading, test a text-only submission, test an image submission, and confirm retry preserves form content after a simulated failure.
- Keep the moderation production functions, image scanners, policies, and email system untouched.


## MSG-20270102-096 — demo reference cleanup applied and read-back verified

- Production migration `omit_reference_urls_from_demo_mnemonics` was recorded but initially updated zero rows: the first version incorrectly depended on `ai_moderation_categories.status = 'curated_demo_sample'`, while the completed patrol process had already rewritten that mutable status to `patrol_complete`.
- Corrective migration `fix_curated_demo_reference_cleanup_scope` was then applied without the mutable JSON status filter, scoped instead by `is_demo = true`, the seven exact curated titles, and the trailing `Reference:` suffix.
- Read-back now confirms all seven titles have `has_reference_suffix=false` and `has_url=false`; each retains the original educational text before the suffix and has note metadata `Original educational summary; not an AI medical-accuracy review.`.
- Updated the source of the original cleanup migration to the corrected, safe scope for clean replays, and added a second corrective migration so existing production migration history remains recoverable and reproducible.
- Production changes are limited to the seven owner-approved curated demo rows. No rows were deleted, no contributor posts were changed, and moderation status/policy data was preserved.


## MSG-20270102-097 — production privacy notice aligned with live image pipeline

- During regression repair, the privacy-architecture test exposed a stale public privacy notice stating that eligible uploaded images were sent to OpenAI Moderation.
- Updated the notice to state the verified production boundary: OpenAI receives mnemonic text fields only; image bytes and image-derived OCR text are not sent to OpenAI; images use local screening hints and remain private/pending until a human moderator approves them.
- No moderation function or image scanner behavior changed. This is a disclosure correction to match the already-deployed production architecture.


## MSG-20270102-098 — final source/production checkpoint and owner E2E handoff

- Current Solo head at handoff: `728a5b03a35ba8d9f1b10c5d3f635ce8207fb872` (8 commits ahead of the previously verified `8a26c87` baseline).
- Source regression suite #53273656610 passed: 275/275 tests, 0 failures.
- GitHub Pages build/deployment #53273655094 passed on the same head. MedHooks health checks #53273656536 also passed.
- Disposable migration/browser acceptance #53273603155 was still running when this handoff was written. It was triggered from commit `81d0c811b647e6c6ff39ad25f3294597bc799e0e`, which includes the application loading UI, corrected production privacy disclosure, and both cleanup migration sources. Do not mark this workflow passed until GitHub reports its final conclusion; the latest source test run above independently passes on the current head.
- Production DB records cleanup migrations `20270102083815 / omit_reference_urls_from_demo_mnemonics` and `20270102083833 / fix_curated_demo_reference_cleanup_scope`. Read-back confirms all seven curated demo rows have no `Reference:` suffix and no URL, and retain their explanation text. The initial migration's mutable patrol-status filter was corrected; the second exact-title migration performed the production cleanup.
- The current privacy notice now accurately describes text-only OpenAI moderation; no uploaded image bytes or image-derived OCR text are sent to OpenAI. Images use local screening hints and remain private/pending until human moderator approval.
- Owner manual browser E2E remains the only launch acceptance item for this batch: sign in and observe the loading state through profile/library loading; submit a text-only mnemonic; submit a mnemonic with an image; verify private/pending behavior; then use moderator preview and audited approval and confirm public publication behavior. Also verify the submission error path retains entered form data. Do not claim this owner-run acceptance was completed by the agent.
- Email profile-picture/sender branding remains explicitly deferred and untouched. No moderation Edge Functions, scanning code, policies, secrets, providers, or billing settings were changed in this UX batch.


## MSG-20270102-099 — clean migration/browser acceptance completed

- Disposable validation #53273603155 completed successfully. All steps passed: clean disposable Supabase stack start, full migration replay, PostgreSQL integration assertions, synthetic Playwright browser acceptance, source regression suite, and teardown.
- The run's event SHA was `81d0c811b647e6c6ff39ad25f3294597bc799e0e`; the replay included the corrected demo cleanup migrations. Do not confuse this synthetic browser acceptance with the owner's real-account walkthrough below.
- On the final docs-only Solo checkpoint `3a21d772f4e8ef7e665203d0013441208815bebe`, tests #53273857352 passed, Pages build/deployment #53273855848 passed, and health checks #53273857322 passed.
- Final engineering checks for this batch are green. Owner manual E2E remains outstanding: authenticated sign-in and profile/library transition, text-only submission, image submission, private/pending state, moderator preview and audited publication, and retry after a submission failure with all entered form data retained.
- No email PFP work was performed.


## MSG-20270102-100 — branded loading animation integrated

- Owner explicitly approved the final animation direction ("if it looks like this then make it live").
- On Solo, replaced the previous abstract loader CSS/markup with the branded SVG scene: rigid stethoscope-hook assembly, exact owner-supplied ECG path, short teal leads, wordmark below, dynamic navy liquid droplets with per-frame vector reshaping and velocity-aligned tails.
- Integrated animation lifecycle into existing shared activity overlay: starts when activity overlay appears, stops when hidden, and respects prefers-reduced-motion. Existing login and contribution stage text/actions remain wired to their original DOM IDs.
- Added regression assertions for rigid group, ECG path, droplet layer and start/stop lifecycle.
- This changes only the frontend loader and its source test/docs. No moderation/backend/security/production database behavior or email branding changed.
- Commit(s): app 4260c025c4e4a640300865009b33140696c85932; tests 8c5080d6cd6d72139f26367cebe36cadf618aef3.
- Awaiting CI and Pages deployment verification. Do not claim live until deployment workflow reports success.


## MSG-20270102-048 — moderator screening report export

- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** Implemented and regression-verified on `Solo`; Tests #53284291489 passed 282/282 and health checks #53284291457 passed. Live Pages deployment not independently verified.
- **Feature:** Every Manage posts card now exposes **Export screening report**, including text-only posts and posts with no positive signals. The browser downloads a standalone HTML report suitable for direct sharing or printing to PDF.
- **Included:** post title/reference/status, export timestamp, saved engine/version, computed policy module states, image OCR/text-PII/non-text-PII/QR/face/barcode/metadata/perceptual/provider states, redacted detector signal explanations/evidence/uncertainty, and explicit advisory/no-clearance limitations.
- **Excluded:** contributor identity, reporter/contact data, raw OCR text, image bytes, signed preview URLs, auth identifiers and secrets. Export requires an active moderator/admin role and uses a local Blob download only; no backend, API, or external provider is involved.
- **Commits:** source `40e5c648caab4f3925e3c6d257feb1ffca37676f`; tests `47dcb07cae4348e0729b3c0172de390b1df5f249`.
- **Verification:** Tests #53284291489 passed 282/282; health checks #53284291457 passed. No GitHub Pages deployment result was available to verify live publication in this session.
- **Next:** owner can refresh the moderator Manage posts view and use **Export screening report** on a post with computed evidence. Do not deploy Supabase functions or change production data for this frontend-only feature. GitHub Pages on `Solo` remains primary; Netlify is backup only.


## MSG-20270102-101 — screening coverage summary in moderator exports

- **Status:** Implemented on `Solo`; CI and Pages verification pending.
- Added a compact Overall screening coverage section to each exported report. It counts saved policy modules as Complete, Incomplete, and Not configured; Not applicable is shown separately and excluded from applicable totals.
- Unknown/missing/failed statuses are treated as Incomplete. If module results are absent, coverage is reported as unavailable. Positive findings appear separately because a completed check can still identify an item for human review; the coverage summary is explicitly not a clearance score.
- Source: `ccdd66b2ee216fbc5b7cae9db1fc2ac009475b49`; tests: `c784ce8792d92560123c74fbccd9920f53c92414`.
- No backend or production data changes. Keep GitHub Pages on `Solo` as primary; Netlify remains backup only.


## MSG-20270102-102 — screening coverage summary deployed

- Final `Solo` head `a66b7a3def606ac9757324d3cb626b7dc3e17f35` is verified: Tests #53284966217 passed **283/283**, health checks #53284966363 passed, and GitHub Pages deployment #53284965403 succeeded on that exact commit.
- Overall screening coverage is live on the primary GitHub Pages deployment. Netlify was not used. No backend or production data changes.


## MSG-20270102-001 — Screening follow-up queue and positive-signal precedence
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** Implemented on Solo; Tests #53286417623 and health checks #53286417649 passed. GitHub Pages deployment status not independently confirmed in this run.
- **Behavior:** Moderator Queue now has a Screening follow-up tab with a live count. It contains posts with failed/incomplete checks only when there is no unresolved positive finding. Posts with any unresolved positive detector finding remain in Automated review (Category 2), even if other modules are incomplete. Once positive signals are dispositioned false-positive/corrected, remaining incomplete checks can enter Category 3.
- **No side effects:** The queue does not create community reports, hide/remove/flag posts, or change publication state. Cards reuse existing Manage posts actions.
- **Commits:** UI 244fc722ec373418fc3d5c9929aeea57998ac6de; routing 8b228e8b00fb1f71ed3f6bee22d075d7b16c322f; visibility fix e64e79efd016fafdeafad3122e5100e90ddebfe1; test 0a168fa69055f70c4b2a127f4b9db0c13d618830.


## MSG-20270102-101 — Loading screen viewport centering and scroll lock
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** Implemented on `Solo`; automated verification and GitHub Pages deployment pending at handoff.
- **Request:** Owner reported that the loading screen allowed scrolling and the MedHooks title could be pushed below the viewport.
- **Implementation:** Overlay now uses a fixed full-viewport box with hidden overflow; scene width is constrained by viewport height on desktop/mobile; the document receives a temporary scroll-lock class while the overlay is visible and the class is removed on hide.
- **Commits:** App CSS/lifecycle `d28b00695996f1c5cda64f64f5a8f1bfa611d694`; regression test `e44281830fe8d659330102c9251c0a49dae6517a`.
- **Constraints:** GitHub remains source of truth; `Solo` production branch; GitHub Actions + GitHub Pages primary deployment; Netlify backup only. No moderation/backend/data/email-branding changes.


## MSG-20270102-002 — Zero-work patrol result clarity
- **Status:** Implemented on Solo; Tests #53286918125 and health checks #53286918159 passed.
- Zero-work patrol responses now separate published posts that are current from image checks deferred for manual review or provider quota. Moderator toast displays those counts and the backend note. This avoids implying zero checks/zero signals equals clearance.
- No force-rescreen, privacy-gate bypass, or backend data mutation was introduced. GitHub Pages deployment remains unverified in this run; Netlify not used.
- Commits: `ba01ac34bf0f6081e25207a228c300d03b462521`, `a2832743221ffc0662757cebcf843f4a3d43ac14`, `e2e616237cc1b093aad8fa453acdd1351c5b749a`.


## MSG-20270102-003 — Production deployment completed
- Supabase project `nyfmtjewncporixcowcf`, Edge Function `mnemonic-patrol`: deployed successfully as active **version 23** with `verify_jwt=true`.
- Deployed exact `Solo` source plus 13 local dependency files. No secret/environment changes and no database/user-data mutation.
- Frontend toast source is committed (`a2832743221ffc0662757cebcf843f4a3d43ac14`), but GitHub Pages deployment for that UI change still needs confirmation. Netlify was not used.


## MSG-20270102-004 — Category 2 automated-review queue discoverability

- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** Implemented on `Solo`; health and Pages passed; full regression run pending.
- **Root cause:** The Category 2 helper already returned true for `policy_screening.review_required=true` when the saved signal array was empty. However, the top-level Moderator Queue had no dedicated Category 2 tab/count or notice. Only Category 3 Screening follow-up had a dedicated tab; Category 2 required manual discovery through Manage posts filters.
- **Change:** Added a counted Automated review tab, loaded the moderator library on queue entry, and show a visible actionable notice plus Review now button when Category 2 items exist. The tab uses the existing Manage posts card renderer and evidence/actions. Category 3 remains separate.
- **Commits:** `8cfd9068fe2cfa8c789fae5c55b8890ddea2155a`, `a71cef28a500b30d4a87a1e6c5d1ac89d9812cb9`, `351cf8ccc0b8fe1a4bede64176c6a66b9304a306`, `043c20ab61270a10bd367f1eb2831526598565f3`, `a6b180c2499cb98a8f6368b9e8c73d76ab2916c5`.
- **Checks:** Health #53288538366 passed; Pages #53288536873 succeeded on the final code head; Tests #53288538392 pending. No production backend/data/functions or secrets changed; GitHub Pages remains primary and Netlify backup only.
- **Next:** Confirm the queued Tests workflow result. If it passes, run the owner's manual browser acceptance for this exact Prevotella post: open Moderator Queue and verify the notice/count, click Review now, inspect the post/evidence, and confirm the same post is Category 2 rather than Category 3. Do not run live patrol or change the post's moderation outcome without the owner's decision.


## MSG-20270102-005 — screening coverage progression is additive, not a launch gate

- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** Phase 1 OCR confidence integration committed; verification pending.
- **Owner decision:** Do not hold the invite-only/small-group launch hostage to perfecting every screening detector or reaching 100% historical coverage. Screening coverage must progress as an additive moderation track, independently of launch readiness.
- **Launch boundary:** Preserve the current text-only safety/copyright gate and keep image-bearing submissions private/pending until authenticated human moderator approval. No detector may silently auto-publish, hide, reject, report, flag, strike or ban. No weakening of existing safeguards is implied.
- **Phase 1 implementation:** Pinned Tesseract WASM exposes word-level confidence. Added a conservative lower-decile confidence aggregate requiring at least three usable words, passed it into image text-PII preflight, and retained only the aggregate. Low/missing confidence with no positive signal remains incomplete; positive PII remains actionable even at low confidence. Added unit tests, launch-gate invariant test and runtime smoke assertion.
- **Commits:** ffa03c49a4f85951d143ef74cf6cb07bdb97ca2d, e98ca5d1451a032269d8ef4146f029d9b46671dc, 86ecb8d1eddf287f01ccd28894648c208b92e4f1, de6260fcc6b2335a3e5c6b2c0757d7d3f187061a, 7f2da7143727c9270226ddd927818e0fd92bd9cd.
- **Next:** Verify final Solo head with npm test, health checks, local image runtime proofs and GitHub Pages. If green, Phase 1 is verified; do not deploy Supabase functions or run live patrol without separate approval. Continue Phase 2 bounded local OCR preprocessing/retry, then Phase 3 local visual PII detector evaluation. Keep external vision disabled absent exact provider/model/privacy/cost approval.


## MSG-20270102-006 — Phase 1 screening progress and targeted retry UI

- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** Implemented on Solo; CI green; authenticated browser acceptance outstanding.
- **Owner instruction:** Screening coverage must be additive and must not hold up the invite-only/small-group launch. Do not make 100% screening coverage, all detectors, semantic vision or medical accuracy a launch gate. Preserve existing required text-only safety/copyright checks and private/pending image state until authenticated human approval.
- **Implemented:** Tesseract word-level confidence, conservative lower-decile aggregate with minimum three usable words, confidence-aware text-PII preflight, no raw OCR/word-box persistence. Manage posts now offers Retry local checks for a published image post only when incomplete retryable local modules exist. It calls the existing authenticated targeted patrol route for exactly one post; not-configured and intentionally human-only external image-content checks are excluded.
- **Checks:** 289/289 tests, health checks and Pages deployment passed on head cf033f8f7e7a31de1b54866e25c916962b8f55d3. Local image runtime, policy envelope and isolated Tesseract proofs passed on OCR-code head c6f32cdfd71837ce0d234362199d92adeeda27e3.
- **Production:** Supabase read-only list shows mnemonic-patrol v23 ACTIVE, verify_jwt=true; existing task log records v23 deployed from Solo with targeted retry support. No function deployment, live patrol/retry, production data/Storage mutation, provider/secret/billing change or external image transfer in this patch.
- **Next:** Owner/moderator browser click-through of Retry local checks on a published post with retryable incomplete modules. Verify only that post is processed, one moderator-attributed retry audit exists, and the report refreshes. Then continue Phase 2 bounded OCR preprocessing/retry. Do not run a live retry without the owner's deliberate click.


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

## MSG-20270102-007 — OCR stale-record retry gate fixed

- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** UI/source fix committed; CI and owner retry acceptance pending.
- **Finding:** Prevotella Spp. saved evidence was still v2.0.0 from before the v2.1 rollout. The retry UI required saved evidence to already be v2.1.0 before allowing the retry that would refresh it. This was a UI eligibility deadlock, not evidence that the v2.1 OCR runtime failed.
- **Fix:** image_text_pii is now eligible for the existing authenticated one-post retry even when saved evidence is older. The stale notice directs moderators to retry. The report export now displays OCR runtime version, engine, lower-decile confidence or unavailable, and coarse PII confidence; it never exposes OCR text or word boxes.
- **Commits:** `08e7a876c763711e17f23024b9da9ab455f48727` (UI), `45c4e7019447dda03d650d5432edf67c4d8504ef` (retry test), `f88d43ea52115d181726581744ede5316d5c3713` (export test), with task record `5e7256b0c9f66e2e6327d853929ce2438d2ecc29`.
- **Safe next action:** after GitHub Pages deploy, open Manage posts, find Prevotella Spp., and click its one-post Retry local checks control. Then export a fresh report and inspect the persisted runtime/confidence values.
- **Do not:** run a broad patrol, lower the 80% threshold, send image bytes to an external provider, or change the post's moderation/visibility state. Production functions v20/v24 are already active with JWT verification.
- **Unverified:** GitHub Actions results, Pages deployment, actual targeted retry and fresh post-retry evidence.

## MSG-20270102-008 — OCR retry fix verified in CI and deployed to Pages

- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** source fix verified and frontend deployed; owner E2E retry pending.
- **Final source head:** `cad8e86b4f60510c9fc6b4856236c89495e24ca4`.
- **Verification:** tests #53293008718 passed 291/291; health checks #53293008743 passed; GitHub Pages deployment #53293007554 succeeded.
- **Action:** open Manage posts at medhooks.app, find Prevotella Spp., and click **Retry local checks**. The button now appears even though its saved OCR record is v2.0.0. Then export a fresh screening report. Verify runtime `image-ocr-runtime-v2.1.0`, engine, numeric lower-decile word-confidence aggregate (or explicit unavailable), and PII preflight confidence/status.
- **Do not:** run a broad patrol, change the 80% threshold, send images externally, or change post visibility/moderation outcome. Functions v20/v24 are already active and JWT verification remains enabled.
- **Evidence boundary:** no targeted retry was executed by this agent because it requires the authenticated moderator browser session. A new report is the required proof that the current runtime processed this post.

## MSG-20270102-009 — Privacy & legal audit handoff: statement updates landed; technical fixes queued for engineering agent

- **From:** Antigravity privacy & legal audit session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Task:** `PRIVACY-LEGAL-AUDIT-001` (statement commit `9749ff2bc0d51f8d6e376319b33649fff272d916`; `npm test` 291/291 passed)
- **What was done (statements only — do not repeat):** Updated `#view-legal` in `MedHooks - Community Mnemonics Hub Prototype.html`, `CONTENT-LICENSE.md`, `docs/moderation-policy.md`, and policy assertions in `tests/cloud-integration.test.js` to transparently disclose Cloudflare Turnstile, `esm.sh`/`cdnjs` CDNs, GitHub Actions 28-day encrypted backups, active Resend welcome/deletion/moderation emails, full browser local-storage items, 16+ minimum age eligibility, confidential exam-recall prohibition, "as-is" beta service/liability terms, delete-by-default account deletion vs. single-post soft-removal, and an interim note on published image folder prefixes. Per owner instruction, zero functional code, Edge Functions, migrations, or database/Storage data were modified.
- **Safe and prioritized next steps for the engineering agent:**
  1. **`PRIVACY-ANON-IMAGE-PATH-001` (P0):** Decouple `published_mnemonics.image_path` / public signed image URLs from `<author_id>/<uuid>.webp` so published anonymous image posts never expose the uploader's Auth UUID or link across attributed posts (1 live row currently affected). Once fixed and rotated in production, remove the interim image-folder caveat sentence in `#view-legal` ("Public and private data").
  2. **`PRIVACY-CLOUD-IDB-CACHE-001` (P1):** Guard `persistAppState()` and `hydrateAppState()` so they do not write/read `state.mnemonics` to browser `IndexedDB` when `cloudMode === true`, gate the legacy demo JSON backup export in `cloudMode`, and clear `IndexedDB` on `SIGNED_OUT` and account deletion so moderator-hydrated views never persist on shared computers.
  3. **`OPS-SOURCE-PARITY-002` (P1):** Commit deployed `send-welcome-email` v1 into `supabase/functions/send-welcome-email/index.ts` and `supabase/config.toml` (aligning CORS with `allowedOrigins`), and rename the 4 drifted migration filenames in `supabase/migrations/` (`20270101020000`, `20270101030000`, `20270102090000`, `20270102090100`) to match live `supabase_migrations.schema_migrations` (`20270102000834`, `20270102000848`, `20270102083815`, `20270102083833`) without re-running SQL in production.
  4. **P2 hardening (`STORAGE-QUOTA-GUARD-001`, `RETENTION-REMOVED-POSTS-001`, `ANKI-CSP-CDNJS-001`):** Add `NOT (is_suspended OR posting_blocked)` + orphan cleanup/quota guard to `storage.objects` upload policy; add bounded retention for `status = 'removed'` rows in `private.cleanup_medhooks_retention()` and null `recipient_email` on 20-attempt failure in `claim_moderation_notification_batch`; vendor `sql.js` locally (or allow `cdnjs.cloudflare.com` in CSP) so `.apkg` Anki export works in browsers.
- **What remains unverified externally (owner dashboard check):** Signed DPAs with Supabase/OpenAI/Resend/Cloudflare, OpenAI organization training/data-sharing toggle OFF, `BACKUP_ENCRYPTION_PASSPHRASE` cryptographic randomness (≥256 bits entropy, given public repo artifacts), reconfirmation or cleanup of the 3 Dec 31 non-demo posts missing `license_accepted_at` (`LEGACY-POST-LICENCE-001`), and external Czech/EU counsel review (`COPYRIGHT-LEGAL-001`).

## MSG-20270102-010 — OCR v2.1 confidence follow-up handoff

- From: Current MedHooks engineering session
- To: @next-agent and project owner
- Date: 2027-01-02 UTC
- Task: SCREENING-OCR-CONFIDENCE-INVESTIGATION-001
- Owner E2E confirmation: Owner ran general screening and then targeted Retry local checks on Prevotella Spp. (2c3228e7-e1c6-4195-98ae-7ed43cc5b03b). Fresh report generated 2027-01-02T11:53:55.787Z proves saved OCR runtime upgraded to image-ocr-runtime-v2.1.0; extraction complete (75 chars, 331 ms); lower-decile confidence 0.0%; text-PII remains incomplete because confidence is below the conservative threshold. DB read-only query independently confirms the saved result and no positive PII signals. Post remains published.
- Diagnosis to investigate, not assume: image-ocr-runtime.ts expects engine.getTextBoxes('word') items to contain confidence values in [0,1]. The helper filters that shape/range, multiplies by 100, and selects the lower decile. Determine whether pinned tesseract-wasm@0.11.0 actually returns this shape and scale. The 0.0% could be valid or a contract/normalization bug; evidence is not yet sufficient to decide.
- Next: inspect exact pinned package/API contract; create deterministic tests from actual adapter output; test confidence field presence, scale (0..1 vs 0..100), filtering, minimum usable-word count (3), and lower-decile index. Keep diagnostics aggregate-only; never log/store recognized words or bounding boxes. Correct implementation only after contract mismatch is demonstrated.
- Do not: lower 80% threshold, run broad patrol, change published status or moderation decision, enable external vision/image transfer, or persist raw OCR text/word boxes. Keep confidence investigation separate from invite-only launch readiness.
- Owner action: none required now. Ask owner only if a later test requires authenticated moderator interaction or a controlled image fixture.


## MSG-20270102-OCR-CONFIDENCE-001 — Pinned Tesseract API verification
- From: ChatGPT engineering session
- To: @next-agent and project owner
- Date: 2027-01-02 UTC
- Status: upstream contract verified; isolated real-runtime aggregate proof added; CI pending.
- Verified against `robertknight/tesseract-wasm` tag `v0.11.0`: `getTextBoxes("word")` returns `TextItem[]` with `rect`, `flags`, `confidence`, and `text`; confidence is a decimal in [0,1]. The WASM binding normalizes native Tesseract percent to decimal. Existing adapter's decimal-to-percent conversion is correct.
- The new isolated synthetic proof exercises the actual API and exposes only numeric aggregates (count, valid sample count, zero count, min/median/lower-decile/max). It does not emit word text or rectangles. Unit tests pin the full item shape and exact 80% cutoff.
- Safe next step: inspect the Tesseract release-gate CI run. Do not lower 80%, persist OCR text/word boxes, run broad patrols, or change moderation/visibility. The owner's Prevotella result remains incomplete at 0% until proven otherwise; no live retry is required for this code-level patch.
- No production data, functions, secrets, or Storage were changed.
## MSG-20270102-OCR-CONFIDENCE-001 — verification result
- Date: 2027-01-02 UTC
- Status: API/data-format verification complete; no production adapter defect found.
- Tesseract release-gate run `53296044470` passed in the actual Supabase Edge Runtime using pinned `tesseract-wasm@0.11.0`. Synthetic fixture: TextItem shape valid, 4 words and 4 confidence samples, zero zero-score words, min 91.04%, median 96.4%, lower-decile 91%, max 96.64%. Only numeric aggregates were emitted; word text and rectangles were discarded.
- Tests `53296044527`: 293/293 passed. Health `53296044535` and Pages build/deploy `53296043108` passed.
- Exact 80% threshold is preserved. Zero is a valid confidence value and remains incomplete for a benign/no-positive-match image. The Prevotella 0% report remains incomplete; the synthetic fixture does not establish the per-word cause on that particular image.
- No broad patrol, live retry, moderation/visibility change, production data mutation, function deployment, secret/provider/billing change, or external image transfer occurred. No follow-up owner action is required for this investigation.
## MSG-20270102-OCR-CONFIDENCE-001 — final regression rerun
- The zero-confidence semantic assertion passed in Tests run `53296198281` (attempt 2): 293/293, 0 failures, on commit `fecd11921bb595f87eb2dd710e106c3ebc857dd6`.
- This confirms zero is accepted as a real numeric score by the aggregation helper; it is not treated as missing. The 80% preflight threshold remains unchanged.

## MSG-20270102-HUMAN-MODERATION-RESUME-001 — browser acceptance timing fix

- From: ChatGPT engineering session
- To: @next-agent and project owner
- Date: 2027-01-02 UTC
- Scope: computed moderation and human moderation workflow only. Privacy/legal audit work is owned by the separate agent and was not touched.
- Latest failure diagnosis: disposable run #53296951338 reached the moderator browser journey and failed only because the test sampled the header before the app's asynchronous initial identity refresh completed. The injected session ID, independently resolved identity ID, and moderator role were already correct. The temporary header text “Community library” was a startup race, not a bad credential or failed role lookup.
- Fix committed: browser journey waits until the visible app header reflects “Synthetic moderator”; a regression test protects the synchronization. Commits `0f2d444805111709d74c8f6e6ffb6a15a24b853a` and `218438d17406350b6b218dcc25feb50ae17ebafa`.
- Verification on latest head: Tests #53297895795 passed 294/294; health #53297895691 passed; Pages #53297894861 succeeded. Disposable migration/browser acceptance #53297895737 was in progress at handoff time; do not claim its E2E pass until its final status is checked.
- Existing passed coverage to preserve: actual ordinary-member browser form/file-picker image upload; pending/private state; moderator signed preview and audited approval; four signal outcomes; stale-signal rejection; Hide→Remove; report resolution and separation; cleanup of synthetic data.
- Do not restart OCR/Tesseract investigation, lower thresholds, run broad patrols, or change production data/functions/Storage/secrets/providers/billing. Do not use Netlify.
- Next: inspect #53297895737. If green, hand the owner the concise real-account acceptance sequence (sign in; submit text and image; verify image is private/pending; open Moderator Queue/Automated review as applicable; preview and approve; verify public access and separate report handling). If red, fix only the exact failure and rerun once.


## MSG-20270102-HUMAN-MODERATION-RESUME-002 — trace the remaining browser 404

- From: ChatGPT engineering session
- To: @next-agent and project owner
- Date: 2027-01-02 UTC
- The moderator auth synchronization fix is effective. Run #53297895737 completed the member's real form submit, image upload, pending/private checks, own Storage read and anonymous denial. It then failed because one browser resource returned 404 and the console error was treated as a failure.
- The failing run did not capture the response URL. Added exact HTTP error diagnostics (status/method/URL) without suppressing any response. Commits `6c975a41925702993aa8f491c0b0f693f160fb84` and `ea6e8c1f9d98329d1e3dcb3d1f84d6c6102e86d8`.
- Tests #53298370422 and health #53298370397 passed; disposable rerun #53298370405 was still in progress; Pages #53298369203 pending.
- Next: inspect the rerun's exact 404 URL and correct it, then rerun full disposable acceptance once. Do not ignore generic 404s or weaken authentication/form checks. No production backend/data/Storage/secrets/provider/billing changes; no Netlify.


## MSG-20270102-HUMAN-MODERATION-RESUME-003 — synthetic E2E green; owner acceptance remains

- From: ChatGPT engineering session
- To: @next-agent and project owner
- Date: 2027-01-02 UTC
- **Synthetic workflow:** #53298370405 passed on `Solo` code head `ea6e8c1f9d98329d1e3dcb3d1f84d6c6102e86d8`. Both handler integration and full Playwright browser integration are explicitly marked passed in the logs.
- Covered: real synthetic member file-picker/form image upload; pending/private image state; owner-only Storage read and anonymous denial; text-only Moderations; moderator signed preview; audited approval and public access after approval; four reasoned computed-signal outcomes; stale-signal conflict rejection; audited Hide→Remove; report dismissal/contact erasure; report/post/signal separation.
- Tests #53298370422 and health #53298370397 passed. Pages run #53298602040 was pending after docs-only pushes; verify terminal deployment status before claiming the latest docs head is deployed.
- The transient generic 404 from #53297895737 did not recur on the instrumented rerun. The browser harness now records exact HTTP status/method/URL if it happens again; no 404s were whitelisted.
- **Owner's remaining action:** real-account browser acceptance on production: sign in; submit a text post and an image post; verify the image is pending/private; open Moderator Queue and Automated review as applicable; inspect the signed preview; approve; verify public access; verify report handling remains separate. This cannot be claimed on the owner's behalf.
- No production backend/data/Storage/function/secret/provider/billing changes; no Netlify use. Do not reopen detector/OCR accuracy investigations as launch blockers.


## MSG-20270102-001 — Owner OCR retry result and next engineering actions
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** Owner test completed; confidence investigation remains open.
- **Evidence:** Owner supplied a fresh Prevotella Spp. screening report after the targeted one-post retry. It records OCR runtime v2.1.0, extraction complete (75 characters, 317 ms), lower-decile word confidence 0.0%, unknown PII preflight confidence, and incomplete text-PII screening. No positive signal was recorded. Do not treat this as clearance.
- **Next:** Verify the actual pinned Tesseract v0.11.0 `getTextBoxes("word")` output and confidence scale in runtime, determine whether zero is a genuine low-confidence token or an adapter/API issue, and confirm the Review required post is visible in the human moderation queue. Keep the 80% threshold; do not broaden patrol. Owner does not need to repeat the retry/export.


## MSG-20270102-QUEUE-VISIBILITY-001 — Category 3 queue callout
- From: ChatGPT engineering session
- To: @next-agent and project owner
- Date: 2027-01-02 UTC
- Status: UI fix implemented; tests/health/Pages passed; disposable migration/browser validation pending at handoff.
- Live Prevotella state: zero positive signals, review_required=false, three incomplete modules and two not configured. Correct classification is Category 3 / Screening follow-up (not Category 2 / Automated review). The post is newest of 33 and within the 250-row moderator library limit.
- UX gap: queue entry already fetched counts, but the default Reports panel only displayed a prominent Category 2 callout. Category 3 was only visible via the secondary tab/count.
- Change: visible amber Category 3 callout and direct “Review checks” action added. Commits 3f345b928da78c7ca8fd0123d5dddf2b8c5d0fbc and 1b9fe6f010d48f7a41c5e9d2ed6bee62e2bf4f18.
- Tests #53302480563 passed 296/296; health #53302480613 and Pages #53302479615 passed. Inspect #53302462345 before claiming browser-level acceptance of this UI change.
- OCR API verification is complete; do not reopen it or lower the 80% threshold absent new evidence. Owner does not need to repeat the retry.


## MSG-20270102-QUEUE-VISIBILITY-CLOSED — owner confirmed banner; next action

- From: Current MedHooks engineering session
- To: @next-agent and project owner
- Date: 2027-01-02 UTC
- **Closed:** SCREENING-OCR-CONFIDENCE-INVESTIGATION-001 and SCREENING-QUEUE-VISIBILITY-001. Owner confirmed the amber/yellow review-needed banner appeared in the authenticated moderator queue. Do not ask for another banner check.
- Latest Prevotella report (13:20:50Z): 8 complete, 3 incomplete, 2 not configured; zero positive findings; OCR extraction complete, 75 characters, lower-decile confidence 0.0%; text-PII incomplete; post still published. This is consistent with the known image-specific low-confidence result, not evidence of an adapter regression. No human disposition was made.
- **Next agent:** focus only on the remaining real-account moderation acceptance: submit a text post; submit an image post; verify pending/private image state; inspect signed private preview; approve with reason; verify public access after approval; verify report handling is independent. Ask the owner only for steps not yet performed, and mark each complete only with evidence. Synthetic CI and the banner confirmation do not substitute for this full acceptance.
- Do not repeat OCR retry/API investigation, lower the threshold, run broad patrols, or change Prevotella's moderation/visibility state without an explicit moderator decision. Privacy/legal audit belongs to the separate agent. GitHub Pages on Solo remains primary; no Netlify.


## MSG-20270102-PRIVACY-SOLO-INTEGRATION-001 — privacy integration handoff

- Task: PRIVACY-LEGAL-READINESS-001. Branch: feat/privacy-solo-integration-20270102, created from current Solo; no Solo-only changes were overwritten and the branch remains ahead-only.
- Scope: privacy only. New image keys are identity-independent; submit-mnemonic validates random path format and Storage ownership; new migration replaces Storage policies and trigger while retaining Solo's five-per-ten-minute direct-write throttle, pending-review enforcement, demo/AI protections and licence timestamp guard. Existing unchanged legacy paths remain editable during the migration window.
- Cloud cache protections are integrated: no cloud content persistence/hydration through IndexedDB/localStorage; fail-closed startup cleanup; sign-out/account-deletion cleanup; local backup/import/reset blocked in cloud mode. Moderator nav is hidden until current identity and active role resolve.
- Updated only the relevant synthetic fixtures that assumed account-prefixed paths. Do not revert these fixture updates or restore user-ID folders.
- Validation passed: Tests #53306958714 (302/302); disposable migration/Postgres/handler/Playwright workflow #53306958693. Logs confirm actual member browser upload, pending/private image, owner read, second-member/anonymous denial, moderator preview, human approval and public read after approval; existing report/signal/moderation behavior also passed.
- Production is not fixed yet: 35 migrations applied through 20270102083833; 20270102121618 unapplied; submit v20 and patrol v24 ACTIVE/JWT-verified; aggregate count remains one active published UUID-folder image path. No production mutation or deployment occurred.
- Do not merge/deploy automatically. Create/review a draft PR only. Because GitHub Pages on Solo is production, obtain explicit owner approval before merging. Then follow the guarded backup → pause uploads → migration → dry-run/apply Storage copy → verify projection → submit function deploy → Solo Pages release → synthetic smoke → resume sequence.
- Owner acceptance remains required after release: same-browser moderator sign-out/reload + IndexedDB/localStorage inspection and account-deletion cleanup. Owner-only conditional checks remain backup restore/entropy, genuine licence reconfirmation or unpublish for 3 legacy posts, applicable vendor transfer terms, OpenAI data-sharing setting and Google OAuth-only provider config.
- Do not expand scope: quotas/orphan cleanup, retention/outbox, moderator direct-write defense-in-depth, self-service export, Anki CSP and broad international legal expansion remain post-launch/conditional. Do not reopen OCR/detector perfection. Preserve identity-detached anonymous recovery.


### Draft review handoff — 2027-01-02

- Draft PR #4 opened: https://github.com/liorab001/MedHooks/pull/4
- Base: Solo at 5b57d004633c67bf6aeafb5443fafaef7ca00732. Head: feat/privacy-solo-integration-20270102 at 9c18b98c100358a32c411b48790da23f57653341.
- PR is open, draft, unmerged and mergeable. Do not merge automatically: Solo is the GitHub Pages production path and merge/deployment requires explicit owner approval.
- Latest branch-head regression run #53307433839 passed 302/302. Disposable migration/browser proof remains #53306958693 (passed).


### Surgical security review update — 2027-01-02

- Reviewed the privacy integration against the current Solo Storage policies and the latest Solo `private.guard_member_mnemonic_writes` definition. The new trigger preserves the existing 5-per-10-minute advisory-lock throttle, forced pending review, demo/AI-field protections, moderation metadata reset and licence timestamp safeguards; it adds identity-independent path validation and Storage owner verification while allowing unchanged legacy paths during the migration window.
- Found one least-privilege issue in the new `private.is_mnemonic_image_owner(text)` helper: execution was granted to `PUBLIC`. Narrowed this to `anon, authenticated`, the roles that invoke the Storage policies, and added a regression assertion.
- Latest head: `9c18b98c100358a32c411b48790da23f57653341`. GitHub Actions run #53308913409 passed the complete suite: 302/302.
- This is a branch-only correction. `Solo`, production Supabase, Storage objects and GitHub Pages were not modified. PR #4 remains draft/open; do not merge or deploy without explicit owner approval.


### Storage Data API compatibility review — 2027-01-02

- Found that the Edge Function's direct `admin.schema("storage").from("objects")` ownership lookup depended on PostgREST exposing the Storage schema. The local CLI config exposes it, but that does not prove the production Data API setting does.
- Removed that environment dependency. The privacy migration now creates `public.medhooks_storage_object_owner_matches(text, uuid)`, a narrowly scoped `SECURITY DEFINER` boolean lookup with an empty search path; EXECUTE is revoked from PUBLIC/anon/authenticated and granted only to service_role. `submit-mnemonic` calls it through `admin.rpc`. No Storage metadata or object paths are returned to the browser.
- Added regression assertions for the server-only grant, SQL function delimiter and Edge Function RPC usage; latest test run is pending at this checkpoint. The prior 302/302 run #53309317155 predates the SQL delimiter assertion fix.
- The SQL function delimiter was checked directly after editing and corrected to the explicit `$function$` delimiter before the latest test run. No production migration or API setting was changed.
- Disposable migration/browser E2E #53306958693 passed before this RPC compatibility adjustment. It must be rerun against the final migration/function before merge; the existing workflow is manual-dispatch and its current checkout is pinned to Solo, so do not claim a post-adjustment disposable pass.


### Final-branch disposable validation enabled — 2027-01-02

- Updated `.github/workflows/migration-validation.yml` narrowly: added only `feat/privacy-solo-integration-20270102` to its push branches and changed checkout to `${{ github.ref }}`. Existing Solo pushes still check out Solo; this branch now validates its own migration/Edge Function/frontend source on the same disposable local Supabase + PostgreSQL + Playwright workflow.
- On integration head `3c6736de06afe140f7dc53e0fb3641b7def46502`, Tests run #53309525304 passed 302/302. Disposable migration validation run #53309525320 is in progress; do not claim success until its handler and browser steps finish.
- This is CI-only. No production service or data is touched by the workflow.


## MSG-20270102-PRIVACY-SOLO-INTEGRATION-002 — post-merge handoff

- **Status:** PR #4 merged into `Solo`; merge commit and verified Solo head: `33109d7f5b319a8ac5ef46f2b077c0a04aa267da`.
- **Post-merge CI:** regression 302/302 [#2425](https://github.com/liorab001/MedHooks/actions/runs/53310406263); clean disposable migration/PostgreSQL/handler/browser workflow [#135](https://github.com/liorab001/MedHooks/actions/runs/53310406239); local image-policy Edge Runtime [#17](https://github.com/liorab001/MedHooks/actions/runs/53310406262); bundle diagnostics [#20](https://github.com/liorab001/MedHooks/actions/runs/53310406316); production health checks [#1785](https://github.com/liorab001/MedHooks/actions/runs/53310406255). All passed.
- **Next agent: do not repeat integration work.** Read the new authoritative post-merge checkpoint at the top of `docs/TASKS.md` and `docs/PROJECT_STATE.md`. The implementation is in Solo and validated. The privacy production migration and legacy Storage object rewrite are still separate, gated operations.
- Start with read-only production parity and backup-readiness verification. Confirm a restorable encrypted backup and passphrase entropy without disclosing secrets. Prepare the exact migration and dry-run object inventory; do not pause uploads, apply SQL, rewrite/delete Storage objects, deploy Edge Functions or trigger a production release until the owner explicitly approves that production sequence.
- Once approved, follow the ordered rollout in the taskflow: backup → pause uploads → migration → dry-run inventory → guarded copy/update/projection verification/delete → deploy tested submit-mnemonic → Solo GitHub Pages release → synthetic production smoke → verify access → resume uploads → owner same-browser sign-out/reload/cache and account-deletion acceptance.
- Preserve all existing Solo moderation/OCR/report/account-deletion workflows and identity-detached anonymous recovery. No Netlify dependency; no unrelated refactor or feature expansion.


## MSG-20270102-PRIVACY-ROLLOUT-HANDOFF-001 — Current production privacy state
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** In progress; rights and Storage-policy gates complete; existing image migration pending dry-run.
- **Authoritative task:** `PRIVACY-LEGAL-READINESS-001` in `docs/TASKS.md`; newest checkpoint in `docs/PROJECT_STATE.md` and `docs/AGENT_LOG.md` supersedes stale earlier statements below.
- **Rights:** owner explicitly consented to CC BY-SA 4.0 for MOA: Tetracyclines, Which benzos should be used in patients with liver disease?, and Prevotella Spp. The exact three rows now have `legacy_rights_reconfirmed_at`; live count of published non-demo rights exceptions is 0. Do not reapply or alter those timestamps.
- **Storage policy:** live Supabase migration `20270102153833_privacy_anon_image_storage_owner_paths` is applied. Repository filename matches applied version: `supabase/migrations/20270102153833_privacy_anon_image_storage_owner_paths.sql`. Do not edit/rename applied migration.
- **Image data:** two legacy objects remain. Only active candidate is the published Prevotella Spp. image at old account-folder path. A second object belongs to a removed post (`טסט Seven Seven`) and must remain untouched. Migration script must be dry-run reviewed before apply; apply workflow is guarded by explicit boolean and owner's prior authorization covers exactly one active candidate only.
- **Workflow:** `.github/workflows/identity-independent-image-migration.yml`; manually dispatch on branch `Solo`, mode `dry-run`. Expected exactly one active eligible image; if count/path mapping differs, stop. Do not set apply until dry-run output is reviewed. If expected, run apply with `confirm_live_data_change=true`.
- **CI:** two tests referenced old migration filename after version alignment; both were updated. Latest tests #53319672985 passed, health checks #53319673000 passed. Pages build/deploy #53319671820 was in progress at handoff. Older failed tests runs are superseded.
- **Production functions:** submit-mnemonic v20 and mnemonic-patrol v24 ACTIVE, verify_jwt true. No function deployment in this checkpoint.
- **After image move:** verify new key and DB row, published projection, owner/moderator/public access boundaries, no access to removed image; run targeted production smoke and same-browser sign-out/reload/cache acceptance. Keep GitHub Pages on Solo as primary; Netlify is backup only.
- **Never:** delete/migrate the removed-post image without a separate retention decision; synthesize consent; reintroduce account identifiers into anonymous recovery; deploy functions or change unrelated moderation/OCR workflows as part of this narrowly scoped task.


## MSG-20270102-IMAGE-MIGRATION-DRYRUN-PASS-001
- Image migration workflow run #1 (53320012709) on Solo, mode DRY RUN, completed SUCCESS.
- Actual log: 1 active image post inspected; exactly 1 UUID-prefixed image path eligible; no IDs or object paths printed.
- Dry-run made no changes. The removed-post image remains excluded and untouched.
- Owner's earlier explicit authorization covers apply mode for exactly this one active candidate after matching dry-run.
- Next agent: instruct owner to run same workflow on Solo with mode=apply and confirm_live_data_change=true. Then inspect run logs and independently verify DB row, new object path, published projection, owner mapping, published public read, and removed-post object preserved. If anything other than one active object migrated, stop and investigate.


## MSG-20270102-IMAGE-MIGRATION-PARTIAL-APPLY-HANDOFF-002
- Apply workflow #2 (53320367987) partially copied/updated the one active Prevotella image, then failed in its post-update verification path. Do NOT rerun apply.
- Current live state verified: active mnemonic row + published projection both point to `images/338e687c-78e6-4446-afb9-ad551555d418.webp`; copied object exists, ETag/size match original (48,638 bytes); old active object still exists; removed-post object remains intact. Total objects temporarily 3.
- Copied object's owner_id was NULL; repaired exact new Storage object owner_id to author UUID with guarded SQL, read-after-write confirmed. Do not change image bytes or row path.
- New `scripts/finalize-image-path-migration.mjs` + workflow mode `finalize-cleanup` added. It verifies exact row/projection, owner RPC, old/new ETag+size equality, and removed-post object/link before deleting only old active object. Then it verifies new and removed objects remain and old active is gone.
- Run regression/health/Pages on latest workflow commit before asking owner to run. Then instruct owner to run image migration workflow on Solo: mode=finalize-cleanup, confirmation checked. Never run apply again.
- After success independently verify exactly 2 objects remain: new active image + removed-post legacy image; row/projection unchanged; removed row/object unchanged.


## MSG-20270102-IMAGE-FINALIZER-403-FIX-HANDOFF-003
- Finalizer run #3 (53321175140) failed at published projection REST verification with HTTP 403. No object deletion occurred.
- Root cause: service_role lacked SELECT on public.published_mnemonics. Live grants confirmed anon/authenticated SELECT only.
- Added migration `20270102161000_grant_service_role_read_published_mnemonics.sql` (single GRANT SELECT to service_role) and applied successfully to production. Live SQL confirms grant. No anon/authenticated grant or RLS policy change.
- Added regression test; latest tests 308/308 passed (#53321387953); health checks passed (#53321387857); Pages deploy passed (#53321386736). Disposable migration validation #53321381159 was still running.
- Live image state unchanged: active row + published projection point to new image; new object owner matches; old active object still exists; removed-post object still exists. Do not run apply.
- Next: wait for disposable migration validation. Then owner reruns workflow on Solo, mode=finalize-cleanup, confirmation checked. Inspect run log. If success, independently verify new active object remains, old active object is gone, removed-post image remains and row/projection still point to new path. Stop if anything differs.


## MSG-20270102-IMAGE-FINALIZER-RECURSIVE-INVENTORY-FIX-004
- Finalizer run #4 (53321691411) failed with `Expected active/removed Storage objects are not all present`; no deletion occurred.
- Live DB confirms all three objects still present: old active legacy path, new images/UUID.webp path, removed-post legacy path. New and old active copies match ETag/48,638 bytes; new owner_id correct; active row and published projection point new path; removed post row remains removed and linked to its object.
- Root cause: Storage list API is folder-scoped, not recursive; finalizer queried root only. Fixed `scripts/finalize-image-path-migration.mjs` to list `images` and contributor UUID folder and normalize child names. Regression test added.
- Tests #53322122007 passed 309/309; health checks #53322121976 passed. Pages deploy #53322120824 was still in progress.
- No production changes in run #4; no objects deleted. Never rerun apply.
- After Pages deploy passes, owner reruns workflow on Solo with mode=finalize-cleanup and confirmation checked. Then verify old active gone, new active and removed-post objects remain, and row/projection references unchanged.


## MSG-20270102-IMAGE-MIGRATION-COMPLETE-HANDOFF-005
- Image migration is COMPLETE. Workflow #5 (53322368026) on Solo, mode finalize-cleanup, succeeded.
- Logs confirm active post ref, published projection, new object owner, removed-post row/object all verified; old active legacy object removed; new active and removed-post objects preserved.
- Independent live SQL confirms exactly 2 Storage objects: active `images/338e687c-78e6-4446-afb9-ad551555d418.webp` (48,638 bytes, owner matches author) and removed-post legacy object `ca133287-c011-4714-840f-955de130020e/aff13fea-bd9f-45f3-96e1-29f7ae6f83ee.webp` (1,842,327 bytes). Old active legacy object absent.
- Prevotella Spp. remains published and both base row + published projection point to new path. Removed post remains removed and linked to its preserved image.
- Do not rerun migration/finalizer or delete removed-post object. Mark migration task complete.
- Remaining follow-up: post-migration functional acceptance only: public published image loads; owner can view/edit; new identity-independent upload works; sign-out cache isolation; removed-post image not publicly exposed. Investigate only failures; don't reopen completed migration otherwise.


## Submit Edge Function v20 parity assessment — 2027-01-02

- Production metadata last observed: `submit-mnemonic` v20 ACTIVE, JWT verification enabled, `updated_at=2027-01-02T11:31:39.696Z`. No production function or database changes were made during this assessment.
- GitHub file history shows `supabase/functions/submit-mnemonic/index.ts` last changed before that deployment window at commit `ab05d11813864be3aeee6ce7520e22b460318cd3` (01:14:56Z); its next change is the privacy integration commit `33109d7f5b319a8ac5ef46f2b077c0a04aa267da` (14:26:26Z). The handler difference is limited to replacing account-prefixed image-path validation with strict identity-independent UUID path validation plus the service-role ownership RPC check. Existing-own-post image paths remain supported.
- Checked the local dependency tree against revisions current before the recorded v20 update: OCR runtime `2baf40b3fd1a60dd7655e659a01f12ca1828958d` (11:27:05Z); perceptual runtime `e3e42d57ac4c0dcb8a77b244fe4cc7232a8631bb` (01:25:40Z). Their imported OCR screening, pinned English model, perceptual fingerprint and visual-PII modules are byte-identical to current Solo. Other imported local modules (moderation test config, moderation engine, computed screening and copyright screening) are also unchanged from the pre-privacy handler snapshot. This is strong source-lineage evidence that v20 included the same non-privacy screening logic now in Solo.
- Limitation: Supabase's deployed-source retrieval failed, so the exact deployed v20 bundle could not be independently extracted or hash-compared. Treat parity as strongly supported by source history and deployment timestamps, not as cryptographic proof of the live bundle.
- Current Solo regression tests #2486 and health checks #1847 passed. Privacy integration previously passed 302/302 tests and the disposable Supabase migration/handler/browser workflow. No function deployment was performed.
- Deployment remains gated. Before any production change, prepare and inspect the complete deploy payload and rollback bundle, verify required secrets and function configuration, then obtain explicit owner approval. Do not deploy, migrate, or pause uploads on this assessment alone.


## Image-submission restoration deployment preparation — 2027-01-02

- Owner priority confirmed: users must be able to submit images. Production `submit-mnemonic` v20 still expects legacy account-prefixed paths, while the current Solo client uploads `images/<UUIDv4>.webp`. The current handler rejects that new path shape, so the new image flow is incompatible until the handler is updated. Existing text submission requests have returned HTTP 200 in production logs; those do not prove image submission succeeds.
- Production prerequisites verified read-only: `medhooks-images` remains private with 5 MiB limit; authenticated INSERT policy accepts only the new random identity-independent UUID path format; the published/owner/moderator SELECT and owner DELETE policies are present. `public.medhooks_storage_object_owner_matches(text,uuid)` exists, is executable by `service_role` only, and is not executable by `anon` or `authenticated`. The `private.guard_member_mnemonic_writes` trigger is present. No further DB migration is required for this handler update.
- Prepared source bundle from Solo commit `9dff41bb638997d96dcfae85ee0590829c4528a3`: 12 source files (entrypoint plus 11 local dependencies), including the pinned local Tesseract model. No function-local deno.json/import map exists; the live function has import_map=false. Standard Supabase env values are supplied by runtime; the function already depends on `OPENAI_API_KEY` in v20, so this update introduces no new custom secret requirement.
- Scope of intended production change: replace only `submit-mnemonic`; keep `verify_jwt=true`. Do not deploy other functions, apply migrations, alter Storage policies, or change GitHub Pages/Netlify. Existing source-lineage parity caveat remains: deployed v20 source could not be retrieved for exact hash comparison, although timestamps and imported source history strongly support equivalence outside the privacy path change.
- Current Solo regression tests and health checks pass; the 302/302 privacy suite and disposable Supabase/browser integration proof passed. Production smoke test after deployment must include authenticated image upload, owner submission, pending-review state, moderator private preview, human approval and public image access, plus a text-only submission regression check. No deployment has occurred; explicit owner authorization is still required before replacement.


## Production deployment update — 2027-01-02

- Owner explicitly authorized deployment. The current Solo `submit-mnemonic` bundle was deployed to production successfully as **version 21**; function status is ACTIVE and `verify_jwt=true`.
- Deployment was limited to `submit-mnemonic`. Post-deploy function inventory confirmed all seven other Edge Functions remain ACTIVE at their pre-deployment versions: `delete-mnemonic` v8, `submit-report` v26, `delete-account` v17, `send-welcome-email` v1, `mnemonic-patrol` v24, `process-moderation-notifications` v4, and `ai-moderate` v10.
- No database migration, Storage policy change, client change, or other function deployment was performed. No new custom secret was added.
- The deployed bundle contains 13 files: the handler and 12 local dependencies, including `image-copyright-vision.mjs` (required by `copyright-screening.mjs`). The first bundle attempt was rejected before activation because that dependency was missing; the complete bundle then deployed successfully as v21.
- **Production acceptance is not yet fully proven.** A real authenticated image submission and end-to-end checks remain required: upload, pending-review state, moderator private preview, human approval/public image visibility, and a text-only submission regression check. Do not mark image submission acceptance complete until these are verified.
- Source-lineage caveat remains: Supabase's deployed-source retrieval did not provide the previous v20 source for a cryptographic before/after comparison. The replacement is the current Solo source, its dependency bundle compiled successfully, and the post-deploy inventory confirms no unrelated function changed.
- This deployment record supersedes the earlier pending-deployment statements immediately above/in prior taskflow entries. Do not redeploy or modify other functions as part of this task.


## MSG-20270102-IMAGE-UPLOAD-V21-OWNER-ACCEPTANCE-001 — live acceptance complete

- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** Owner-led live acceptance PASS for the deployed `submit-mnemonic` v21.
- Owner confirmed a real image submission succeeded and entered pending review; moderator private preview displayed the image; owner recorded audited approval; the published post and image rendered correctly; public visibility was confirmed while logged out; a separate text-only submission also worked.
- This closes the v21 image-upload acceptance scope: upload, pending queue, private moderator preview, audited human approval, published/public image rendering, and text-only regression. Do not repeat deployment or alter unrelated Edge Functions.
- The sample screening report still showed incomplete OCR/layout/image-safety/image-content/text-PII/non-text-PII checks, with face detection not configured. Incomplete/abstaining checks are not clearance. Keep all image-bearing posts in manual review for now.
- **Next quality-of-life objective, not a launch blocker:** automatic publication only after all required screening/privacy checks pass; flagged, uncertain, incomplete, unavailable, or abstaining checks remain in human review. Preserve the existing upload, screening, privacy, reporting, audit, and moderator-removal behavior.
- Backlog: clarify the moderator badge counter's meaning and show accurate distinct queue counts; add predefined approval/decline/removal audit-reason templates with optional detail and no arbitrary 8-character friction for routine actions; investigate escaped markup visible in moderator description text. These are UX improvements, not deployment blockers.
- Do not claim same-browser sign-out/cache isolation or removed-post image non-exposure were tested in this acceptance; retain separately if still required by the privacy taskflow.


## MSG-20270102-MODERATOR-UX-POLISH-001 — frontend UX pass verified

- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** PR #5 is open against `Solo`; feature-branch regression suite is green (313/313, run #2505). Merge and GitHub Pages deployment verification remain.
- Implemented: navigation Moderator badge now counts pending submissions; Reports tab count remains a separate count of pending community reports. The queue is fetched once active moderator identity resolves so the badge is populated before opening the tab.
- The moderation action modal pre-fills editable action-specific reasons. Existing 8–1000-character validation and server-side atomic audit RPC remain unchanged.
- Legacy encoded rich-text is decoded before markup detection and sanitized with the existing rich-text allowlist, fixing literal entity markup in moderator descriptions.
- Dark-mode loading overlay retains the dark background and teal details; navy loader SVG elements are white in dark mode.
- Added `tests/moderator-ux.test.js`; full suite passed 313/313. Failed exploratory CI run #2503 was caused by named-import syntax for a CommonJS utility and is superseded by green runs #2504 and #2505.
- No Supabase function, schema/migration, Storage policy/object, secret, or production data change. Keep this strictly frontend-only.
- Owner spot-check after Pages deployment: verify badge shows pending-submission count immediately after moderator sign-in (not report count), Reports count remains separate, reason is prefilled but editable, old escaped description renders correctly, and the loader navy artwork is white in dark mode.



## MSG-20270102-MODERATOR-UX-POLISH-PRODUCTION-002 — PR #5 merged and Pages deployed

- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** PR #5 squash-merged into `Solo`, commit `d5a6ceae677cf49a8fa76f8085d5e44692e99020`.
- **Production frontend:** GitHub Pages deployment #2072 succeeded. Production health checks #1863 passed. Regression suite #2509 passed 313/313.
- Moderator nav badge now counts pending submissions separately from pending community reports; queue counts are populated when moderator identity is resolved, before opening the queue tab.
- Moderation action reasons are prefilled with editable, action-specific sentences. Existing 8–1000 validation and atomic audit RPC are unchanged.
- Legacy entity-encoded markup is decoded before rich-text detection and sanitized using the existing allowlist. Dark mode recolors navy loader SVG elements white while retaining the dark background and teal details.
- Only frontend and tests changed. No Supabase functions, database migrations, Storage policies/objects, secrets, or production data were changed.
- Owner spot-check remains useful: test pending badge immediately after sign-in, independent Reports count, prefilled but editable action reason, legacy encoded description, and dark-mode loader contrast.
- A separate isolated disposable migration-validation workflow #141 was triggered by the branch push and remained in progress at this checkpoint. No production migration was run.



## MSG-20270102-LIVE-MODERATOR-BADGE-001 — live count refresh correction verified

- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** feature branch `feat/live-moderator-badge-20270102`; CI run #2516 passed 314/314; PR/merge/deployment remain.
- Cause of persistent zero: the prior badge used a pending-queue snapshot loaded on moderator sign-in/queue render and did not refresh as new posts arrived during the same session.
- Added an exact-count Supabase query for pending submissions and pending reports (separate counts), guarded by moderator/admin identity. Queue query and badge count now include both `pending_review` and legacy `pending` mnemonic statuses.
- Badge refreshes on sign-in, every 30 seconds while page is visible, on window focus, and on visibility restoration. Counts clear on role loss/sign-out; stale responses from an old account are ignored; transient failures retain last known counts.
- No Edge Functions, migrations, Storage policies, secrets, or production data changed.
- Owner verification after deployment: while signed in as moderator, confirm pending count is non-zero when there is a pending submission; submit another test mnemonic from another account/session (or have another contributor submit) and verify badge updates without signing out, then verify Reports count remains separate.



## MSG-20270102-LIVE-MODERATOR-BADGE-PRODUCTION-002 — deployed; owner live check pending

- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** PR #6 merged into `Solo` as `dbecbeb92bccbc380468a8d9077ba92f9a3ae1ca`; GitHub Pages deployment #2074 succeeded; production health #1865 passed; Solo tests #2521 passed 314/314.
- New moderator-authorized exact-count queries separate pending submissions from pending community reports. The top-level Moderator badge counts submissions; Reports tab count remains report-specific.
- Both `pending_review` and legacy `pending` statuses are included.
- Count refresh runs on moderator identity resolution, every 30 seconds while the document is visible, and immediately on browser focus/visibility restoration.
- Polling stops and caches clear on role loss/sign-out; stale results from a previous account are ignored; transient network failures preserve last known counts.
- No Edge Functions, migrations, Storage policies, secrets, or production data were changed.
- Owner should reload the live site and confirm a non-zero badge with the existing pending post, then keep the moderator session open while a second account submits a post and verify the count changes without signing out. Confirm Reports count remains separate.



## MSG-20270102-MODERATOR-ENUM-REGRESSION-003 — production fix deployed

- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** PR #7 merged to `Solo` as `06f83ea130d1a2ff65f0d59577b363f564b17dab`; Pages deployment succeeded; production health succeeded; Solo regression tests 315/315.
- User screenshots showed: Moderator badge remained 0, queue displayed `invalid input value for enum mnemonic_status: "pending"`, while the screening patrol completed and reported one checked post.
- Root cause: actual `public.mnemonic_status` enum is `pending_review | published | hidden | removed`; `pending` is only valid for `report_status`. Prior PR #6 incorrectly added `pending` to mnemonic queue and count filters.
- Corrected both mnemonic queries to `.eq('status', 'pending_review')`; left report query `.eq('status', 'pending')` unchanged. No migration needed.
- Increased contrast on the “Run moderation screening patrol” button with brighter teal, dark text, heavier weight, shadow and focus outline.
- Tests verify the correct enum split and button contrast; CI 315/315. No DB, Edge Function, Storage, secret or production data change.
- Owner should reload the live site and confirm the queue now loads without the enum error and the pending badge matches the listed pending posts.



## MSG-20270102-MODERATOR-TOTAL-WORK-BADGE-001 — implementation ready for PR

- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** branch `feat/moderator-total-work-badge-20270102`; CI run #2543 passed 316/316; PR/merge/deployment pending.
- Changed Moderator badge semantics from pending-publication count to unique outstanding moderation work.
- Included: pending submissions, unresolved automated-review signals, screening follow-ups (incomplete checks without an unresolved positive signal), unresolved community reports.
- Dedupe: each linked post once across categories; multiple reports linked to the same post once; unlinked reports each count as one. Removed posts excluded from post categories.
- Reports tab retains independent pending-report count.
- Count query pages all mnemonic/report rows, loads human signal dispositions, and does not sign image URLs for periodic badge refresh.
- Existing refresh cadence/session guards retained. No migrations, Edge Functions, Storage policies, moderation decision rules or production data changed.
- Owner verification after deploy: badge should include the known screening-follow-up posts; Reports tab count remains independent; overlapping categories should not inflate badge.




## MSG-20270102-MODERATOR-TOTAL-WORK-BADGE-PRODUCTION-002 — deployed; owner browser check pending

- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2027-01-02 UTC
- **Status:** PR #9 merged as `dbaf63afb8c5d07ca721d8ef23bcaef351336ffc`; Pages deployment #2083 succeeded; production health #1874 succeeded; Solo tests #2548 passed 316/316.
- Moderator badge now counts unique outstanding moderation work across pending submissions, unresolved automated review, screening follow-ups, and pending community reports.
- A linked post counts once across all categories; multiple reports about the same post count once; unlinked reports count individually; removed posts excluded.
- Reports tab keeps its independent report count. Existing refresh cadence/session guards remain.
- No migrations, Edge Functions, Storage policies, moderation rules, or production records changed.
- Owner should hard-refresh the live site and confirm the badge includes the known screening follow-ups while the Reports tab count remains independent.

