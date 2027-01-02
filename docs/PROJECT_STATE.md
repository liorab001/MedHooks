# MODERATOR BADGE — TOTAL OUTSTANDING WORK DEPLOYED (2027-01-02)

**Production:** PR #9 squash-merged into `Solo` as `dbaf63afb8c5d07ca721d8ef23bcaef351336ffc`. GitHub Pages deployment #2083 succeeded; production health checks #1874 succeeded; Solo regression suite #2548 passed **316/316** tests.

- Moderator badge now counts unique outstanding moderation work: pending submissions; active/published posts with unresolved automated moderation signals; posts with incomplete checks and no unresolved positive signal (screening follow-up); unresolved community reports.
- A post appearing in multiple categories counts once. Multiple reports linked to the same post count once. Unlinked reports count individually. Removed posts are excluded from post-work categories.
- Reports tab retains its separate pending-report count.
- Count query pages all mnemonic rows and pending reports (no fixed 250-row cap), loads signal dispositions in batches, and avoids image signing during periodic badge refresh.
- Existing 30-second visible-tab refresh, focus/visibility refresh and session/role guards remain.
- No database migrations, Edge Functions, Storage policies, screening decision rules, or production records changed.
- **Owner verification:** hard-refresh `medhooks.app`, confirm the badge reflects the two known screening-follow-up posts plus any other open work, and confirm the Reports tab still shows its independent report count. Also verify a post appearing in more than one category increments the badge only once.

---

# MODERATOR BADGE — TOTAL OUTSTANDING WORK (2027-01-02)

**Status:** implementation complete on feature branch; CI run #2543 passed **316/316** tests. PR/merge/deployment and owner browser verification remain.

- The badge now represents unique outstanding moderation work, not only posts awaiting publication approval.
- Included work: pending submissions; published/active posts with unresolved automated moderation signals; posts with incomplete screening checks and no unresolved positive signal (screening follow-up); unresolved community reports.
- **Deduplication:** a post appearing in multiple categories counts once. Multiple reports linked to the same post count once. An unlinked report counts as its own item.
- Removed posts are excluded from post-work categories. Pending reports remain outstanding until resolved.
- Reports tab count remains a separate report count; the global Moderator badge uses `totalOutstanding`.
- Count query pages through all mnemonic rows and pending reports (no fixed 250-row cap), loads signal dispositions in batches, and omits image signing for this badge-only query to avoid generating private image URLs during periodic refresh.
- Existing 30-second visible-tab refresh, focus/visibility refresh, moderator identity guard and sign-out clearing remain.
- No database migrations, Edge Function deployments, Storage-policy changes, screening decision rules, or production records changed.
- CI: run #2543 on commit `ceaffaa7c884911999a241b8e3f26ff9bfb73686`, **316 passed / 0 failed**.
- **After deployment:** owner should verify the Moderator badge is non-zero with the known screening follow-ups, that reports remain separately counted, and that overlapping categories do not inflate the total.

---

# MODERATOR QUEUE ENUM REGRESSION — FIXED AND DEPLOYED (2027-01-02)

**Production fix:** PR #7 merged into `Solo` as `06f83ea130d1a2ff65f0d59577b363f564b17dab`.

- **Root cause:** `public.mnemonics.status` uses `public.mnemonic_status`, whose actual production values are `pending_review`, `published`, `hidden`, and `removed`. The string `pending` belongs to the separate `report_status` enum. The prior badge patch incorrectly used `pending` in the mnemonic query, so both moderator queue and exact pending-submission count queries failed with PostgreSQL enum error.
- **Fix:** both mnemonic queries now use only `eq('status', 'pending_review')`. The reports query remains `eq('status', 'pending')` because that is valid for reports. No enum/schema migration was needed or applied.
- **UI:** the “Run moderation screening patrol” button now has a brighter teal surface, dark high-contrast text, stronger weight/shadow, and visible keyboard-focus outline.
- **Regression coverage:** tests assert valid mnemonic enum filters and preserve the distinct report enum filter; button contrast classes are covered.
- **Verification:** PR CI passed 315/315; production Solo tests passed 315/315; production health checks passed; GitHub Pages deployment completed successfully.
- **Scope:** frontend and browser Supabase client query only. No production data, database schema, Edge Functions, Storage policies, secrets, or moderation rules were changed.
- **Owner follow-up:** reload `medhooks.app`, confirm the moderator queue loads without the enum error, confirm pending submissions are listed and the badge count is accurate, and check the brighter patrol button.

---

# LIVE MODERATOR BADGE REFRESH — MERGED / DEPLOYED (2027-01-02)

**Production status:** PR #6 squash-merged into `Solo` as commit `dbecbeb92bccbc380468a8d9077ba92f9a3ae1ca`. GitHub Pages deployment #2074 completed successfully; production health checks #1865 passed; production-branch regression suite #2521 passed **314/314**.

- The previous badge fix held a queue snapshot and did not update when new submissions arrived after moderator sign-in. This follow-up adds a separate moderator-authorized exact-count query.
- **Moderator badge:** counts pending submissions; **Reports** tab count remains a separate count of pending community reports.
- Both `pending_review` and legacy `pending` mnemonic statuses are included in moderator queue and exact-count queries.
- Refreshes at moderator identity resolution, every 30 seconds while visible, on browser focus, and on visibility restoration.
- Stops polling and clears cached counts on sign-out/role loss. Delayed responses from a previous signed-in account are ignored. Transient errors preserve the last known count instead of falsely showing zero.
- Feature-branch tests and PR tests passed 314/314; production Solo tests passed 314/314; production health checks passed; Pages deployment succeeded.
- **Change boundary:** frontend and browser Supabase client query only. No Supabase Edge Function, migration, Storage policy, secret/provider/billing setting, or production data was changed. The separately running disposable migration validation is CI-only, not a production migration.
- **Owner live verification remains:** reload `medhooks.app` while a pending submission exists and confirm the Moderator badge is non-zero. Then keep the moderator session open and submit another post from a different account/session; confirm the count updates within 30 seconds (or immediately after returning focus). Confirm the Reports tab count remains independent.

---

# LIVE MODERATOR BADGE CORRECTION — VERIFIED ON FEATURE BRANCH (2027-01-02)

**Scope:** follow-up correction to the moderator badge after the owner confirmed that pending submissions still showed `Moderator 0` in production.

- **Cause addressed:** the previous badge fix was a session-start snapshot. It did not refresh when another contributor submitted a post while the moderator was already signed in.
- **New count source:** added a moderator-authorized exact-count query for pending submissions and pending community reports. The primary Moderator badge now uses the exact pending-submission count; the Reports tab keeps a separate exact pending-report count.
- **Status compatibility:** both `pending_review` and legacy `pending` mnemonic statuses are included in the moderator queue and badge count, matching the UI's existing pending-status normalization.
- **Refresh behavior:** count refreshes on moderator sign-in/identity resolution, every 30 seconds while the document is visible, and immediately on browser focus/visibility restoration. Opening/reloading the full moderator queue also refreshes the counts.
- **Safety:** refresh calls require a currently authenticated, active moderator/admin identity. A delayed result for a previous account cannot update a newly signed-in account. On sign-out or role loss, polling stops and cached counts are cleared. Transient request failures preserve the last known count instead of falsely resetting to zero.
- **Regression coverage:** updated `tests/moderator-ux.test.js` covers the exact-count query, legacy pending statuses, polling/focus refresh, role/session guard and separate report count.
- **CI:** feature branch run #2516 passed **314/314** tests (commit `e2db5402e97668e782de5d53eabce5b198d97136`).
- **Change boundary:** frontend and browser Supabase client query only. No Edge Function, migration, Storage policy, secret/provider/billing setting, or production data changed.
- **Next:** merge the feature PR into `Solo`, verify GitHub Pages deployment, then owner confirms the Moderator badge becomes non-zero and remains current when a new post arrives during an existing moderator session.

---

# MODERATOR UX + DARK-MODE LOADER POLISH — MERGED / PAGES DEPLOYED (2027-01-02)

**Authoritative production checkpoint.** PR #5 was squash-merged into `Solo` as commit `d5a6ceae677cf49a8fa76f8085d5e44692e99020`. GitHub Pages deployment completed successfully (run #2072); the production health checks passed (run #1863); the complete test suite passed **313/313** (run #2509).

- **Moderator navigation badge:** now counts pending submissions, independently from pending community reports. The Reports tab retains the separate pending-report count. The moderator queue is fetched as soon as the active moderator identity resolves, so the badge is accurate before the Moderator tab is opened. Demo/local mode counts local pending statuses; counts above the fetch cap display as `100+`.
- **Moderation reasons:** the action modal pre-fills concise, action-specific suggestions for publish/restore, hide, remove, flag, unflag and copyright-clear actions. Suggestions are editable. Existing 8–1000 character validation and atomic server-side audit RPC remain unchanged.
- **Legacy description rendering:** one level of entity encoding is decoded before markup detection; resulting rich markup is passed through the existing rich-text allowlist sanitizer. This fixes literal `&quot;` / `&lt;br />` artifacts without bypassing sanitization.
- **Dark-mode loader:** dark backdrop and teal accents are preserved; navy SVG loader artwork and the navy wordmark render white for legible contrast.
- **Regression coverage:** `tests/moderator-ux.test.js` covers the badge split and sign-in initialization, editable reason suggestions with unchanged minimum validation, safe entity-encoded markup rendering, and loader contrast.
- **Change boundary:** frontend and tests only. No Supabase Edge Function, migration, Storage policy, secret/provider/billing setting, database, Storage object, or production user data was changed.
- **Owner spot-check remains:** check the Moderator badge with a pending post immediately after moderator sign-in; confirm Reports count remains separate; open an approval action and see the prefilled editable reason; view a legacy escaped description; and view the loader in dark mode. GitHub Pages workflow success is verified; browser visual acceptance by the owner is still desirable.
- **Separate disposable migration-validation workflow #141** was automatically triggered by the Solo push and was still running at this checkpoint. It is an isolated CI stack, not a production migration or release dependency; no production data or schema was changed by this UX pass.

---

# MODERATOR UX + DARK-MODE LOADER POLISH — VERIFIED ON FEATURE BRANCH (2027-01-02)

**Scope:** small post-launch frontend quality-of-life pass. PR #5 targets production branch `Solo`; this checkpoint records the implementation and verification before merge/deployment.

- **Moderator badge:** fixed the shared badge updater to count pending submissions, not pending community reports. The Reports tab retains its own independent pending-report count. Cloud moderator queue is fetched as soon as the active moderator identity is resolved, so the badge is accurate even before opening the Moderator tab. Demo/local mode counts local pending statuses. Queue cap is represented as `100+` rather than implying an exact 100.
- **Audit-reason convenience:** moderation action modal now pre-fills concise action-specific suggestions for publish/restore, hide, remove, flag, unflag and copyright-clear actions. Suggestions remain editable. Existing 8–1000 character validation and atomic server-side audit RPC are intentionally unchanged; no audit requirement was weakened.
- **Legacy description rendering:** entity-encoded legacy content is decoded one level before markup detection and then passed through the existing rich-text sanitizer. This fixes visible `&quot;` / `&lt;br />` artifacts without bypassing the allowlist sanitizer.
- **Dark-mode loader:** keeps the dark navy backdrop and teal accents but renders navy SVG artwork (stethoscope/hook/ECG and wordmark) white in dark mode for legible contrast.
- **Regression coverage:** new `tests/moderator-ux.test.js` covers the badge split and sign-in initialization, editable reason suggestions with unchanged minimum validation, safe entity-encoded markup rendering, and dark-mode SVG contrast.
- **CI:** Tests run #2505 (commit `01470b766a6f903255dbac059baa772f7d934f3b`) passed **313/313**. Earlier failed run #2503 was a test-import syntax issue and was corrected; the current run is green. No failing tests remain.
- **Change boundary:** frontend + regression test only. No Supabase Edge Function, migration, Storage policy, secret/provider/billing, database, Storage object, or production user data was changed.
- **Next:** merge PR #5 into `Solo`, verify the GitHub Pages deployment, then owner spot-check the moderator badge with a pending post, action reason prefill, escaped legacy description, and dark-mode loading screen. Do not deploy Supabase functions or alter screening rules for this UX work.

---

# IMAGE UPLOAD v21 — OWNER ACCEPTANCE COMPLETE / NEXT QUALITY-OF-LIFE GOAL

**Verified by the project owner on 2027-01-02. This checkpoint supersedes older statements below that describe submit-mnemonic v21 deployment or owner browser acceptance as pending. Historical entries remain for auditability.**

- **Production deployment:** `submit-mnemonic` v21 was reported deployed ACTIVE with JWT verification enabled. Deployment replaced only that function; the other seven Edge Functions remained active at their previous versions. No database migration, Storage-policy change, or unrelated function deployment was part of this deployment.
- **Owner end-to-end acceptance: PASS.** A real owner-created image submission succeeded; the post appeared pending review; moderator private preview loaded the actual image; the owner recorded an audited approval; the post became published and the image rendered correctly; the owner confirmed public visibility while logged out; a separate text-only submission also worked.
- **What this proves:** the deployed image submission path, pending-review state, moderator preview, audited human approval, published image rendering/public visibility, and text-only regression path all worked in the owner's live browser test.
- **What this does not prove:** incomplete screening modules are not clearance. The sample screening report showed OCR/layout/image-safety/image-content/text-PII/non-text-PII gaps, including face detection not configured. Keep all image-bearing submissions in manual review until required privacy/safety checks are demonstrably reliable. Do not treat zero signals or incomplete checks as clearance.
- **No further v21 deployment work is required** based on the completed acceptance checks above. Do not redeploy or modify unrelated functions to repeat this test.
- **Next post-launch quality-of-life goal (not a launch blocker):** automatic publication of images only when every required screening/privacy gate passes. Route positive findings, uncertain results, incomplete/unavailable checks, and detector abstentions to human review. Preserve all existing upload, OCR, copyright, duplicate, privacy, reporting, audit, and moderator-removal functionality; never weaken safeguards to increase automation.
- **Post-launch moderator UX backlog:** (1) clarify/fix the Moderator badge counter so pending posts awaiting review are not represented by a misleading zero; first verify whether the current badge counts reports, pending posts, or another queue category, and keep those counts semantically distinct; (2) offer concise predefined approval/decline/removal audit reasons with optional moderator detail; remove the arbitrary eight-character minimum for routine decisions or allow a one-click template to satisfy the audit reason requirement. Preserve meaningful audit records and require detailed rationale where the action genuinely needs it.
- **Minor observed display defect:** a moderator view rendered escaped description markup literally (`&quot;` / `&lt;br />`). Record for later UI triage; not a v21 acceptance blocker because the published card rendered the content correctly.
- **Remaining checks not covered by this acceptance:** same-browser sign-out/cache isolation and removed-post image non-exposure were not part of the owner's reported v21 test. Do not claim those checks passed; retain them in the privacy verification taskflow if still applicable.

---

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

## PRIVACY-LEGAL-READINESS-001 — merged into Solo; production rollout remains gated (2027-01-02)

**Authoritative post-merge status. This section supersedes earlier entries below that describe PR #4 as draft/open/unmerged or the final disposable validation as pending. Historical entries are retained for auditability.**

- **Merge:** PR [#4](https://github.com/liorab001/MedHooks/pull/4) was squash-merged into `Solo`. Merge commit / current Solo head at verification: `33109d7f5b319a8ac5ef46f2b077c0a04aa267da`. The branch comparison confirmed `Solo` points to this exact commit.
- **Regression suite:** 302/302 passed, run [#2425](https://github.com/liorab001/MedHooks/actions/runs/53310406263).
- **Disposable integration:** clean disposable Supabase stack, migration replay, PostgreSQL integration, source regression suite and teardown all passed, run [#135](https://github.com/liorab001/MedHooks/actions/runs/53310406239). This is the post-merge validation against Solo.
- **Local image-policy Edge Runtime integration:** passed, run [#17](https://github.com/liorab001/MedHooks/actions/runs/53310406262).
- **Edge Function bundle diagnostics:** passed, run [#20](https://github.com/liorab001/MedHooks/actions/runs/53310406316).
- **Production health checks:** passed, run [#1785](https://github.com/liorab001/MedHooks/actions/runs/53310406255).
- **Scope preserved:** privacy integration adds identity-independent image object keys, Storage ownership checks and the service-role-only ownership RPC, plus cloud-cache cleanup protections. Existing moderation/OCR, report handling, account deletion, licence safeguards, pending-image review and deployment paths were retained and exercised by the regression/disposable validation.
- **Production boundary:** merging to Solo changes production source. This work did **not** apply the new Supabase migration, rewrite existing production Storage objects, deploy Supabase Edge Functions, change secrets/providers/billing, or manually initiate GitHub Pages deployment. Do not describe the privacy fix as fully live until the separately approved production rollout is completed.
- **Next critical sequence:** (1) read-only verify current production migration/function state and backup readiness; (2) prove the encrypted backup can be restored and its passphrase has adequate entropy without disclosing it; (3) pause image uploads under an approved maintenance window; (4) apply migration `20270102121618_privacy_anon_image_storage_owner_paths.sql`; (5) run the migration script in dry-run and reconcile the inventory; (6) only with explicit owner approval, copy legacy objects to random identity-independent keys, update base rows, verify published projections, then delete old objects; (7) deploy the tested `submit-mnemonic` function; (8) release the Solo frontend through the normal GitHub Pages path; (9) run synthetic production smoke and verify private/public access; (10) resume uploads and complete same-browser sign-out/reload/cache and account-deletion cleanup acceptance.
- **Approval rule:** this merge authorization was not authorization to mutate production Supabase, Storage, functions, secrets or user data. Obtain separate explicit owner approval before any production migration, object rewrite or function deployment. GitHub Pages on Solo remains primary; Netlify is not a normal dependency.
- **Do not reopen:** OCR/detector perfection, broad legal expansion or post-launch hardening items unless a concrete release-blocking regression appears. Preserve identity-detached anonymous recovery; never reintroduce account identifiers into recovery records.
- **Read-only production checkpoint (2027-01-02, resumed):** Owner confirmed the existing 64-character randomly generated backup passphrase is securely stored; no secret value was requested or exposed. The Jan 1 encrypted backup and isolated restore drill remain verified (backup run #53125659310; restore run #53125978203), but a fresh backup/restore is still required immediately before rollout. Live Supabase currently has 33 migrations applied; privacy migration `20270102121618` remains unapplied. Current Edge Function inventory reports `submit-mnemonic` v20 and `mnemonic-patrol` v24 ACTIVE with JWT verification; older v18/v21 notes below are historical. Storage inventory: 2 objects, 1 referenced by an active post and 1 referenced only by a removed post; no unreferenced objects. Three published non-demo posts still lack either rights-confirmation timestamp. Existing Storage policies still require account-UUID folder prefixes, so the new `images/<random-uuid>.<extension>` frontend path is not yet production-compatible. No production writes, migration, object rewrite/deletion, function deployment, or Pages release were performed in this checkpoint. The removed-post object is excluded from the active migration script and must not be deleted or migrated without a separate retention decision. Next: obtain a fresh backup and restore proof, then reconcile the exact active/removed object inventory and rights exceptions before requesting explicit approval for the production rollout.


### Privacy, data-handling, and legal statement audit — 2027-01-02

- Completed a read-only audit of live Supabase (`nyfmtjewncporixcowcf`) schema, RLS policies, SQL/column grants, `SECURITY DEFINER` RPCs, `pg_cron` retention jobs, Storage policies, and all 8 deployed Edge Functions (`submit-mnemonic` v20, `mnemonic-patrol` v24, `submit-report` v26, `delete-account` v17, `delete-mnemonic` v8, `process-moderation-notifications` v4, `send-welcome-email` v1, retired `ai-moderate` v10), alongside GitHub Actions workflows, frontend data flows, and OSS notices (`PRIVACY-LEGAL-AUDIT-001`).
- Updated user-facing `Terms & Policies` (`view-legal`), `CONTENT-LICENSE.md`, and `docs/moderation-policy.md` in plain English (`9749ff2bc0d51f8d6e376319b33649fff272d916`; 291/291 tests pass): added 16+ minimum age eligibility, confidential/recalled exam-item prohibition, "as-is" beta service & liability terms, complete third-party disclosures (Cloudflare Turnstile, `esm.sh`, `cdnjs`, GitHub Actions 28-day encrypted backups, active Resend welcome/deletion/moderation emails), full browser local-storage items, delete-by-default account deletion vs. single-post soft-removal retention, and an interim transparency note on published image folder prefixes.
- Per owner instruction, zero technical code, Edge Function, database, or Storage changes were made. Flagged technical follow-ups for the engineering agent in `docs/TASKS.md`: `PRIVACY-ANON-IMAGE-PATH-001` (P0: `<author_id>/` prefix in `published_mnemonics.image_path` on 1 published anonymous image post), `PRIVACY-CLOUD-IDB-CACHE-001` (P1: cloud-mode `persistAppState()` writes to browser `IndexedDB` without clearing on sign-out), `LEGACY-POST-LICENCE-001` (P1: 3 early Dec 31 non-demo posts lack recorded `license_accepted_at`), `OPS-SOURCE-PARITY-002` (P1: unversioned `send-welcome-email` v1 and 4 migration timestamp filename mismatches), `STORAGE-QUOTA-GUARD-001` (P2), `RETENTION-REMOVED-POSTS-001` (P2), and `ANKI-CSP-CDNJS-001` (P2).

### OCR retry — owner-run verification result (2027-01-02 12:54 UTC)

- Owner completed the targeted one-post retry on Prevotella Spp. and supplied a fresh standalone report; no further owner retry/export is needed.
- The report records `image-ocr-runtime-v2.1.0`, Tesseract `tesseract-wasm@0.11.0 (eng 4.0.0_best_int)`, extraction complete (75 characters; 317 ms), lower-decile word confidence 0.0%, and PII preflight confidence unknown. Text-derived PII remains incomplete; no positive detector signal was recorded. This is not a privacy clearance.
- The result confirms the stale-version retry path is usable, but does not yet prove the confidence aggregate is correct for this real image. Engineering follow-up: validate the package's actual `getTextBoxes("word")` data and confidence scale against live runtime output; determine whether 0.0% is a genuine low-confidence word or an adapter/API issue. Keep the 80% threshold and conservative incomplete state unchanged.
- Confidence API investigation is complete: pinned Tesseract v0.11.0 API shape/scale verified upstream and in actual Edge Runtime; synthetic proof #53296044470 and 293/293 regression run #53296198281 passed. No adapter defect; the live image's 0% remains a valid conservative low-confidence result. Keep the 80% threshold.
- Read-only live DB check shows this post has no positive signals and review_required=false, with three incomplete and two not-configured checks. Correct destination is Category 3 / Screening follow-up. It is newest of 33 posts and within the moderator library limit.
- Added a visible Category 3 screening-follow-up banner to the default moderator queue with a direct action. UI commit 3f345b928da78c7ca8fd0123d5dddf2b8c5d0fbc; test commit 1b9fe6f010d48f7a41c5e9d2ed6bee62e2bf4f18. Tests 296/296, health and Pages pass. Disposable browser/migration validation #53302462345 was still running at this checkpoint. No production post status or moderation state changed.

### OCR retry deadlock — verification update (2027-01-02)
- Final source head: `cad8e86b4f60510c9fc6b4856236c89495e24ca4`. Tests passed 291/291 (#53293008718); health checks passed (#53293008743); GitHub Pages deployment succeeded (#53293007554). The UI now permits the targeted local retry for stale image-text-PII records and exports runtime/engine/confidence diagnostics.
- Production `mnemonic-patrol` v24 and `submit-mnemonic` v20 remain ACTIVE with JWT verification. No live retry or broad patrol has been executed. Owner/moderator authenticated click-through and fresh evidence read-back remain outstanding.

### OCR retry deadlock — 2027-01-02

- Live read-only inspection of Prevotella Spp. (`2c3228e7-e1c6-4195-98ae-7ed43cc5b03b`) found its saved `image_ocr_screening.version` is `image-ocr-runtime-v2.0.0`, with no persisted `ocr_confidence_percent`; the saved screening timestamp predates the OCR v2.1 production rollout. The policy module also records v2.0.0. The HTML export previously omitted OCR runtime version/engine/confidence diagnostics.
- Root cause of the inaccessible retry: the moderator UI required the saved row to already identify `image-ocr-runtime-v2.1.0` before it would classify `image_text_pii` as retryable. This made a stale v2.0 record ineligible for the very retry needed to refresh it.
- Source fix on Solo: image_text_pii is now retryable through the existing authenticated one-post patrol for any stale saved version; the notice now explains that saved evidence predates the confidence runtime. The export now includes saved OCR runtime version, engine, lower-decile confidence (or unavailable), and the PII preflight's coarse confidence label.
- Live Supabase read-only check confirmed `mnemonic-patrol` v24 and `submit-mnemonic` v20 ACTIVE with JWT verification enabled. No function deployment, live retry, broad patrol, post visibility/moderation change, database write, Storage mutation, secret/provider/billing change, or external image transfer was performed in this patch.
- Commits: task record `5e7256b0c9f66e2e6327d853929ce2438d2ecc29`; UI `08e7a876c763711e17f23024b9da9ab455f48727`; retry regression `45c4e7019447dda03d650d5432edf67c4d8504ef`; export regression `f88d43ea52115d181726581744ede5316d5c3713`.
- **Verification pending:** GitHub Actions tests/health/Pages on the final head. After deployment, a moderator must click Retry local checks on Prevotella Spp.; then export a fresh report and verify v2.1.0, a numeric confidence aggregate, and the corresponding PII preflight state. The OCR confidence threshold is unchanged; raw OCR text and word boxes remain unpersisted.
### Moderator screening report export — 2027-01-02

- Added a moderator/admin-only one-click export action to every Manage posts card, including text-only posts with no positive signals.
- Export is a standalone HTML file that can be shared directly or printed to PDF. It includes post reference/status, saved screening engine/version, per-module states, image OCR/PII/metadata/perceptual/provider statuses, redacted detector signals, uncertainty and explicit no-clearance caveats.
- Export is generated locally in the browser; it does not call an API or upload anything. Contributor identity, reporter/contact details, raw OCR text, image bytes, signed preview URLs, account identifiers and secrets are excluded.
- Source implementation commit: `40e5c648caab4f3925e3c6d257feb1ffca37676f`; regression test commit: `47dcb07cae4348e0729b3c0172de390b1df5f249`. Regression suite #53284291489 passed 282/282 after moving the export action onto every Manage posts card; health checks #53284291457 passed. GitHub Pages live deployment was not independently verified. No production functions, database, Storage, secrets or hosting settings changed.

### Current authoritative release state — 2027-01-02 (engineering checkpoint complete; owner E2E next)

- Production deployment is complete. `submit-mnemonic` v19 and `mnemonic-patrol` v22 are ACTIVE, both with `verify_jwt=true`. Protected rollout #53229452454 succeeded; both bundles were about 7.7 MB.
- Production migration history is 33/33. Migrations 20270102000834 and 20270102000848 are applied; report-resolution and computed-signal disposition RPC/table are present.
- Disposable workflow #53218912986 passed actual member-browser image upload/file picker, private own-folder Storage, outsider denial, pending-only image state, moderator signed preview, audited approval, all four signal dispositions, stale rejection, Hide→Remove, report resolution/contact erasure and state separation.
- Isolated Edge Runtime #53228248563 passed local Tesseract OCR/PII redaction, QR/barcode, perceptual and combined OCR+QR with face deferred. OCR text is not retained and no image requests leave the service.
- Production synthetic smoke #53231003573 passed member/outsider/moderator magic-link identities, private/pending image submission, read denial, moderator preview, audited approval, published-reader access, signal disposition and report-RPC check. Cleanup-only #53231172478 passed. Final SQL audit: zero reserved synthetic Auth users, zero synthetic posts, zero synthetic report rows, zero known synthetic Storage objects.
- Privacy/publication: Moderations receives text only. `EXTERNAL_IMAGE_VISION_ENABLED=false` in patrol. Every image-bearing post remains private/pending; it cannot be auto-published or marked screened. Human moderator inspection + audited approval is required. Incomplete/no-match is never clearance. Face inference is `not_configured` in production; this is a deliberate post-launch deferral, not a negative match.
- No live patrol was invoked. No real member account/content/Storage was used or changed; no external image transfer or provider/billing/secret setting change occurred.
- **Next and only release gate:** owner-led manual browser E2E: Google/social sign-in; submit a text-only and image post; confirm image remains private/pending and invisible to public readers; as moderator inspect the private preview and approve with a reason; confirm public readability only after approval; verify reports, post actions and signal dispositions remain separate. If this passes, proceed to small invite-only launch.
- Do not reopen face inference, UPC-E completeness, semantic vision, OCR engine bake-offs or detector-job architecture before owner E2E. These are post-launch improvements.

### 2027-01-01 — invitee image upload source contract covered; launch gates still open (Solo)
- Source tests now cover the full invitee image-upload contract: optional image control, browser MIME/size/dimension/downscale/WebP processing, authenticated own-folder upload to the private bucket, server path ownership validation, local scans/shared envelope, image pending-only publication, moderator role checks and 300-second private preview.
- Moderator evidence now presents saved provider-screening status without a blanket external-transfer claim; no-match/incomplete/unavailable are not clearance.
- Tests #53200041679 passed 252/252; health #53200041569 and Pages #53200040494 passed. Scanner-to-envelope Edge Runtime #53199241868 passed 15/15.
- Actual submit/patrol handler integration and a signed-in browser upload have not been executed. Production parity remains P0: deployed submit v18 and patrol v21 still contain external image-vision paths; the Solo local-first changes are not deployed. Do not claim production local-only or launch readiness.
 
### 2027-01-01 — isolated local image scanner-to-envelope proof passed (Solo)
- Dedicated synthetic-only Edge Runtime workflow #53199241868 passed 15/15 assertions using the real local OCR, visual-PII/perceptual, metadata/copyright and computed-screening modules.
- A synthetic fake-identifier PNG was locally OCR-scanned; its redacted PII signal reached the shared image_text_pii module, mapped from detector blocked to policy complete, required human review and blocked publication. Unsupported GIF OCR/visual scans stayed incomplete. The image did not auto-publish; text-only auto-publish stayed unchanged.
- The runtime reported zero outbound fetches and external vision disabled; OCR text and fake identifier values were not returned. Worker memory/CPU limits remained unchanged.
- This is not actual submit/patrol HTTP-handler or signed-in upload verification. Invitee upload, Storage privacy/RLS, five-minute moderator preview and audited moderator approval/hold/reject remain required before first invite-only launch.

### 2027-01-01 — local image policy modules connected to shared moderation envelope (Solo)
- Source fix: both submission and patrol local image modules are now registered in the shared computed moderation envelope: OCR, text-derived PII, non-text PII, image layout and perceptual duplicate.
- Positive local PII results use detector status blocked; the shared adapter maps this to a completed module with its redacted positive signal intact. Incomplete/no-match remains incomplete, not cleared.
- Manage posts already renders the module labels and redacted image evidence/status/uncertainty, without retaining/displaying raw OCR text or sending user images to an external vision service.
- GitHub verification: Tests #53198568581 passed 246/246; health #53198568631 and Pages #53198567220 passed.
- Not yet launch-ready: actual image-bearing submit/patrol execution in a disposable Edge Runtime and authenticated invitee/member/moderator browser acceptance remain outstanding. Keep images private/pending until audited moderator approval; no production deployment occurred. Semantic vision and detector accuracy loops remain out of scope.



### Contributor profile visibility — 2026-12-31
- Root cause confirmed from live RLS policies: the owner-specific profile query selects from `public.mnemonics` where `author_id = auth.uid()` and `status = 'published'`, but the existing SELECT policy only allowed an owner's `pending_review` rows. The public browse projection showed the posts without exposing `author_id`, so the feed worked while profile ownership aggregation received no own published rows.
- Applied migration `20261231211023_allow_authors_to_read_own_published_mnemonics.sql`: authors can SELECT only their own rows when status is `pending_review` or `published`; moderator access remains unchanged. Anonymous posts remain anonymous in the public view; the author can see their own anonymous post in their private profile view.
- Verification under the `authenticated` database role with the contributor's JWT subject returned both newly published test posts (one anonymous, one attributed). A separate unrelated UUID returned zero own rows. No content or UI workaround was needed.


### Account-deletion retention choice — 2026-12-31
- Corrected mismatch found during UI review: the dialog previously described anonymous retention but offered no explicit choice, while delete-account v11 retained all eligible published posts automatically.
- Dialog now has a checked-by-default `Delete all my published posts` checkbox. Unchecking it explicitly requests retention of eligible published posts anonymously. The general acknowledgement and typed DELETE confirmation remain separate requirements.
- Browser adapter sends `keepPublishedPosts` as a boolean. Edge Function v13 rejects requests without an explicit boolean and only queries eligible published posts / creates recovery codes when it is true. When false, it passes an empty retained-post list to the existing deletion RPC, causing all authored posts to be deleted.
- UI success text and farewell email distinguish the two choices. No account was deleted during this implementation. Live end-to-end testing must still use a disposable non-admin account.


### 2026-12-31 account deletion failure investigation
- User attempted the retention path after UI update; account deletion failed before Auth deletion.
- Supabase logs identified exact cause: `operator does not exist: name = public.medhooks_role` at the admin-role guard. PL/pgSQL's special `CURRENT_ROLE` keyword shadowed the local variable named `current_role`.
- Fixed by renaming local variable to `account_role`; production migration `20261231212200_fix_account_deletion_role_variable_shadowing` applied successfully.
- Verified account UUID from request still exists, is not deleted, role=member, and still owns 2 published posts. The recovery token created by the failed attempt (code was never returned) was deleted to avoid an orphan record. No account data was deleted or anonymized.
- Retry may proceed only after the user refreshes/reopens the dialog. No destructive retry performed by agent.

### Farewell email 403 — 2026-12-31
- Production function log confirmed Resend returned HTTP 403 for the post-deletion farewell email. The request was attempted; this was not a missing-key skip.
- Function fallback sender was `notices@notifications.medhooks.app`, while the verified DNS domain / intended API-key domain restriction was `medhooks.app`. This is a likely mismatch if `MODERATION_FROM_EMAIL` was unset; secret values are not readable through current tooling, so whether the fallback was used is unconfirmed.
- Corrected fallback to `MedHooks <notices@medhooks.app>`; deployed delete-account v14. Non-2xx responses now log a bounded (500-char) Resend response body so future failures expose the provider's specific reason. No additional email was sent during this fix.

### Recovery UX and account emails — 2026-12-31
- New recovery codes use `MH-XXXX-XXXX-XXXX`, with 12 random Crockford-style Base32 characters (60 bits), grouped 4-4-4. Existing 64-hex recovery codes remain valid for compatibility with codes already issued.
- Replaced browser `window.prompt()` with a branded in-app recovery modal, explicit copy action, delivery status, and acknowledgement button.
- Farewell email now has a branded HTML version and readable plain-text version. Sender fallback is `MedHooks <notices@medhooks.app>`; no new sender secret required.
- Added welcome email for new Google registrations only. Client invokes an authenticated Edge Function only for accounts created within 30 minutes; database claim table/RPC makes delivery idempotent and allows controlled retry after failures. Returning logins are skipped.
- Production: delete-account v16, submit-report v20, send-welcome-email v1. Database migration `20261231230000_add_welcome_email_delivery_tracking` applied. GitHub changes committed to Solo.
- Email delivery still requires a real provider send test. The previous farewell send returned HTTP 403; delete-account v14 added provider response-body logging, but the original recipient is no longer available from Auth after deletion. Do not claim delivery is fixed until a controlled test confirms Resend accepts the sender and API key.

### Report form recovery UX and scrollbar polish — 2026-12-31
- Recovery-code input is now hidden by default. It appears only when the reporter selects the reason `Contributor request to remove a post`; changing away clears any entered code. It is labelled as required for former account holders, while active contributors may still submit without a recovery code.
- Reworked report modal structure: rounded outer panel clips content; header remains fixed; form owns the scroll area with thin, rounded, theme-aware scrollbar styling. This addresses the square scrollbar protruding past rounded panel edges.
- Commit: `940e6fbaaad9ae1963d72e637381850cc9576210`.

### Report target integrity
When Report a Post is opened from a specific post, its Post URL/ID field is read-only and displays the selected post reference. The general report entry point (opened without a selected post) still allows manual URL/ID entry.

### Logged-out profile identity bug — 2026-12-31
- Root cause: `getCurrentDemoAuthor()` fell through to the local/demo identity (`@lior`) whenever `cloudMode` was true but `cloudUser` was null. The My Profile navigation then opened a synthetic `@lior` profile with zero cloud posts. This was not an authenticated account profile and did not mean the deleted account still existed.
- Fix: cloud mode now returns no current author when signed out. My Profile prompts for Google sign-in; `renderProfile()` has a safe signed-out state; SIGNED_OUT clears stale profile identity and navigates away from an own-profile view. Public contributor profiles can still be opened by passing a specific author from a post.
- Commit: `284021cbb971d0c84d901bfc80a8ffb634cd166c`.

### Recovery report linkage hotfix — 2026-12-31
- The end-to-end report test exposed a production bug: `submit-report` verified the recovery code and derived `recoveryTokenId`, but omitted `recovery_token_id` from the `reports` insert. The report was accepted, but no durable token-to-report link was saved.
- Repaired the test report after independently verifying that its recovery code hash matched an active token mapped to the exact reported mnemonic. The pending report now links to the correct token. No post was removed.
- Deployed `submit-report` v21 with `recovery_token_id: recoveryTokenId` in the insert and synced the Edge Function source to GitHub `Solo`.


### Report contact-data lifecycle — 2026-12-31
- Applied migrations `20261231220055_add_moderation_notification_outbox` and `20261231220120_erase_reporter_contact_after_resolution`.
- When a report is resolved, a database trigger copies only the reporter email plus minimal outcome metadata to the private outbox, then immediately nulls reporter name/email/user ID and replaces the free-text explanation on the report row.
- `submit-report` v23 validates an attached session but deliberately never persists the Supabase user ID. Name/email remain explicitly supplied by the reporter for reply purposes while the case is pending.
- The worker clears the outbox recipient immediately after provider acceptance or permanent failure. Retryable failures retain it only while retrying; the daily cleanup erases unresolved queue recipients after seven days. Pending reports have a 12-month contact-data safety cap. Resolved reports and moderation audit records retain their existing 24-month retention.
- `process-moderation-notifications` v2 deployed with JWT verification. It uses the existing verified root sender fallback `MedHooks <notices@medhooks.app>`; no new sender secret was introduced. The five-minute GitHub workflow now runs automatically if `SUPABASE_SERVICE_ROLE_KEY` exists; otherwise it safely skips.
- Updated the public privacy notice to explain the data collected, erasure timing and Resend processing. No reporter contact data was modified in existing pending reports.
- Verification still required: a real controlled report-resolution email to confirm Resend accepts the existing key/sender and the Actions secret is available.


### Moderator report workflow usability fix — 2026-12-31
- Root cause: report cards exposed only report disposition buttons and the raw post reference. The moderator queue did not load the linked mnemonic, provide a route into its full detail view, or expose post moderation actions from the report itself.
- Fixed on the active `Solo` branch: report queue now embeds the linked mnemonic through the existing report FK; a moderator-only adapter lookup retrieves the exact post by ID; the card offers Open full post, Hide reported post and Remove reported post. Report disposition remains a separate operation.
- Missing/deleted posts receive an explicit unavailable state; removed posts are not offered as openable.
- The production report shown in the owner screenshot was independently matched to an existing published post titled “Rotator cuff muscles — SITS”. No report or post data was changed during diagnosis.
- Commits: backend `19c2ebf40e972e447b4aa19d46404184b53ce9a0`; UI `1d914649c6ca5248cc1b557079b8aace9ab297e9`; regression/docs follow-up pending.


### Moderator report workflow verification — 2026-12-31
- New regression test passed in GitHub Actions: “moderator report cards expose the linked post and separate post moderation from report resolution”.
- Full test workflow run `53047969385` completed with 120/127 passing and 7 failing assertions in existing repository protocol/docs, report-intake, privacy-policy and account-deletion checks; none of the seven failures references the new report-card behavior. The new targeted test passed.
- Production health-check workflow run `53047969452` passed 4/4 checks (GitHub Pages canonical site, Supabase public browse API, report-function CORS preflight, backup freshness).
- A successful browser interaction against the deployed moderator UI has not yet been performed; do not mark the end-to-end UI acceptance as live-verified.


### Permanent architecture guardrails (2026-12-31)
- Anonymous recovery is identity-detached. Its records may contain only an opaque token ID, one-way recovery-code hash, and exact retained post IDs. No email, name, Auth user ID, profile ID, or other stable account identifier may be added or joined back to a deleted account.
- Per-report contact details are explicitly supplied and case-scoped, not an account identity system. They remain only while pending for follow-up, are erased on resolution after notification queuing, and follow the documented outbox/pending-case expiry limits.
- Account deletion must erase the sign-in identity/profile and redact account-associated report data while leaving eligible anonymous recovery independent.
- Moderation UI must keep post actions (open/inspect, hide, remove) separate from report disposition (dismiss, record action/resolve, duplicate). Report actions must never implicitly alter post visibility, and post actions must never implicitly resolve a report.
- Any future change to these rules requires an explicit decision record and owner approval; agents must add regression tests before altering this boundary.

### Moderator workflow status
The `Solo` branch contains linked-post context, exact-post lookup, and separate hide/remove controls. Targeted regression passed; full test workflow had 120/127 passing with seven pre-existing unrelated assertions failing. Production health checks passed 4/4. Live browser acceptance and confirmation that Pages serves the latest UI remain outstanding.

### Permanent privacy architecture contract — 2026-12-31
- Added the canonical engineering contract at `docs/privacy-architecture.md`, covering identity-detached anonymous recovery, account deletion, temporary report contact, data minimization/access controls, change control, and mandatory negative regression coverage.
- DEC-022 remains the governing permanent decision; this document expands its implementation requirements and does not relax or supersede it. `AGENTS.md` now requires agents working in these areas to read and preserve the contract.
- The current operational state and outstanding notification-delivery acceptance checks remain as recorded above; this documentation change does not itself re-verify production behavior or send a test email.


- Supabase project reference: `nyfmtjewncporixcowcf`.

### Privacy regression audit and account-deletion choice fix — 2026-12-31
- Corrected the stale report-intake assertion: authenticated sessions may be validated, but `reporter_user_id` must be inserted as `null`.
- Added `tests/privacy-architecture.test.js` with negative source-level checks for recovery table columns/grants, transient creation-time ownership validation, code-plus-exact-post verification, report intake identity separation, resolution-time erasure, retention bounds, and service-only notification access.
- Clarified in `docs/privacy-architecture.md` that `p_user_id` is permitted only as a transient input to the trusted recovery-creation RPC to verify ownership/eligibility; it must never be persisted or used during verification.
- Found and fixed a serious mismatch in `supabase/functions/delete-account/index.ts`: the UI sent `keepPublishedPosts`, but the Edge Function ignored it and retained all eligible published posts. The function now requires an explicit boolean and only queries/retains eligible posts when the user opted in. Default UI choice remains deletion.
- **Production boundary:** live Supabase currently reports `delete-account` v16 ACTIVE, whose deployed source still ignores `keepPublishedPosts`. The corrected source is committed to `Solo` only and has **not** been deployed. Do not claim the live account-deletion choice is fixed until a reviewed deployment and disposable-account acceptance test.
- Static tests are not a substitute for PostgreSQL integration tests. A transactional PostgreSQL integration suite now runs inside the local-only restore drill: it exercises actual table/function grants, recovery ownership and exact-post scope, contributor-removal report-to-token linkage, report resolution contact erasure, outbox recipient cleanup, unresolved/resolved report retention, and non-moderator report RLS. Every fixture and cleanup effect is rolled back. The workflow run is pending; production DB/data/secrets and real user accounts were not modified.


### Live privacy metadata review and source reconciliation — 2026-12-31
- Read-only production metadata review confirms recovery-token/recovery-item tables contain no account identity columns, both are RLS-enabled, and neither anon nor authenticated has table grants. The notification outbox is RLS-enabled and service-role-only (SELECT/UPDATE). SECURITY DEFINER functions inspected use an empty search_path and service-role execution grants.
- Reports have service-role INSERT and moderator-gated authenticated SELECT/UPDATE; current intake writes reporter_user_id NULL. The daily retention cron is active at 03:00 UTC and latest recorded run succeeded.
- Reconciled `supabase/functions/delete-account/index.ts` with the full currently deployed v16 source, preserving the deployed Crockford Base32 recovery code and HTML farewell email, then retained the branch-only fix requiring and honoring `keepPublishedPosts`. The diff against deployed v16 is limited to this explicit choice.
- **Do not use live account deletion yet:** production v16 still ignores the choice. The corrected source remains on `Solo` only; no deployment or destructive test occurred.
- Latest verification at handoff: health check #314 success; Pages #531 success; Tests #672 pending/no job records. Full test suite is not yet verified green. Behavioral PostgreSQL integration tests remain a follow-up beyond the source-level regression tests.


### Moderator report card fallback — 2026-12-31
- Fixed a UI lockout path: when a report had `mnemonic_id` but the nested `mnemonics` relation was missing, the card omitted the post inspection and hide/remove controls. The UI now fetches the linked post directly via the moderator-only lookup and hydrates the card.
- Added a regression assertion. UI commit: `c9bb96f657653b4b7d8f0942b9f7792dfd424e5a`; test commit: `64c35b453a7c82f83598650d1129eb5eee607cb8`.
- **Not yet accepted in production:** Pages deployment and live moderator browser verification remain outstanding. No report, post, user, or production database row was modified.
- Latest previously confirmed green checks before this UI patch: Tests #682 and health checks #325. The new commits require their own workflow verification.


### PostgreSQL privacy integration suite — 2026-12-31
- Added a transactionally rolled-back behavioral SQL suite to the isolated restore drill, covering actual grants/RLS, recovery ownership/exact-post scope/revocation, contributor-removal report linkage, resolution-time contact erasure, minimal notification payload, retention cleanup, and non-moderator report visibility.
- The runner checks both database and API endpoints are localhost; the workflow deliberately receives no production DB URL or service-role key. All synthetic rows and cleanup effects are rolled back.
- Tests #698: **137/137 passed**. Health checks #341: **passed**. Restore drill #21 was queued behind run #20 at last check; PostgreSQL behavioral acceptance remains pending until #21 completes.


### Organization architecture design refinement — 2026-12-31
- Reviewed the existing docs/org-architecture-design.md against the approved DEC-002/007/008/010 direction and the permanent privacy contract.
- Added explicit security requirements for trusted membership claims, private-schema helper functions, zero-cost pilot constraints, org-scoped reports/Storage, export data exclusions, and the 30-day read-only export grace period.
- Flagged org-only content behavior during account deletion as an unresolved owner decision; no code or schema changes were made.
- Updated ORG-ARCH-001 from Planned to design complete / awaiting owner review. No implementation is authorized by this design note.


### Transactional email delivery status — 2027-01-01
- Resend domain `medhooks.app` is verified and sending-enabled. Both the branded account-deletion farewell and new-user welcome email are reported delivered by Resend from `notices@medhooks.app`.
- The Supabase welcome-email idempotency record is `sent`, has a provider message ID, and has no error. No duplicate test email was sent.
- Provider delivery is verified; inbox placement is not independently confirmed. Report-resolution notification delivery remains a separate acceptance item.


## 2027-01-01 — Operational verification update
- `Solo` final commit: `6785a5bc5488d6075a0deb5b1cb47826f640acb7`.
- Tests #747 passed 137/137; health checks #390 passed 4/4.
- Isolated restore drill #35 passed from the verified legacy encrypted artifact. The drill reconstructed 17 baseline migration records, caught up all checked-in Solo migrations, verified 9/9 public RLS flags, anonymous private-table denial, 26 sanitized published rows, private Storage, and transactional privacy integration. Synthetic DB writes were rolled back.
- `delete-account` v17 and `submit-report` v24 are ACTIVE. Account deletion now requires the explicit retention boolean and only retains eligible posts when true. Report intake accepts the current Crockford recovery-code format and legacy hex codes.
- Future backups include the exact ordered migration history manifest. The corrected workflow has not yet produced a new manifest-bearing artifact; run it before relying on the new manifest path for disaster recovery.
- Remaining acceptance: disposable non-admin deletion test for both choices; live moderator browser test using disposable report/post; run a new encrypted backup and restore from that manifest-bearing artifact.


## 2027-01-01 — Recovery-code compatibility follow-up
- Production `submit-report` v25 accepts both the current Crockford `MH-XXXX-XXXX-XXXX` format and previously issued `MH-`-prefixed 64-hex codes. This preserves existing recovery codes while supporting the current account-deletion generator.

## 2027-01-01 — Direct moderator content management
- Added a searchable moderator-only content library, independent of the community report queue. Moderators can flag/unflag for internal follow-up, hide, soft-remove, and publish/restore any loaded post without a report.
- Added mandatory 8–1000 character reason capture and an audit log view showing moderator, post, action, reason and timestamp. Direct actions have a null report link; report-originated actions preserve the exact report link.
- Production migration `20261231233354_moderator_direct_actions_and_atomic_audit` applied. The `SECURITY INVOKER` RPC checks active moderator status and atomically updates the post plus audit entry. Existing table RLS and authenticated-only execute grants apply.
- Current verification boundary: migration applied and source/UI implemented; disposable restore-drill integration, fresh CI, Pages deployment, and live browser acceptance still pending. No production posts or reports were changed.
## 2027-01-01 — Direct moderator actions verification
- Production migration `20261231233354_moderator_direct_actions_and_atomic_audit` is applied. Live catalog inspection confirms the four moderator-flag columns, `SECURITY INVOKER` RPC, `search_path=''`, execute denied to anon and granted to authenticated, and audit table browser grants limited to SELECT/INSERT for authenticated (no UPDATE/DELETE).
- Isolated restore drill [#37](https://github.com/liorab001/MedHooks/actions/runs/53056727709) passed. Its transactional PostgreSQL integration exercised direct flag, hide, unflag, publish/restore, soft-remove, exact actor attribution, null report link, no synthetic report creation, and non-moderator rejection; all fixture writes rolled back.
- Regression tests [#783](https://github.com/liorab001/MedHooks/actions/runs/53057012279) passed 142/142. Health checks [#426](https://github.com/liorab001/MedHooks/actions/runs/53057012230) passed. Pages deployment [#641](https://github.com/liorab001/MedHooks/actions/runs/53057010627) succeeded.
- No production post or report was changed. Remaining: owner browser acceptance using a disposable test post; confirm Manage posts, reason capture, action visibility and audit rendering in an authenticated moderator session.

### Copyright governance direction — 2027-01-01
- Approved the low-friction, layered approach in DEC-025. Canonical plan: `docs/copyright-governance-plan.md`.
- Contributor UX remains one existing plain-English CC BY-SA 4.0 rights confirmation, enforced server-side. No additional copyright checklist, mandatory source field, or proof upload for ordinary mnemonics.
- Future work is split into COPYRIGHT-MOD-001 (moderator operations), COPYRIGHT-INTAKE-001 (rights-holder intake), COPYRIGHT-SCREEN-001 (screening audit/signals), and COPYRIGHT-LEGAL-001 (Czech/EU counsel review and jurisdictional process).
- Existing DEC-024 moderator actions are the operational foundation: proactive actions with reasons and audit, no fake report, and report disposition independent of post visibility.
- This is a product/engineering direction only. No copyright UI, schema, AI screening, takedown process, or legal compliance claim has been implemented or verified in this documentation session.


### AI-assisted moderation coverage principle — 2027-01-01
- DEC-026 establishes AI as the coverage and triage layer that compensates for MedHooks' limited human moderator capacity. Screen every new submission and plan periodic re-screening of the published library; do not depend on student reports as the main detection mechanism.
- AI provides explainable risk categories, evidence, uncertainty and review priority. Human moderators retain all consequential decisions; AI flags are not proof, final copyright findings, strikes, bans, or permanent removals.
- Evaluation must measure false positives and missed detections, including sampled unflagged content. Screening must be cost-conscious, retryable, privacy-preserving, and integrated with DEC-024 audit actions.
- New task: COPYRIGHT-SCREEN-COVERAGE-001. No implementation or production behavior changed in this documentation update.


### Moderator browse-patrol workflow — 2027-01-01
- Added a moderator-only one-click **Flag for review** action to each normal browse card. It uses a predefined audit reason, calls the existing atomic moderation RPC with a null report ID, and leaves the post visible.
- The quick action updates only local card/button state after success; it deliberately does not reload cloud content or rerender Browse, preserving the selected tag filters and scroll position.
- Manage posts now sorts moderator-flagged posts before unflagged posts, then by most recently updated. The existing flagged filter and audit log remain available.
- Task: `MODERATION-PATROL-UX-001`. Regression coverage added; CI and Pages deployment are the next verification steps. Live authenticated browser acceptance remains owner-dependent.

- Verification update: regression workflow [Tests #811](https://github.com/liorab001/MedHooks/actions/runs/53059509485) passed; [health checks #454](https://github.com/liorab001/MedHooks/actions/runs/53059509430) passed; [GitHub Pages deployment #669](https://github.com/liorab001/MedHooks/actions/runs/53059508369) succeeded. Browser acceptance is still required to confirm tag/scroll preservation in the authenticated moderator session.


### Collapsible post-level moderator menu and contributor strikes — 2027-01-01
- Added a collapsed moderator-only **Moderate** menu to browse cards and opened post details, with flag, clear flag, hide, remove, restore and contributor strike actions. The existing card click continues to open the post; the menu stops event propagation.
- Added persistent manual contributor strikes to `moderation_actions` via `target_user_id` and `issue_member_strike_with_audit`. The RPC validates moderator role, source post ownership and reason, and records the strike count atomically. It does not automatically suspend or block an account.
- Fixed the Manage posts renderer to actually render its flagged-first `prioritized` list (it had computed that order but rendered the unsorted list).
- Production schema migration `20270101001314_add_audited_manual_contributor_strikes` applied and function/grant metadata verified: SECURITY INVOKER, anon execute denied, authenticated execute granted.
- Remaining verification: CI, health, Pages deployment, plus authenticated browser acceptance for browse-card and detail menus. No contributor strike or post action has been issued against a real account.

- Verification update for commit `5757ce2d06f88e5540ff8c2ce4ca1d21898c5bcc`: [Tests #824](https://github.com/liorab001/MedHooks/actions/runs/53061174427) passed 145/145; [health #467](https://github.com/liorab001/MedHooks/actions/runs/53061174343) passed; [Pages #682](https://github.com/liorab001/MedHooks/actions/runs/53061173064) deployed successfully. Authenticated browser acceptance remains owner-dependent.

- Final migration-aligned verification: [Tests #831](https://github.com/liorab001/MedHooks/actions/runs/53061390295) passed 145/145; [health #474](https://github.com/liorab001/MedHooks/actions/runs/53061390256) passed; [Pages #689](https://github.com/liorab001/MedHooks/actions/runs/53061388830) deployed successfully for commit `cae8f6efc955e5cce9e55a0ea6cb834d1dedf1fb`. Supabase migration history confirms version `20270101001314` is applied and the repository migration filename now matches it. Authenticated browser acceptance remains owner-dependent.


### Moderator menu in-place interaction correction — 2027-01-01
- A moderator reported that the collapsed **Moderate** menu on browse cards expanded only after opening the post's focused view.
- Root cause: `handleCardClick` ignored buttons, links and form controls but did not explicitly exclude the `summary` / moderator `details` disclosure subtree. The browse card could therefore interpret a disclosure click as a card-open action.
- Corrected by marking the moderator disclosure with `data-moderator-post-actions` and explicitly returning from `handleCardClick` for clicks inside that disclosure or on a `summary`. Event propagation protection remains in place. Added a regression assertion.
- The focused-detail menu remains unchanged. This is a Browse interaction fix only; no moderation data or database behavior is changed.


- Verification update for moderator browse disclosure correction, commit `3a32e4bbf937a3873144e0aaacf40b1ab4d9f8ad`: [Tests #838](https://github.com/liorab001/MedHooks/actions/runs/53062269220) passed 146/146; [health #481](https://github.com/liorab001/MedHooks/actions/runs/53062269298) passed; [Pages #696](https://github.com/liorab001/MedHooks/actions/runs/53062268270) deployed successfully. Authenticated browser acceptance remains the final confirmation of the user's reported interaction.


## 2027-01-01 — Platform-wide AI moderation audit

- Audited the latest Solo implementation at commit `43880cc81ce8ccfa2d698386466d179ce17075fa` and the connected Supabase project read-only.
- Solo contains server-side safety screening and a separate local copyright heuristics module on new submissions; the scheduled/moderator patrol re-screens published content in bounded batches and deterministically samples unflagged items. Copyright implementation includes text markers, question-bank patterns, long-prose heuristics, contextual resource checks, image geometry, cross-post phrase overlap, deduplication, and human-clearance reconciliation.
- This is not yet a shared platform-wide policy engine. Medical accuracy, dedicated spam, dedicated PII, and OCR/semantic image inspection are not implemented. OpenAI Moderations is a safety classifier and must not be represented as a medical fact checker.
- **Critical production boundary:** live `submit-mnemonic` v13 and `mnemonic-patrol` v12 do not contain the new shared copyright helper; live migration history ends at `20270101001314`, before repository migration `20270101001500`. Aggregate read-only inspection found the new `copyright_screening` metadata absent from all 33 current mnemonic rows. Thus the copyright implementation is source/CI-tested but not production-verified.
- GitHub Actions for commit `43880cc81ce8ccfa2d698386466d179ce17075fa`: Tests, health checks, and isolated restore drill all completed successfully. No Pages deployment for this commit was confirmed.
- Identified patrol reliability work: 500-row ceiling, unreadable-image state handling, non-cryptographic path-based fingerprints, and possible lost audit retry when a content metadata update succeeds before its separate audit insert fails.
- No production function, migration, post, report, contributor record, secret, or AI provider was modified or called during this audit.
- Canonical assessment and target design: `docs/ai-moderation-architecture.md`; governing direction: DEC-028. Next work is tracked in `docs/TASKS.md`. Production reconciliation/deployment must wait for explicit owner authorization.


### Shared moderation result envelope — 2027-01-01
- Added `supabase/functions/_shared/moderation-engine.mjs`, a shared registry/result contract with independent module states, versions, signals, aggregate status, required-module gate, and explicit unconfigured states.
- Integrated the envelope into Solo `submit-mnemonic` and `mnemonic-patrol` as `ai_moderation_categories.policy_screening`, preserving legacy root fields for compatibility.
- The registry distinguishes safety, image safety, copyright, medical accuracy, spam/abuse, privacy/PII, image geometry, and image content. Missing policies remain `not_configured`; this does not implement their detectors.
- Patrol now treats unreadable image headers as incomplete. The rescreen selector also rechecks records when the engine version changes.
- Added shared-engine unit tests and updated copyright rescreen fixtures to require the current engine version. The first test run found one stale source assertion; it was corrected. The following commit's Tests and health workflows passed. A type-consistency follow-up for fallback signals was committed separately; its workflows were pending at the time of this note.
- Latest implementation commit at time of note: `5a5835bf4e8d0eb7b921526e064a19345fa3f97e`. No production function/migration deployment occurred.
- Remaining: moderator UI integration; operational medical, spam, PII, OCR/semantic image modules; patrol pagination/fingerprint/audit retry fixes; production reconciliation only with owner authorization.


- **Final verification:** commit `5a5835bf4e8d0eb7b921526e064a19345fa3f97e` passed [Tests #863](https://github.com/liorab001/MedHooks/actions/runs/53063573439) (161/161) and [health checks #506](https://github.com/liorab001/MedHooks/actions/runs/53063573462). These are repository CI/health results, not production deployment or browser acceptance.


## 2027-01-01 — Production moderation rollout and initial patrol

- Applied the copyright moderation migration. Supabase recorded it as `20270101005138_copyright_moderation_and_screening_triage`; the repository migration file was renamed to match that applied version.
- Deployed and verified ACTIVE Edge Functions: `submit-mnemonic` v14 (JWT required), `mnemonic-patrol` v13 (JWT required), `submit-report` v26 (JWT optional at gateway; endpoint retains its own validation), and `process-moderation-notifications` v3 (JWT required).
- Deployed bundles include `_shared/moderation-engine.mjs` and `_shared/copyright-screening.mjs` where needed. Notification template and report intake source match Solo.
- Migration security read-back: `moderate_mnemonic_with_audit` is SECURITY INVOKER, has empty search_path, denies EXECUTE to anon and grants EXECUTE to authenticated; copyright review index exists.
- Initial production patrol [run #1](https://github.com/liorab001/MedHooks/actions/runs/53065127840) succeeded. It checked/updated 27/27 published posts, sampled five unflagged posts for QA, and returned zero safety, copyright or similarity flags, zero image inspection failures, and zero failed writes.
- Read-only database aggregation confirms: 27 published / 6 removed; 27/27 published rows have both `copyright_screening` and `policy_screening`; five QA samples; zero published copyright flags; zero published safety flags.
- The one-off rollout workflow was deleted after the smoke test. The recurring daily patrol workflow remains.
- Follow-up: shared engine v1.1 separates `review_required` from publication blocking so medical accuracy can remain advisory/non-blocking. Its latest CI verification and production redeployment are tracked separately.


## 2027-01-01 — Final moderation engine v1.1 rollout

- Deployed shared engine v1.1.0 in ACTIVE Supabase Edge Functions submit-mnemonic v15 and mnemonic-patrol v14; JWT verification remains enabled for both.
- Other production functions remain submit-report v26 and process-moderation-notifications v3. Migration 20270101005138_copyright_moderation_and_screening_triage remains applied.
- v1.1.0 explicitly distinguishes review_required from publication_blocked_by_signals. Future medical-accuracy triage can emit a signal with blocksPublicationOnSignal=false; it will route to human review without blocking new publication or changing existing visibility.
- Production patrol run #4 completed successfully, checking/updating 27/27 published posts, sampling five unflagged posts and returning zero safety/copyright/similarity flags, zero image failures and zero failed writes. Database query confirms all 27 published posts have engine version moderation-engine-v1.1.0, zero flags, and all remain published.
- The isolated full regression suite passed 166/166 in validation run #2, and the repository Tests workflow #916 independently passed 166/166. Health #559 and Pages #774 passed for the code/cleanup commit; final documentation head health #567 and Pages #782 also passed.
- One-off validation and production-patrol workflows were removed after use; recurring daily patrol remains.
- Medical-accuracy detector itself remains not configured: no model/provider/source corpus selected, no medical API called, no provider cost approved. Design is in docs/medical-accuracy-triage.md and DEC-029.
- Authenticated visual browser acceptance of the menu portal remains outstanding; no live student post or contributor was moderated by AI.


- **Exact bundle comparison:** final live Supabase source was compared against Solo: submit-mnemonic v15 entrypoint + both shared helpers matched; mnemonic-patrol v14 entrypoint + moderation utils + both shared helpers matched; submit-report v26 entrypoint matched; notification worker v3 entrypoint and template matched. No code drift found.
- **Latest verification:** Tests #916 passed 166/166, health #567 passed, Pages #782 deployed the final branch head. The moderation v1.1 production patrol run #4 succeeded and SQL read-back verified all 27 published rows at engine v1.1.0.


## January 1, 2027 — v1.2 operational follow-up
- Latest baseline commit `878cf835`: Tests #946 passed; health #589 passed.
- Production functions at start of follow-up: `submit-mnemonic` v17 and `mnemonic-patrol` v16, ACTIVE and JWT-protected; `process-moderation-notifications` v3, ACTIVE and JWT-protected.
- The previous v1.1 patrol was verified, but v1.2 has not yet been invoked. Last database read-back: 27 published posts, 0 completed image-vision results, 0 completed computed PII results, 0 completed computed spam results.
- Three moderation notification outbox items were pending; the scheduled delivery workflow had recently returned HTTP 401. The worker auth comparison is being corrected to use the service-role claim from a gateway-verified JWT. No emails were sent during the investigation.
- Latest source follow-up removes the duplicate Storage image download in patrol. Awaiting CI and production deployment verification.
- Remaining capability gaps: OCR/text extraction, OCR-derived image PII, dedicated image-safety screening in patrol, medical accuracy agent; no AI visibility actions or contributor sanctions.


## January 1, 2027 — v1.2 live verification update
- Production Edge Functions: `submit-mnemonic` v17, `mnemonic-patrol` v19 and `process-moderation-notifications` v4 are ACTIVE; the two scheduled/service-role functions remain JWT-protected.
- The one-time production patrol processed 20/27 published records. DB read-back: 20 v1.2 engine rows, 20 computed-screening rows, zero completed image-vision rows, one incomplete image-vision row (HTTP 401; provider type `invalid_request_error`), and 19 not-applicable/no-image results among those processed. Seven published posts remain for routine patrol.
- All 27 published posts remain published; current published safety and copyright flag counts are both zero. AI still cannot change visibility or contributor status.
- A targeted retry parameter for 1–10 distinct published mnemonic UUIDs is deployed in patrol v19. This allows targeted retries without processing unrelated no-image posts; similarity comparison still checks the full library.
- One Storage image download now supplies bytes for hashing, geometry and vision input; the redundant second download was removed.
- The Responses API vision request is blocked by HTTP 401 `invalid_request_error`; safe diagnostic metadata is stored, not raw provider message or key. Owner-side configuration must confirm the Supabase `OPENAI_API_KEY` is authorized for Responses API and `gpt-4.1-mini` before further retries.
- The notification worker fix is deployed in v4. One live batch accepted all three report-resolution messages via Resend; outbox state is 3 sent, 0 pending, 0 failed. “Sent” denotes provider acceptance only.
- Remaining implementation gaps: finish v1.2 coverage for seven posts, resolve the OpenAI Responses permission, OCR/text extraction, OCR-derived image PII, dedicated image safety and medical-accuracy triage. No DB/RLS change was made during this follow-up.


## January 1, 2027 — final v1.2 production reconciliation
- Production functions are `submit-mnemonic` v17, `mnemonic-patrol` v19 and `process-moderation-notifications` v4, all ACTIVE; patrol and notification worker retain `verify_jwt=true`.
- Complete DB result: 27 published; 27 have v1.2 engine metadata, computed screening, deterministic PII complete and deterministic spam/abuse complete. 27/27 remain published; zero published safety and copyright flags.
- Image vision: 1 image-bearing post and its Responses API request returned HTTP 401 `invalid_request_error` with no safe provider code; DB status remains incomplete. The other 26 posts have no image. The provider/key permission needs owner-side verification before another vision request.
- Notification queue: all three existing report-resolution events accepted by Resend; DB outbox 3 sent / 0 pending / 0 failed. This is provider acceptance, not confirmation of recipient inbox delivery.
- Optimization: one Storage download supplies SHA-256, image dimensions and vision input; targeted patrol retry supports 1–10 distinct published IDs; all temporary workflows removed.
- Final CI on cleanup commit `9c6b766b`: Tests #983 passed 176/176; health #627 passed.
- Remaining capability work: OCR/text extraction and OCR-derived image PII, dedicated image safety, reviewed medical accuracy; and confirm Responses API credentials before enabling semantic copyright classification in practice. No AI visibility or contributor-sanction action.


## January 1, 2027 — final operational verification and quota-safe moderation update
- Production Edge Functions: `submit-mnemonic` v18, `mnemonic-patrol` v21, `process-moderation-notifications` v4 ACTIVE; JWT verification remains enabled for these functions.
- All 27 published posts have v1.2 moderation and deterministic computed screening; PII/spam checks 27/27 complete; all 27 remain published; zero published safety/copyright flags.
- Computed screening v1.1.0 detects explicit labelled MRNs/patient IDs, DOB and patient names using generic/redacted evidence only. No raw detected values are stored.
- Semantic image vision is integrated but currently unable to complete: OpenAI Responses returned HTTP 429 `credit_balance_exhausted` / `insufficient_quota`. The single image remains incomplete, not clear. Patrol v21 suppresses automatic retries for unchanged quota-blocked image results; explicit targeted retry/force is available after credits restored. No new key, credits, or additional paid calls were used.
- Live migration reconciliation: 31 production migration versions match 31 checked-in immutable SQL files. Five exact migration contents were restored from the live migration ledger into their production timestamp paths; no production SQL was re-executed.
- Backup #2 run `53125659310`, artifact ID `18395553335`: 2/2 private Storage objects (1,890,965 bytes) exported, DB count cross-check passed, ordered migration history manifest present, HMAC/decryption/database exports verified; encrypted artifact ~1.93 MB, 28-day retention.
- Restore drill #42 run `53125978203`: all 9/9 stages passed using backup #2. It restored 27 published projection rows and both real Storage images, passed 9/9 RLS table checks, anonymous base-table denials, private bucket, migration catch-up and transactional privacy integration; disposable local containers/files were removed.
- Backup exporter no longer treats metadata-bearing Storage entries without optional IDs as folders; backup workflow refuses to publish if exported Storage object count does not equal DB bucket count.
- Latest CI: Tests #1014 passed 183/183; health #658 passed. Restore workflow is manual-dispatch only; temporary backup wrapper/one-off runs removed.
- Remaining implementation: OCR/text extraction and OCR-derived image PII, dedicated image safety, medical-accuracy triage, legal review, plus authenticated browser acceptance of moderator actions/account deletion.


## January 1, 2027 — clinical PII v1.1 refresh verified
- Production daily patrol run `53126905203` checked and updated all 27 published posts; five sampled for QA; zero image-vision calls, zero safety/copyright/similarity flags, zero image inspection failures.
- SQL read-back: 27/27 moderation-engine v1.2, 27/27 computed-screening v1.1.0, PII 27/27 complete, spam 27/27 complete. One image remains incomplete due HTTP 429 API credit exhaustion; 26 posts have no image. All 27 remain published.
- Quota guard in patrol v21 prevented retrying the image during refresh; no further Responses API usage. Automatic calls remain paused for this unchanged image until explicit targeted retry after owner restores API credits.
- Temporary push trigger removed; daily patrol is back to schedule/manual dispatch.
- Latest final CI: Tests #1023 = 183/183, health #667 passed, Pages #881 deployed.


## January 1, 2027 — final post-refresh CI and production confirmation
- Patrol run #3 `53126905203` processed all 27 published posts and updated computed screening to v1.1.0; 27/27 PII and spam checks complete; five QA samples; zero safety/copyright/similarity flags; imageVisionCalls=0. All 27 remain published.
- The one image-vision result remains incomplete because of OpenAI API quota exhaustion; patrol v21 suppresses automatic retries. No paid calls are triggered automatically.
- Temporary push trigger removed; daily patrol restored to schedule/manual dispatch.
- Final branch commit `08f1ce08`: Tests #1030 183/183, health #674 passed, Pages #888 deployed successfully.

## January 1, 2027 — Cloudflare Workers AI zero-cost provider assessment
- **Provider:** Cloudflare is an established infrastructure provider with public SOC 2 Type II and ISO 27001/27018/27701 assurance information; its Workers AI data-use page commits to no training on Customer Content and no retention of stateless request inputs/outputs after service, subject to legal/security exceptions. Operational metadata may be retained.
- **Free tier:** Workers Free currently includes 10,000 Neurons/day for Workers AI; the allocation resets at 00:00 UTC. On Workers Free, exceeding the daily allocation returns an error (HTTP 429 / internal 3036) rather than automatically charging. Workers Paid starts at $5/month; no plan upgrade/payment method is authorized. Llama 3.2 11B Vision is a candidate model and is not on the current model-specific paid-plan requirement list; verify actual account eligibility before any call.
- **EEA caution:** Cloudflare's DPA is part of its Self-Serve Subscription Agreement and includes EU SCCs for restricted transfers. However, Workers AI is not compatible with Regional Services. Its current subprocessor register lists CoreWeave (US) and Nebius (England) for Workers AI. Therefore inference is not EU-only; a transfer assessment, appropriate controller safeguards, and privacy-notice disclosure are required before live personal data is sent.
- **MedHooks guardrail:** policy already prohibits patient-identifiable information and clinical records, but current deterministic PII checks cover text only. Image-derived PII/OCR is not implemented. Do not send live user images yet. A local image OCR/PII preflight or otherwise equivalent reliable exclusion is required before external image inference; POC must use synthetic/public-domain images only.
- **Candidate model:** `@cf/meta/llama-3.2-11b-vision-instruct`; requires explicit acceptance of Meta Llama 3.2 Community License and Acceptable Use Policy. Keep model usage strictly limited to copyright triage, never medical advice or medical accuracy decisions. Include a safe "Built with Llama" attribution pending verification of hosted-inference licence interpretation.
- **Task state:** `CLOUDFLARE-WORKERS-AI-COMPLIANCE-001` and `CLOUDFLARE-WORKERS-AI-POC-001` opened. Full assessment in `docs/cloudflare-workers-ai-review.md`.
- **Boundary:** no account connected, key created, licence accepted, API request made, payment details entered, provider enabled, application code changed, or production deployment performed.


## January 1, 2027 — local deterministic image metadata screening implemented
- Added inspectImageCopyrightMetadata to supabase/functions/_shared/copyright-screening.mjs (copyright triage version 1.1.0). It performs bounded, local inspection of PNG tEXt and JPEG COM/EXIF metadata for explicit rights markers. WebP metadata is unsupported and remains incomplete.
- The parser never returns or persists raw metadata values. It emits only a redacted field/marker description. Explicit compatible CC BY-SA 4.0, CC0 and public-domain metadata is not flagged unless an explicit restrictive marker is also present. These are review hints, not legal findings.
- Integrated the result into submit-mnemonic and mnemonic-patrol source. The distinct image_metadata_screening status/version is persisted; signals appear in the existing copyright review group. Unavailable, malformed and unsupported metadata remain incomplete. No schema migration, external provider, API request, payment, or live image transmission was added.
- GitHub CI on commit a63d4116dba2c96784cd2f97ca35f44b89c39c4a: Tests run 53143797392 passed 186/186; health run 53143797344 passed; Pages deployment run 53143795935 succeeded. Subsequent parser-edge-case tests for JPEG COM/EXIF and large PNG IDAT skipping were added; latest GitHub Tests run 53144027042 remained pending with no jobs assigned at the time of this note.
- Production is unchanged: submit-mnemonic v18 and mnemonic-patrol v21 remain active. Supabase MCP deployment was attempted but could not resolve the repository-root ../_shared imports with its per-function file packaging. Both failed attempts left deployed versions unchanged. Use the repository-aware Supabase CLI deployment route; do not duplicate shared helpers to bypass packaging.
- No patrol was manually triggered. After a successful deployment, verify function versions/source and allow the normal scheduled patrol to re-screen the library. Do not manually trigger text moderation or any vision retry without an explicit decision.


## January 1, 2027 — exact cross-contributor image reuse signal
- Extended copyright triage to v1.2.0 with a deterministic exact-image-reuse check. Current image SHA-256 is compared with previously stored hashes from other contributors' posts. Same-author reuse is ignored. The signal is medium priority and explicitly states that byte equality proves reuse only; licensing/permission context still requires human review.
- Submission candidate lookup now includes image paths and prior moderation sidecars; patrol already loads the complete published-post sidecars. No perceptual matching, image similarity beyond exact SHA-256, external lookup, or image transmission was added.
- Added regression coverage for cross-contributor duplicate detection and same-author exclusion. This source update is on Solo; latest tests/health/Pages results are pending because the previous CI runs were cancelled by subsequent pushes. Production remains submit-mnemonic v18 and mnemonic-patrol v21 until the repository-aware deployment path is established.


## January 1, 2027 — computed image review CI verification update
- Latest Solo commit f0013fddb8658873bdd7f773169ee1b971341561 passed Tests run 53144429070 (188/188) and health run 53144428966. Pages run 53144427632 was still in progress at the time of this update.
- Regression coverage includes PNG tEXt, large PNG IDAT skipping/trailing metadata, truncated PNG, JPEG COM comments, JPEG EXIF Copyright, compatible licence metadata, redaction, unsupported formats, submission/patrol integration, exact cross-contributor SHA-256 reuse, and same-author exclusion.
- Production remains submit-mnemonic v18 and mnemonic-patrol v21; no production Edge Function was deployed. Supabase MCP deployment attempts failed on shared-import packaging and made no version changes.



### Contributor profile visibility — 2026-12-31
- Root cause confirmed from live RLS policies: the owner-specific profile query selects from `public.mnemonics` where `author_id = auth.uid()` and `status = 'published'`, but the existing SELECT policy only allowed an owner's `pending_review` rows. The public browse projection showed the posts without exposing `author_id`, so the feed worked while profile ownership aggregation received no own published rows.
- Applied migration `20261231211023_allow_authors_to_read_own_published_mnemonics.sql`: authors can SELECT only their own rows when status is `pending_review` or `published`; moderator access remains unchanged. Anonymous posts remain anonymous in the public view; the author can see their own anonymous post in their private profile view.
- Verification under the `authenticated` database role with the contributor's JWT subject returned both newly published test posts (one anonymous, one attributed). A separate unrelated UUID returned zero own rows. No content or UI workaround was needed.


### Account-deletion retention choice — 2026-12-31
- Corrected mismatch found during UI review: the dialog previously described anonymous retention but offered no explicit choice, while delete-account v11 retained all eligible published posts automatically.
- Dialog now has a checked-by-default `Delete all my published posts` checkbox. Unchecking it explicitly requests retention of eligible published posts anonymously. The general acknowledgement and typed DELETE confirmation remain separate requirements.
- Browser adapter sends `keepPublishedPosts` as a boolean. Edge Function v13 rejects requests without an explicit boolean and only queries eligible published posts / creates recovery codes when it is true. When false, it passes an empty retained-post list to the existing deletion RPC, causing all authored posts to be deleted.
- UI success text and farewell email distinguish the two choices. No account was deleted during this implementation. Live end-to-end testing must still use a disposable non-admin account.


### 2026-12-31 account deletion failure investigation
- User attempted the retention path after UI update; account deletion failed before Auth deletion.
- Supabase logs identified exact cause: `operator does not exist: name = public.medhooks_role` at the admin-role guard. PL/pgSQL's special `CURRENT_ROLE` keyword shadowed the local variable named `current_role`.
- Fixed by renaming local variable to `account_role`; production migration `20261231212200_fix_account_deletion_role_variable_shadowing` applied successfully.
- Verified account UUID from request still exists, is not deleted, role=member, and still owns 2 published posts. The recovery token created by the failed attempt (code was never returned) was deleted to avoid an orphan record. No account data was deleted or anonymized.
- Retry may proceed only after the user refreshes/reopens the dialog. No destructive retry performed by agent.

### Farewell email 403 — 2026-12-31
- Production function log confirmed Resend returned HTTP 403 for the post-deletion farewell email. The request was attempted; this was not a missing-key skip.
- Function fallback sender was `notices@notifications.medhooks.app`, while the verified DNS domain / intended API-key domain restriction was `medhooks.app`. This is a likely mismatch if `MODERATION_FROM_EMAIL` was unset; secret values are not readable through current tooling, so whether the fallback was used is unconfirmed.
- Corrected fallback to `MedHooks <notices@medhooks.app>`; deployed delete-account v14. Non-2xx responses now log a bounded (500-char) Resend response body so future failures expose the provider's specific reason. No additional email was sent during this fix.

### Recovery UX and account emails — 2026-12-31
- New recovery codes use `MH-XXXX-XXXX-XXXX`, with 12 random Crockford-style Base32 characters (60 bits), grouped 4-4-4. Existing 64-hex recovery codes remain valid for compatibility with codes already issued.
- Replaced browser `window.prompt()` with a branded in-app recovery modal, explicit copy action, delivery status, and acknowledgement button.
- Farewell email now has a branded HTML version and readable plain-text version. Sender fallback is `MedHooks <notices@medhooks.app>`; no new sender secret required.
- Added welcome email for new Google registrations only. Client invokes an authenticated Edge Function only for accounts created within 30 minutes; database claim table/RPC makes delivery idempotent and allows controlled retry after failures. Returning logins are skipped.
- Production: delete-account v16, submit-report v20, send-welcome-email v1. Database migration `20261231230000_add_welcome_email_delivery_tracking` applied. GitHub changes committed to Solo.
- Email delivery still requires a real provider send test. The previous farewell send returned HTTP 403; delete-account v14 added provider response-body logging, but the original recipient is no longer available from Auth after deletion. Do not claim delivery is fixed until a controlled test confirms Resend accepts the sender and API key.

### Report form recovery UX and scrollbar polish — 2026-12-31
- Recovery-code input is now hidden by default. It appears only when the reporter selects the reason `Contributor request to remove a post`; changing away clears any entered code. It is labelled as required for former account holders, while active contributors may still submit without a recovery code.
- Reworked report modal structure: rounded outer panel clips content; header remains fixed; form owns the scroll area with thin, rounded, theme-aware scrollbar styling. This addresses the square scrollbar protruding past rounded panel edges.
- Commit: `940e6fbaaad9ae1963d72e637381850cc9576210`.

### Report target integrity
When Report a Post is opened from a specific post, its Post URL/ID field is read-only and displays the selected post reference. The general report entry point (opened without a selected post) still allows manual URL/ID entry.

### Logged-out profile identity bug — 2026-12-31
- Root cause: `getCurrentDemoAuthor()` fell through to the local/demo identity (`@lior`) whenever `cloudMode` was true but `cloudUser` was null. The My Profile navigation then opened a synthetic `@lior` profile with zero cloud posts. This was not an authenticated account profile and did not mean the deleted account still existed.
- Fix: cloud mode now returns no current author when signed out. My Profile prompts for Google sign-in; `renderProfile()` has a safe signed-out state; SIGNED_OUT clears stale profile identity and navigates away from an own-profile view. Public contributor profiles can still be opened by passing a specific author from a post.
- Commit: `284021cbb971d0c84d901bfc80a8ffb634cd166c`.

### Recovery report linkage hotfix — 2026-12-31
- The end-to-end report test exposed a production bug: `submit-report` verified the recovery code and derived `recoveryTokenId`, but omitted `recovery_token_id` from the `reports` insert. The report was accepted, but no durable token-to-report link was saved.
- Repaired the test report after independently verifying that its recovery code hash matched an active token mapped to the exact reported mnemonic. The pending report now links to the correct token. No post was removed.
- Deployed `submit-report` v21 with `recovery_token_id: recoveryTokenId` in the insert and synced the Edge Function source to GitHub `Solo`.


### Report contact-data lifecycle — 2026-12-31
- Applied migrations `20261231220055_add_moderation_notification_outbox` and `20261231220120_erase_reporter_contact_after_resolution`.
- When a report is resolved, a database trigger copies only the reporter email plus minimal outcome metadata to the private outbox, then immediately nulls reporter name/email/user ID and replaces the free-text explanation on the report row.
- `submit-report` v23 validates an attached session but deliberately never persists the Supabase user ID. Name/email remain explicitly supplied by the reporter for reply purposes while the case is pending.
- The worker clears the outbox recipient immediately after provider acceptance or permanent failure. Retryable failures retain it only while retrying; the daily cleanup erases unresolved queue recipients after seven days. Pending reports have a 12-month contact-data safety cap. Resolved reports and moderation audit records retain their existing 24-month retention.
- `process-moderation-notifications` v2 deployed with JWT verification. It uses the existing verified root sender fallback `MedHooks <notices@medhooks.app>`; no new sender secret was introduced. The five-minute GitHub workflow now runs automatically if `SUPABASE_SERVICE_ROLE_KEY` exists; otherwise it safely skips.
- Updated the public privacy notice to explain the data collected, erasure timing and Resend processing. No reporter contact data was modified in existing pending reports.
- Verification still required: a real controlled report-resolution email to confirm Resend accepts the existing key/sender and the Actions secret is available.


### Moderator report workflow usability fix — 2026-12-31
- Root cause: report cards exposed only report disposition buttons and the raw post reference. The moderator queue did not load the linked mnemonic, provide a route into its full detail view, or expose post moderation actions from the report itself.
- Fixed on the active `Solo` branch: report queue now embeds the linked mnemonic through the existing report FK; a moderator-only adapter lookup retrieves the exact post by ID; the card offers Open full post, Hide reported post and Remove reported post. Report disposition remains a separate operation.
- Missing/deleted posts receive an explicit unavailable state; removed posts are not offered as openable.
- The production report shown in the owner screenshot was independently matched to an existing published post titled “Rotator cuff muscles — SITS”. No report or post data was changed during diagnosis.
- Commits: backend `19c2ebf40e972e447b4aa19d46404184b53ce9a0`; UI `1d914649c6ca5248cc1b557079b8aace9ab297e9`; regression/docs follow-up pending.


### Moderator report workflow verification — 2026-12-31
- New regression test passed in GitHub Actions: “moderator report cards expose the linked post and separate post moderation from report resolution”.
- Full test workflow run `53047969385` completed with 120/127 passing and 7 failing assertions in existing repository protocol/docs, report-intake, privacy-policy and account-deletion checks; none of the seven failures references the new report-card behavior. The new targeted test passed.
- Production health-check workflow run `53047969452` passed 4/4 checks (GitHub Pages canonical site, Supabase public browse API, report-function CORS preflight, backup freshness).
- A successful browser interaction against the deployed moderator UI has not yet been performed; do not mark the end-to-end UI acceptance as live-verified.


### Permanent architecture guardrails (2026-12-31)
- Anonymous recovery is identity-detached. Its records may contain only an opaque token ID, one-way recovery-code hash, and exact retained post IDs. No email, name, Auth user ID, profile ID, or other stable account identifier may be added or joined back to a deleted account.
- Per-report contact details are explicitly supplied and case-scoped, not an account identity system. They remain only while pending for follow-up, are erased on resolution after notification queuing, and follow the documented outbox/pending-case expiry limits.
- Account deletion must erase the sign-in identity/profile and redact account-associated report data while leaving eligible anonymous recovery independent.
- Moderation UI must keep post actions (open/inspect, hide, remove) separate from report disposition (dismiss, record action/resolve, duplicate). Report actions must never implicitly alter post visibility, and post actions must never implicitly resolve a report.
- Any future change to these rules requires an explicit decision record and owner approval; agents must add regression tests before altering this boundary.

### Moderator workflow status
The `Solo` branch contains linked-post context, exact-post lookup, and separate hide/remove controls. Targeted regression passed; full test workflow had 120/127 passing with seven pre-existing unrelated assertions failing. Production health checks passed 4/4. Live browser acceptance and confirmation that Pages serves the latest UI remain outstanding.

### Permanent privacy architecture contract — 2026-12-31
- Added the canonical engineering contract at `docs/privacy-architecture.md`, covering identity-detached anonymous recovery, account deletion, temporary report contact, data minimization/access controls, change control, and mandatory negative regression coverage.
- DEC-022 remains the governing permanent decision; this document expands its implementation requirements and does not relax or supersede it. `AGENTS.md` now requires agents working in these areas to read and preserve the contract.
- The current operational state and outstanding notification-delivery acceptance checks remain as recorded above; this documentation change does not itself re-verify production behavior or send a test email.


- Supabase project reference: `nyfmtjewncporixcowcf`.

### Privacy regression audit and account-deletion choice fix — 2026-12-31
- Corrected the stale report-intake assertion: authenticated sessions may be validated, but `reporter_user_id` must be inserted as `null`.
- Added `tests/privacy-architecture.test.js` with negative source-level checks for recovery table columns/grants, transient creation-time ownership validation, code-plus-exact-post verification, report intake identity separation, resolution-time erasure, retention bounds, and service-only notification access.
- Clarified in `docs/privacy-architecture.md` that `p_user_id` is permitted only as a transient input to the trusted recovery-creation RPC to verify ownership/eligibility; it must never be persisted or used during verification.
- Found and fixed a serious mismatch in `supabase/functions/delete-account/index.ts`: the UI sent `keepPublishedPosts`, but the Edge Function ignored it and retained all eligible published posts. The function now requires an explicit boolean and only queries/retains eligible posts when the user opted in. Default UI choice remains deletion.
- **Production boundary:** live Supabase currently reports `delete-account` v16 ACTIVE, whose deployed source still ignores `keepPublishedPosts`. The corrected source is committed to `Solo` only and has **not** been deployed. Do not claim the live account-deletion choice is fixed until a reviewed deployment and disposable-account acceptance test.
- Static tests are not a substitute for PostgreSQL integration tests. A transactional PostgreSQL integration suite now runs inside the local-only restore drill: it exercises actual table/function grants, recovery ownership and exact-post scope, contributor-removal report-to-token linkage, report resolution contact erasure, outbox recipient cleanup, unresolved/resolved report retention, and non-moderator report RLS. Every fixture and cleanup effect is rolled back. The workflow run is pending; production DB/data/secrets and real user accounts were not modified.


### Live privacy metadata review and source reconciliation — 2026-12-31
- Read-only production metadata review confirms recovery-token/recovery-item tables contain no account identity columns, both are RLS-enabled, and neither anon nor authenticated has table grants. The notification outbox is RLS-enabled and service-role-only (SELECT/UPDATE). SECURITY DEFINER functions inspected use an empty search_path and service-role execution grants.
- Reports have service-role INSERT and moderator-gated authenticated SELECT/UPDATE; current intake writes reporter_user_id NULL. The daily retention cron is active at 03:00 UTC and latest recorded run succeeded.
- Reconciled `supabase/functions/delete-account/index.ts` with the full currently deployed v16 source, preserving the deployed Crockford Base32 recovery code and HTML farewell email, then retained the branch-only fix requiring and honoring `keepPublishedPosts`. The diff against deployed v16 is limited to this explicit choice.
- **Do not use live account deletion yet:** production v16 still ignores the choice. The corrected source remains on `Solo` only; no deployment or destructive test occurred.
- Latest verification at handoff: health check #314 success; Pages #531 success; Tests #672 pending/no job records. Full test suite is not yet verified green. Behavioral PostgreSQL integration tests remain a follow-up beyond the source-level regression tests.


### Moderator report card fallback — 2026-12-31
- Fixed a UI lockout path: when a report had `mnemonic_id` but the nested `mnemonics` relation was missing, the card omitted the post inspection and hide/remove controls. The UI now fetches the linked post directly via the moderator-only lookup and hydrates the card.
- Added a regression assertion. UI commit: `c9bb96f657653b4b7d8f0942b9f7792dfd424e5a`; test commit: `64c35b453a7c82f83598650d1129eb5eee607cb8`.
- **Not yet accepted in production:** Pages deployment and live moderator browser verification remain outstanding. No report, post, user, or production database row was modified.
- Latest previously confirmed green checks before this UI patch: Tests #682 and health checks #325. The new commits require their own workflow verification.


### PostgreSQL privacy integration suite — 2026-12-31
- Added a transactionally rolled-back behavioral SQL suite to the isolated restore drill, covering actual grants/RLS, recovery ownership/exact-post scope/revocation, contributor-removal report linkage, resolution-time contact erasure, minimal notification payload, retention cleanup, and non-moderator report visibility.
- The runner checks both database and API endpoints are localhost; the workflow deliberately receives no production DB URL or service-role key. All synthetic rows and cleanup effects are rolled back.
- Tests #698: **137/137 passed**. Health checks #341: **passed**. Restore drill #21 was queued behind run #20 at last check; PostgreSQL behavioral acceptance remains pending until #21 completes.


### Organization architecture design refinement — 2026-12-31
- Reviewed the existing docs/org-architecture-design.md against the approved DEC-002/007/008/010 direction and the permanent privacy contract.
- Added explicit security requirements for trusted membership claims, private-schema helper functions, zero-cost pilot constraints, org-scoped reports/Storage, export data exclusions, and the 30-day read-only export grace period.
- Flagged org-only content behavior during account deletion as an unresolved owner decision; no code or schema changes were made.
- Updated ORG-ARCH-001 from Planned to design complete / awaiting owner review. No implementation is authorized by this design note.


### Transactional email delivery status — 2027-01-01
- Resend domain `medhooks.app` is verified and sending-enabled. Both the branded account-deletion farewell and new-user welcome email are reported delivered by Resend from `notices@medhooks.app`.
- The Supabase welcome-email idempotency record is `sent`, has a provider message ID, and has no error. No duplicate test email was sent.
- Provider delivery is verified; inbox placement is not independently confirmed. Report-resolution notification delivery remains a separate acceptance item.


## 2027-01-01 — Operational verification update
- `Solo` final commit: `6785a5bc5488d6075a0deb5b1cb47826f640acb7`.
- Tests #747 passed 137/137; health checks #390 passed 4/4.
- Isolated restore drill #35 passed from the verified legacy encrypted artifact. The drill reconstructed 17 baseline migration records, caught up all checked-in Solo migrations, verified 9/9 public RLS flags, anonymous private-table denial, 26 sanitized published rows, private Storage, and transactional privacy integration. Synthetic DB writes were rolled back.
- `delete-account` v17 and `submit-report` v24 are ACTIVE. Account deletion now requires the explicit retention boolean and only retains eligible posts when true. Report intake accepts the current Crockford recovery-code format and legacy hex codes.
- Future backups include the exact ordered migration history manifest. The corrected workflow has not yet produced a new manifest-bearing artifact; run it before relying on the new manifest path for disaster recovery.
- Remaining acceptance: disposable non-admin deletion test for both choices; live moderator browser test using disposable report/post; run a new encrypted backup and restore from that manifest-bearing artifact.


## 2027-01-01 — Recovery-code compatibility follow-up
- Production `submit-report` v25 accepts both the current Crockford `MH-XXXX-XXXX-XXXX` format and previously issued `MH-`-prefixed 64-hex codes. This preserves existing recovery codes while supporting the current account-deletion generator.

## 2027-01-01 — Direct moderator content management
- Added a searchable moderator-only content library, independent of the community report queue. Moderators can flag/unflag for internal follow-up, hide, soft-remove, and publish/restore any loaded post without a report.
- Added mandatory 8–1000 character reason capture and an audit log view showing moderator, post, action, reason and timestamp. Direct actions have a null report link; report-originated actions preserve the exact report link.
- Production migration `20261231233354_moderator_direct_actions_and_atomic_audit` applied. The `SECURITY INVOKER` RPC checks active moderator status and atomically updates the post plus audit entry. Existing table RLS and authenticated-only execute grants apply.
- Current verification boundary: migration applied and source/UI implemented; disposable restore-drill integration, fresh CI, Pages deployment, and live browser acceptance still pending. No production posts or reports were changed.
## 2027-01-01 — Direct moderator actions verification
- Production migration `20261231233354_moderator_direct_actions_and_atomic_audit` is applied. Live catalog inspection confirms the four moderator-flag columns, `SECURITY INVOKER` RPC, `search_path=''`, execute denied to anon and granted to authenticated, and audit table browser grants limited to SELECT/INSERT for authenticated (no UPDATE/DELETE).
- Isolated restore drill [#37](https://github.com/liorab001/MedHooks/actions/runs/53056727709) passed. Its transactional PostgreSQL integration exercised direct flag, hide, unflag, publish/restore, soft-remove, exact actor attribution, null report link, no synthetic report creation, and non-moderator rejection; all fixture writes rolled back.
- Regression tests [#783](https://github.com/liorab001/MedHooks/actions/runs/53057012279) passed 142/142. Health checks [#426](https://github.com/liorab001/MedHooks/actions/runs/53057012230) passed. Pages deployment [#641](https://github.com/liorab001/MedHooks/actions/runs/53057010627) succeeded.
- No production post or report was changed. Remaining: owner browser acceptance using a disposable test post; confirm Manage posts, reason capture, action visibility and audit rendering in an authenticated moderator session.

### Copyright governance direction — 2027-01-01
- Approved the low-friction, layered approach in DEC-025. Canonical plan: `docs/copyright-governance-plan.md`.
- Contributor UX remains one existing plain-English CC BY-SA 4.0 rights confirmation, enforced server-side. No additional copyright checklist, mandatory source field, or proof upload for ordinary mnemonics.
- Future work is split into COPYRIGHT-MOD-001 (moderator operations), COPYRIGHT-INTAKE-001 (rights-holder intake), COPYRIGHT-SCREEN-001 (screening audit/signals), and COPYRIGHT-LEGAL-001 (Czech/EU counsel review and jurisdictional process).
- Existing DEC-024 moderator actions are the operational foundation: proactive actions with reasons and audit, no fake report, and report disposition independent of post visibility.
- This is a product/engineering direction only. No copyright UI, schema, AI screening, takedown process, or legal compliance claim has been implemented or verified in this documentation session.


### AI-assisted moderation coverage principle — 2027-01-01
- DEC-026 establishes AI as the coverage and triage layer that compensates for MedHooks' limited human moderator capacity. Screen every new submission and plan periodic re-screening of the published library; do not depend on student reports as the main detection mechanism.
- AI provides explainable risk categories, evidence, uncertainty and review priority. Human moderators retain all consequential decisions; AI flags are not proof, final copyright findings, strikes, bans, or permanent removals.
- Evaluation must measure false positives and missed detections, including sampled unflagged content. Screening must be cost-conscious, retryable, privacy-preserving, and integrated with DEC-024 audit actions.
- New task: COPYRIGHT-SCREEN-COVERAGE-001. No implementation or production behavior changed in this documentation update.


### Moderator browse-patrol workflow — 2027-01-01
- Added a moderator-only one-click **Flag for review** action to each normal browse card. It uses a predefined audit reason, calls the existing atomic moderation RPC with a null report ID, and leaves the post visible.
- The quick action updates only local card/button state after success; it deliberately does not reload cloud content or rerender Browse, preserving the selected tag filters and scroll position.
- Manage posts now sorts moderator-flagged posts before unflagged posts, then by most recently updated. The existing flagged filter and audit log remain available.
- Task: `MODERATION-PATROL-UX-001`. Regression coverage added; CI and Pages deployment are the next verification steps. Live authenticated browser acceptance remains owner-dependent.

- Verification update: regression workflow [Tests #811](https://github.com/liorab001/MedHooks/actions/runs/53059509485) passed; [health checks #454](https://github.com/liorab001/MedHooks/actions/runs/53059509430) passed; [GitHub Pages deployment #669](https://github.com/liorab001/MedHooks/actions/runs/53059508369) succeeded. Browser acceptance is still required to confirm tag/scroll preservation in the authenticated moderator session.


### Collapsible post-level moderator menu and contributor strikes — 2027-01-01
- Added a collapsed moderator-only **Moderate** menu to browse cards and opened post details, with flag, clear flag, hide, remove, restore and contributor strike actions. The existing card click continues to open the post; the menu stops event propagation.
- Added persistent manual contributor strikes to `moderation_actions` via `target_user_id` and `issue_member_strike_with_audit`. The RPC validates moderator role, source post ownership and reason, and records the strike count atomically. It does not automatically suspend or block an account.
- Fixed the Manage posts renderer to actually render its flagged-first `prioritized` list (it had computed that order but rendered the unsorted list).
- Production schema migration `20270101001314_add_audited_manual_contributor_strikes` applied and function/grant metadata verified: SECURITY INVOKER, anon execute denied, authenticated execute granted.
- Remaining verification: CI, health, Pages deployment, plus authenticated browser acceptance for browse-card and detail menus. No contributor strike or post action has been issued against a real account.

- Verification update for commit `5757ce2d06f88e5540ff8c2ce4ca1d21898c5bcc`: [Tests #824](https://github.com/liorab001/MedHooks/actions/runs/53061174427) passed 145/145; [health #467](https://github.com/liorab001/MedHooks/actions/runs/53061174343) passed; [Pages #682](https://github.com/liorab001/MedHooks/actions/runs/53061173064) deployed successfully. Authenticated browser acceptance remains owner-dependent.

- Final migration-aligned verification: [Tests #831](https://github.com/liorab001/MedHooks/actions/runs/53061390295) passed 145/145; [health #474](https://github.com/liorab001/MedHooks/actions/runs/53061390256) passed; [Pages #689](https://github.com/liorab001/MedHooks/actions/runs/53061388830) deployed successfully for commit `cae8f6efc955e5cce9e55a0ea6cb834d1dedf1fb`. Supabase migration history confirms version `20270101001314` is applied and the repository migration filename now matches it. Authenticated browser acceptance remains owner-dependent.


### Moderator menu in-place interaction correction — 2027-01-01
- A moderator reported that the collapsed **Moderate** menu on browse cards expanded only after opening the post's focused view.
- Root cause: `handleCardClick` ignored buttons, links and form controls but did not explicitly exclude the `summary` / moderator `details` disclosure subtree. The browse card could therefore interpret a disclosure click as a card-open action.
- Corrected by marking the moderator disclosure with `data-moderator-post-actions` and explicitly returning from `handleCardClick` for clicks inside that disclosure or on a `summary`. Event propagation protection remains in place. Added a regression assertion.
- The focused-detail menu remains unchanged. This is a Browse interaction fix only; no moderation data or database behavior is changed.


- Verification update for moderator browse disclosure correction, commit `3a32e4bbf937a3873144e0aaacf40b1ab4d9f8ad`: [Tests #838](https://github.com/liorab001/MedHooks/actions/runs/53062269220) passed 146/146; [health #481](https://github.com/liorab001/MedHooks/actions/runs/53062269298) passed; [Pages #696](https://github.com/liorab001/MedHooks/actions/runs/53062268270) deployed successfully. Authenticated browser acceptance remains the final confirmation of the user's reported interaction.


## 2027-01-01 — Platform-wide AI moderation audit

- Audited the latest Solo implementation at commit `43880cc81ce8ccfa2d698386466d179ce17075fa` and the connected Supabase project read-only.
- Solo contains server-side safety screening and a separate local copyright heuristics module on new submissions; the scheduled/moderator patrol re-screens published content in bounded batches and deterministically samples unflagged items. Copyright implementation includes text markers, question-bank patterns, long-prose heuristics, contextual resource checks, image geometry, cross-post phrase overlap, deduplication, and human-clearance reconciliation.
- This is not yet a shared platform-wide policy engine. Medical accuracy, dedicated spam, dedicated PII, and OCR/semantic image inspection are not implemented. OpenAI Moderations is a safety classifier and must not be represented as a medical fact checker.
- **Critical production boundary:** live `submit-mnemonic` v13 and `mnemonic-patrol` v12 do not contain the new shared copyright helper; live migration history ends at `20270101001314`, before repository migration `20270101001500`. Aggregate read-only inspection found the new `copyright_screening` metadata absent from all 33 current mnemonic rows. Thus the copyright implementation is source/CI-tested but not production-verified.
- GitHub Actions for commit `43880cc81ce8ccfa2d698386466d179ce17075fa`: Tests, health checks, and isolated restore drill all completed successfully. No Pages deployment for this commit was confirmed.
- Identified patrol reliability work: 500-row ceiling, unreadable-image state handling, non-cryptographic path-based fingerprints, and possible lost audit retry when a content metadata update succeeds before its separate audit insert fails.
- No production function, migration, post, report, contributor record, secret, or AI provider was modified or called during this audit.
- Canonical assessment and target design: `docs/ai-moderation-architecture.md`; governing direction: DEC-028. Next work is tracked in `docs/TASKS.md`. Production reconciliation/deployment must wait for explicit owner authorization.


### Shared moderation result envelope — 2027-01-01
- Added `supabase/functions/_shared/moderation-engine.mjs`, a shared registry/result contract with independent module states, versions, signals, aggregate status, required-module gate, and explicit unconfigured states.
- Integrated the envelope into Solo `submit-mnemonic` and `mnemonic-patrol` as `ai_moderation_categories.policy_screening`, preserving legacy root fields for compatibility.
- The registry distinguishes safety, image safety, copyright, medical accuracy, spam/abuse, privacy/PII, image geometry, and image content. Missing policies remain `not_configured`; this does not implement their detectors.
- Patrol now treats unreadable image headers as incomplete. The rescreen selector also rechecks records when the engine version changes.
- Added shared-engine unit tests and updated copyright rescreen fixtures to require the current engine version. The first test run found one stale source assertion; it was corrected. The following commit's Tests and health workflows passed. A type-consistency follow-up for fallback signals was committed separately; its workflows were pending at the time of this note.
- Latest implementation commit at time of note: `5a5835bf4e8d0eb7b921526e064a19345fa3f97e`. No production function/migration deployment occurred.
- Remaining: moderator UI integration; operational medical, spam, PII, OCR/semantic image modules; patrol pagination/fingerprint/audit retry fixes; production reconciliation only with owner authorization.


- **Final verification:** commit `5a5835bf4e8d0eb7b921526e064a19345fa3f97e` passed [Tests #863](https://github.com/liorab001/MedHooks/actions/runs/53063573439) (161/161) and [health checks #506](https://github.com/liorab001/MedHooks/actions/runs/53063573462). These are repository CI/health results, not production deployment or browser acceptance.


## 2027-01-01 — Production moderation rollout and initial patrol

- Applied the copyright moderation migration. Supabase recorded it as `20270101005138_copyright_moderation_and_screening_triage`; the repository migration file was renamed to match that applied version.
- Deployed and verified ACTIVE Edge Functions: `submit-mnemonic` v14 (JWT required), `mnemonic-patrol` v13 (JWT required), `submit-report` v26 (JWT optional at gateway; endpoint retains its own validation), and `process-moderation-notifications` v3 (JWT required).
- Deployed bundles include `_shared/moderation-engine.mjs` and `_shared/copyright-screening.mjs` where needed. Notification template and report intake source match Solo.
- Migration security read-back: `moderate_mnemonic_with_audit` is SECURITY INVOKER, has empty search_path, denies EXECUTE to anon and grants EXECUTE to authenticated; copyright review index exists.
- Initial production patrol [run #1](https://github.com/liorab001/MedHooks/actions/runs/53065127840) succeeded. It checked/updated 27/27 published posts, sampled five unflagged posts for QA, and returned zero safety, copyright or similarity flags, zero image inspection failures, and zero failed writes.
- Read-only database aggregation confirms: 27 published / 6 removed; 27/27 published rows have both `copyright_screening` and `policy_screening`; five QA samples; zero published copyright flags; zero published safety flags.
- The one-off rollout workflow was deleted after the smoke test. The recurring daily patrol workflow remains.
- Follow-up: shared engine v1.1 separates `review_required` from publication blocking so medical accuracy can remain advisory/non-blocking. Its latest CI verification and production redeployment are tracked separately.


## 2027-01-01 — Final moderation engine v1.1 rollout

- Deployed shared engine v1.1.0 in ACTIVE Supabase Edge Functions submit-mnemonic v15 and mnemonic-patrol v14; JWT verification remains enabled for both.
- Other production functions remain submit-report v26 and process-moderation-notifications v3. Migration 20270101005138_copyright_moderation_and_screening_triage remains applied.
- v1.1.0 explicitly distinguishes review_required from publication_blocked_by_signals. Future medical-accuracy triage can emit a signal with blocksPublicationOnSignal=false; it will route to human review without blocking new publication or changing existing visibility.
- Production patrol run #4 completed successfully, checking/updating 27/27 published posts, sampling five unflagged posts and returning zero safety/copyright/similarity flags, zero image failures and zero failed writes. Database query confirms all 27 published posts have engine version moderation-engine-v1.1.0, zero flags, and all remain published.
- The isolated full regression suite passed 166/166 in validation run #2, and the repository Tests workflow #916 independently passed 166/166. Health #559 and Pages #774 passed for the code/cleanup commit; final documentation head health #567 and Pages #782 also passed.
- One-off validation and production-patrol workflows were removed after use; recurring daily patrol remains.
- Medical-accuracy detector itself remains not configured: no model/provider/source corpus selected, no medical API called, no provider cost approved. Design is in docs/medical-accuracy-triage.md and DEC-029.
- Authenticated visual browser acceptance of the menu portal remains outstanding; no live student post or contributor was moderated by AI.


- **Exact bundle comparison:** final live Supabase source was compared against Solo: submit-mnemonic v15 entrypoint + both shared helpers matched; mnemonic-patrol v14 entrypoint + moderation utils + both shared helpers matched; submit-report v26 entrypoint matched; notification worker v3 entrypoint and template matched. No code drift found.
- **Latest verification:** Tests #916 passed 166/166, health #567 passed, Pages #782 deployed the final branch head. The moderation v1.1 production patrol run #4 succeeded and SQL read-back verified all 27 published rows at engine v1.1.0.


## January 1, 2027 — v1.2 operational follow-up
- Latest baseline commit `878cf835`: Tests #946 passed; health #589 passed.
- Production functions at start of follow-up: `submit-mnemonic` v17 and `mnemonic-patrol` v16, ACTIVE and JWT-protected; `process-moderation-notifications` v3, ACTIVE and JWT-protected.
- The previous v1.1 patrol was verified, but v1.2 has not yet been invoked. Last database read-back: 27 published posts, 0 completed image-vision results, 0 completed computed PII results, 0 completed computed spam results.
- Three moderation notification outbox items were pending; the scheduled delivery workflow had recently returned HTTP 401. The worker auth comparison is being corrected to use the service-role claim from a gateway-verified JWT. No emails were sent during the investigation.
- Latest source follow-up removes the duplicate Storage image download in patrol. Awaiting CI and production deployment verification.
- Remaining capability gaps: OCR/text extraction, OCR-derived image PII, dedicated image-safety screening in patrol, medical accuracy agent; no AI visibility actions or contributor sanctions.


## January 1, 2027 — v1.2 live verification update
- Production Edge Functions: `submit-mnemonic` v17, `mnemonic-patrol` v19 and `process-moderation-notifications` v4 are ACTIVE; the two scheduled/service-role functions remain JWT-protected.
- The one-time production patrol processed 20/27 published records. DB read-back: 20 v1.2 engine rows, 20 computed-screening rows, zero completed image-vision rows, one incomplete image-vision row (HTTP 401; provider type `invalid_request_error`), and 19 not-applicable/no-image results among those processed. Seven published posts remain for routine patrol.
- All 27 published posts remain published; current published safety and copyright flag counts are both zero. AI still cannot change visibility or contributor status.
- A targeted retry parameter for 1–10 distinct published mnemonic UUIDs is deployed in patrol v19. This allows targeted retries without processing unrelated no-image posts; similarity comparison still checks the full library.
- One Storage image download now supplies bytes for hashing, geometry and vision input; the redundant second download was removed.
- The Responses API vision request is blocked by HTTP 401 `invalid_request_error`; safe diagnostic metadata is stored, not raw provider message or key. Owner-side configuration must confirm the Supabase `OPENAI_API_KEY` is authorized for Responses API and `gpt-4.1-mini` before further retries.
- The notification worker fix is deployed in v4. One live batch accepted all three report-resolution messages via Resend; outbox state is 3 sent, 0 pending, 0 failed. “Sent” denotes provider acceptance only.
- Remaining implementation gaps: finish v1.2 coverage for seven posts, resolve the OpenAI Responses permission, OCR/text extraction, OCR-derived image PII, dedicated image safety and medical-accuracy triage. No DB/RLS change was made during this follow-up.


## January 1, 2027 — final v1.2 production reconciliation
- Production functions are `submit-mnemonic` v17, `mnemonic-patrol` v19 and `process-moderation-notifications` v4, all ACTIVE; patrol and notification worker retain `verify_jwt=true`.
- Complete DB result: 27 published; 27 have v1.2 engine metadata, computed screening, deterministic PII complete and deterministic spam/abuse complete. 27/27 remain published; zero published safety and copyright flags.
- Image vision: 1 image-bearing post and its Responses API request returned HTTP 401 `invalid_request_error` with no safe provider code; DB status remains incomplete. The other 26 posts have no image. The provider/key permission needs owner-side verification before another vision request.
- Notification queue: all three existing report-resolution events accepted by Resend; DB outbox 3 sent / 0 pending / 0 failed. This is provider acceptance, not confirmation of recipient inbox delivery.
- Optimization: one Storage download supplies SHA-256, image dimensions and vision input; targeted patrol retry supports 1–10 distinct published IDs; all temporary workflows removed.
- Final CI on cleanup commit `9c6b766b`: Tests #983 passed 176/176; health #627 passed.
- Remaining capability work: OCR/text extraction and OCR-derived image PII, dedicated image safety, reviewed medical accuracy; and confirm Responses API credentials before enabling semantic copyright classification in practice. No AI visibility or contributor-sanction action.


## January 1, 2027 — final operational verification and quota-safe moderation update
- Production Edge Functions: `submit-mnemonic` v18, `mnemonic-patrol` v21, `process-moderation-notifications` v4 ACTIVE; JWT verification remains enabled for these functions.
- All 27 published posts have v1.2 moderation and deterministic computed screening; PII/spam checks 27/27 complete; all 27 remain published; zero published safety/copyright flags.
- Computed screening v1.1.0 detects explicit labelled MRNs/patient IDs, DOB and patient names using generic/redacted evidence only. No raw detected values are stored.
- Semantic image vision is integrated but currently unable to complete: OpenAI Responses returned HTTP 429 `credit_balance_exhausted` / `insufficient_quota`. The single image remains incomplete, not clear. Patrol v21 suppresses automatic retries for unchanged quota-blocked image results; explicit targeted retry/force is available after credits restored. No new key, credits, or additional paid calls were used.
- Live migration reconciliation: 31 production migration versions match 31 checked-in immutable SQL files. Five exact migration contents were restored from the live migration ledger into their production timestamp paths; no production SQL was re-executed.
- Backup #2 run `53125659310`, artifact ID `18395553335`: 2/2 private Storage objects (1,890,965 bytes) exported, DB count cross-check passed, ordered migration history manifest present, HMAC/decryption/database exports verified; encrypted artifact ~1.93 MB, 28-day retention.
- Restore drill #42 run `53125978203`: all 9/9 stages passed using backup #2. It restored 27 published projection rows and both real Storage images, passed 9/9 RLS table checks, anonymous base-table denials, private bucket, migration catch-up and transactional privacy integration; disposable local containers/files were removed.
- Backup exporter no longer treats metadata-bearing Storage entries without optional IDs as folders; backup workflow refuses to publish if exported Storage object count does not equal DB bucket count.
- Latest CI: Tests #1014 passed 183/183; health #658 passed. Restore workflow is manual-dispatch only; temporary backup wrapper/one-off runs removed.
- Remaining implementation: OCR/text extraction and OCR-derived image PII, dedicated image safety, medical-accuracy triage, legal review, plus authenticated browser acceptance of moderator actions/account deletion.


## January 1, 2027 — clinical PII v1.1 refresh verified
- Production daily patrol run `53126905203` checked and updated all 27 published posts; five sampled for QA; zero image-vision calls, zero safety/copyright/similarity flags, zero image inspection failures.
- SQL read-back: 27/27 moderation-engine v1.2, 27/27 computed-screening v1.1.0, PII 27/27 complete, spam 27/27 complete. One image remains incomplete due HTTP 429 API credit exhaustion; 26 posts have no image. All 27 remain published.
- Quota guard in patrol v21 prevented retrying the image during refresh; no further Responses API usage. Automatic calls remain paused for this unchanged image until explicit targeted retry after owner restores API credits.
- Temporary push trigger removed; daily patrol is back to schedule/manual dispatch.
- Latest final CI: Tests #1023 = 183/183, health #667 passed, Pages #881 deployed.


## January 1, 2027 — final post-refresh CI and production confirmation
- Patrol run #3 `53126905203` processed all 27 published posts and updated computed screening to v1.1.0; 27/27 PII and spam checks complete; five QA samples; zero safety/copyright/similarity flags; imageVisionCalls=0. All 27 remain published.
- The one image-vision result remains incomplete because of OpenAI API quota exhaustion; patrol v21 suppresses automatic retries. No paid calls are triggered automatically.
- Temporary push trigger removed; daily patrol restored to schedule/manual dispatch.
- Final branch commit `08f1ce08`: Tests #1030 183/183, health #674 passed, Pages #888 deployed successfully.

## January 1, 2027 — Cloudflare Workers AI zero-cost provider assessment
- **Provider:** Cloudflare is an established infrastructure provider with public SOC 2 Type II and ISO 27001/27018/27701 assurance information; its Workers AI data-use page commits to no training on Customer Content and no retention of stateless request inputs/outputs after service, subject to legal/security exceptions. Operational metadata may be retained.
- **Free tier:** Workers Free currently includes 10,000 Neurons/day for Workers AI; the allocation resets at 00:00 UTC. On Workers Free, exceeding the daily allocation returns an error (HTTP 429 / internal 3036) rather than automatically charging. Workers Paid starts at $5/month; no plan upgrade/payment method is authorized. Llama 3.2 11B Vision is a candidate model and is not on the current model-specific paid-plan requirement list; verify actual account eligibility before any call.
- **EEA caution:** Cloudflare's DPA is part of its Self-Serve Subscription Agreement and includes EU SCCs for restricted transfers. However, Workers AI is not compatible with Regional Services. Its current subprocessor register lists CoreWeave (US) and Nebius (England) for Workers AI. Therefore inference is not EU-only; a transfer assessment, appropriate controller safeguards, and privacy-notice disclosure are required before live personal data is sent.
- **MedHooks guardrail:** policy already prohibits patient-identifiable information and clinical records, but current deterministic PII checks cover text only. Image-derived PII/OCR is not implemented. Do not send live user images yet. A local image OCR/PII preflight or otherwise equivalent reliable exclusion is required before external image inference; POC must use synthetic/public-domain images only.
- **Candidate model:** `@cf/meta/llama-3.2-11b-vision-instruct`; requires explicit acceptance of Meta Llama 3.2 Community License and Acceptable Use Policy. Keep model usage strictly limited to copyright triage, never medical advice or medical accuracy decisions. Include a safe "Built with Llama" attribution pending verification of hosted-inference licence interpretation.
- **Task state:** `CLOUDFLARE-WORKERS-AI-COMPLIANCE-001` and `CLOUDFLARE-WORKERS-AI-POC-001` opened. Full assessment in `docs/cloudflare-workers-ai-review.md`.
- **Boundary:** no account connected, key created, licence accepted, API request made, payment details entered, provider enabled, application code changed, or production deployment performed.


## January 1, 2027 — local deterministic image metadata screening implemented
- Added inspectImageCopyrightMetadata to supabase/functions/_shared/copyright-screening.mjs (copyright triage version 1.1.0). It performs bounded, local inspection of PNG tEXt and JPEG COM/EXIF metadata for explicit rights markers. WebP metadata is unsupported and remains incomplete.
- The parser never returns or persists raw metadata values. It emits only a redacted field/marker description. Explicit compatible CC BY-SA 4.0, CC0 and public-domain metadata is not flagged unless an explicit restrictive marker is also present. These are review hints, not legal findings.
- Integrated the result into submit-mnemonic and mnemonic-patrol source. The distinct image_metadata_screening status/version is persisted; signals appear in the existing copyright review group. Unavailable, malformed and unsupported metadata remain incomplete. No schema migration, external provider, API request, payment, or live image transmission was added.
- GitHub CI on commit a63d4116dba2c96784cd2f97ca35f44b89c39c4a: Tests run 53143797392 passed 186/186; health run 53143797344 passed; Pages deployment run 53143795935 succeeded. Subsequent parser-edge-case tests for JPEG COM/EXIF and large PNG IDAT skipping were added; latest GitHub Tests run 53144027042 remained pending with no jobs assigned at the time of this note.
- Production is unchanged: submit-mnemonic v18 and mnemonic-patrol v21 remain active. Supabase MCP deployment was attempted but could not resolve the repository-root ../_shared imports with its per-function file packaging. Both failed attempts left deployed versions unchanged. Use the repository-aware Supabase CLI deployment route; do not duplicate shared helpers to bypass packaging.
- No patrol was manually triggered. After a successful deployment, verify function versions/source and allow the normal scheduled patrol to re-screen the library. Do not manually trigger text moderation or any vision retry without an explicit decision.


## January 1, 2027 — exact cross-contributor image reuse signal
- Extended copyright triage to v1.2.0 with a deterministic exact-image-reuse check. Current image SHA-256 is compared with previously stored hashes from other contributors' posts. Same-author reuse is ignored. The signal is medium priority and explicitly states that byte equality proves reuse only; licensing/permission context still requires human review.
- Submission candidate lookup now includes image paths and prior moderation sidecars; patrol already loads the complete published-post sidecars. No perceptual matching, image similarity beyond exact SHA-256, external lookup, or image transmission was added.
- Added regression coverage for cross-contributor duplicate detection and same-author exclusion. This source update is on Solo; latest tests/health/Pages results are pending because the previous CI runs were cancelled by subsequent pushes. Production remains submit-mnemonic v18 and mnemonic-patrol v21 until the repository-aware deployment path is established.


## January 1, 2027 — computed image review CI verification update
- Latest Solo commit f0013fddb8658873bdd7f773169ee1b971341561 passed Tests run 53144429070 (188/188) and health run 53144428966. Pages run 53144427632 was still in progress at the time of this update.
- Regression coverage includes PNG tEXt, large PNG IDAT skipping/trailing metadata, truncated PNG, JPEG COM comments, JPEG EXIF Copyright, compatible licence metadata, redaction, unsupported formats, submission/patrol integration, exact cross-contributor SHA-256 reuse, and same-author exclusion.
- Production remains submit-mnemonic v18 and mnemonic-patrol v21; no production Edge Function was deployed. Supabase MCP deployment attempts failed on shared-import packaging and made no version changes.

### Image screening continuation — 2027-01-01

- Live Supabase was rechecked: `submit-mnemonic` v18 and `mnemonic-patrol` v21 remain ACTIVE with JWT verification. The local metadata/exact-byte duplicate implementation on Solo is not yet deployed.
- Added a manual-only GitHub Actions workflow `.github/workflows/deploy-copyright-screening.yml`. It is restricted to branch `Solo`, requires an explicit boolean confirmation, runs `npm test`, and deploys only those two functions with the Supabase CLI v3. It uses repository-root local bundling to preserve `../_shared` imports. It does not run on push/schedule and does not invoke patrol.
- Workflow requires the repository Actions secret `SUPABASE_ACCESS_TOKEN`; secret presence is not visible to this agent and no secret was created or changed. Production deployment has not been run.
- Registered the next image capabilities in `docs/TASKS.md`: bounded local OCR, image-derived PII preflight, layout/transformed-copy detection, moderator image evidence, and semantic vision evaluation.
- Privacy gate: OCR text is ephemeral/redacted by default; any positive, ambiguous or failed image-PII preflight blocks third-party vision. Cloudflare remains synthetic/public-domain POC only until contractual rights clarification and EEA/privacy review. OpenAI image vision remains quota-blocked; no retry or paid fallback.
- No production function, database schema, live user image, provider account, secret, billing setting or user-visible moderation decision was changed.


### OCR and image-PII preflight foundation — 2027-01-01

- Added `supabase/functions/_shared/image-ocr-screening.mjs`, a pure adapter that will consume OCR text once a local runtime is selected. It reuses deterministic text PII rules and returns redacted signals only. Failed, empty, low-confidence and oversized OCR is incomplete; detected PII is blocked.
- A clean OCR-text result is not a full image-PII clearance and never permits external vision. Non-text PII and OCR misses remain unresolved.
- Runtime research: Xberg WASM documents Deno support and Tesseract-WASM but its current published package is a release candidate; Kreuzberg v4 WASM is MIT but its LTS support window ends in 2026. No dependency selected until a reproducible Supabase Edge Runtime test.
- Tests added for labelled patient identifiers, DOB/name, benign medical text, empty/failed/low-confidence/oversized OCR, redaction and no external-vision permission. CI pending.


### OCR and moderator image evidence — 2027-01-01

- Pinned local OCR runtime: `@xberg-io/xberg-wasm@1.5.5` (MIT), with full upstream notices in `THIRD_PARTY_NOTICES.md`. Deno synthetic PNG proof passes for fake MRN/DOB recognition and redaction. Hosted Supabase Edge Runtime compatibility is still pending.
- Local OCR supports PNG/JPEG/WebP with bounds: 3.6 MB, 6 MP, 12k OCR characters, 8-second soft budget. Raw OCR text is never persisted. The WASM build did not expose usable confidence/element data in the tested case; positive PII patterns are still surfaced, but no-match results remain incomplete.
- Added OCR rights-marker detection and conservative page-structure heuristics; commercial resource labels are only signals when combined with page-like structure. Pixel-level commercial illustration detection and transformed-copy perceptual matching remain unimplemented.
- Text-derived PII is a partial preflight only. Non-text PII (faces/visual identifiers) is explicitly `not_configured`; provider approval and image-transfer approval are false. External image vision is fail-closed.
- Submission now sends text only to OpenAI Moderations, not image bytes. Image-bearing submissions remain pending manual review while image safety/non-text PII are incomplete. Patrol does not call external image vision.
- Moderator review now shows secure signed image previews, redacted metadata/OCR/layout/PII evidence, aggregate OCR metrics and exact duplicate links. No raw OCR text is displayed.
- Latest verification at 5dcc9e7: 208/208 tests, Deno OCR POC, health checks and Pages build all passed.
- Production functions remain submit-mnemonic v18 / mnemonic-patrol v21. Manual deployment workflow is available but has not been run.


### Wrap-up validation note — 2027-01-01

- OCR Deno synthetic proof passed in the last completed runtime job; hosted Supabase Edge Runtime compatibility remains unverified.
- Perceptual pHash/dHash is an isolated experiment only. Validation failed on resize/crop stability and a same-layout/different-text hard negative. It is not wired into moderation; exact SHA-256 remains the only duplicate detector.
- Production deployment workflow no longer runs the experimental perceptual proof. It still requires regression tests and synthetic OCR proof.
- Final branch-head CI was pending at wrap-up. Production functions remain submit-mnemonic v18 / mnemonic-patrol v21.

 
### Strict Supabase Edge Runtime CPU-budget proof — 2027-01-01

- The isolated Edge Runtime smoke was rerun on commit `bb6d7c2` and passed with `cpuTimeSoftLimitMs: 1500` and `cpuTimeHardLimitMs: 2000`. The job completed Deno checks, synthetic OCR/PII redaction, QR detection/payload suppression, image decode/fingerprint generation, and the synthetic perceptual fixture suite. GitHub Actions run 53149672888 (attempt 2) passed.
- This establishes that the pinned OCR/image libraries can execute the tested small synthetic workload inside Supabase Edge Runtime v1.85.0 under the configured 2-second CPU ceiling. It does not establish performance for larger/complex user uploads, managed-host cold starts, production throughput or complete privacy coverage.
- Next acceptance tests: run controlled synthetic size/complexity tiers, measure CPU and peak memory, exercise timeouts/oversized/corrupt formats, and establish fail-closed behavior on every error path. Keep the 2-second ceiling as a regression guard.
- Production remains untouched: submit-mnemonic v18 / mnemonic-patrol v21. No live uploads, provider calls, patrol run, deployment or user-visible moderation action occurred.


## January 1, 2027 — local image runtime stress benchmark

- The isolated synthetic image inspection workflow now exercises the stress route through the main Supabase Edge Runtime adapter; OCR and visual decode/QR/fingerprint work are measured separately so the per-operation timing is interpretable.
- The CI-only benchmark repeats the small synthetic OCR/PII fixture for cold/warm WASM execution, runs visual size tiers up to 6 MP, and adds a 1.56 MP OCR fixture plus a 5.62 MP visual fixture. No live uploads or external providers are used.
- Runtime proof run [53150543672](https://github.com/liorab001/MedHooks/actions/runs/53150543672) passed on source/test head `24669e53ca0472d7db44fa4a3a48fb04bf30aeaf`; Tests [53150543697](https://github.com/liorab001/MedHooks/actions/runs/53150543697), health [53150543634](https://github.com/liorab001/MedHooks/actions/runs/53150543634), and Pages [53150542444](https://github.com/liorab001/MedHooks/actions/runs/53150542444) also passed.
- The harness records wall-clock timings and an available post-run memory snapshot; it does not expose direct CPU-time or peak-memory measurements. The Edge Runtime itself enforces the 1.5-second soft / 2-second hard CPU limits and 256 MB worker memory ceiling. Do not describe wall time as measured CPU time.
- This is synthetic runtime evidence, not hosted production invocation, representative corpus evaluation, or a full image privacy clearance. Corrupt, animated, timeout and oversized fail-closed cases remain outstanding. OCR no-match remains incomplete because confidence is unavailable; QR no-match remains incomplete because face detection is not configured; general barcode detection is now integrated.
- Production remains unchanged: `submit-mnemonic` v18 and `mnemonic-patrol` v21. No deployment, patrol, external image-provider call, schema migration or live-image processing occurred.


## January 1, 2027 — high-resolution image OCR and fail-closed runtime verification

- The isolated synthetic Supabase Edge Runtime v1.85.0 proof now force-creates a fresh worker for the first OCR request and reuses it for the warm request. Cold request wall time was 1,436 ms (OCR operation 329 ms); warm request wall time was 117 ms (OCR operation 113 ms).
- Synthetic OCR/PII fixtures passed at 1.56 MP (470 ms, 31 extracted characters, PII blocked) and 5.04 MP (979 ms, 63 extracted characters, PII blocked). The 5.04 MP fixture preserves the source glyph scale on a larger canvas; an earlier over-scaled-glyph fixture returned incomplete and was replaced rather than misreported as a successful detection.
- Visual fingerprint operation times: 320×240 31 ms; 640×480 50 ms; 1280×720 95 ms; 1920×1080 116 ms; 3000×2000 (6 MP) 181 ms; separate 5.62 MP visual fixture 165 ms. Six regional hashes were generated. These are synthetic wall-time measurements, not real-world recall/precision evidence.
- Fail-closed checks passed for a corrupt PNG, unsupported GIF MIME/header, and a 3,600,001-byte over-limit input. This does **not** yet test a valid animated GIF or a forced timeout.
- Available post-operation snapshots reported about 24.96 MB heap / 120.1 MB external memory for the 5.04 MP OCR case and about 21.36 MB heap / 54.6 MB external memory for the 5.62 MP visual case. RSS was reported as zero and ArrayBuffer usage unavailable; these are not peak-memory measurements and must not be treated as such.
- The harness enforces the isolated runtime's configured 1.5-second soft / 2-second hard CPU limits and 256 MB memory ceiling. Its own timing assertions measure wall time, not CPU time. The runtime itself completed the test without hitting its configured limits.
- Latest source/test head `98259cee6294a4d4631ed4cd88ed04f0f54b745a`: runtime proof [53151067236](https://github.com/liorab001/MedHooks/actions/runs/53151067236), Tests [53151067251](https://github.com/liorab001/MedHooks/actions/runs/53151067251), health [53151067354](https://github.com/liorab001/MedHooks/actions/runs/53151067354), and Pages [53151066615](https://github.com/liorab001/MedHooks/actions/runs/53151066615) all passed.
- Production remains unchanged: `submit-mnemonic` v18 and `mnemonic-patrol` v21. No live uploads, external vision provider calls, migrations, deployment, manual patrol or user-facing moderation decisions occurred.


### CPU timeout and fail-closed runtime proof — 2027-01-01

- Added a CI-only /image-runtime-timeout route in the isolated Edge Runtime smoke service. It deliberately runs a synthetic worker beyond the 2-second hard CPU limit; the parent adapter recognizes the terminated worker and returns only a redacted timeout_blocked result. The route has an 8-second worker timeout and still uses 1.5-second soft / 2-second hard CPU limits and 256 MB memory. No production function contains this route.
- Runtime proof [53151473349](https://github.com/liorab001/MedHooks/actions/runs/53151473349) passed, including type-check, baseline OCR/QR/PII checks, corrupt PNG, unsupported GIF MIME/header, oversized image, cold/warm OCR and visual stress tiers, forced CPU timeout, and perceptual regression tests. Tests [53151473378](https://github.com/liorab001/MedHooks/actions/runs/53151473378), health [53151473369](https://github.com/liorab001/MedHooks/actions/runs/53151473369), and Pages [53151471365](https://github.com/liorab001/MedHooks/actions/runs/53151471365) also passed.
- The 5.04 MP OCR fixture (3,000×1,680) extracted 63 synthetic text characters, flagged the synthetic patient identifier/DOB and completed in 979 ms in this run. The 1.56 MP OCR fixture completed in 470 ms. Visual fingerprinting passed at 5.62 MP and through 6 MP. These are synthetic observations, not accuracy guarantees for arbitrary user uploads.
- The forced CPU timeout proves worker termination is surfaced as blocked/incomplete by the parent adapter. It does not simulate the OCR library's own internal deadline. A real animated-GIF decoder exercise and OCR-internal timeout injection remain open.
- No direct CPU-time or peak-RSS counter is exposed by this harness. It records wall time and post-run heap/external memory snapshots; runtime enforces CPU/memory limits. No live images, provider calls, deploys, migrations, manual patrols or production moderation actions occurred. Production remains submit-mnemonic v18 / mnemonic-patrol v21.


## January 1, 2027 — image-derived PII checkpoint

- **General barcode:** ZXing 0.23.0 remains integrated locally after bounded downscaling. The synthetic Code 128 positive was decoded in the isolated Edge Runtime; the decoded value was not returned or retained. QR remains handled by jsQR.
- **Face detection:** SeetaFace/cv5rust was rejected and fully removed. It failed to detect a rights-cleared public-domain frontal-face fixture and the combined smoke exceeded the 1.5s soft CPU limit. No face detector is active; runtime explicitly returns `not_configured`, keeping the visual-PII gate incomplete.
- **Verification:** clean isolated Supabase Edge Runtime v1.85.0 proof passed in GitHub Actions run 53155046761. The run passed Deno checks, OCR/PII redaction, QR detection/payload suppression, general Code 128 detection/payload suppression, 6MP stress tiers, fail-closed corrupt/unsupported/oversized cases and timeout propagation. The 6MP visual fingerprint operation completed in 267 ms in the recorded run; wall time is not CPU time. Latest branch head `0ec7c76e5cf304d5e50b817127356d7ad9be09ed`: Tests run 53155645130 passed 223/223; health run 53155645100 passed 4/4; GitHub Pages run 53155643833 built and deployed successfully. No Supabase Edge Function was deployed.
- **Privacy:** external image vision remained disabled; raw text, pixels, QR payload and barcode payload were not retained. No production function was deployed or changed.
- **Next candidate:** MediaPipe BlazeFace sparse full-range via `@tensorflow-models/face-detection` TFJS runtime. Apache-2.0 model, approx. 680 KB; local bundling via IOHandler and no network/telemetry are mandatory. Research only until a bundled Edge Runtime proof and a representative positive/negative corpus pass.


### Offline BlazeFace candidate assessment — 2027-01-01
- Reconciled the current face-detector state with MSG-046 and the source: SeetaFace/cv5rust is removed; no face detector is active; `face_detection` remains `not_configured`. QR and ZXing general-barcode positive detection are integrated locally, but broad barcode recall is not yet established.
- The next candidate is `@tensorflow-models/face-detection@1.0.3` on its TFJS runtime, full-range sparse model, and a local-only `tf.io.IOHandler`. Upstream package source confirms that the model loader accepts an IOHandler. No model topology/weight files have been bundled, and no face inference or accuracy test has run.
- MediaPipe Tasks Vision is not selected because its published privacy notice says performance/utilization metrics are sent to Google. The TFJS route still requires explicit no-network verification, including package initialization and inference.
- The official 680 KB sparse full-range TFLite model card is Apache-2.0, but that artifact is not interchangeable with the TFJS GraphModel topology/weight shards. Obtain and checksum the correct TFJS assets before implementation.
- No production function, database, secret, billing, provider, or live image state changed. External image processing remains disabled; a face no-match cannot clear the visual-PII gate.


### Offline BlazeFace TFJS POC — 2027-01-01
- The previous research-only blocker is resolved at the artifact and isolated-runtime level. Model JSON and weight shard are bundled locally under `supabase/functions/_shared/models/blazeface/full/`, with SHA-256 verification and a local-only TensorFlow.js IOHandler. The TFJS CPU backend is selected; no TFHub/Kaggle URL is used.
- Isolated Supabase Edge Runtime v1.85.0 proof 53159528053 passed. One Apache-2.0 upstream portrait fixture was detected with the expected bounding box and six keypoints within 10 px. A blank negative returned `no_match_unverified`. Global fetch was blocked before detector import; zero outbound attempts occurred. No face boxes/keypoints were retained.
- Measured single-run wall times: module import 105 ms, model initialization 28 ms, positive inference 752 ms, total request 968 ms. Post-run heap ~38.1 MB and external ~30.0 MB; RSS unavailable. The 1.5s soft / 2s hard CPU and 256 MB memory limits were not relaxed and the isolated worker passed. These are not direct CPU-time or peak-memory measurements.
- The POC is integrated in source but **not production deployed or accepted for negative clearance**. One positive and one blank negative are insufficient for recall/false-positive claims. Face no-match remains `no_match_unverified`; image-derived PII remains incomplete and external image vision remains disabled.
- Next: broaden rights-cleared positives (frontal/profile/rotated/small/distant/occluded), textbook/diagram contexts and hard negatives; measure recall/false positives; assess the upstream package's extra WebGL/MediaPipe peer dependency footprint. No live uploads, provider calls, migrations, secrets, billing changes or production deployments occurred.


### Additional public-domain BlazeFace positive — 2027-01-01
- Expanded the isolated face proof with a second, independent photograph: NASA Great Images database image of astronaut Eileen Collins, distributed by scikit-image with an explicit public-domain/no-known-copyright-restrictions statement. The local BlazeFace detector returned `detected`; no geometry was retained.
- Latest isolated Edge Runtime v1.85.0 proof 53160153066 passed for both positive photographs and the blank negative (`no_match_unverified`), with fetch blocked and zero network attempts. First cold positive request: module import 93 ms, model init 24 ms, inference 675 ms, total 873 ms wall time. Second warm NASA positive inference 671 ms. Post-run heap ~37.4 MB and external ~28.6 MB; RSS unavailable. Resource limits unchanged.
- Two positives still do not establish recall. Profile/rotated/small/distant/occluded faces, textbook/diagram contexts and diverse hard negatives remain open. No-match stays unverified and the image-PII gate remains incomplete.


### BlazeFace maximum-input boundary regression — 2027-01-01
- Fixed a mismatch between the production face-image downscale (maximum edge 1024 px) and the detector's 1,000,000-pixel input guard. A 1024×1024 square image could previously be rejected as incomplete even though it was an allowed downscaled input. The face runtime now accepts up to exactly 1024×1024 pixels.
- The isolated Edge Runtime v1.85.0 face-only proof [53162151636](https://github.com/liorab001/MedHooks/actions/runs/53162151636) passed after exercising a 1024×1024 neutral negative. Both rights-cleared positive photographs still detect; the neutral negative remains no_match_unverified; zero outbound requests; no face geometry retained; existing 1.5 s soft / 2 s hard CPU and 256 MB memory limits unchanged.
- Regression tests [53162232439](https://github.com/liorab001/MedHooks/actions/runs/53162232439) passed 224/224; health checks [53162232369](https://github.com/liorab001/MedHooks/actions/runs/53162232369) passed; Pages [53162231130](https://github.com/liorab001/MedHooks/actions/runs/53162231130) passed. Runtime proof and tests are separate runs/heads: the runtime proof includes the implementation and boundary fixture; the later test run includes the corrected static regression assertion.
- This closes only the square-input boundary mismatch. It does not establish profile/rotated/small/distant/occluded recall, hard-negative false-positive rates, barcode-format recall, OCR confidence/coverage, or combined full-pipeline resource headroom. Face no-match remains unverified, the visual-PII gate remains incomplete, external image vision remains disabled, and production Edge Functions remain unchanged. No live uploads, migrations, secrets, billing or provider calls occurred.


### Face robustness and barcode matrix harness — 2027-01-01

- Added CI-only isolated Edge Runtime routes for derived face robustness probes and a synthetic barcode-format matrix using independently generated PNG fixtures. The face runner tests 15°/45°/90° rotations, 50%/25% scaling into a 1024×1024 neutral canvas, and a central occlusion band for each of the two existing rights-cleared photographs. The derived cases are correlated transformations, not independent subjects.
- Added per-format synthetic barcode generation and actual local screening for UPC-A/E, EAN-8/13, Code 39/93/128, Codabar, ITF, Data Matrix, Aztec and PDF417. The intended assertions cover presence-only signals, payload suppression, zero outbound network and external vision disabled. CI/runtime results are pending; no accuracy claim is made yet.
- A genuine Library of Congress profile candidate is documented, but its image bytes are not acquired or evaluated. The candidate must not be described as a benchmark fixture until the binary, SHA-256, provenance and rights notice are verified.
- Keep face no-match unverified, overall image-derived PII incomplete, external image processing disabled and semantic copyright vision blocked. OCR confidence/coverage and combined full-pipeline resource headroom remain unresolved.
- No production function, database, secret, billing, provider, live upload or moderation state changed.


### Combined OCR/visual runtime and TFJS dependency audit — 2027-01-01

- Added a fresh-worker combined probe that runs local OCR followed by QR, general barcode and face preflight on each of the two rights-cleared photo fixtures. It reports redacted per-stage/total wall time and post-run memory where available; it blocks outbound fetch and verifies no raw OCR text, pixels, barcode payload or face geometry are retained.
- The parent adapter reports a redacted combined_blocked status if the worker does not return; this is intentionally not called a confirmed CPU timeout without additional evidence. Runtime limits remain 1.5 s soft / 2 s hard CPU / 256 MB.
- The pinned face-detection package declares MediaPipe, TFJS WebGL, TFJS converter and TFJS core peer dependencies. The MedHooks adapter explicitly imports TFJS core, CPU backend, face-detection and the MediaPipe peer shim; it does not explicitly import WebGL. Actual resolved module graph and worker footprint remain to be measured.
- Latest-head combined probe and barcode/face matrix have not yet returned CI results. Do not mark the new harnesses passed. No-match remains unverified, overall image-derived PII incomplete, external image processing disabled, semantic copyright vision blocked.


### First derived face robustness results

Isolated runtime workflow run 169 completed the face probes before failing at the first non-QR barcode fixture-generation attempt. Across the two existing source photographs, 9/12 derived variants were detected and 3/12 returned no_match_unverified: the portrait at 90° and the astronaut photo at both 50% and 25% scale. All three misses remain unverified, retained no face geometry, made no outbound requests and kept external image vision disabled. This is a stress-test observation over two correlated sources, not a recall estimate. The barcode generator has since been replaced with a separate bwip-js PNG fixture generator; its rerun is pending.


### TFJS dependency audit refinement

CI resolver logs confirm the current face-detection package graph downloads and initializes MediaPipe face_detection, TFJS WebGL and converter peers in addition to TFJS core/CPU. It also brings deprecated transitive rimraf 3.0.2, glob 7.2.3 and inflight 1.0.6. A narrower Apache-2.0 candidate, @tensorflow-models/blazeface 0.1.0, declares only TFJS converter/core peers, but defaults to a 128×128 model with a different decoder; it is not a drop-in replacement for the current 192×192 full-range sparse model. Keep as an A/B candidate only after the source-disjoint face corpus exists.


### Latest isolated runtime acceptance findings — January 1, 2027

Workflow run 196 (commit 35918857a60ec01b05c8e789b3d1ab616b546d95) ran all image-runtime stages independently; the final aggregate failed intentionally because three probes did not meet acceptance. OCR/visual source checks, worker type-check, shell syntax and the perceptual fingerprint proof passed.

- **Face:** the cold face-only probe hit the Supabase Edge Runtime CPU hard limit before returning. Earlier baseline proof with two rights-cleared positives and one neutral negative remains valid; the earlier derived-variant matrix remains 9/12 over correlated derivatives of those same two photos. Neither proves cold-start resource acceptance.
- **Barcode:** 10/12 clean synthetic formats detected. UPC-E and Code 93 returned no_match. All 12 still passed payload-suppression, zero outbound network and external vision disabled checks.
- **Combined preflight:** portrait OCR extraction and text-PII were incomplete; face detected; QR/barcode no-match. OCR 37 ms, visual 1503 ms, total 1540 ms wall time. Post-run heap 38.9 MB / external 37.7 MB; RSS unavailable. One attempted outbound fetch was blocked; no raw text/pixels/payload/face geometry retained; external vision remained disabled. The probe failed acceptance.
- **Overall:** leave visual-PII incomplete, no-match unverified, external image processing disabled, semantic copyright vision blocked. Keep 1.5 s soft / 2 s hard CPU / 256 MB limits unchanged. No production function, live upload, database, secret, billing or moderation state changed.


## Latest computed image-moderation checkpoint — 2027-01-01 (after MSG-055)

- **OCR initialization:** resolved. The earlier blocked target was `file:///xberg_wasm_bg.wasm`. The pinned Xberg runtime now loads the local sibling WASM asset through Deno filesystem APIs and passes bytes directly to the initializer (`image-ocr-runtime-v1.1.0`). Latest OCR-only fresh worker: 26 ms import / 351 ms extraction, zero outbound requests, synthetic PII blocked, raw text not retained, external vision false. This does not resolve OCR confidence/coverage in combined screening.
- **Barcode:** latest isolated matrix detects 11/12 clean synthetic formats. Code 93 now passes after the fixture generator forwards bwip-js `includecheck: true`. UPC-E remains no-match; pinned ZXing 0.23.0 source has a likely decoder contract defect (`UPCEReader.decodeMiddle` returns only row offset instead of the object expected by `UPCEANReader`). No production workaround applied.
- **Face:** latest derivative evaluation 9/12 across correlated transformations of two source photos. Misses: portrait 90°, astronaut 50% and 25% scale. Latest standalone face baseline passed, but two preceding cold workers hit CPU soft/hard limits. Independent profile and diagram-negative fixtures are still absent.
- **Combined pipeline:** latest combined OCR/visual worker was CPU-terminated; adapter returned fail-closed blocked status. One earlier run after the WASM fix completed samples at 1650 ms / 1181 ms wall time, but text-PII remained incomplete. Later fresh runs failed CPU limits. Resource acceptance is not reliable.
- **CI on `52a8259293b3eb69ddaeaadbbe8f455e554ef08f`:** Tests 53170647533 passed 231/231; health 53170647518 passed; image-runtime 53170647574 correctly failed aggregate on UPC-E and combined CPU limit. Perceptual proof passed. No production deployment or external image transfer.
- **Stop conditions:** image-derived PII remains incomplete; no-match is not clearance; external image processing stays disabled; semantic copyright vision stays blocked. Keep 1.5 s soft / 2 s hard CPU / 256 MB unchanged.


## Authoritative image moderation direction — January 1, 2027 (DEC-031)

This section supersedes earlier "immediate next steps" that made full local image-PII preflight a prerequisite for any image-enabled release. Older test results remain historical evidence.

### Current implementation facts
- The current `Solo` source has local OCR, redacted OCR-PII checks, QR/barcode, offline BlazeFace, image metadata, exact SHA-256 and experimental perceptual/page-layout signals. These are not a complete or validated privacy/copyright classifier.
- OCR WASM initialization is fixed and its isolated OCR-only synthetic test passed: 26 ms module import, 351 ms extraction, zero outbound requests, synthetic PII blocked and raw OCR text not retained. Clean OCR no-match remains incomplete because confidence/coverage is not validated.
- Barcode is 11/12 on a clean synthetic matrix; UPC-E remains unresolved in the pinned JavaScript ZXing path. The current proposed POC is `zxing-wasm/reader`, not an ad-hoc patch of ZXing internals.
- Face detection remains a local TFJS BlazeFace POC, 9/12 transformed variants from only two source photos, with intermittent cold CPU-limit failures. The variants are correlated and not independent recall evidence. No-match stays unverified.
- The combined OCR/face/barcode Edge worker has hit Supabase CPU limits. Supabase documents 2 seconds maximum actual CPU per worker and 256 MB memory. Do not weaken the limit. Prefer separately bounded detector jobs and a result aggregator.
- The latest recorded image-runtime aggregate is not accepted: OCR-only passed, but UPC-E and combined runtime remain unresolved. Tests/health success does not override image-runtime failure.

### Production/source mismatch — P0
A prior read-only production audit on January 1, 2027 observed active `submit-mnemonic` v18 and `mnemonic-patrol` v21 using OpenAI image-processing paths, while the newer `Solo` image flow withholds external processing behind local privacy checks. Independently re-confirm exact live deployed source before any claim or production action. No deployment, live patrol, database change or secret change was performed by this planning update. Treat parity and explicit owner approval as a release gate.

### New release strategy
The first controlled image-enabled release is local-first and human-reviewed:
- private Storage only while pending;
- image-bearing posts/attachments remain pending until an authenticated human moderator inspects the image and approves using the audited moderation path;
- no third-party image transfer, no semantic vision;
- local detectors supply redacted advisory evidence only;
- no detector no-match clears the image or auto-publishes it;
- text-only moderation continues independently.

A candidate patrol issue also needs review: unchanged images held by an incomplete privacy gate may be reprocessed repeatedly because non-complete image status is treated as eligible for another screen. Confirm `shouldRescreenPost` and `selectPatrolBatch` on current source, then add a stable held state and explicit retry conditions if the behavior remains.

### Current task order
1. `IMAGE-PRODUCTION-PRIVACY-PARITY-001` — read-only comparison and controlled reconciliation plan.
2. `IMAGE-LOCAL-REVIEW-MVP-001` — private pending image + authenticated human review, no external processor.
3. `IMAGE-PRIVACY-RETRY-STATE-001` — stop same-image no-progress patrol loops.
4. `IMAGE-PIPELINE-SPLIT-001` — prove separate bounded detector jobs.
5. `IMAGE-BARCODE-WASM-POC-001` and `IMAGE-OCR-ENGINE-COMPARE-001` — evaluate mature permissive engines; do not integrate before proof.
6. `IMAGE-EVAL-CORPUS-001` — rights-cleared, source-disjoint evaluation and freeze criteria.
7. Semantic vision remains P3 / optional, not a prerequisite.

See `DEC-031`, `docs/ROADMAP.md`, `docs/TASKS.md`, `docs/image-vision-evaluation-plan.md`, `docs/IMAGE-TOOLING-LICENSE-REVIEW.md` and latest `MSG-20270101-057`.

## Execution checkpoint — January 1, 2027 (DEC-031 implementation)

The read-only production audit is complete; production has **not** been reconciled or changed.

### Confirmed live production state
- `submit-mnemonic` v18`, SHA-256 `f2b0ccc7dfe5ae234e053a9e22679c6fa1d99e6eea11ad675b623a15fdd29022`, last updated 2027-01-01 10:25:37 UTC, `verify_jwt=true`. The deployed source contains an OpenAI Moderations request that includes an uploaded image as a data URL and has `autoPublishEnabled = true`.
- `mnemonic-patrol` v21`, SHA-256 `5d1f471240acbf5e3fb629ae8e0a7a18c996e08b3a0fd4650eaf8fa7306e14d0`, last updated 2027-01-01 10:36:02 UTC, `verify_jwt=true`. The deployed source contains an OpenAI Responses image-vision path.
- The production `medhooks-images` bucket is private. The live Storage read policy permits the owner, a moderator or a reader of a published mnemonic image. Read-only database snapshot: 27 published posts (one image), 6 removed posts (one image), 2 stored image objects; the image screening state for the two image-bearing rows is one `incomplete` and one missing.
- These are deployed code-path findings, not proof that each stored image was transmitted on a particular invocation. No production function, database, Storage, secret, billing, provider, live upload, patrol or image transfer was triggered during this session.

### Solo source implementation
- `58a997cdf392acdf55bbb89b563735e3dcca84ec` makes image-bearing submissions categorically ineligible for automatic publication. Text-only submissions retain the existing safe auto-publication route.
- The same commit hard-disables external image vision in `mnemonic-patrol` for the DEC-031 MVP.
- An unchanged image held by the local privacy gate is now stored as `held_for_manual_image_review` with SHA-256 and `IMAGE_PRIVACY_GATE_VERSION`. Patrol does not repeat the expensive path on every cycle. Changed bytes/content or policy/runtime version changes reopen it. Explicit moderator/admin retry is audited before work starts.
- Regression assertions were corrected in `19cd49bfcfa6df3c888f3f786459f7cec82f56a3`. Tests run [53176544340](https://github.com/liorab001/MedHooks/actions/runs/53176544340) passed **233/233**; health run [53176544365](https://github.com/liorab001/MedHooks/actions/runs/53176544365) passed.
- CI success validates source-level regressions; it does not establish hosted detector accuracy, moderator browser acceptance, staging access control or production parity.

### Next release gates
1. Keep production unchanged. Prepare a reviewed source diff and a disposable/staging verification plan; get explicit owner approval before any production deployment, patrol, migration, secret/provider/billing change or live image processing.
2. In staging, verify pending image privacy with separate normal-member and moderator accounts: non-moderator denial, moderator signed preview, audited human approval/hold/reject, and no publication before moderator action.
3. Continue with `IMAGE-PIPELINE-SPLIT-001`: separately bounded OCR, face, QR/barcode and perceptual jobs with idempotent SHA/version/config result keys. Keep 2-second CPU / 256-MB limits unchanged.
4. Evaluate `zxing-wasm/reader` and Tesseract.js v7 only as isolated, locally bundled comparisons; exact versions, WASM/model/language-data licences, dependency notices, zero-network behavior and Edge resource use must pass before integration.

The image-derived PII gate remains incomplete; face evidence is still 9/12 correlated derivatives from two source photos, the synthetic barcode matrix is 11/12 with UPC-E unresolved, OCR clean no-match remains incomplete, and the combined image worker has exceeded CPU limits. Semantic vision stays deferred (P3).


## Human moderation workflow — implementation priority update (January 1, 2027)

### Patch 2 implementation checkpoint — reasoned atomic report resolution
- Implemented on Solo in migration `20270101020000_atomic_reasoned_report_resolution.sql`. New `public.resolve_report_with_audit(uuid,text,text)` is SECURITY INVOKER, locks the exact pending report, checks active moderator/admin access, requires a trimmed 8–1000 character rationale, inserts an actor/report/post-linked before/after audit row, and changes only the report status.
- The RPC update invokes the existing AFTER UPDATE notification/contact-erasure trigger. These effects and audit/status writes share one PostgreSQL transaction; any failure rolls all of them back.
- Browser report-resolution handler now prompts for the moderator rationale; cancellation/invalid length causes no server call. Cloud adapter calls only the RPC.
- Synthetic PostgreSQL integration verifies invalid-reason rejection, moderator audit attribution and rationale, notification enqueue, contact/free-text erasure, post visibility independence, and non-moderator rejection. An injected audit CHECK failure proves report status/contact/outbox remain unchanged. The entire test stays inside an outer rollback transaction.
- Added separate synthetic-only disposable migration-validation workflow; unlike restore-drill it does not download, decrypt, or restore any production backup and has no production credentials.
- No production migration, deployment, report, post, Storage, secret or billing change has occurred. CI and disposable PostgreSQL results are pending.

### Patch 2 implementation checkpoint — reasoned atomic report resolution
- Implemented on Solo in migration `20270101020000_atomic_reasoned_report_resolution.sql`. New `public.resolve_report_with_audit(uuid,text,text)` is SECURITY INVOKER, locks the exact pending report, checks active moderator/admin access, requires a trimmed 8–1000 character rationale, inserts an actor/report/post-linked before/after audit row, and changes only the report status.
- The RPC update invokes the existing AFTER UPDATE notification/contact-erasure trigger. These effects and audit/status writes share one PostgreSQL transaction; any failure rolls all of them back.
- Browser report-resolution handler now prompts for the moderator rationale; cancellation/invalid length causes no server call. Cloud adapter calls only the RPC.
- Synthetic PostgreSQL integration now verifies invalid-reason rejection, moderator audit attribution and rationale, notification enqueue, contact/free-text erasure, post visibility independence, and non-moderator rejection. An injected audit CHECK failure proves report status/contact/outbox remain unchanged. The entire test stays inside the restore-drill's outer rollback transaction.
- Added a separate synthetic-only disposable migration-validation workflow; unlike restore-drill it does not download, decrypt, or restore any production backup and has no production credentials.
- No production migration, deployment, report, post, Storage, secret or billing change has occurred. Wait for the new disposable workflow and CI results before claiming acceptance.


The next implementation patches are now centered on making existing computed signals usable and closing the human decision-record path, not improving detector accuracy.

- **Implemented on Solo:** Manage posts now has dedicated filters for automated policy review signals and failed/incomplete checks. Search also matches policy module, signal category, priority, explanation, evidence, proposition, uncertainty and incomplete module names. Sorting promotes moderator flags, computed review signals and higher signal priority before ordinary recency. The incomplete filter deliberately excludes modules that are merely `not_configured`.
- **CI verified; authenticated browser acceptance pending:** Tests [#53180760081](https://github.com/liorab001/MedHooks/actions/runs/53180760081) passed 242/242; health [#53180759997](https://github.com/liorab001/MedHooks/actions/runs/53180759997) passed. Implementation commit `5ef422e5c7566b85433f94e4292298f21d1ea930`; regression coverage commit `7cc212721bd64a9f8f582853268439e43c625040`. Automated Actions and authenticated moderator browser verification remain separate gates.
- **Next patch:** make report resolution require a human rationale and atomically persist report disposition plus its audit event, without weakening the existing notification outbox or reporter-contact erasure.
- **Following patch:** add durable human disposition for computed signals, keyed to the exact content fingerprint and policy/module versions. A human false-positive decision must not be overwritten by patrol of unchanged content; a material content or policy change must be eligible for review again.
- **Still a separate acceptance gate:** verify the complete path in an authenticated moderator browser using disposable posts/reports only. Do not change the owner's live pending report.
- Image detectors, new OCR/barcode/face engines, and semantic vision are not prerequisites for these human-workflow patches. Keep semantic vision deferred and do not restart the combined detector loop. Production functions, database, Storage, secrets, provider calls and billing remain untouched unless separately approved.


## Human moderation workflow — Patch 3 implementation checkpoint (January 1, 2027)

- **Task:** `MODERATION-SIGNAL-DISPOSITION-001`, implemented on `Solo`.
- **Persistence:** migration `20270101030000_moderation_signal_dispositions.sql` adds a separate current human-decision record keyed by `mnemonic_id`, strict SHA-256 content fingerprint, engine version, module ID, policy version and signal category. It records the selected outcome, 8–1000 character rationale, actor and timestamps. Reads are moderator-only under RLS; writes go through a moderator-checked RPC and are not granted as direct table writes.
- **Stale-write safety:** the RPC locks the post, verifies its current fingerprint/engine and confirms that the exact module/policy/category signal is still present in the current screening envelope. A stale browser cannot close a signal after its content or screening version changes.
- **Manage posts:** moderator cards now show each computed signal's module/category, priority, available explanation/evidence/uncertainty and current human outcome/rationale. The moderator can record or update one of four outcomes: `confirmed_concern`, `false_positive`, `corrected`, or `needs_follow_up`. False-positive/corrected closes only the exact fingerprint+engine+module+policy+category from the computed review queue; confirmed concern and follow-up remain visible. New content or screening versions have no matching old disposition and return to review.
- **Separation:** the machine-generated `policy_screening` envelope remains intact. Signal decisions are not community reports, `moderation_actions`, post visibility actions or contributor sanctions. The migration does not update or delete `mnemonics`; publish/hide/remove/restore still requires the separate reasoned moderation RPC. Existing automatic patrol audit semantics were not refactored.
- **Adapter:** moderator queue/library/single-post reads attach current disposition rows; the adapter records outcomes only through `record_moderation_signal_disposition`.
- **Verification:** source regression suite [#1770](https://github.com/liorab001/MedHooks/actions/runs/53195644971) passed **244/244**; health checks [#1368](https://github.com/liorab001/MedHooks/actions/runs/53195644956) passed; disposable migration and rollback-only PostgreSQL integration [#40](https://github.com/liorab001/MedHooks/actions/runs/53195644997) passed. The log confirms the temporary disposable demo-author fixture ran immediately before the legacy demo seed, then all checked-in migrations applied, including `20270101030000_moderation_signal_dispositions.sql`. The PostgreSQL integration script exited successfully. Earlier runner retries #35–#38 failed on the legacy demo fixture and are superseded by #40; do not repeat that investigation.

- **Regression coverage:** static tests cover table scope/RLS/RPC shape, UI, adapter, stale fingerprint handling and the no-visibility invariant. The rollback-only PostgreSQL test covers exact scope, same-signal upsert, stale fingerprint rejection, non-moderator read/write denial and visibility independence. Report integration now explicitly tests that an ordinary authenticated member cannot resolve a report.
- **Still pending:** authenticated browser/staging acceptance with separate ordinary-member and moderator accounts; verify the live UI and image signed-preview approval/hold/reject path using disposable records. Do not alter the owner's actual pending report.
- **Not performed:** no production migration was applied; no deployment, Edge Function invocation, patrol, report/post mutation, Storage operation, secret/provider/billing change, external image transfer or paid API call occurred.
- **Next:** finish disposable PostgreSQL migration replay and correct only test-environment defects; then run the authenticated browser acceptance. Detector-accuracy work, new OCR/barcode/face engines and semantic image vision remain separate backlog and are not blockers to the human moderation workflow.


### Historical disposable-runner experiments — superseded by passing run #40
- Attempts #35–#38 tried version cutoffs, temporary file deferral and a preamble added to the legacy sample seed. They failed on the fixed demo-author profile prerequisite.
- Do not resume these approaches. The passing run #40 uses a temporary timestamped fixture migration in the disposable checkout immediately before the legacy demo seed, then removes it in EXIT cleanup. The verified outcome is recorded above.


### Verified disposable migration and PostgreSQL integration — January 1, 2027
- Disposable replay [#40](https://github.com/liorab001/MedHooks/actions/runs/53195644997) **passed**. A temporary migration named `20261231091259_disposable_demo_author_fixture.sql` was created in the isolated Actions checkout immediately before the legacy demo seed, with idempotent Auth/profile/role fixture rows. The seed then ran, all remaining checked-in migrations applied, and the temporary fixture was removed by the runner's EXIT trap.
- The new signal-disposition migration was applied in that replay. The rollback-only PostgreSQL integration script completed successfully, exercising atomic report resolution, explicit non-moderator report denial, exact-scope signal persistence/upsert, stale fingerprint rejection, policy-version re-opening, moderator-only signal access, and no post-visibility changes.
- Source tests [#1770](https://github.com/liorab001/MedHooks/actions/runs/53195644971) passed **244/244**; health checks [#1368](https://github.com/liorab001/MedHooks/actions/runs/53195644956) passed.
- This remains disposable-only. No production migration/deployment, live data change or Storage action occurred.
- **Only human-workflow acceptance still open:** authenticated browser/staging checks with separate moderator and ordinary-member accounts; include Manage posts signal outcomes, direct post/report separation, audit/privacy lifecycle and the local-first image signed-preview/approval/hold/reject path. Do not alter the owner's actual pending report.


## Current handoff checkpoint — January 1, 2027

- **Completed:** atomic reasoned report-resolution patch; durable computed-signal disposition patch; all checked-in migrations replayed in a disposable local Supabase stack; rollback-only PostgreSQL integration passed; source regression tests 244/244 and health checks passed.
- **Current verified runs:** tests #1770, health #1368, disposable migration/PostgreSQL #40. Earlier retries #35–#38 are historic failed runner experiments, not open work.
- **Remaining:** authenticated browser/staging acceptance with distinct ordinary-member and moderator accounts, using disposable posts/reports only. Verify each signal outcome/reason, exact-scope closure, changed content/policy reopening, stale-write rejection, report resolution and privacy/outbox, direct moderation audit, ordinary-member denial, and image signed-preview/approval/hold/reject with no pre-approval publication.
- **Avoid:** do not restart detector-accuracy/OCR/barcode/face/semantic-vision iteration as a blocker; do not modify the owner's live pending report; do not run production migrations, deploy functions, trigger patrol or change secrets/providers/billing without separate authorization.


## First invite-only launch — image upload and local computed screening are required (January 1, 2027)

The project owner confirmed that image upload must be available to contributors eligible for the first small invite-only launch. Image upload is **not** to be globally disabled or hidden as a workaround for unfinished detectors. This is now a P0 prelaunch requirement under `IMAGE-SCREENING-INVITE-LAUNCH-001`, linked from `MODERATION-LIVE-ACCEPTANCE-001` and `IMAGE-LOCAL-REVIEW-MVP-001`.

### Required launch behavior
- Invite-eligible contributors can upload supported images in the initial controlled release.
- Uploads stay in the private Storage bucket. An image-bearing post remains pending and unavailable publicly until a human moderator inspects the original image with the moderator-only signed preview and approves it through the audited moderation action. A detector no-match cannot publish it.
- Before launch, bounded local image readings must be integrated into the same shared `policy_screening` contract used by computed moderation on both submission and patrol, not stranded only in legacy sibling JSON fields.
- Minimum useful scanning: file signature/MIME/dimension/header validation; bounded PNG/JPEG rights-metadata markers; local OCR with redacted-only text-PII and copyright evidence; conservative page-like/layout heuristics; exact SHA-256 reuse; and advisory perceptual image similarity where the bounded runtime completes. QR/barcode and non-text PII/face positives may be included where existing local processing works safely. Failed, unsupported, ambiguous, unavailable and incomplete states must remain visible and must never be treated as clear.
- Manage posts must display each available image module's status/version, redacted category/evidence/uncertainty and failure reason. Preserve module-level provenance; submission and patrol must share the same recognized IDs and result contract.
- Raw OCR text, QR/barcode payloads, face coordinates/keypoints, and raw image bytes must not enter moderation logs or public/API output. No user image is sent to OpenAI, Cloudflare or another external vision provider in this MVP.
- Text-only submission and moderation remain unchanged.

### Source-level integration risk discovered during scope review
The current `moderation-engine.mjs` registry lists `safety`, `image_safety`, `copyright`, `medical_accuracy`, `spam_abuse`, `privacy_pii`, `image_geometry` and `image_content`. However, both `submit-mnemonic` and `mnemonic-patrol` pass additional IDs including `image_ocr`, `image_text_pii`, `image_nontext_pii`, `image_layout` and `image_perceptual_duplicate` to `buildModerationEnvelope`; that builder rejects any unregistered ID. This is a concrete source-contract mismatch and may break image-bearing paths before scan results are persisted. It must be reproduced with a focused image-bearing submission and patrol fixture, then corrected with registry/contract regression tests before invite launch. Do not paper over this by removing image upload or discarding these readings.

### Explicitly not required for this first launch
- Semantic vision or any external image model.
- Perfect detector recall, population-level face recognition claims, the 12/12 face variant target, or UPC-E barcode support.
- A completed detector research programme or semantic commercial-illustration classifier. Keep known limitations explicit and route unresolved cases to the human reviewer.

**Current status:** task scope is accepted and documented; image-bearing shared-envelope integration and end-to-end invite-only upload acceptance are not yet verified. No production deployment/migration, live user upload, external image transfer, secret/provider/billing change, or live post/report mutation was made in this session.


## Current authoritative handoff — January 1, 2027 (based on `3d2de306dbf69ba2222e345a40525e24b8d9f5be` plus this follow-up test patch)

### Implemented
- Image module ID registry/contract mismatch is resolved on Solo; five image modules are accepted by the shared envelope and positive local text-PII remains a redacted human-review signal.
- Actual `submit-mnemonic` and `mnemonic-patrol` HTTP handler integration runs in disposable local Supabase using synthetic contributor, second-member and moderator accounts, generated fixtures, a loopback-only fake text moderation endpoint, and Deno networking limited to loopback.
- Handler coverage: positive/benign/incomplete image submissions, unsupported signature rejection, text-only auto-publication regression, persisted shared envelope/module status, redaction of raw OCR/pixel/face/QR/barcode data, no image material passed to the Moderations stub, real audited image approval, targeted patrol invocation, no visibility drift, and explicit privacy-gated incomplete image-vision state.
- Storage HTTP coverage previously passed: owner access, second-member/anonymous denial while pending, foreign-folder upload/path and traversal rejection, moderator 300-second signed preview fetch, no public image before approval, and public read after audited approval.
- Playwright browser integration is now wired to the same disposable stack. It injects a synthetic moderator session into localStorage, opens Manage posts, checks redacted computed evidence and signed private image preview, records all four human signal outcomes with database read-back, checks stale-signal rejection, performs the direct audited Hide action from the Manage posts library, and resolves a synthetic report while checking reporter contact erasure, audit rows and separation of report/signal/post states.
- This follow-up patch makes two narrow corrections: (a) the browser test now invokes Keep hidden from the Manage posts panel, not the Reports panel; (b) actual patrol integration proves targeted retry against a still-pending image is rejected without changing visibility or adding retry audit, and reads back the successful published-image targeted retry audit and explicit privacy-gated retry state.

### Evidence and gate status
- Prior source suite on parent snapshot: Tests [#53210280368](https://github.com/liorab001/MedHooks/actions/runs/53210280368) passed; health [#53210280480](https://github.com/liorab001/MedHooks/actions/runs/53210280480) passed.
- Prior actual handler/Storage disposable run: [#53209154796](https://github.com/liorab001/MedHooks/actions/runs/53209154796) passed. It did not include the new pending-retry/read-back additions or Playwright integration.
- Browser run [#53210280492](https://github.com/liorab001/MedHooks/actions/runs/53210280492) was still in progress and has not been accepted as evidence. The first browser script draft had a wrong panel selector; this patch fixes it. A new push should trigger a fresh run; record its exact result before closing a gate.
- **Gate 1:** close only after new disposable run proves pending-image targeted-patrol rejection, unchanged pending state/no retry audit, allowed published-image retry with exactly one actor-attributed retry audit row, and persistent explicit incomplete/manual-review state.
- **Gate 2:** prior handler/Storage run passed; rerun after this patch to ensure no regression.
- **Gate 3:** close only after the updated Playwright run passes. Important limitation: it is a moderator browser session; synthetic contribution/upload is currently created through the handler/Storage API harness, not the contributor-facing form. Add member-browser upload only if this gate's acceptance criteria require browser-level proof of the invitee file picker; do not pretend the current moderator-only session covers it.
- **Gate 4:** not started and not authorized. The prior read-only production audit found image transfer code paths in deployed submit v18 and patrol v21. Keep public privacy wording conservative. No deploy/migration/live patrol/live-data/Storage/provider/secrets/billing or external image transfer without separate explicit owner approval.

### Next agent — do exactly this
1. Inspect the new commit CI. If the migration-validation run fails, use the failing log, fix only the concrete issue, and rerun. Do not restart handler or detector investigations already proven.
2. If the Playwright run passes, review whether a contributor-facing browser upload step is necessary to fully satisfy Gate 3. If yes, add a second browser context/page seeded with the synthetic member session; fill `#inputTitle`, contenteditable hook/explanation editors, tags, `#mediaInput`, `#legalCheckbox`, and submit via `#submitMnemonicBtn`, then confirm the post is pending and image stays private. Do not add password login to shipped UI.
3. Proceed to a production parity diff only after Gates 1–3 pass. Present the diff and risks to the owner; do not deploy without a separate explicit approval.

**Scope remains frozen:** invite-eligible members retain text and image uploads; image-bearing posts remain private/pending until audited human approval; local computed results are advisory; external image vision stays disabled; configured text moderation is allowed in production and stubbed in local tests. No face/UPC-E/semantic vision/detector accuracy loop.


## Follow-up verification note — January 1, 2027

- Latest Solo head reviewed before this documentation/test correction: `160d8cdc82e4617eb30462e82c9bac6ae1ce99d4`. A concurrent follow-up commit normalized the GoTrue synthetic session with an explicit `expires_at` and added browser auth diagnostics (config URL, stored user ID, restored identity ID and moderator role).
- Tests [#53210941003](https://github.com/liorab001/MedHooks/actions/runs/53210941003) passed **259/259**; health [#53210941016](https://github.com/liorab001/MedHooks/actions/runs/53210941016) passed. Disposable migration, actual handler, Storage and Playwright workflow [#53210940972](https://github.com/liorab001/MedHooks/actions/runs/53210940972) is still in progress at the time of this update.
- Additional source inspection found that the Manage posts library's button is named `Hide`; `Keep hidden` is part of the Reports tab. The browser test now targets the actual `Hide` button before switching tabs to dismiss the separate report. `tests/moderator-browser-preview.test.mjs` now guards against this UI-selector regression.
- The next workflow run must prove this exact browser path; do not infer success from the unit suite or from a still-running disposable workflow.

## Current handoff — same-origin browser proxy awaiting CI

Current branch at this docs checkpoint: Solo / 0d8fd12f8415d18dc24381286d4b6efe6e15ce97.

The preceding completed disposable run #53211220958 proved Gate 1 and Gate 2, then stopped at Playwright Auth before UI navigation. The synthetic moderator session existed in localStorage, the session user matched, but Supabase Auth getUser failed with Failed to fetch because browser code on port 8000 called the local Supabase API cross-origin on port 54321.

Commit 0d8fd12 adds a same-origin loopback server at scripts/moderation-browser-server.mjs. Public browser Supabase URL is now http://127.0.0.1:8000; requests on fixed Supabase API prefixes forward to http://127.0.0.1:54321; the server serves only files beneath the repo root and binds to 127.0.0.1. No fake auth user, RLS bypass or external provider is introduced. Signed preview now expects same-origin port 8000.

Current CI: tests #53211654741 passed 260/260; health #53211654746 passed; disposable run #53211654743 is in progress. Wait for its actual terminal result before closing Gate 3.

Gate 1 and Gate 2 pass on the prior completed disposable workflow. Gate 3 remains open until the Playwright moderator workflow executes all assertions. The test only authenticates as synthetic moderator; member image upload and submit are exercised by actual API/Storage handlers, not yet the visible member-browser file picker. Gate 4 production parity is not authorized without a separate explicit owner approval.

## Latest browser navigation update — January 1, 2027

Current branch baseline: Solo / 5d7b0fdb559c2d8915f035b9ca087fbbe4a80214.

Run #53211654743 confirmed that the same-origin proxy restored the real synthetic moderator identity and moderator role. It failed next because the moderator navigation item in the off-canvas sidebar was not in the viewport while that sidebar was closed.

The newest commit 5d7b0f changes the browser test to use the visible header moderator tab at the 1440px viewport: #headerInlineNav .mod-nav-btn. The header nav is only hidden below 768px; this acceptance page is desktop-sized. It still uses the real UI navigation path.

Tests #53212102295 passed 260/260; health #53212102275 passed. Disposable run #53212102329 is in progress. Do not mark Gate 3 closed until the complete browser journey is green. Gate 1 and Gate 2 are verified. Member-browser file-picker remains an optional extra after the moderator path passes. Gate 4 production parity v18/v21 remains unauthorized without separate owner approval.
## Current authoritative handoff — 2027-01-01, branch 40f56fc

Current `Solo` head at this doc update: `40f56fc659cf9150e66b6f50f103a16199201445`.

### Completed and evidenced
- Actual `submit-mnemonic` and `mnemonic-patrol` HTTP handler integration with clean disposable Supabase: positive/benign/incomplete/unsupported image cases, text-only publication regression, redacted image evidence, no image payload to text Moderations stub, audited approval, patrol persistence, privacy-gated incomplete image vision.
- Targeted patrol retry guard: pending image retry is rejected with HTTP 404 and no visibility/audit change. Approved published-image targeted retry writes exactly one moderator-attributed audit row and preserves explicit incomplete/manual-review state.
- Storage HTTP: owner/member/anonymous authorization, path traversal/foreign path rejection, signed moderator preview TTL/fetch, private-before-approval and public-after-audited-approval.
- Browser Auth same-origin proxy is working, synthetic moderator identity and role restore; visible header moderator tab selected at desktop test viewport; Manage posts computed evidence and signed private image preview render successfully.

### Current failure
- Run #53212102329 reached the signal outcome UI but timed out waiting for `Human outcome: Needs follow-up` after clicking Record outcome. That was not proof the RPC failed or the UI refresh failed; prior test did not preserve enough diagnostics.
- Commit 0bc4f added prompt/toast/db/network diagnostic scaffolding. Latest code commit 40f56fc reworks disposition polling: read all rows for the synthetic post, filter exact fingerprint/engine/module/policy/category scope, compare changed toast with pre-action toast, collect prompt count/messages, card text, console errors and failed requests if it times out. This also ensures a single-scope query mismatch is not mistaken for a missing database write.
- Latest source/health: Tests #53212876728 succeeded; health #53212876690 succeeded. Verify exact test count through job logs. Disposable run #53212876753 remains in progress at the time of this note.

### Gate truth
- Gate 1: passed by actual Edge Function HTTP handler tests, including pending hold and targeted retry audit.
- Gate 2: passed by actual authenticated Storage HTTP tests and 300-second signed moderator preview.
- Gate 3: open. Auth and navigation work; Manage posts and image preview work; signal disposition write/render is under diagnosis. Do not mark the human moderation workflow or launch ready.
- Gate 4: not started/not authorized. Production submit v18 and patrol v21 require privacy/code parity review. Any production operations require separate explicit owner approval.

### Next agent instructions
1. Inspect disposable run #53212876753. It uses exact-scope post-wide disposition filtering and logs toast/prompt/DB/UI/console/network diagnostics on timeout.
2. If the `needs_follow_up` outcome is persisted but card does not refresh, fix the actual moderator library reload/render path; if the RPC rejects, use the HTTP response/toast or changed error and correct the specific scope/auth/data mismatch. If no prompt fires, fix the click/event path. Do not use a direct service-role write to simulate UI success.
3. Once first outcome succeeds, complete all four outcomes, check exactly one scoped row per outcome, stale-signal conflict, then audited Hide and independent report dismissal/contact erasure. Keep signal dispositions separate from post visibility and report resolution.
4. Decide whether to add member-browser file picker after moderator workflow; actual member image upload and submission already proven via Edge handler/Storage HTTP.
5. Only after Gates 1–3 pass prepare the read-only production parity diff; no deploy/migration/live data/provider/secrets/billing change without explicit approval.

Scope remains frozen: local computed results advisory, human review required; no external image vision; all image-bearing posts private/pending until human approval; no detector-tuning loop.
## Current browser input patch — fb8cdff845b68d5f0f513ab48ee2e3d100e8acbf
- Prior run #53212876753 confirmed only one native prompt event after clicking the real Record outcome button; no row was persisted, no toast was visible, and there were no console/network errors. This was not evidence that the RPC or RLS failed; the code did not visibly reach the rationale prompt.
- Commit fb8cdff uses a deterministic two-value `window.prompt` queue only in the isolated Playwright page. It still uses the real browser click, real app handler validation, real authenticated RPC, database readback and UI refresh. It asserts the choice prompt and rationale prompt were both requested.
- Disposable workflow #53213472931 is in progress; inspect its terminal logs. Gate 1/2 remain passed; Gate 3 stays open until the complete browser workflow passes all four outcomes, stale version rejection, Hide and separate report resolution.

## Current browser result — first human outcome successfully persisted
- On code head fb8cdff, disposable run #53213472931 passed actual handler/Storage validation and reached the real moderator UI. After using test-only prompt values, the first `needs_follow_up` disposition was saved by the real UI RPC.
- The second iteration failed because the browser polling predicate treated any exact-scope row as current. It saw the prior `needs_follow_up` row while the test expected `confirmed_concern`. There was no evidence of an application/RPC error; the check itself was too permissive.
- This patch requires both the current disposition and the current rationale before the poll returns. It also makes stale-signal and report-resolution prompt inputs deterministic on the same isolated page; the actual handlers, RPCs, audit rows, database checks and UI refresh remain real.
- Tests #53213472943 passed 261/261; health #53213472928 passed. Fresh disposable CI must verify this patch. Gate 1/2 remain passed; Gate 3 is still open pending the complete browser run.

## Current authoritative handoff — 2027-01-02 (Solo / 410170f4b6aac9c1cc1fb45ddc5303a2cebb59c8)

### Implementation
- Manage posts now displays `Approve & publish` for posts whose mapped UI status is `pending` (the database/source value `pending_review` is normalized by the cloud adapter). The action reuses the existing reason modal and atomic audited `moderate_mnemonic_with_audit` path.
- Playwright acceptance seeds a separate synthetic image submission for the approval path. It checks private Storage denial before approval, the real Manage posts action, moderator attribution and before/after audit state, and published-reader access afterward.
- The approval fixture now uses a dedicated synthetic `approval-member`. Reusing the main test member exceeded the real five-submission-attempts-per-minute limit and correctly returned 429; the throttle must remain unchanged.

### Evidence
- Current code head: `410170f4b6aac9c1cc1fb45ddc5303a2cebb59c8`.
- Tests #53214808453 passed **266/266**; health #53214808494 passed.
- Pages #53214807274 and disposable migration/handler/Storage/Playwright #53214808433 were still running when this handoff was written.
- The preceding disposable run #53214404072 failed before the browser step on the extra approval fixture's 429. It did not establish an application or moderator-RPC failure. The new fixture uses its own synthetic member and is being verified in #53214808433.

### Gate state and next actions
- Gate 1/2 previously passed in disposable #53213472931: actual submit/patrol HTTP handlers, image pending gate, Storage ACL, private moderator preview, audited approval, published-reader access, targeted patrol and retry guard.
- Gate 3 remains open. The current rerun exercises all four signal dispositions, stale rejection, Hide, pending-image approval and separate report resolution. It does not yet test the contributor file picker in a member browser session or the actual Remove click in the browser.
- After #53214808433 passes, add those two bounded browser checks; do not reopen image detector scope.
- Gate 4 is not started/authorized. Production submit v18 and patrol v21 were previously found to retain image-transfer code paths. The Solo implementation is not production parity. Any deployment, production migration, live patrol/data/Storage change, secret/provider/billing action or external image transfer requires separate explicit owner approval.
- Scope remains frozen: image modules are advisory, all image-bearing posts remain private/pending until human approval, no-match/incomplete is never clearance, and external image vision stays disabled.

## Current authoritative handoff — 2027-01-02 (Solo / d02e37c51d11b2701e006fa9ff2c109f3184bd64)

### Implementation
- Manage posts now exposes Approve & publish for posts whose mapped UI status is pending (database value pending_review). It uses the existing reason modal and atomic audited moderate_mnemonic_with_audit path.
- Playwright uses a dedicated synthetic approval-member image. The browser reached private-access denial before approval, real Manage posts approval, moderator-attributed before/after audit and public-reader access after approval.
- The signal post reached all four reasoned dispositions, stale-signal rejection and audited Hide. A separate synthetic report was dismissed and its contact data erased; report resolution was shown not to alter the signal decision or the other post's visibility.

### Latest browser failure diagnosis
- Disposable #53215195438 passed actual handler/Storage integration and the substantive browser flow, including report resolution and contact erasure. It failed only at the final console-errors assertion.
- The test deliberately mutates the positive post's screening fingerprint to verify stale-write rejection. The moderator RPC correctly rejects the stale decision with SQLSTATE 40001 / HTTP 500 after the expected Screening changed toast appears. This is a deliberate negative-path conflict, not a failed save or state corruption.
- Commit d02e37c distinguishes this conflict from unexpected errors: the page handler warns for SQLSTATE 40001; the browser test removes and validates exactly the single expected HTTP 500 console message after checking the stale toast, and still fails on any other console error or failed request.
- Tests #53215520634 passed 268/268; health #53215520569 and Pages #53215519430 passed. Fresh disposable #53215520586 was still in progress at handoff time.

### Gate state and next actions
- Gate 1/2 remain evidenced by actual submit/patrol HTTP handlers, image pending gate, Storage ACL, private moderator preview, audited approval, published-reader access, targeted patrol and retry guard in prior run #53213472931.
- Gate 3 is not closed. Await #53215520586. Then finish the separate ordinary-member browser file-picker submission and actual audited Remove browser click; current browser uses moderator session, with member/approval fixture submissions seeded through HTTP/Storage harness.
- Gate 4 is not started/authorized. Production submit v18 and patrol v21 were previously found to retain image-transfer code paths. The Solo implementation is not production parity. Any deployment, production migration, live patrol/data/Storage change, secret/provider/billing action or external image transfer requires separate explicit owner approval.
- Scope remains frozen: image modules are advisory, all image-bearing posts remain private/pending until human approval, no-match/incomplete is never clearance, and external image vision stays disabled.

## Deferred owner-requested polish backlog — 2027-01-02

The owner requested four future missions, explicitly asking for documentation only and no code changes:

- **UX-LOGIN-LOADING-001:** polished intermediate state during the several-second post-login wait, with immediate feedback and recoverable error/timeout handling.
- **UX-SUBMISSION-LOADING-001:** intermediate upload/processing state after mnemonic submission, duplicate-submit protection, and clear success/failure/retry behavior.
- **EMAIL-BRAND-AVATAR-001:** add recognizable MedHooks identity to automated emails. Investigate sender avatar support versus an embedded logo/avatar; mail-client avatar display may not be controlled by the email HTML alone. Preserve the existing provider unless a later owner-approved decision says otherwise.
- **DEMO-REFERENCE-LINKS-001:** future demo mnemonics should omit reference links by default. Review existing demo content separately; no bulk edits are authorized by this request.

These are deferred P2 polish/content tasks, not moderation launch blockers. The owner specifically requested no implementation now. Do not mix them into active computed moderation patches or change production/email provider configuration. See the owner-requested backlog section in `docs/TASKS.md`.

## Current authoritative handoff — 2027-01-02 (Solo / 4353144056d5b5b4cd7ad27d7b49cf7f7302bbee)

### Completed moderator workflow evidence
- Disposable #53215520586 passed four reasoned computed-signal outcomes, stale-signal rejection, signed private preview, Hide, audited approval/private-to-public access, report resolution/contact erasure and separation of report/post/signal state.
- Disposable #53215892945 passed actual Manage posts Hide→Remove, including mnemonic_remove, actor, rationale, null report link and hidden→removed audit state.
- Image approval is exposed directly on pending cards through the reasoned atomic moderator action.

### Member browser journey — latest work
- The member upload is now a separate Playwright context with an ordinary synthetic account. It uses the actual #mediaInput file picker, the real Submit form and the real member-scoped Storage upload. The browser then calls submit-mnemonic through a narrow same-origin proxy route to local Deno port 8781.
- The text Moderations endpoint is replaced by a loopback-only mock on 8783. It rejects image material; the browser acceptance asserts one text-only moderation call and zero image payloads.
- The same post is then loaded by the moderator, inspected using its signed private preview, and approved through Manage posts. The test verifies pending/private before and published/readable only after human approval.
- The first runtime on #53217060510 reached the form but failed because #inputHookEditor was hidden. Commit 08c13ce adds computed style/dimension/ancestor diagnostics. Commit 4353144 adds the new helper to the disposable-workflow path filter.
- Fresh run #53217746570 is in progress. Gate 3 is not closed until this browser flow passes.

### CI evidence
- Tests #53217746479 passed 271/271.
- Health #53217746577 passed.
- Pages #53217745558 was pending at handoff.
- Moderator Remove path passed in #53215892945.

### Production boundary
- Gate 4 remains not started/unauthorized. Production submit v18 and patrol v21 were previously found to retain image-transfer code paths. The Solo implementation is not production parity. Any deployment, production migration, live patrol/data/Storage change, secret/provider/billing action or external image transfer requires separate explicit owner approval.


## Superseding execution update — 2027-01-02 (owner reports deployment token added; next patch targets Gate 4 final engineering checkpoint)

**This update supersedes earlier entries in these documents that still describe `SUPABASE_ACCESS_TOKEN` as missing or the production migrations as pending.**

- **Current Solo head at handoff:** `554261eb0c9c548f2bbb8b1b64a93517eb3ff308`. Re-resolve `Solo` before making changes.
- **Owner report:** the owner says they have added the GitHub Actions repository secret `SUPABASE_ACCESS_TOKEN`. The GitHub connector cannot read/list secret values or confirm secret presence directly. Treat this as owner-reported, not independently verified. Do not ask the owner to paste it into chat. The protected workflow preflight is the authoritative availability check.
- **Other required secret:** `SUPABASE_SERVICE_ROLE_KEY` was previously confirmed available in the failed workflow log (masked). The updated workflow checks both required secrets and fails closed if either is unavailable.
- **Production schema:** migrations `20270102000834` and `20270102000848` are applied; production is at 33/33 migrations. This is complete.
- **Production functions:** still last verified as `submit-mnemonic` v18 and `mnemonic-patrol` v21, ACTIVE, `verify_jwt=true`. No function deployment has succeeded. Do not claim production privacy parity yet.
- **Candidate source:** Solo Edge Function source revision `8d677b5f4aef8282f58d3d671ea94d33d98274cd`. Solo submit sends text-only Moderations input and keeps image-bearing posts pending; patrol hard-disables external image vision. The isolated Edge Runtime proof #53221674982 passed; UPC-E remains explicitly unverified and non-blocking.
- **Next agent — execute this sequence, without asking the owner to re-add the secret:**
  1. Re-resolve the latest `Solo` head and inspect the current `.github/workflows/deploy-copyright-screening.yml`, `scripts/production-moderation-smoke.mjs`, and latest Tests/Health/Pages runs. Confirm the deployment workflow still has the fail-closed dual-secret preflight, owner-approval marker/dispatch guard, both function deploys with `verify_jwt=true`, and synthetic smoke after deployment.
  2. Trigger the protected workflow using its existing approved one-shot mechanism. Prefer a workflow-file-only commit with `[approved-prod-deploy]` in the message if no supported dispatch action is available. Do not change application behavior just to trigger it. Do not expose credentials.
  3. If preflight still says `SUPABASE_ACCESS_TOKEN` is missing, stop before deployment, capture the exact job log, and tell the owner which secret scope/name is not being injected. Do not try alternate credentials or weaken preflight.
  4. If preflight passes, allow all tests/runtime proofs to finish. Deploy only the tested Solo `submit-mnemonic` and `mnemonic-patrol` sources. Never deploy partial bundles or remote-import workarounds.
  5. Verify live function versions/source read-back and `verify_jwt=true`; confirm submit has no image-data-URL Moderations path and patrol external image vision is disabled.
  6. Run and verify `scripts/production-moderation-smoke.mjs`. It must use only synthetic identities/content, prove pending/private image upload, anonymous/cross-member denial, moderator signed preview, signal disposition, audited approval and public access after approval, then clean up through the product account-deletion flow. Never invoke live `mnemonic-patrol`; never use real member accounts or real data.
  7. Update this taskflow/handoff with exact run IDs, function versions, smoke results and any cleanup state. If deploy/smoke fails, record the precise blocker and do not call Gate 4 complete.
- **Final checkpoint target:** aim to reach the final *engineering* checkpoint in the next patch: protected deployment passes, both live functions are verified against the tested candidate, and synthetic production smoke passes. At that point hand the owner the short manual end-to-end acceptance checklist. The owner's manual sign-in → submit text/image → verify pending/private → moderator preview/approve → verify published access/report handling is the final practical acceptance after the engineering checkpoint; it is not something the agent should fake or claim on the owner's behalf.
- **Scope stop-line:** Gates 1–3 are already passed on Solo in #53218912986; do not reopen them absent new evidence. No detector research, semantic vision, UPC-E completeness, OCR bake-off, broad benchmark, feature expansion, throttle weakening, live patrol, real user-data/Storage mutation, provider/billing change, or third-party image transfer. Image uploads stay enabled; all image-bearing posts remain private/pending until audited human approval; computed signals remain advisory only.
- **Deployment authorization:** owner previously explicitly authorized production migrations, tested Edge Function deployment and synthetic production smoke. This update records no new deployment action; it delegates the already-authorized gated rollout to the next agent.



## 2027-01-02 — curated demo reference cleanup verified

- The source seed migration now omits reference-link suffixes by default.
- Production cleanup is complete for the seven curated demo mnemonics. The first cleanup migration ran with a mutable-status predicate and updated zero rows because patrol had changed the JSON status to `patrol_complete`; a corrective migration scoped by the seven exact titles and the trailing reference footer then succeeded.
- Read-back confirmed all seven rows have no `Reference:` suffix and no URL, and their educational explanation text remains intact. The moderation note now reads: `Original educational summary; not an AI medical-accuracy review.`.
- Email avatar/sender branding remains explicitly excluded.


## 2027-01-02 — production privacy disclosure alignment

- Corrected the public privacy notice to match the deployed production architecture: text-only OpenAI moderation, no uploaded image/OCR text sent to OpenAI, and images held private/pending for human approval after local screening hints.


## 2027-01-02 — final UX batch checkpoint

- Current source test run #53273656610: 275/275 pass. Pages deployment #53273655094 and health checks #53273656536 pass on the same `Solo` head (`728a5b03`).
- Production curated demo cleanup migrations are recorded as `20270102083815` and `20270102083833`; read-back confirms seven of seven targeted demo rows contain no source URL while retaining their educational explanations.
- Disposable migration/browser validation #53273603155 remained in progress at handoff time; do not record it as passed until its final status is available.
- Owner browser E2E for login loading, text submission, image submission, and human moderation approval remains outstanding before invite-only launch. Email PFP work remains deferred.


## 2027-01-02 — disposable acceptance completed

- Disposable Supabase migration/browser workflow #53273603155 passed all steps: clean stack startup, migration replay, PostgreSQL integration, synthetic Playwright browser acceptance, regression suite and teardown.
- Final source regression run #53273857352, Pages deployment #53273855848 and health check #53273857322 passed on docs-only Solo head `3a21d772`.
- All engineering checks for this UX batch are green. Owner-led authenticated sign-in, text/image upload and manual moderator approval checks remain the final acceptance before the invite-only launch.


## 2027-01-02 — branded loading animation integrated on Solo

- Owner approved production integration of the custom MedHooks liquid-splash loading animation.
- Shared login/submission overlay now uses the rigid stethoscope-hook object, supplied single ECG waveform and teal leads, separated MedHooks wordmark, and individually remodeled navy droplets. The animation starts/stops with overlay visibility and respects reduced-motion preference.
- Existing login/submission stage messaging and retry/dismiss behavior remain intact. No moderation, backend, database, security policy, secrets, or email branding changes.
- Frontend commit 4260c025c4e4a640300865009b33140696c85932; regression test commit 8c5080d6cd6d72139f26367cebe36cadf618aef3. CI/Pages verification pending at handoff.


## 2027-01-02 — screening report coverage summary

- Added an **Overall screening coverage** section to exported moderator reports, with counts for Complete, Incomplete, and Not configured policy modules; Not applicable is disclosed separately and excluded from applicable totals.
- Unknown/missing/failed module statuses are counted as Incomplete. If no saved module breakdown exists, the report says coverage cannot be calculated rather than implying success.
- Positive findings are displayed separately from coverage, with an explicit note that coverage is not a clearance score.
- Source and regression test commits: `ccdd66b2ee216fbc5b7cae9db1fc2ac009475b49` and `c784ce8792d92560123c74fbccd9920f53c92414`. CI/Pages verification pending at handoff.
- Frontend-only change on `Solo`; GitHub Pages remains primary and Netlify remains backup only. No Supabase functions, production data/Storage, secrets, providers, billing, or hosting settings changed.


### Screening coverage summary — final verification

- Final `Solo` head: `a66b7a3def606ac9757324d3cb626b7dc3e17f35`.
- Tests #53284966217 passed **283/283**; health checks #53284966363 passed; GitHub Pages deployment #53284965403 succeeded on the same commit.
- The coverage summary is now live via GitHub Pages. Netlify was not used and remains backup only. No backend or production data changes.


### Moderator screening follow-up queue — 2027-01-02

- Added a dedicated Screening follow-up tab/count to Moderator Queue. It lists posts with failed/incomplete policy checks only when there is no unresolved positive detector finding.
- Category precedence is explicit: unresolved positive signals (including legacy AI/copyright flags) remain Category 2: Automated review, even if other modules are incomplete. Category 3: Screening follow-up is reserved for incomplete checks without an open positive finding. Signals already dispositioned as false-positive/corrected do not keep a post in Category 2; any remaining incomplete checks can then be Category 3.
- Queue cards reuse Manage posts actions and evidence. No automatic hiding/removal/flagging, report creation, or publication-state changes occur.
- Regression test added in tests/moderation-direct-actions.test.js. Tests #53286417623 passed; health checks #53286417649 passed. GitHub Pages deployment status was not independently confirmed in this run.


### Loading screen viewport centering and scroll lock — 2027-01-02

- Fixed the shared MedHooks loading overlay to occupy the full viewport without internal scrolling.
- Constrained the branded scene by viewport height at desktop and mobile breakpoints so the complete composition/title stays visible and centered.
- Added a temporary root/body scroll lock while the overlay is shown; the lock is removed when loading ends or is dismissed.
- Existing login/submission stages, animation lifecycle, retry/dismiss controls, accessibility and reduced-motion behavior remain unchanged.
- App commit `d28b00695996f1c5cda64f64f5a8f1bfa611d694`; regression test commit `e44281830fe8d659330102c9251c0a49dae6517a`. Automated verification and GitHub Pages deployment pending.
- Hosting boundary unchanged: GitHub Pages via GitHub Actions is primary; Netlify is backup only.


### Patrol zero-work reporting correction — 2027-01-02

- Backend response now distinguishes current published posts from image posts intentionally deferred for manual review or provider quota recovery when the patrol selects zero posts.
- Moderator UI shows those counts and the backend explanation. A zero-check/zero-signal result is not described as an all-clear.
- Tests #53286918125 passed; health checks #53286918159 passed. Supabase `mnemonic-patrol` is now deployed in production as version 23 with `verify_jwt=true`; source is the Solo implementation. No forced rescreen, privacy-gate bypass, or database/user-data mutation. GitHub Pages frontend deployment for the toast change is not independently confirmed; Netlify not used.


## 2027-01-02 — Category 2 automated-review queue discoverability fix

- Root cause: the existing classification helper already treated an explicit `policy_screening.review_required` with zero recorded signals as Category 2, but the Moderator Queue had no Category 2 tab/count or entry-point notice. Only Category 3 had its own tab; Category 2 required manually opening Manage posts and selecting a filter.
- Added a counted **Automated review** tab and a main-queue notice with **Review now** whenever Category 2 posts exist. Opening the queue now loads the moderator library and updates both Category 2 and Category 3 counts. Category 2 routes to the existing Manage posts cards/evidence/actions; Category 3 remains incomplete-only.
- Regression assertions cover the explicit zero-signal `review_required` path, queue count, entry-point notice, tab routing and Category 2/3 separation.
- Solo implementation commits: `8cfd9068fe2cfa8c789fae5c55b8890ddea2155a`, `a71cef28a500b30d4a87a1e6c5d1ac89d9812cb9`, `351cf8ccc0b8fe1a4bede64176c6a66b9304a306`, `043c20ab61270a10bd367f1eb2831526598565f3`, `a6b180c2499cb98a8f6368b9e8c73d76ab2916c5`.
- Health #53288538366 passed; GitHub Pages #53288536873 deployed the same head. Tests #53288538392 remained pending at this checkpoint. No Supabase functions, migrations, production data/Storage, secrets, providers, billing or Netlify were changed.


## 2027-01-02 — additive screening coverage progression and launch independence

- Owner clarified that screening improvements must not hold the invite-only/small-group launch hostage. The screening roadmap is a parallel additive engineering track, not a launch gate. Do not require 100% historical coverage, semantic vision, face/barcode detectors, or medical-accuracy automation before the small-group launch.
- Existing safety baseline remains unchanged: text-only submissions use current required safety/copyright checks; image-bearing submissions remain private/pending until authenticated human moderator approval. Incomplete optional detectors do not silently publish or trigger sanctions; human moderation remains authoritative.
- Phase 1 OCR improvement committed on Solo: pinned Tesseract WASM word-level confidence is summarized conservatively using the lower decile (minimum three usable words), then passed to image text-PII preflight. Positive PII matches remain actionable even at low confidence; no-match with missing/low confidence remains incomplete. No raw OCR text or word boxes are retained.
- Regression coverage added for confidence aggregation and for the launch-gate invariant: optional screening gaps do not block a text-only submission that passes existing required gates, while image submissions still require manual approval. Runtime smoke now checks a bounded confidence aggregate.
- Current source commits: OCR helper ffa03c49a4f85951d143ef74cf6cb07bdb97ca2d; OCR runtime e98ca5d1451a032269d8ef4146f029d9b46671dc; OCR tests 86ecb8d1eddf287f01ccd28894648c208b92e4f1; launch-gate test de6260fcc6b2335a3e5c6b2c0757d7d3f187061a; runtime smoke 7f2da7143727c9270226ddd927818e0fd92bd9cd.
- Verification complete: upstream pinned `tesseract-wasm@0.11.0` source confirms `TextItem { rect, flags, confidence, text }` with confidence in [0,1], and the WASM binding converts native 0–100 confidence to that decimal scale. The existing adapter conversion is correct. Isolated Edge Runtime proof #53296044470 passed with 4 valid word samples (lower-decile 91%, no zero-score words); local image runtime proof #53296044494 passed; tests #53296198281 passed 293/293; health #53296198315 passed; Pages build/deploy #53296043108 passed. Exact 80% threshold remains unchanged. No raw OCR text/word boxes were persisted or logged. No production function deployment, live patrol, production data/Storage change, provider/secret/billing change, external image transfer, or Netlify usage in this investigation.


## 2027-01-02 — Screening Coverage Completion Phase 1 and launch independence

- Screening progression is explicitly additive and is not a prerequisite for the invite-only/small-group launch. Existing safety gates and manual image approval remain unchanged.
- Phase 1 OCR reliability: Tesseract word-level confidence is now collected locally. A conservative lower-decile confidence aggregate (minimum three usable words) is supplied to text-PII preflight. Only the aggregate is retained; raw OCR text and word boxes are not persisted. Positive PII matches remain actionable even at low confidence; low/missing confidence without a positive match remains incomplete.
- Completableness: Manage posts now offers a per-post Retry local checks action only when a published image post has incomplete retryable local modules (OCR, text/non-text PII, geometry, perceptual duplicate). It uses the existing authenticated, audited targeted patrol request. It does not run retries for not-configured modules or the intentionally human-only external image-content check. Pending/unpublished images cannot use this retry path.
- Final code head cf033f8f7e7a31de1b54866e25c916962b8f55d3: 289/289 regression tests passed; health checks passed; GitHub Pages deployment passed. OCR runtime type-check, synthetic OCR/redaction proof, local image policy envelope integration, and isolated Tesseract release-gate proof passed on OCR-code head c6f32cdfd71837ce0d234362199d92adeeda27e3.
- Supabase read-only function listing: mnemonic-patrol v23 ACTIVE with verify_jwt=true. Prior handoff records v23 deployed from Solo with targeted postIds retry support. No production Edge Function deployment, live patrol/retry, production data/Storage mutation, provider/secret/billing change, external image transfer or Netlify use in this patch.
- Next: authenticated browser acceptance of the Retry local checks button on a published post with retryable incomplete modules. Then Phase 2 bounded local OCR preprocessing/retry evaluation on synthetic/public-domain fixtures. These tasks remain separate from launch readiness.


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

## OCR v2.1 owner acceptance result and confidence investigation — 2027-01-02

- Owner completed end-to-end sequence: general screening, followed by targeted Retry local checks for Prevotella Spp. (2c3228e7-e1c6-4195-98ae-7ed43cc5b03b).
- Fresh report (2027-01-02T11:53:55.787Z) and independent read-only DB inspection confirm targeted retry successfully persisted OCR runtime image-ocr-runtime-v2.1.0; extraction complete (75 characters, 331 ms); lower-decile confidence 0.0%; text-PII confidence unknown and module incomplete; zero PII signals. Post remains published.
- This closes stale-v2.0 retry-unblock acceptance check. Confidence API investigation is now complete: upstream v0.11.0 source and the actual isolated Edge Runtime confirm the API shape and decimal [0,1] scale. The adapter is correct; no production OCR code change was justified.
- The 0.0% lower-decile result on Prevotella remains valid low-confidence evidence, so its text-PII module stays incomplete. The synthetic runtime fixture proves the API/scale but cannot identify which word(s) caused the live image's zero. Do not coerce zero to missing, lower the 80% threshold, or infer clearance.
- The investigation added a synthetic runtime probe that emits only numeric aggregates (word count, valid sample count, zero count, min/median/lower-decile/max), discarding per-word records before returning. Tests cover the documented `TextItem` shape, out-of-range values, valid zero and the exact 80% boundary.
- Final evidence: Tesseract Edge Runtime #53296044470 PASS; full local image runtime #53296044494 PASS; tests #53296198281 PASS (293/293); health #53296198315 PASS; Pages #53296043108 PASS. No raw OCR text/word boxes were persisted/logged, no external image transfer, broad patrol, moderation/visibility change, or production write occurred.
- Screening progression remains additive and is not a gate for invite-only small-group launch. No additional owner action or live retry is required for this investigation.


## 2027-01-02 — Human moderation acceptance harness synchronization

- Resumed the computed/human moderation patch on `Solo`; privacy/legal audit work remains with the separate agent and was not changed.
- The latest disposable acceptance failure was a timing defect in the Playwright harness, not an authentication failure: the injected synthetic moderator session and server-confirmed moderator role were valid, while the app header had not yet completed its asynchronous identity refresh.
- Updated the browser acceptance to wait for the header to reflect the synthetic moderator and added a regression assertion. Commits: `0f2d444805111709d74c8f6e6ffb6a15a24b853a`, `218438d17406350b6b218dcc25feb50ae17ebafa`.
- On head `218438d17406350b6b218dcc25feb50ae17ebafa`, Tests #53297895795 passed 294/294, health #53297895691 passed, and GitHub Pages deployment #53297894861 succeeded. Disposable migration/browser acceptance #53297895737 remained in progress at this checkpoint; synthetic browser completion is not yet claimed.
- No production backend, data, Storage, secrets, provider, billing, or Netlify changes.


## 2027-01-02 — Member browser 404 instrumentation

- The moderator identity race is resolved. Disposable run #53297895737 progressed through actual member form submission, image upload, pending/private checks, member read and anonymous denial, then failed on one generic browser HTTP 404 console error.
- Added HTTP response diagnostics (status, method, URL) to the member browser harness and included them in the failure message. No 404 is suppressed. Commits `6c975a41925702993aa8f491c0b0f693f160fb84` and `ea6e8c1f9d98329d1e3dcb3d1f84d6c6102e86d8`.
- Tests #53298370422 passed; health #53298370397 passed; disposable acceptance #53298370405 was still running. Pages #53298369203 was pending. Human-moderation synthetic E2E remains open until the exact 404 is fixed and the full workflow passes.


## 2027-01-02 — Synthetic human-moderation workflow E2E passed

- Disposable migration/browser acceptance #53298370405 passed on code head `ea6e8c1f9d98329d1e3dcb3d1f84d6c6102e86d8`. Its logs confirm both handler integration and full Playwright browser integration passed.
- The proof includes actual synthetic member form/file-picker image upload, private/pending state, own Storage access and anonymous denial, text-only Moderations call, moderator signed preview, audited approval and public access after approval, all four reasoned signal dispositions, stale-signal rejection, audited Hide→Remove, report dismissal/contact erasure and report/post/signal separation.
- Tests #53298370422 passed; health #53298370397 passed. Latest Pages run #53298602040 was pending after docs-only commits; the earlier Pages run for this code head was cancelled by later pushes. No application HTML/source changed in the diagnostics patch.
- The generic 404 from run #53297895737 did not reproduce in the instrumented run; the harness now retains exact status/method/URL diagnostics for any future HTTP error. No 404 was ignored.
- Remaining: owner-led real-account sign-in → text/image submit → verify pending/private → moderator preview/approval → public read/report separation. This is distinct from the synthetic CI proof. No production backend/data/Storage/functions/secrets/provider/billing or Netlify changes.


## 2027-01-02 — Owner-confirmed Category 3 queue visibility; handoff

- Owner confirmed that the deployed moderator queue displayed the amber/yellow notice that a post needs review. The Category 3 queue-visibility fix is therefore confirmed in the owner's authenticated production UI, not only in regression tests.
- Fresh Prevotella Spp. report generated 2027-01-02T13:20:50.121Z: 8 complete / 3 incomplete / 2 not configured; zero positive findings; OCR extraction complete (75 chars), lower-decile word confidence 0.0%, text-PII preflight incomplete, and post status still published. This matches the established image-specific low-confidence/incomplete result; no Tesseract adapter defect has been demonstrated.
- The OCR confidence investigation and Category 3 banner visibility task are closed. Do not repeat the targeted retry, reopen the API/scale investigation, lower the 80% threshold, run broad patrols, or alter the post's moderation/visibility state based on this report alone.
- Next milestone is owner-led real-account end-to-end acceptance of the remaining human moderation workflow. Banner visibility is already confirmed; remaining steps to verify are text submission, image submission, pending/private state, moderator signed preview, reasoned approval, public access after approval, and report-handling independence. Track each as complete only after actual owner-session evidence.
- No production data or moderation decision was changed in this follow-up. Privacy/legal audit remains with the separate agent. GitHub Pages on Solo remains primary; Netlify is not a normal workflow dependency.


## 2027-01-02 — Privacy-only integration against current Solo

- Created isolated branch feat/privacy-solo-integration-20270102 directly from current Solo; compare is ahead-only. No application changes were pushed to Solo.
- P0 image path fix implemented: new uploads use random identity-independent object keys; submit-mnemonic validates new/changed paths and Storage owner; migration 20270102121618 preserves Solo's existing direct-write throttle, pending-review enforcement, demo/AI-field protections and licence safeguards.
- P1 cloud browser cache fix implemented: no cloud-content IndexedDB/localStorage persistence or hydration; fail-closed startup cleanup; sign-out/account deletion cleanup; local backup controls blocked in cloud mode; moderator navigation requires resolved active cloud role.
- Updated the synthetic moderation handler, browser-member and production-smoke fixtures to use the new path contract. Only the submit-mnemonic image-path validation was changed in the existing Edge Function; mnemonic-patrol, delete-mnemonic, delete-account, reporting, OCR and moderation workflows were not replaced.
- Validation: Tests #53306958714 passed 302/302. Disposable migration/browser workflow #53306958693 passed, including actual member upload, private Storage checks, moderator preview, approval and public read after approval.
- Production remains unchanged: 35 migrations through 20270102083833; new privacy migration unapplied; submit v20 and patrol v24 active/JWT-verified; one active published UUID-folder image path remains. No production migration, Storage mutation, Edge Function deploy or Pages release.
- Remaining: draft PR/review only; explicit approval before merge/deploy; verified restorable backup; owner same-browser sign-out/cache acceptance; three legacy licence outcomes; vendor/OpenAI/Auth provider checks. Production image-path remediation remains a separate approved maintenance sequence.


### Privacy integration security review checkpoint — 2027-01-02

- Focused review compared the replacement trigger with Solo's latest deployed-source migration. Existing throttle, forced human review, demo/AI protections, moderation resets and licence safeguards remain present; identity-independent path validation and Storage owner checks are additive.
- Tightened `private.is_mnemonic_image_owner(text)` execution from `PUBLIC` to `anon, authenticated`, matching the Storage policy callers. Regression assertion added.
- Latest integration head `9c18b98c100358a32c411b48790da23f57653341`; GitHub Actions #53308913409 passed 302/302.
- PR #4 remains draft/open and mergeable. No production branch, Supabase migration/function, Storage object or GitHub Pages deployment was changed.


### Storage ownership RPC compatibility checkpoint — 2027-01-02

- Removed the Edge Function dependency on PostgREST exposing the `storage` schema. The migration adds a service_role-only `public.medhooks_storage_object_owner_matches(text, uuid)` boolean RPC; anon/authenticated/PUBLIC execution is revoked. `submit-mnemonic` calls this RPC and does not query Storage metadata through the Data API.
- SQL uses an explicit `$function$` body delimiter; regression coverage checks the delimiter and permission boundary.
- The prior full test run #53309317155 passed 302/302 before the delimiter assertion correction. Latest run is pending.
- Disposable migration/browser proof #53306958693 passed on the earlier version. Re-run the manual-dispatch workflow against this final SQL/Edge Function before merge. No production Data API setting, migration, Edge Function, Storage object or Pages deployment was changed.


### Final-branch disposable validation — 2027-01-02

- Enabled the existing disposable migration/browser workflow specifically on `feat/privacy-solo-integration-20270102`, and made checkout use the triggering ref. The existing Solo workflow behavior is unchanged.
- Current head `3c6736de06afe140f7dc53e0fb3641b7def46502`: regression run #53309525304 passed 302/302; disposable validation #53309525320 is in progress. Final SQL/Edge Function/browser validation remains pending until that run completes.
- No production migration, Edge Function, Storage object, API setting or Pages deployment occurred.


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
