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
- **Next critical sequence (updated after restore #45):** (1) fresh backup #13 and isolated restore #45 are now verified; (2) complete read-only production inventory and reconcile the active image plus removed-post image; (3) resolve the three rights-confirmation exceptions by actual contributor reconfirmation or unpublishing—never synthesize timestamps; (4) prepare a coordinated maintenance rollout plan with an upload pause and rollback steps; (5) obtain explicit owner approval; (6) apply migration `20270102121618_privacy_anon_image_storage_owner_paths.sql`; (7) run the image migration script in dry-run and verify exact row/object mappings; (8) only after a second explicit approval, migrate the active image object and update the row, verify published projection/access, and preserve the removed-post image pending a retention decision; (9) deploy the tested `submit-mnemonic` function and release Solo through GitHub Pages in the approved order; (10) run synthetic production smoke, verify private/public access and same-browser sign-out/reload/cache/account-deletion cleanup, then resume uploads.
- **Approval rule:** this merge authorization was not authorization to mutate production Supabase, Storage, functions, secrets or user data. Obtain separate explicit owner approval before any production migration, object rewrite or function deployment. GitHub Pages on Solo remains primary; Netlify is not a normal dependency.
- **Do not reopen:** OCR/detector perfection, broad legal expansion or post-launch hardening items unless a concrete release-blocking regression appears. Preserve identity-detached anonymous recovery; never reintroduce account identifiers into recovery records.
- **Read-only production checkpoint (2027-01-02, refreshed after restore #45):** Owner confirmed the existing 64-character randomly generated backup passphrase is securely stored. Fresh encrypted backup #13 (run `53315932688`) and isolated restore #45 (run `53317589642`) both passed; restore included HMAC/decryption, 35 migration records, 9/9 RLS tables, Storage, published projection and full PostgreSQL privacy integration. Live Supabase inventory previously showed 33 migrations applied and privacy migration `20270102121618` still pending; `submit-mnemonic` v20 and `mnemonic-patrol` v24 ACTIVE with JWT verification. Storage still has exactly two legacy UUID-folder objects: one referenced by published post `Prevotella Spp.` (`2c3228e7-e1c6-4195-98ae-7ed43cc5b03b`) and one referenced only by removed post `טסט Seven Seven` (`397aaa0d-7c64-433d-8ab4-88c0ea0410e4`). The migration script's active-post scope must not cause deletion of the removed-post image; preserve it pending a retention decision. Three published non-demo posts still lack rights confirmation: `MOA: Tetracyclines`, `Which benzos should be used in patients with liver disease?`, and `Prevotella Spp.`. Existing Storage policies still require account-UUID folder prefixes, so current new frontend upload paths are not yet production-compatible. No production migration, Storage mutation, Edge Function deployment, or Pages release was performed in this checkpoint. Rights confirmation and coordinated production rollout remain gated.



### SCREENING-OCR-RETRY-UNBLOCK-001 — verification update
- **Status:** implemented; 291/291 tests passed, health checks passed, and GitHub Pages deployment succeeded on source head `cad8e86b4f60510c9fc6b4856236c89495e24ca4`. Runs: [tests #53293008718](https://github.com/liorab001/MedHooks/actions/runs/53293008718), [health #53293008743](https://github.com/liorab001/MedHooks/actions/runs/53293008743), [Pages #53293007554](https://github.com/liorab001/MedHooks/actions/runs/53293007554).
- **Owner verification completed (2027-01-02 12:54 UTC):** the moderator performed the targeted Prevotella Spp. retry and exported a fresh report (post `2c3228e7-e1c6-4195-98ae-7ed43cc5b03b`). The report identifies OCR runtime `image-ocr-runtime-v2.1.0`, extraction complete, 75 characters, 317 ms, lower-decile word confidence **0.0%**, and text-PII preflight confidence **unknown**; text-PII remains incomplete. This supersedes the earlier pending-click/export note.
- **Confidence API investigation: resolved.** The pinned tesseract-wasm@0.11.0 contract and decimal [0,1] scale were verified against upstream and the actual Supabase Edge Runtime. Synthetic proof #53296044470 passed (4/4 valid samples; lower decile 91%; zero zero-score words); regression suite #53296198281 passed 293/293. No adapter defect was found. The Prevotella 0.0% is a valid low-confidence result for that image; its exact per-word cause remains unknown. Keep the 80% threshold.
- **Live queue classification:** read-only DB verification found this post has 0 positive signals, policy_screening.review_required=false, 3 incomplete modules, and 2 not-configured modules. It belongs in Category 3 / Screening follow-up, not Category 2 / Automated review. It is the newest of 33 posts, so the 250-post library cap does not exclude it.
- **UX fix on Solo:** moderator queue entry already loads computed queue counts, but the default Reports panel only surfaced a prominent banner for Category 2. Added an equally visible Category 3 banner with a direct “Review checks” action. Commit 3f345b928da78c7ca8fd0123d5dddf2b8c5d0fbc; regression commit 1b9fe6f010d48f7a41c5e9d2ed6bee62e2bf4f18. Tests #53302480563 passed 296/296; health #53302480613 and Pages #53302479615 passed. Disposable migration/browser validation #53302462345 was still running at this update. No production data or moderation state was changed.
## SCREENING-OCR-RETRY-UNBLOCK-001 — allow old saved OCR records to reach current runtime (2027-01-02)

- **Priority:** P1; **Status:** implementation in progress; **Branch:** Solo.
- **Root cause (live evidence):** the Prevotella Spp. row still contains saved `image-ocr-runtime-v2.0.0` evidence from before the v2.1 production rollout. The current moderator UI only treats `image_text_pii` as retryable when that old saved record already says `image-ocr-runtime-v2.1.0`, creating a deadlock: the retry needed to refresh the record is hidden until after it has been refreshed.
- **Scope:** make incomplete image-text-PII eligible for the existing authenticated one-post retry regardless of the version in the old saved record; replace the misleading backend-rollout notice with a stale-evidence/refresh explanation; expose saved OCR runtime version, engine and confidence aggregate in moderator exports.
- **Safety:** no threshold changes, no raw OCR text/word boxes, no external image transfer, no broad patrol, no moderation/visibility change. Targeted retry remains moderator-initiated and restricted to one published image post.
- **Acceptance:** regression tests prove old-version image-text-PII can expose the retry control; report export renders only redacted runtime/version/confidence metadata; full tests and health checks pass. Production retry remains an explicit moderator click and must be verified by fresh saved evidence.

## Current release handoff — 2027-01-02 (engineering complete; owner E2E next)

**This supersedes earlier taskflow entries below that describe production deployment as pending, functions v18/v21, or synthetic smoke as unrun.**

- **Current Solo head before this documentation commit:** `c1a014f73208f846c39482a33559eb686a4e6bba`.
- **Production deployment: PASS.** `submit-mnemonic` v19 and `mnemonic-patrol` v22 are ACTIVE with `verify_jwt=true`. Protected rollout #53229452454 succeeded; both bundles were accepted at approximately 7.7 MB.
- **Production schema: PASS.** 33/33 migrations applied, including `20270102000834` and `20270102000848`. Report-resolution and computed-signal disposition RPC/table are present.
- **Human moderation workflow: PASS.** Disposable #53218912986 exercised actual member file-picker submission, private own-folder Storage, outsider denial, pending-only image state, moderator signed preview, audited approval, all four signal dispositions, stale rejection, Hide→Remove, report resolution/contact erasure, and report/post/signal separation. Production synthetic smoke #53231003573 passed member/outsider/moderator magic-link sessions, private/pending image upload, anonymous/cross-member denial, signed moderator preview, audited approval, published-reader access, signal disposition and report-RPC checks.
- **Synthetic cleanup: PASS.** Cleanup-only #53231172478 succeeded. Final SQL audit returned zero reserved synthetic Auth users, zero synthetic posts, zero synthetic report rows and zero known synthetic Storage objects. No real member account/content/Storage was used or changed.
- **Image release scope:** local Tesseract OCR + local QR/barcode/perceptual hints. Synthetic OCR PII was detected in the isolated Edge Runtime; raw OCR text is not retained and there are no outbound image requests. Face inference is deliberately `not_configured` in the production request path after failing the strict CPU budget; this is abstention, never a negative match or clearance. UPC-E completeness is a non-blocking unverified limitation.
- **Hard privacy/publication boundary:** Moderations receives text only; no image data is sent to OpenAI or another external vision provider. Patrol has `EXTERNAL_IMAGE_VISION_ENABLED=false`. Every image-bearing submission remains private/pending and cannot reach `screened` or auto-publish; a human moderator must inspect the private preview and use audited approval. Positive signals are advisory; incomplete/no-match never means clear. Text-only behavior is unchanged.
- **Runtime proof:** isolated Edge Runtime #53228248563 passed Tesseract, synthetic OCR/PII redaction, barcode matrix, perceptual checks and combined OCR+QR request-path proof with face deferred. The old 44.5 MB Xberg WASM was removed; deployed bundles are ~7.7 MB.
- **No live patrol was invoked.** No real user data/Storage was mutated, no provider/billing/secret change was made, and no image was transferred to a third-party vision service.
- **Only remaining release gate:** owner-led manual browser acceptance. Tomorrow verify Google/social sign-in; submit text-only and image posts; confirm image stays private/pending and invisible to public readers; as moderator inspect the private preview and approve with a reason; confirm public readability only after audited approval; check report resolution, post actions and signal dispositions remain separate.
- **Stop line:** do not reopen face detection, UPC-E completeness, OCR engine comparison, semantic vision or detector/job orchestration before the owner E2E. These are post-launch improvements.


## POST-SCREENING-EXPORT-001 — moderator screening report export (2027-01-02)

- **Priority:** P2; **Status:** implemented and regression-verified on Solo; 282/282 tests pass in #53284291489; health checks pass in #53284291457; live Pages deployment not verified; **Owner:** project engineering agent.
- **Scope:** Add a moderator-only, one-click export for an individual post's computed screening report from Manage posts. Produce a portable, readable standalone HTML file suitable for sharing or printing to PDF; do not require a backend endpoint or external service.
- **Contents:** post title/reference ID/status and export timestamp; screening engine/version; per-module status including incomplete/not-configured/not-applicable; image OCR/PII/non-text/metadata/perceptual/provider status where present; redacted detector signals with category, priority, explanation, evidence and uncertainty; explicit coverage/clearance disclaimer.
- **Privacy/security:** do not include contributor identity, reporter/contact details, raw OCR text, image bytes, signed preview URLs, auth identifiers, or secrets. Require an active moderator/admin session at invocation. Escape all exported content and use a local Blob download only.
- **Acceptance:** source regression tests cover authorization guard, all relevant screening fields/statuses, redacted-only evidence, safe HTML escaping, download action and disclaimer. Run full npm test; run health and GitHub Pages checks. Commit only to Solo. Do not deploy Supabase functions, mutate production data, or depend on Netlify.

# MedHooks invite-only release contract (binding stop line — 2027-01-01)

This section defines when engineering stops and the project moves to owner-led end-to-end testing and a controlled invite-only launch. It supersedes any vague estimate such as "nearly done." Do not add new launch criteria unless a test below exposes a concrete release-blocking defect.

## Pilot scope is frozen

The first pilot includes text and image submissions by invite-eligible members. Image uploads are not disabled. Every image-bearing post stays private/pending until an audited human moderator approval. Local computed checks are advisory evidence for the moderator, not an automated judge or originality guarantee. Text moderation may continue to use the configured external text-moderation service; local tests must stub it. Image bytes must not be sent to an external vision service in this pilot.

No semantic-vision work, detector recall/accuracy tuning, UPC-E/face completeness, OCR-engine bake-offs, broad performance benchmarks, or feature expansion is part of this release. These are backlog items.

## The four release gates — pass or fail

### Gate 1 — actual backend request path (synthetic local Supabase)

Invoke the real `submit-mnemonic` and `mnemonic-patrol` HTTP handlers against a fresh disposable local Supabase stack, not merely imported scanner modules or source-contract assertions. Use synthetic member/moderator identities and generated fixtures only.

Required cases: text-only submission; benign image; image producing a local positive signal; unsupported/unreadable image; incomplete/abstaining image check; and patrol retry/hold behavior.

Pass only when read-back from the local database proves: the shared computed envelope is persisted with the correct module IDs, statuses, signal provenance and redacted evidence; positive signals remain reviewable; incomplete/unsupported is never treated as clearance; every image post remains private/pending and cannot auto-publish; retries do not lose or duplicate the relevant review state; existing text-only behavior is unchanged; and zero image bytes/data URLs leave the local test environment. Stub the text Moderations call with a loopback-only fake and block other outbound network access.

### Gate 2 — authenticated Storage authorization

Exercise the actual local Supabase Storage HTTP API with separate synthetic identities.

Pass only when: an invite-eligible member can upload to their own path; a second ordinary member and an anonymous visitor cannot read that private object; path traversal/another user's path is rejected; a moderator can obtain and fetch the intended 300-second signed preview; the object is not publicly readable before audited approval; and after approval the normal published-reader path works. Read back the database and Storage state; do not infer this from SQL/source text alone.

### Gate 3 — authenticated human moderator journey

Use a real browser session on the disposable local stack, with separate ordinary-member and moderator accounts. Complete one journey from submission to moderator decision.

Pass only when the moderator can find the computed signal in Manage posts, inspect the redacted evidence/private image preview, record each supported signal outcome (confirmed concern, false positive, corrected, needs follow-up), and perform the currently supported audited post actions (approve/publish, hide and remove). A post left `pending_review` remains held; the current RPC does not define separate `hold` or `reject` actions/states. Exercise stale-signal behavior. Resolve a synthetic report and prove that report disposition, computed-signal disposition, post visibility and contributor sanctions remain separate. Verify audit/read-back records and that an image is not public until approval. A source test or API-only test does not substitute for this browser journey.

### Gate 4 — production parity and controlled release

Only after Gates 1–3 pass: prepare a precise production diff for the owner. Reconcile deployed `submit-mnemonic` v18 and `mnemonic-patrol` v21 with the tested Solo behavior, including the old deployed image-transfer code paths. Confirm required migrations are applied, production privacy wording matches actual behavior, and no image-vision transfer is enabled. Existing restore-drill #42 is accepted evidence; do not rerun it unless a new migration or backup-relevant change makes it necessary.

Production deployment, migrations, live patrol, provider/secrets/billing changes, or live data/Storage writes require separate explicit owner approval. After approval, deploy in a controlled order and run a minimal synthetic production smoke using disposable test identities/content: sign-in/invite eligibility, one text submission, one image submission that remains private/pending, moderator preview, audited approval, and private/public read-access checks. Verify deployed function versions and database state. Do not invite the pilot cohort until this smoke and the owner's manual acceptance pass.

## Exit rule — when we stop building

The release-candidate work is DONE when Gates 1, 2 and 3 pass with recorded workflow/test evidence and Gate 4 has an approved, verified production rollout. At that point:
- freeze the pilot feature scope;
- hand the owner the exact end-to-end test checklist;
- the owner performs final practical acceptance;
- invite a small cohort (initially a handful of trusted users) and monitor actual reports/failures.

After that, only fix a release blocker: unauthorized data/image access, image publication without human approval, broken submission or moderation action, lost/corrupt moderation state, missing required audit trail, privacy behavior contradicting the published notice, or a reproducible crash that prevents the core journey. Everything else becomes a post-launch issue and must not reopen detector research or delay the pilot.

## Bounded work estimate

Remaining bounded work is: (1) verify the updated actual handler + Storage integration including pending-image retry hold and retry-audit persistence; (2) make the Playwright moderator workflow pass, then extend it only as needed for contributor-facing browser upload and any concrete failure; (3) prepare a production parity diff and stop for separate explicit owner approval. Do not restart detector tuning.

---

# MedHooks task flow — current execution focus (2027-01-01)

Branch: `Solo`  
Baseline head reviewed for this handoff: fb8cdff845b68d5f0f513ab48ee2e3d100e8acbf.

## Verified implementation checkpoint — January 1, 2027 (based on `3d2de306dbf69ba2222e345a40525e24b8d9f5be`)

- Actual `submit-mnemonic` and `mnemonic-patrol` Edge Function HTTP handlers are now invoked in a fresh disposable local Supabase stack. The integration harness covers text-only, positive, benign and incomplete image submissions, unsupported-image rejection, shared-envelope persistence, redacted evidence, a loopback-only text Moderations stub, no image payload reaching that stub, audited image approval and targeted patrol persistence.
- Actual Storage HTTP coverage passed on the prior code snapshot in disposable workflow [#53209154796](https://github.com/liorab001/MedHooks/actions/runs/53209154796): own-object read; second-member/anonymous denial while pending; foreign-folder upload, foreign path and traversal rejection; moderator signed-preview fetch with a 300-second TTL; private-before-approval and public read after audited approval.
- A Playwright Chromium moderator-browser harness is now wired into the disposable migration runner. It seeds a synthetic moderator session, opens Manage posts, inspects the redacted image evidence and private signed preview, records all four reasoned signal outcomes with database read-back, simulates stale-signal rejection, hides a pending post through the Manage posts action, and resolves a separate synthetic report while verifying audit/privacy/state separation.
- This Playwright run is **not yet verified** at the time of this handoff. The first run [#53210280492](https://github.com/liorab001/MedHooks/actions/runs/53210280492) was still in progress when the test-harness correction below was made; its result must not be presented as a pass. The current patch corrects the hide-action panel selection and adds explicit patrol pending-hold/retry-audit assertions; rerun CI and record the actual result.
- Browser scope limitation to keep visible: the browser journey signs in as the synthetic moderator; the contributing member and submitted content are synthetic and are created through the actual handler/Storage harness. It does not yet test the contributor-facing file picker and upload form in a member browser session.
- Production parity remains open: deployed `submit-mnemonic` v18 and `mnemonic-patrol` v21 were previously found to retain image-transfer code paths. No production migration/deployment, live patrol, live post/report/Storage mutation, secret/provider/billing change or external image transfer is authorized without separate explicit owner approval.



## Release-critical sequence: finish the human moderation workflow

Only the following items should drive the next few patches. The remaining face/barcode/OCR accuracy research is not a launch gate.

1. **P0 — MODERATION-LIVE-ACCEPTANCE-001 / IMAGE-SCREENING-INVITE-LAUNCH-001: prove the real workflow, not just its source contract.**
   - In a clean, synthetic-only local Supabase stack, invoke the actual `submit-mnemonic` and `mnemonic-patrol` HTTP handlers with synthetic contributor/moderator identities and synthetic image fixtures.
   - Cover image positive signal, benign image, unsupported/unreadable image, incomplete local scan, and text-only regression. Verify the persisted shared envelope, signal/module provenance, explicit incomplete states, pending-only image publication, patrol retry/hold behavior, and no loss of text-only behavior.
   - Exercise Storage through its authenticated API: invite-eligible user upload, own-folder enforcement, denial to a second ordinary member, moderator-only 300-second signed preview, and no public read before audited human approval.
   - In the moderator journey, verify signal discovery/search, all four reasoned signal dispositions, stale-signal rejection/reopening, report resolution, and separate audited approve/hold/reject/hide/remove actions. Confirm report disposition, signal disposition, post visibility and contributor sanctions remain distinct.
   - Keep all fixtures disposable and synthetic. Never use the owner's account, pending report, real posts or production Storage objects.

2. **P0 — IMAGE-PRODUCTION-PRIVACY-PARITY-001: reconcile deployed functions only after the non-production proof.**
   - Production remains at `submit-mnemonic` v18 and `mnemonic-patrol` v21; the read-only audit found external image-transfer code paths in both deployed versions.
   - Solo submission sends a text-only Moderations payload (`{type:"text", text: ...}`); it still makes an external text-moderation request. Solo patrol has `EXTERNAL_IMAGE_VISION_ENABLED = false`; its image path records an incomplete/manual-review state and must not reach the vision helper. Keep a test proving that image bytes/data URLs never leave the local stack.
   - Do not describe production as local-only, and do not deploy, run a live patrol, change Secrets, or alter live data without a separate explicit owner approval after the test gates pass.

3. **P1 implementation-complete, browser-acceptance pending:** `MODERATION-SIGNAL-QUEUE-001`, `MODERATION-SIGNAL-DISPOSITION-001`, `MODERATION-REPORT-RESOLUTION-001`, and `IMAGE-LOCAL-REVIEW-MVP-001`. These features are already implemented on Solo; the outstanding task is to verify the real authenticated journey and capture evidence, not redesign them.

## Safe test-environment choice

- Use `.github/workflows/migration-validation.yml` and `scripts/run-migration-validation.sh` as the starting point for a **fresh local Supabase stack**. It replays checked-in migrations and runs the existing PostgreSQL integration plus source suite. Extend it or add a companion workflow for Edge Functions/HTTP/browser acceptance.
- **Do not use `.github/workflows/restore-drill.yml` as the synthetic-user test fixture.** That workflow downloads and restores an encrypted production backup into an isolated local stack. It is safe from production writes, but it contains a production snapshot and is intended for restore validation, not synthetic invitee journeys.
- Stub/intercept the text Moderations request inside the test harness; fail closed on non-loopback network traffic. Do not add a production-configurable provider URL merely for tests, do not send real text/images to OpenAI, and do not change provider keys or billing.
- The migration-validation workflow runs `scripts/run-moderation-handler-integration.sh` after migration replay, then starts the local static app and runs `scripts/moderation-browser-integration.mjs` in Playwright Chromium. Deno handler networking is restricted to loopback; the browser is routed only to the local app/Supabase plus static CDN dependencies. Latest disposable run [#53210940972](https://github.com/liorab001/MedHooks/actions/runs/53210940972) is the run with the normalized synthetic browser session; it is still in progress at the time of this update.

## Evidence boundary

Handler and authenticated Storage integration passed in prior disposable run [#53209154796](https://github.com/liorab001/MedHooks/actions/runs/53209154796). Tests [#53210941003](https://github.com/liorab001/MedHooks/actions/runs/53210941003) passed 259/259 and health [#53210941016](https://github.com/liorab001/MedHooks/actions/runs/53210941016) passed on the session-restoration patch. Disposable handler/Storage/Playwright validation [#53210940972](https://github.com/liorab001/MedHooks/actions/runs/53210940972) is still in progress. This patch changes the direct post-action selector to the actual Manage posts button label, `Hide`, and adds a source regression test against confusing it with the Reports-only `Keep hidden` button. Do not close Gate 1 or Gate 3 until a fresh disposable run passes.

## Detector-loop guardrail

The minimum useful local image checks are already wired into the shared computed envelope: OCR/text-PII, non-text PII module state, layout/page-like signals, embedded-rights metadata, exact-byte reuse, and bounded perceptual evidence. Unsupported, no-match, ambiguous or failed checks remain incomplete; every image-bearing post remains private/pending for human inspection. Face recall, barcode format coverage, UPC-E, broad detector benchmarking, and semantic vision are post-MVP backlog—not blockers to the manual-review launch.

---



| PROFILE-RLS-001 | M-02 | P1 | Done | Fix contributor profile not showing own published posts. Root cause was the mnemonics SELECT RLS policy allowing own pending rows but not own published rows. Migration `20261231211023_allow_authors_to_read_own_published_mnemonics.sql` applied; verified the owner can read both anonymous and attributed published posts while an unrelated authenticated UUID sees zero rows. |


| AUTH-RETENTION-CHOICE-001 | M-04 | P1 | Implemented and deployed; disposable non-admin browser acceptance still pending | Restore explicit contributor choice in account deletion. Checkbox defaults to deleting all published posts; unchecking retains eligible posts anonymously. Adapter passes an explicit boolean; production `delete-account` v17 requires it and only selects/creates recovery codes for retained posts. UI/email outcomes distinguish the choice. No destructive live test was run; verify only with a disposable non-admin account. |


| AUTH-DELETE-HOTFIX-002 | M-04 | P1 | Done | Fix PL/pgSQL special CURRENT_ROLE keyword shadowing local role variable in prepare_medhooks_account_deletion. Production migration applied; test account verified active with both published posts intact. User must retry manually after refresh; no destructive retry performed. |

| EMAIL-DELIVERY-001 | M-04 | P1 | Verified | Resend domain `medhooks.app` is verified with sending enabled. The branded account-deletion email from `notices@medhooks.app` was accepted and reported delivered. The root-domain sender fallback resolves the earlier 403 for this flow. |

| EMAIL-LIFECYCLE-002 | M-04 | P1 | Provider delivery verified; inbox placement not independently confirmed | Resend reports both the branded farewell and welcome email as delivered from `notices@medhooks.app`. The welcome idempotency table contains one `sent` row with provider message ID and no error. Do not send duplicate tests; future welcome deliveries should be checked for idempotency. |

| REPORT-UX-RECOVERY-001 | M-04 | P2 | Done | Hide anonymous-post recovery code until reason is Contributor request to remove a post; clear it when switching away. Rework report modal scrolling to keep scrollbar within rounded panel. |

| REPORT-UX-TARGET-001 | M-04 | P2 | Done | Lock Post URL/ID when report modal is launched from a selected post; retain manual entry only for the general report entry point. |

| PROFILE-AUTH-001 | M-04 | P1 | Done | Stop cloud-mode signed-out visitors falling back to demo author @lior; require sign-in for My Profile, preserve public contributor profiles, clear stale own-profile state on sign-out. |

| RECOVERY-LINKAGE-001 | M-04 | P1 | Implemented in production; latest regression suite passed 183/183 | Persist verified `recoveryTokenId` into `reports.recovery_token_id` on contributor removal requests. Report intake accepts both the current `MH-XXXX-XXXX-XXXX` Crockford format and previously issued `MH-`-prefixed 64-hex codes. The behavior remains in active `submit-report` v26; no live report was submitted or modified during the deployment. |

| REPORT-PRIVACY-RETENTION-001 | M-04 | P1 | Implemented; Resend accepted all 3 queued outcome notices; inbox placement not independently confirmed | On resolution, queue minimal outcome email then erase reporter name/email/user ID/free-text explanation from report. Erase outbox recipient immediately after provider acceptance/permanent failure, max 7 days for stuck queue; 12-month cap on unresolved reporter contact; 24-month case/audit retention. No implicit reporter user ID stored by intake. Provider acceptance is not proof of inbox receipt. |

| REPORT-MODERATION-UX-001 | M-04 | P1 | Implemented; latest regression suite passed 183/183; live browser acceptance pending | Show linked post context, open exact post, expose hide/remove separately from report disposition. Production report FK resolves to the published SITS mnemonic; moderator RLS policies exist; targeted regression test passes. The previously noted 120/127 run is superseded by the latest 183/183 suite. Live moderator-browser verification remains outstanding. |


| PRIVACY-ARCH-001 | M-04 | P0 | Done; live metadata audit and transactional PostgreSQL integration passed in isolated restore drill #35; Tests #747 137/137 and health #390 passed | Canonical contract: `docs/privacy-architecture.md`; governing decision: DEC-022. Preserve identity-detached recovery (one-way code hash, opaque token ID, exact authorized post IDs only); prohibit account identifiers and indirect joins. Report contact remains case-scoped and temporary. Any change requires a new decision, explicit owner approval, privacy review, and negative regression coverage. Static source-level assertions and a disposable PostgreSQL integration now cover actual grants/RLS, recovery ownership and exact-post scope/revocation, contributor-removal report linkage, resolution-time erasure, minimal notification payload, retention cleanup, and non-moderator report visibility. All synthetic database writes were rolled back. |
| MODERATION-SEPARATION-001 | M-04 | P1 | **Moderator-browser verified in #53215520586** | Report resolution/contact erasure, post visibility and computed-signal disposition remain separate. The browser run verified that report resolution did not alter the independently moderated post or signal disposition. Report cards hydrate the linked post by `mnemonic_id` when the nested PostgREST relation is absent. |
| MODERATION-LIVE-ACCEPTANCE-001 | M-04 | P0 | **Engineering acceptance complete; owner-led manual browser E2E is the final practical gate** | Disposable #53218912986 passed actual member file-picker upload, private Storage/RLS, moderator signed preview, audited approval, all four signal dispositions, stale rejection, report resolution/contact erasure, Hide→Remove and state separation. Production rollout #53229452454 is complete; live functions are submit v19 / patrol v22, ACTIVE with JWT verification. Production synthetic smoke #53231003573 and cleanup-only audit #53231172478 passed. Owner manual E2E is the only remaining pre-invite acceptance. |
| MODERATION-PENDING-IMAGE-APPROVAL-001 | M-04 | P0 | **Implemented, production-deployed and synthetically verified** | Image-bearing submissions remain private/pending; anonymous and cross-member reads are denied. Synthetic production smoke #53231003573 verified moderator signed preview and audited approval before published-reader access. Owner manual browser E2E remains. |
| MODERATION-MEMBER-BROWSER-ACCEPTANCE-001 | M-04 | P0 | **Complete: actual member-browser file-picker/upload journey passed #53218912986** | Ordinary member used the real Submit navigation/file picker/form and uploaded to their own private Storage folder. Moderator inspected and approved the same pending/private image through the audited UI. Owner manual browser E2E is the final practical acceptance. |
| MODERATION-REMOVE-BROWSER-ACCEPTANCE-001 | M-04 | P1 | **Implemented and disposable-browser verified** | Parent: MODERATION-LIVE-ACCEPTANCE-001. Run #53215892945 passed the actual Manage posts Hide→Remove browser journey. The test verifies required reason, `mnemonic_remove`, moderator actor, `report_id IS NULL`, hidden→removed before/after audit state, and that resolving a separate report does not reverse the removal. |
| MODERATION-SIGNAL-QUEUE-001 | M-04 | P1 | **Implemented; moderator-browser verified in #53215520586** | Manage posts filters/search surface computed review signals and failed/incomplete checks with redacted evidence and uncertainty. The moderator browser found the signal, inspected evidence/private preview and recorded human dispositions. Optional modules merely marked `not_configured` are not treated as failed checks. |
| MODERATION-REPORT-RESOLUTION-001 | M-04 | P1 | **Disposable PostgreSQL + moderator-browser verified in #53215520586** | Require an 8–1000 character human rationale and resolve pending reports through `resolve_report_with_audit`; status, audit, notification enqueue and contact erasure share one transaction. Browser acceptance verified report dismissal, contact erasure, actor/audit read-back, and independence from post visibility and computed-signal disposition. |
| MODERATION-SIGNAL-DISPOSITION-001 | M-04 | P1 | **Disposable PostgreSQL + moderator-browser verified in #53215520586** | Manage posts records one reasoned human outcome per exact computed signal: confirmed concern, false positive, corrected, or needs follow-up. The moderator-only RPC verifies SHA-256 fingerprint, engine/module/policy versions and category under a post row lock. Browser acceptance recorded all four outcomes and verified stale-signal rejection without overwriting the prior disposition. This record never changes post visibility or contributor status. |
| OPS-RESTORE-001 | M-05 | P1 | **Done — fresh backup #13 restored successfully in isolated restore drill #45 (2027-01-02)** | Restored fresh encrypted backup from run `53125659310` in a disposable local Supabase stack. Verified HMAC/decryption, 31 migration baseline records + all checked-in migrations, schema/data, 9/9 RLS tables, anon base-table denial, 27 published projection rows, private bucket and both real image objects, plus PostgreSQL privacy integration. Temporary files/containers were removed. |
| ORG-ARCH-001 | M-03 | P2 | Design note completed and security/privacy constraints added; awaiting owner review | `docs/org-architecture-design.md` now covers global/org-only/org-shared visibility, membership verification, delegated moderation, OIDC/account linking, RLS/Storage boundaries, 30-day exit export, zero-cost constraint, privacy exclusions, and open account-deletion policy. No schema or UI implementation. |

| BACKUP-MANIFEST-001 | M-05 | P1 | **Done — backup #13 HMAC/decryption/manifest verified and restore drill #45 passed against exact run 53315932688** | Backup #2 (run `53125659310`) exported exact ordered migration versions and both private Storage objects (2/2; 1,890,965 bytes), cross-checked against `storage.objects`. Encrypted artifact HMAC/decrypt/manifest passed; artifact is ~1.93 MB with 28-day retention. Restore #42 passed 9/9 from this exact artifact. |

| COPYRIGHT-GOV-001 | M-04 | P1 | Core governance implemented; legal counsel review remains | Lightweight CC BY-SA 4.0 confirmation, rights-holder intake, moderator triage and AI copyright screening are implemented and deployed. Preserve one contributor checkbox and no source/proof questionnaire for ordinary mnemonics. Czech/EU counsel review remains external. |
| COPYRIGHT-MOD-001 | M-04 | P1 | Implemented in production; authenticated browser acceptance pending | Copyright triage signals are visible to moderators, suspected-versus-substantiated classification is supported, resolved signals can be cleared through the audited RPC, and contributor reconsideration notification content is deployed. Production migration `20270101005138` is applied; current `submit-mnemonic` v18 and `mnemonic-patrol` v21 use the shared v1.2 engine and current policy envelope. |
| COPYRIGHT-INTAKE-001 | M-04 | P1 | Implemented in production; owner browser acceptance pending | Rights-holder/authorized-agent intake is deployed in `submit-report` v26 and distinguishes formal authority claims from community concerns. It captures challenged-work/material details and routes to human review. Preserve DEC-021/DEC-022 data minimization. |
| COPYRIGHT-SCREEN-001 | M-04 | P1 | Deterministic local image metadata layer implemented in Solo; semantic vision remains gated | Existing OpenAI `image-copyright-vision-v1.0.0` remains fail-closed and quota-blocked; never retry the rejected request or use paid fallback. New bounded PNG/JPEG embedded-rights-metadata checks are implemented in Solo and CI-tested, but not yet deployed. Cloudflare remains a conditional synthetic/public-domain POC only; no live image transmission until the rights, EEA/privacy and image-PII gates are met. |
| COPYRIGHT-LEGAL-001 | M-04 | P1 | Planned; external counsel required | Obtain Czech/EU legal review of platform classification, DSA/copyright obligations, terms/licence, notice-and-action, retention, appeals and whether a US DMCA process/agent is appropriate. Do not claim safe-harbor status before review. Parent: COPYRIGHT-GOV-001. |

| COPYRIGHT-SCREEN-COVERAGE-001 | M-04 | P1 | 27/27 published posts processed with v1.2 + computed-screening v1.1; image vision quota-blocked | DB read-back after patrol run `53126905203`: 27 published, 27 engine-v1.2 rows, 27 `computed-screening-v1.1.0` rows, PII 27/27, spam 27/27; 0 image-vision complete, 1 incomplete (HTTP 429 quota exhausted), 26 not applicable. Patrol checked/updated 27, sampled 5 for QA, imageVisionCalls=0, zero safety/copyright/similarity flags. All 27 remain published. |

| MODERATION-PATROL-UX-001 | M-04 | P1 | Implemented; Tests #811 passed; health #454 passed; Pages #669 deployed; live browser acceptance pending | Add one-click moderator flagging directly to browse cards so moderators can patrol tags without leaving the feed or losing scroll position. Use an explicit default audit reason, preserve visibility, and prioritize flagged posts at the top of Manage posts. |

| MODERATION-CONTEXT-MENU-001 | M-04 | P1 | Implemented; Tests #831 passed (145/145); health #474 passed; Pages #689 deployed; authenticated browser acceptance pending | Add a collapsed moderator action menu to browse cards and opened post details, including one-click flagging and reasoned hide/remove/restore/clear-flag actions plus a persistent manual contributor strike tied to the exact source post. No automatic suspension threshold. |


| MODERATION-CONTEXT-MENU-001 follow-up | M-04 | P1 | Portal dropdown deployed; visual owner acceptance pending | Moderator actions dropdown is moved to a viewport-level body portal while open, positioned with fixed coordinates, flips above when needed, follows scroll/resize, and closes on outside click/Escape. The `.mh-card` clipping/rounded corners are preserved. Regression tests passed; Pages build #772 succeeded. Owner should confirm placement in an authenticated moderator browser. |


| MODERATION-CONTEXT-MENU-001 follow-up | M-04 | P1 | Implemented and deployed; Tests #838 passed 146/146; health #481 passed; Pages #696 deployed; owner browser acceptance pending | Browse-card click handling now explicitly excludes the moderator `details` / `summary` disclosure subtree, so the menu can expand without opening the card. Regression coverage passes. |

| MODERATION-SCREEN-RELIABILITY-001 | M-04 | P1 | Implemented in production; regression suite passed | Patrol reads every published post using deterministic 500-row pages; unreadable images remain incomplete/retryable; content/media fingerprints use SHA-256 (actual image bytes when available); deterministic audit IDs and pending markers make failed AI audit inserts retryable without duplicate events. GitHub Tests #916 passed 166/166; health #559 and Pages #774 passed. |
| MODERATION-PLATFORM-001 | M-04 | P1 | Shared envelope v1.2 deployed; deterministic clinical-identifier checks v1.1 deployed | All 27 published posts have v1.2 metadata and computed screening. `computed-screening-v1.1.0` adds explicitly labelled MRN/patient ID, DOB and patient-name detection with values redacted from evidence. Configured: safety moderation, copyright heuristics, computed text PII/spam and image geometry/vision integration. Vision provider is out of API credits and auto-retry is suppressed. Not configured: OCR/text extraction, image-derived PII, dedicated image safety, medical accuracy. AI never changes visibility or sanctions contributors. |
| MODERATION-PROD-RECONCILE-001 | M-04 | P1 | v1.2 fully reconciled; quota guard deployed | Production functions: `submit-mnemonic` v18, `mnemonic-patrol` v21 and `process-moderation-notifications` v4, ACTIVE and JWT-protected. DB: 27 published, 27 v1.2 engine rows, 27 computed-screening rows, PII 27/27, spam 27/27; vision 0 complete, 1 incomplete (429 quota), 26 not applicable. All 27 remain published; zero published safety/copyright flags. |
| MEDICAL-TRIAGE-001 | M-04 | P2 | Design contract approved; model/provider not selected; inactive | `docs/medical-accuracy-triage.md` and DEC-029 define conservative, source-grounded triage for material factual errors, dangerous misconceptions and only materially misleading omissions. Concise mnemonics must not be flagged merely for incompleteness. Signals are strictly non-blocking: no visibility change, auto-edit, removal or sanction; human moderators decide. Requires a reviewed provider/source corpus, privacy and cost review, and domain-reviewed evaluation before activation. |
| SPAM-ABUSE-SCREEN-001 | M-04 | P2 | Initial deterministic rules deployed; evaluation/expansion pending | `computed-screening-v1.1.0` flags common referral/promotion phrases and excessive external links without model calls. Conservative triage only; synthetic tests added. Add duplicate-account-independent abuse patterns only where privacy-safe. |
| PRIVACY-PII-SCREEN-001 | M-04 | P2 | Deterministic clinical text checks v1.1 deployed and applied to all 27 published posts; image/OCR PII pending | `computed-screening-v1.1.0` detects email, phone-like and credential-label patterns plus explicitly labelled MRN/patient ID, DOB and patient name. Evidence is generic/redacted; detected values are not stored. Regression tests cover labelled PHI and ordinary vignette false positives. DB confirms 27/27 complete on v1.1.0. OCR-derived image PII remains unimplemented. |
| IMAGE-CONTENT-SCREEN-001 | M-04 | P1 | Fingerprint/geometry deployed; local metadata and exact cross-post SHA-256 checks implemented in Solo, not deployed; OCR/semantic vision gated | SHA-256, header geometry and bounded PNG/JPEG metadata inspection are local-only. Metadata markers are redacted advisory signals; no OCR or pixel-level semantic analysis is claimed. OpenAI semantic calls remain quota-blocked. Cloudflare Llama 3.2 11B Vision is only a synthetic/public-domain POC candidate; no live uploads until contractual rights clarification, EEA transfer/privacy review and image-PII preflight. |
| EMAIL-DELIVERY-AUTH-001 | M-04 | P1 | Worker auth fix deployed and live batch verified | Worker checks the `service_role` claim only after gateway JWT verification (`verify_jwt=true)); workflow validates the GitHub secret role. One production delivery accepted all 3 queued report-resolution emails via Resend (3 sent, 0 pending, 0 failed); “sent” means provider accepted, not inbox receipt. Routine scheduled-run cadence after deployment remains to be observed. |
| PATROL-IMAGE-DOWNLOAD-001 | M-04 | P2 | Implemented and deployed in `mnemonic-patrol` v17+ | Patrol reuses the first downloaded `Uint8Array` for image SHA-256, dimensions and vision input. Regression test asserts one Storage download per image. Keep the 10-call vision budget and SHA-256 cache. |

| PATROL-TARGETED-RETRY-001 | M-04 | P2 | Implemented, deployed in `mnemonic-patrol` v19, regression test passed | Authenticated patrol requests may specify 1–10 distinct published mnemonic UUIDs for a bounded retry. Invalid UUID lists return 400; absent/non-published targets return 404. Similarity comparison still uses the full published library. |
| MIGRATION-HISTORY-RECONCILE-001 | M-05 | P1 | Done; 31/31 versions match production | Five applied migrations had been renamed to timestamps different from production. Their exact original SQL was recovered from `supabase_migrations.schema_migrations.statements`, restored under immutable applied timestamps, and mismatched un-applied duplicates removed. Verified repository/live sets both contain 31 versions with no missing/extra records. No production SQL was re-run. |
| BACKUP-STORAGE-COMPLETENESS-001 | M-05 | P1 | Done; backup #2 exported 2/2 real Storage objects | Storage exporter now treats rows with metadata/timestamps as files even if optional `id` is absent, logs aggregate traversal counts, and workflow compares manifest count to DB bucket count. Mismatch fails before encryption/upload. Regression tests cover directory vs metadata-bearing file rows. |

| DOCS-STATE-RECONCILE-001 | M-05 | P2 | Done; final documentation-head CI green | Audited the latest production/CI evidence and corrected stale task statuses, function versions, notification-provider status, and backup/restore references. Updated README and ROADMAP; appended AGENT_LOG and AGENT_MESSAGES. No application code, workflow, database, or production behavior changed. README test-contract wording was corrected after the first docs-only run; final verified commit `7a7b9b10` passed Tests run `53127504090` (183/183), health `53127504153`, Pages `53127503028`. |
| GEMINI-PROVIDER-RESEARCH-001 | M-04 | P2 | Done; free Gemini API is not a compliant production option for MedHooks' EEA-facing API client | Google AI Pro family credits are primary-subscriber-only; Gemini's unpaid API tier is not suitable for a public API client offered to EEA users under Google's Additional Terms. No account or API changes were made. Findings retained in `docs/AGENT_LOG.md` and `docs/AGENT_MESSAGES.md`; see Cloudflare alternative assessment. |
| CLOUDFLARE-WORKERS-AI-COMPLIANCE-001 | M-04 | P1 | Blocked for live user-image screening pending written content-rights clarification and EEA/privacy review | Cloudflare has SOC 2 Type II, ISO 27001/27018/27701, DPA and EU SCCs, but inference is global (not EU-only): GPU subprocessors include CoreWeave (US) and Nebius (England); Workers AI is not Regional Services-compatible. A more material contractual blocker exists: revised Self-Serve Subscription Agreement effective 2027-01-15 requires necessary rights to provide Customer Content and warrants Customer Content does not infringe third-party rights; this conflicts with sending suspected infringing textbook scans to the model unless Cloudflare confirms the moderation/enforcement use is permitted in writing or counsel identifies a lawful/contractual route. Before any live images: written Cloudflare clarification, controller transfer/legal-basis assessment, privacy notice update, and image-derived PII preflight; never transmit patient-identifiable images/PHI. Full assessment: `docs/cloudflare-workers-ai-review.md`. No live user data sent. |
| CLOUDFLARE-WORKERS-AI-POC-001 | M-04 | P1 | Ready for owner account setup; synthetic/public-domain POC only, not started | On Workers Free, test `@cf/meta/llama-3.2-11b-vision-instruct` with synthetic/public-domain images only. Owner must create/confirm Free account, confirm model entitlement and 10,000-neuron daily quota, and explicitly accept Meta Llama 3.2 licence/AUP. No card, Workers Paid plan, AI Gateway credits, paid fallback, live user uploads, or production secret. Build accuracy/false-positive test set and record neuron usage/latency. Do not test suspected real infringement against Cloudflare until CLOUDFLARE-WORKERS-AI-COMPLIANCE-001 obtains written clarification of the non-infringement warranty and screening use. |
| IMAGE-METADATA-COPYRIGHT-001 | M-04 | P1 | Implemented in Solo; embedded metadata tests and exact image-reuse tests added; Tests #53144429070 passed 188/188; health #53144428966 passed; Pages deployment pending; production Edge Function deployment pending | Bounded local PNG tEXt and JPEG comment/EXIF rights-marker inspection plus exact cross-contributor SHA-256 image-reuse detection are integrated into submission and patrol source. Raw metadata values are not persisted; compatible CC BY-SA 4.0/CC0/public-domain metadata is not flagged absent explicit restrictions. Positive, negative, malformed and unsupported-format fixtures pass. No external transmission, OCR claim, or automatic action. Parent: COPYRIGHT-SCREEN-001. |
| IMAGE-REVIEW-EVIDENCE-001 | M-04 | P1 | Implemented in Solo; signed previews and redacted metadata/OCR/PII/layout/exact/perceptual evidence are available; production deployment and live moderator acceptance pending | Moderator-only image evidence uses short-lived signed previews, redacted OCR/metadata/QR/layout/PII signals, aggregate metrics, and links to exact-byte or perceptually similar posts. Raw OCR text, QR payloads and private image hashes are not displayed. Human moderators retain decision authority. Parent: COPYRIGHT-SCREEN-001. |


| EDGE-FUNCTION-DEPLOY-001 | M-04 | P1 | Manual guarded workflow implemented; not run (requires owner dispatch and secret) | Add a manual-only, explicit-confirmation GitHub Actions deployment for only `submit-mnemonic` and `mnemonic-patrol`. Use the repository root and Supabase CLI local bundling so shared `../_shared` imports resolve. Require `SUPABASE_ACCESS_TOKEN`; pin CLI major v3; run `npm test`; no push/schedule trigger, no secrets changes, no schema migration, no patrol invocation. Deployment remains a separate owner-triggered production action. |

| IMAGE-OCR-001 | M-04 | P1 | Implemented in Solo; synthetic OCR/PII detection passed at 1.56 MP and 5.04 MP in isolated Edge Runtime v1.85.0; no-match remains incomplete because confidence/non-text PII coverage is unavailable; representative corpus and production deployment pending | Bounded local Xberg WASM OCR supports PNG/JPEG/WebP within 3.6 MB, 6 MP, 12k OCR characters and an 8-second wall-clock soft budget. OCR text is ephemeral and only redacted signals are returned. The WASM output has no usable confidence score, so no-match/uncertain/failed extraction remains incomplete, never clear. Hosted CPU-budget validation and production deployment remain separate gates. Parent: IMAGE-CONTENT-SCREEN-001. |

| IMAGE-PII-PREFLIGHT-001 | M-04 | P1 | Partial; remains required for any future external image processing, but is no longer a blocker to the manual-only image MVP | Local OCR/face/QR/barcode checks must fail closed and retain only redacted signals. Current evidence: OCR-only synthetic PII proof passes with zero network; face derivatives 9/12 from two correlated photos with intermittent cold CPU failures; barcode matrix 11/12 synthetic formats with UPC-E unresolved; combined OCR/visual worker still CPU-limited. No-match is not clearance. For the MVP, image-bearing content stays private and pending human review, with no external image transfer. Do not keep repeating the combined pipeline merely to satisfy an external-vision gate that the MVP does not use. Parent: IMAGE-LOCAL-REVIEW-MVP-001. |

| IMAGE-LAYOUT-DETECTION-001 | M-04 | P1 | Partial: OCR page-structure heuristics and non-page-like perceptual duplicate signals integrated; semantic commercial-illustration classification remains outstanding | Explainable OCR geometry/text-density heuristics identify page-like material. Multi-crop perceptual matching can identify some transformed copies of non-page-like diagrams/illustrations. Pixel-level region segmentation and semantic classification of commercial educational illustrations remain outstanding. Signals are triage only; resource names alone are not infringement. Parent: IMAGE-CONTENT-SCREEN-001. |

| IMAGE-REVIEW-EVIDENCE-UX-001 | M-04 | P1 | Implemented in Solo; live moderator acceptance pending | Signed image preview and redacted metadata/OCR/layout/PII/perceptual/vision states are shown separately; exact-byte and perceptual candidate post links are available. Raw OCR text, QR payloads, raw hashes and private Storage paths are not exposed. Incomplete/blocked states remain explicit and final decisions stay with human moderators. Parent: IMAGE-REVIEW-EVIDENCE-001. |

| SEMANTIC-VISION-EVALUATION-001 | M-04 | P3 | Deferred; optional post-MVP research, not a v1.0 prerequisite | No provider/model is selected or approved. Revisit only after local-first human-reviewed MVP is operational and a written owner-approved case shows why semantic vision is materially better than human review. Before any live data: exact code/weight licences and provenance, contractual rights to process suspected infringing content, EEA/privacy transfer review, image-PII controls, source-disjoint evaluation, zero-cost proof and explicit go-live approval. No live-image calls, secrets, paid fallback or deployment. Parent: COPYRIGHT-SCREEN-001 / DEC-031. |


| IMAGE-OCR-ENGINE-POC-001 | M-04 | P1 | Pinned Xberg WASM 1.5.5 passes synthetic Deno and isolated Supabase Edge Runtime v1.85.0 proof, including 1.56 MP and 5.04 MP synthetic PII fixtures plus cold/warm worker checks; no-match remains incomplete, managed-host verification and production deployment pending | The pinned MIT-licensed Xberg WASM OCR engine and bundled English model load and extract the synthetic MRN/DOB fixture in a local Supabase Edge Runtime worker. A passing container proof is not proof of managed-host CPU headroom or production deployment; test the platform's 2-second CPU ceiling before accepting the workload. Dependency notices are retained in THIRD_PARTY_NOTICES.md. |

| IMAGE-TEXT-PII-CLASSIFIER-001 | M-04 | P1 | **Deployed in bounded local Tesseract request path; synthetic production smoke passed** | Redacted-only deterministic OCR text-PII evaluator flags possible patient identifiers and DOBs. Positive matches require human review; failed/empty/low-confidence/oversized OCR remains incomplete. Raw OCR text is never returned or persisted. Synthetic OCR PII was detected locally with zero network requests. |


| IMAGE-PERCEPTUAL-DUPLICATE-001 | M-04 | P1 | Integrated in Solo as an advisory-only experimental sidecar; limited synthetic resize/re-encode/crop suite and up-to-5.62MP Edge Runtime stress fixture passed; broad labelled benchmark and production deployment pending | Bounded local ImageScript pHash/dHash fingerprints are now compared across different contributors and surfaced as review leads, not infringement findings. Synthetic resize/re-encode and center-crop variants match; a visually different fixture and same-layout/different-text page hard negative are rejected. Page-like and OCR-PII-positive images skip fingerprint storage. Evaluate precision/recall across broader synthetic/public-domain image classes before relying on thresholds. Exact SHA-256 remains the only definitive exact-byte match. |

| IMAGE-ILLUSTRATION-ANALYSIS-001 | M-04 | P1 | Planned; no visual illustration classifier implemented | Evaluate local layout/shape features for commercial educational illustrations and copied diagrams, then benchmark semantic vision only after non-text PII, contractual, EEA/privacy and cost gates. Do not flag resource names alone; human moderator decides. |


| IMAGE-VISUAL-PII-QR-001 | M-04 | P2 | Partial positive-only QR/barcode/face signals retained as advisory; full visual-PII detector recall is not a human-review MVP requirement | QR uses jsQR; non-QR formats use ZXing. QR/barcode positives block and decoded values are discarded. Latest clean synthetic barcode matrix detects UPC-A, EAN-8/13, Code 39/93/128, Codabar, ITF, Data Matrix, Aztec and PDF417; UPC-E remains no-match. Code 93 required an explicit check character in the bwip-js fixture, now passed through by the CI generator. The pinned ZXing 0.23.0 UPC-E reader has a source-level method-contract defect: it returns a numeric offset and discards the result string while the shared UPC/EAN caller expects an object containing both. Face variants detect 9/12 across derivatives of two source images; misses are portrait 90° and astronaut 50%/25% scale. These are correlated derivatives, not independent recall data. All barcode cases pass payload non-retention, zero-network and external-vision-disabled assertions. Face no-match remains unverified, and combined face/OCR execution remains CPU-budget blocked. External image processing stays disabled. Parent: IMAGE-PII-PREFLIGHT-001. |


| IMAGE-RUNTIME-RESOURCE-BENCH-001 | M-04 | P1 | Partial / failed combined acceptance: OCR-only cold proof passes at 26 ms import + 351 ms extraction with zero fetch attempts; isolated face step is intermittent (latest baseline pass, two recent cold CPU-limit failures); latest combined OCR/visual request hit CPU hard limit; direct CPU and peak RSS unavailable | Extend isolated Supabase Edge Runtime v1.85.0 synthetic-only smoke to measure cold/warm OCR, decode, QR, barcode, face detection and fingerprint resource use across representative byte/pixel tiers, plus corrupt/animated/timeout/oversized cases. The OCR file-URL WASM load is fixed by reading the pinned package's local WASM bytes and passing them directly to its initializer; standalone OCR-only probes now complete and block synthetic PII without outbound network. On an earlier run after that fix, combined samples returned at 1650 ms portrait / 1181 ms astronaut wall time, but text-PII stayed incomplete because the OCR confidence requirement is unmet. Three subsequent fresh-run combined probes (runs 53170178050, 53170425938 and 53170647574) failed to return and logs confirmed CPU soft/hard termination. The latest run 53170647574 standalone face baseline passed, but two immediately preceding cold face runs hit CPU limits; reliability is not established. Keep 1.5 s soft / 2 s hard CPU and 256 MB memory unchanged. Wall time is not CPU time; post-run memory is not peak memory. Parent: IMAGE-OCR-001 / IMAGE-CONTENT-SCREEN-001 / IMAGE-FACE-DETECT-001. |
| IMAGE-TFJS-DEPENDENCY-AUDIT-001 | M-04 | P1 | Initial audit: current face-detection package resolves MediaPipe, TFJS WebGL and converter peers plus deprecated transitive packages; a narrower @tensorflow-models/blazeface 0.1.0 candidate identified but not A/B tested | Audit the offline BlazeFace dependency graph and Edge Runtime resource cost. The current `@tensorflow-models/face-detection@1.0.3` declares MediaPipe face_detection, TFJS WebGL, converter and core peers; CI Deno logs confirm all are downloaded/initialized, along with deprecated `rimraf@3.0.2`, `glob@7.2.3` and `inflight@1.0.6`. Candidate `@tensorflow-models/blazeface@0.1.0` (Apache-2.0) declares only TFJS converter/core peers, but defaults to a 128×128 model and its own decoder, unlike the current 192×192 full-range sparse model. Measure actual bundle/module graph, cold initialization, combined OCR+visual CPU/wall time and memory under existing limits. A/B the narrower candidate only against the source-disjoint corpus; do not switch on dependency count alone. Parent: IMAGE-FACE-DETECT-001 / IMAGE-RUNTIME-RESOURCE-BENCH-001. |

| IMAGE-VISUAL-PII-CANDIDATES-001 | M-04 | P2 | Local positive-only candidates retained as advisory; dependency/accuracy comparison deferred post-MVP | Evaluate local face and general-barcode candidates for licence, model provenance, telemetry/network behavior, cold-start and CPU/memory. ZXing 0.23.0 (Apache-2.0; upstream maintenance mode) remains a bounded barcode candidate. Offline BlazeFace uses `@tensorflow-models/face-detection@1.0.3`, TFJS CPU backend, full-range sparse GraphModel and local-only IOHandler with checksum verification. Two independent rights-cleared photographs are detected; derived rotation/scale/occlusion variants are now measured separately but are not independent source samples. Synthetic matrix covers UPC-A/E, EAN-8/13, Code 39/93/128, Codabar, ITF, Data Matrix, Aztec and PDF417; runtime results pending. Broad source-disjoint recall/false-positive evaluation, genuine profile positives and dependency minimization remain open. Parent: IMAGE-PII-PREFLIGHT-001. |

| IMAGE-BARCODE-DETECT-001 | M-04 | P2 | Partial positive-only QR/barcode signals retained; UPC-E and broader robustness are post-MVP, not a launch gate | Local `@zxing/library@0.23.0` scans UPC-A/E, EAN-8/13, Code 39/93/128, Codabar, ITF, Data Matrix, Aztec and PDF417 after bounded resize; QR remains on jsQR. CI-only bwip-js 4.11.4 PNG fixtures are generated independently of the decoder. Latest isolated run detected 11/12 formats. Code 93 now decodes after the generator passes `includecheck: true` through to bwip-js; regression coverage verifies the option is forwarded. UPC-E remains no-match under all-format and expected-format-only ZXing reads; multiple valid-looking candidate inputs also fail. Source inspection of pinned tag v0.23.0 found `UPCEReader.decodeMiddle()` discards the `StringBuilder` containing digits/check data and returns only a number, while `UPCEANReader.decodeRow()` expects `{rowOffset, resultString}`. See https://github.com/zxing-js/library/blob/v0.23.0/src/core/oned/UPCEReader.ts and https://github.com/zxing-js/library/blob/v0.23.0/src/core/oned/UPCEANReader.ts. Do not patch dependency internals or silently remove UPC-E without a reviewed local fork/alternate-decoder plan and independent tests. All 12 cases still pass payload non-retention, zero outbound requests and external vision disabled assertions. Degraded conditions and neutral hard negatives remain untested. |
| IMAGE-BLAZEFACE-OFFLINE-POC-001 | M-04 | P2 | Partial positive-only local POC retained as advisory; not required for manual-review invite launch | Pinned `@tensorflow-models/face-detection@1.0.3`, TFJS 4.22.0 CPU backend and full-range sparse GraphModel. Model JSON and weight SHA-256 are verified at runtime; local IOHandler only, no TFHub/Kaggle fetch. Earlier isolated proof detected the upstream portrait with expected box/keypoints and the NASA public-domain astronaut photograph; neutral negatives remained no-match-unverified. Latest workflow run 53170647574 standalone baseline passed, while two preceding cold fresh-worker face probes exceeded CPU soft/hard limits. Latest 12 derived variants detected 9/12; the three misses were portrait at 90° and astronaut at 50%/25% scale. No geometry retained and no outbound requests. Two source positives plus correlated derivatives are not representative recall evidence. Next: make cold initialization/inference reliable under 1.5 s soft / 2 s hard CPU / 256 MB, acquire genuine independent profile/frontal positives and educational-diagram hard negatives, measure false positives and evaluate peer-dependency footprint. |
| IMAGE-FACE-DETECT-001 | M-04 | P2 | Deferred source-disjoint face-detector robustness work; no-match remains unverified and is never clearance; not a launch gate | Positive face detections block and retain no box/keypoint data. Latest run 53170647574 completed the standalone face baseline and all 12 derived probes, but two preceding fresh cold runs hit the Edge Runtime CPU soft/hard limit. Latest derivative outcomes: portrait 90° no-match-unverified; astronaut 50% and 25% scale no-match-unverified; remaining nine detected. Inference times were ~639–803 ms. These are transformations of only two photos and are not independent subjects or a recall estimate. A genuine Library of Congress profile candidate is documented but bytes have not been acquired/evaluated. Keep no-match unverified. Do not accept the detector until cold execution is reliable under unchanged limits and a source-disjoint, rights-cleared corpus covers frontal/profile/rotated/small/distant/occluded faces, diagram/textbook images and diverse hard negatives. |
| IMAGE-FACE-CORPUS-ROBUSTNESS-001 | M-04 | P3 | Deferred post-MVP accuracy research; explicitly not a manual-review launch gate | Build a rights-cleared, source-disjoint face-PII evaluation corpus with genuine frontal and profile faces, rotated captures, small/distant faces, partial occlusions, educational diagrams and diverse hard negatives. Latest isolated run 53170647574 detected 9/12 derivatives from only two source photographs; misses were portrait at 90° and astronaut at 50% and 25% scale. Derivatives are correlated and are not independent positives. The standalone baseline passed on that run but failed CPU soft/hard limits on two other recent fresh runs. Record source, licence/rights basis, SHA-256, dimensions and per-stratum expected labels. Report detections/misses and false positives by independent source and stratum; keep transformed derivatives grouped with parent source. Do not promote no-match-unverified to clearance until predeclared accuracy and resource thresholds pass. |

| IMAGE-OCR-EDGE-INIT-001 | M-04 | P2 | Done: isolated OCR-only Edge Runtime proof passes with zero outbound fetch; local WASM loading defect fixed | The original combined probe's blocked target was `file:///xberg_wasm_bg.wasm`, not an HTTP(S) external service request. The wasm-bindgen default initializer attempted to fetch a file URL that Deno Edge Runtime cannot load. The OCR runtime now resolves the pinned `npm:@xberg-io/xberg-wasm@1.5.5` package locally, verifies and reads the sibling WASM asset with Deno filesystem APIs, and calls `init({module_or_path: wasmBytes})`; there is no remote fallback. Runtime version is `image-ocr-runtime-v1.1.0`. Latest fresh-worker proof: module import 26 ms, extraction 351 ms, zero network attempts during both phases, extraction complete, synthetic PII blocked, raw OCR text not retained, external vision false. This closes the initialization/fetch defect only; OCR confidence/coverage remains incomplete and combined visual preflight remains CPU-limited. Parent: IMAGE-OCR-001 / IMAGE-RUNTIME-RESOURCE-BENCH-001. |


| IMAGE-PRODUCTION-PRIVACY-PARITY-001 | M-04 | P0 | **Complete: production submit v19 / patrol v22 deployed and verified** | Protected rollout #53229452454 deployed both tested handlers; read-back confirms ACTIVE and `verify_jwt=true`. Production smoke #53231003573 and cleanup #53231172478 passed; final SQL audit found zero synthetic Auth users/posts/reports/known Storage objects. Text-only Moderations; external image vision disabled; every image remains private/pending until audited human approval. |
| IMAGE-LOCAL-REVIEW-MVP-001 | M-04 | P0 | **Complete: production-deployed and synthetic E2E verified** | Local OCR is redacted-only; QR/barcode payloads are discarded; perceptual results are advisory; face is `not_configured` and cannot clear. External image vision remains disabled and every image post stays pending/private until audited human approval. Production synthetic smoke and cleanup passed. |
| IMAGE-SCREENING-INVITE-LAUNCH-001 | M-04 | P0 | **Engineering checkpoint complete; owner-led manual browser E2E is next** | Production submit v19/patrol v22 are ACTIVE with JWT verification. Disposable browser E2E #53218912986, isolated image runtime #53228248563, production synthetic smoke #53231003573 and cleanup/audit #53231172478 passed. Next: owner manually signs in, submits text + image, verifies private/pending state, moderator preview/approval, post-approval publication and report/signal separation; then proceed to the small invite-only launch if this passes. |
| IMAGE-PRIVACY-RETRY-STATE-001 | M-04 | P1 | Implemented on Solo; regression-tested and CI-verified (233/233 tests) | An unchanged image blocked by the local-first gate persists `held_for_manual_image_review` with image SHA-256 and composite `IMAGE_PRIVACY_GATE_VERSION`. Patrol skips both immediate and periodic reprocessing while image bytes, content fingerprint and policy/runtime versions remain unchanged. Changed bytes/content or a bumped screening/privacy-gate version reopens work. Explicit force/targeted retry requires an authenticated moderator/admin, creates `image_privacy_retry_requested` in the audit trail before work starts, and bypasses the hold. Test run 53176544340 passed. |
| IMAGE-PIPELINE-SPLIT-001 | M-04 | P2 | **Deferred post-launch architecture improvement; not a first invite-only gate** | Independent detector-job orchestration is not needed for this manual-review release. Current request path is bounded local Tesseract OCR + QR/barcode/perceptual hints; face inference is deliberately deferred because its combined worker exceeded CPU limits. Image posts remain pending until human review. Revisit only after launch with measured product value. |
| IMAGE-BARCODE-WASM-POC-001 | M-04 | P1 | Planned; candidate selected for a bounded comparison, not yet integrated | Compare `zxing-wasm/reader` with existing `@zxing/library@0.23.0` using the fixed 12-format corpus including UPC-E, plus degraded images, quiet-zone/rotation/scale cases and hard negatives. Use a locally bundled, version-pinned WASM binary with CDN lookup disabled; prove zero outbound requests. Immediately discard decoded text and retain only presence/format. Record exact package/component licences and all NOTICE files. Do not replace current code until the Edge Runtime proof, privacy assertions and no-regression comparison pass. |
| IMAGE-OCR-ENGINE-COMPARE-001 | M-04 | P2 | **Closed for this release: pinned local Tesseract WASM selected** | Tesseract + vendored Apache-2.0 English model passed synthetic Edge Runtime proof (~264 ms, positive PII detected, raw OCR text discarded, zero outbound network attempts). Xberg's ~44.5 MB WASM caused the former oversized bundle. Broader precision/recall research is post-launch only. |
| IMAGE-EVAL-CORPUS-001 | M-04 | P1 | Planned; source-disjoint evaluation is the shared acceptance prerequisite | Build a versioned corpus from synthetic, public-domain, CC-permitted and explicitly permissioned assets only. Include independent face subjects and profile/rotated/small/distant/occluded cases; OCR text/PII; QR and all target barcode formats including UPC-E; textbook/page-like hard negatives; independently drawn diagrams; commercial-style illustration lookalikes; exact/transformed copies; originals and licensed works. Keep derivatives grouped by source. Record provenance, rights basis, hash and labels. Do not scrape or redistribute copyrighted textbook pages or commercial educational illustrations as test fixtures. Report per-task precision/recall, false-positive rates, abstention, confidence intervals where meaningful, and hosted runtime resource use. |
| IMAGE-TOOLING-LICENCE-AUDIT-001 | M-04 | P1 | Planning review documented; adoption-time audit remains required | Follow `docs/IMAGE-TOOLING-LICENSE-REVIEW.md`. `zxing-wasm` is the preferred permissive barcode candidate (MIT wrapper + Apache-2.0 ZXing-C++/bridge + BSD-3-Clause Zint); Tesseract.js v7 is an Apache-2.0 OCR comparison candidate with exact worker/core/traineddata/transitive notices to audit; the current TFJS face-detection code is Apache-2.0 but bundled model weights require separate provenance/licence verification. Do not adopt AGPL/LGPL/GPL alternatives without explicit owner approval and legal review. |

## Current branch handoff — 2027-01-01

Branch Solo head at documentation update: 0d8fd12f8415d18dc24381286d4b6efe6e15ce97.

### Verified
- Source tests [#53211654741](https://github.com/liorab001/MedHooks/actions/runs/53211654741): 260/260 passed.
- Health checks [#53211654746](https://github.com/liorab001/MedHooks/actions/runs/53211654746): passed.
- Latest completed disposable run [#53211220958](https://github.com/liorab001/MedHooks/actions/runs/53211220958): actual submit/patrol handlers and Storage HTTP passed, including the pending-image targeted retry refusal/no-audit assertion, successful targeted retry with one moderator-attributed audit row, and signed preview/authorization checks. Playwright failed before entering the moderator UI because Auth getUser fetch from the page to Supabase on port 54321 returned Failed to fetch.

### Current fix awaiting verification
- Commit 0d8fd12 adds scripts/moderation-browser-server.mjs. The browser now sees Supabase at the same origin (127.0.0.1:8000); a fixed upstream points only to 127.0.0.1:54321; only known Supabase API prefixes are proxied; static paths are confined to the repository root; the server binds to loopback.
- The browser signed-preview assertion now expects port 8000. This preserves the real local Supabase Auth/PostgREST/Storage operations without a fake user identity or bypassing RLS.
- Full disposable run [#53211654743](https://github.com/liorab001/MedHooks/actions/runs/53211654743) is in progress. Its result has not been verified. If it fails, get the logs and fix the first concrete failure only.

### Gates
- Gate 1 passed on #53211220958: actual submit/patrol HTTP; image scenarios; text-only regression; image egress guard; pending image targeted retry rejected with unchanged status and no audit; published image targeted retry creates exactly one moderator-attributed retry audit; incomplete/manual-review state persists.
- Gate 2 passed on #53211220958: real Storage HTTP owner/member/anonymous authorization, path traversal/foreign path rejection, 300-second signed preview fetch, no public read before approval, public read after audited approval.
- Gate 3 remains open until the same-origin proxy run #53211654743 proves moderator identity restoration and the actual browser moderation workflow. Contributor file-picker upload remains an optional extra browser check; real member image upload and submission are already covered by Storage and handler HTTP.
- Gate 4 remains not started and not authorized: production submit v18 and patrol v21 still need parity/privacy reconciliation, a migration/disclosure review, and separate explicit owner approval before any production action.

### Exact next actions
1. Inspect run #53211654743. If it passes, review browser assertions and decide whether the first invitee file-picker needs a member-browser subcase; if it fails, diagnose/fix only its first concrete failure and rerun.
2. After Gate 3 passes, prepare the production function/migration/disclosure parity diff for owner review. Do not deploy, migrate production, run a live patrol, change Secrets/providers/billing, or mutate live posts/reports/Storage without separate explicit approval.
3. Do not restart detector accuracy, face/barcode/OCR engine research, or broad benchmarking as a manual-review launch blocker.


## Latest browser state — branch 5d7b0f

Current branch baseline: 5d7b0fdb559c2d8915f035b9ca087fbbe4a80214.

- Same-origin proxy solved the browser Auth fetch failure: run #53211654743 restored the synthetic moderator identity and moderator role.
- That run next failed on the hidden/offscreen sidebar nav button. Commit 5d7b0f changes the browser test to click the visible header tab (#headerInlineNav .mod-nav-btn), which is available at the configured 1440px viewport. It uses the actual app navigation, not a direct state switch.
- Tests #53212102295: 260/260 passed. Health #53212102275 passed. Disposable run #53212102329 is still in progress at this docs update.
- Gate 1 and Gate 2 are verified. Gate 3 remains open pending full browser flow. If it fails, fix the first concrete browser failure from its logs. Do not restart the already-proven handler, Storage, or Auth work.
- The first moderator browser pass does not yet test the contributor-facing image file-picker; the real member upload and submission are already proven through handler + Storage HTTP. Decide whether to add browser-level contributor form acceptance after the moderator path is green.

## Current exact handoff — 2027-01-01 (latest code 40f56fc)

Branch `Solo`: `40f56fc659cf9150e66b6f50f103a16199201445`.

### Verified gate evidence
- Gate 1: passed on the actual HTTP handler harness, including a targeted patrol against a pending image rejected with HTTP 404, pending/unpublished status unchanged, no retry audit; approved published-image targeted retry creates exactly one moderator-attributed `image_privacy_retry_requested` record and preserves incomplete/privacy-gated image vision state.
- Gate 2: passed on real Storage HTTP, including owner-only private pending read, second-member/anonymous denial, foreign-folder upload/path and traversal rejection, moderator 300-second signed preview fetch, no public image before approval and public read after audited approval.
- Source tests #53212876728 passed (test count expected from CI log; verify exact count). Health #53212876690 passed.
- Disposable migration/handler/Storage/Playwright #53212876753 is currently in progress.

### Gate 3 browser failure and current instrumentation
- The same-origin local proxy fixed browser Auth failure; the synthetic moderator session is restored and role checked.
- The visible header moderator navigation works at the 1440px test viewport; off-canvas sidebar was the previous failure and is no longer the current issue.
- The browser reaches Manage posts, reads computed signal evidence and renders the signed private image preview. The previous browser run #53212102329 timed out after clicking the first `Record outcome` and accepting prompts, waiting for the `Needs follow-up` text.
- Earlier polling used a single signal-scope query and could conceal query/observation detail. Current commit 40f56fc queries all dispositions for that post, filters by the exact fingerprint/engine/module/policy/category, records prompt count/messages, before/after toast, card text, and console/network errors in timeout output. A changed toast can also make the polling stop and surface a UI rejection instead of waiting silently.
- Next agent should inspect run #53212876753. If it passes the first disposition, confirm the remaining three outcomes, stale-signal rejection, Hide, separate report dismissal, reporter-contact erasure, audit rows and separation of report/post/signal state. If it fails, follow the new diagnostic. Fix only the concrete issue from the diagnostic.

### Still outstanding
- Gate 3 not passed until the full moderator browser journey completes successfully.
- Browser contributor-facing image file-picker/upload has not been tested end-to-end in a member browser session; member upload and submit are already tested through real handler/Storage HTTP. Decide whether this is part of the defined invite-only acceptance contract after moderator flow works.
- Gate 4 production parity is not started/authorized. Production submit v18 and patrol v21 were previously found to contain image-transfer paths. No production deploy/migration/live patrol/live-post/report/Storage mutation/provider/secret/billing change or external image transfer without separate explicit owner approval.
- Do not restart detector accuracy/face/barcode/semantic-vision/benchmark work as a blocker. External image vision remains disabled; image-bearing posts remain private/pending until audited human approval.

## Next-agent action
Inspect #53212876753, use the actual DB/toast/console/network diagnostics, complete Gate 3 with a targeted fix, then prepare a read-only production parity diff for owner review. Keep taskflow and handoff synchronized after each meaningful change.

## Latest prompt-path patch — fb8cdff845b68d5f0f513ab48ee2e3d100e8acbf
- The prior browser failure #53212876753 reached the Manage posts card and fired only the first native outcome prompt. No disposition row, toast, console error, or failed request appeared. The next rationale prompt was not received. This indicates headless browser native-prompt sequencing/test harness behaviour or the choice-validation boundary; it did not establish a Supabase transport/RLS failure.
- Commit fb8cdff queues two prompt responses (outcome + reason) through a page-local `window.prompt` adapter in the disposable Playwright test. It still clicks the actual Manage posts outcome button and executes production page handler validation, Supabase RPC, data read-back and rerender; it asserts both expected prompt messages. No database rows are directly written by the test.
- Current disposable run: #53213472931 in progress. Check source/health run IDs via the Actions list; this commit should not be called verified until all three workflows complete.

## Current browser result — first disposition saved, test predicate corrected
- Current code before this patch: fb8cdff845b68d5f0f513ab48ee2e3d100e8acbf.
- Tests #53213472943 passed 261/261; health #53213472928 passed.
- Disposable workflow #53213472931 passed actual submit/patrol + Storage handler tests. The browser restored Auth, opened Manage posts, showed computed evidence/private preview, and used the page-scoped prompt queue. The first `needs_follow_up` outcome successfully persisted in the real `moderation_signal_dispositions` table.
- The second loop requested `confirmed_concern`, but its poll returned as soon as it saw any existing row for that signal scope; it picked up the previous `needs_follow_up` row and asserted it against `confirmed_concern`. This was a browser test bug, not a DB/RPC/authorization failure.
- Patch now waits for the current outcome value and current rationale before treating a row as this iteration's result. It also converts stale-signal and report-resolution prompts to the same test-only prompt adapter to avoid further sequential native prompt flakiness.
- Gate 3 remains open until fresh disposable CI passes all four outcomes, stale rejection, Hide and separate report resolution.

## Current execution handoff — 2027-01-02 (Solo / 410170f4b6aac9c1cc1fb45ddc5303a2cebb59c8)

### What changed
- `d5910f3` adds the missing `Approve & publish` button to each pending post in Manage posts. It uses the existing reasoned, audited publish action; no new RPC or migration.
- `b294a49` corrects the button condition to the UI-normalized status `pending`; the source status `pending_review` is mapped to `pending` before the library renderer receives it.
- `410170f` creates a dedicated synthetic `approval-member` account for the browser approval fixture. The prior fixture reused the main synthetic user after five submissions and was correctly rejected by the product throttle (HTTP 429); the rate limit was not changed or bypassed.

### Verified checks and pending gate
- Tests run #53214808453: **266/266 passed**.
- Health #53214808494: passed.
- Pages build/deployment #53214807274: pending at the time this handoff was written.
- Disposable migration/handler/Storage/Playwright run #53214808433: queued/in progress at the time this handoff was written.
- Prior run #53213472931 proved actual handlers/Storage and that the first `needs_follow_up` disposition saved through the browser UI; its later failure was the test polling the previous upsert row while expecting the next disposition.

### Next few bounded patches
1. Inspect the terminal result of #53214808433. If it fails, follow the first concrete failure; do not weaken the five-attempt/minute throttle or restart detector work.
2. Add the separate ordinary-member browser upload journey: restore a synthetic member session in a second browser context, use the actual contributor form/file picker, submit a generated image, and then inspect/decide that same post from the moderator context.
3. Add a browser check for the audited Remove action, proving reason, actor, before/after state and report independence.
4. Only after Gates 1–3 pass prepare the read-only production parity diff for submit v18 / patrol v21 and privacy wording. Stop for explicit owner approval; no production deploy, migration, live patrol, provider/secret/billing change or live-data mutation is authorized here.

### Do not repeat
- Do not revisit detector accuracy, semantic vision, face/barcode/UPC-E completeness or OCR-engine comparisons as a launch blocker.
- Do not re-run the already-passing same-origin Auth/navigation debugging unless a fresh log identifies it.
- Do not write moderation dispositions directly from a service-role browser test; the real UI, authenticated RPC, read-back and render path must remain under test.
- Do not alter the production submission throttle to accommodate the synthetic test harness.
- Do not touch production data, Storage, functions, secrets, providers or billing.

## Current execution handoff — 2027-01-02 (Solo / d02e37c51d11b2701e006fa9ff2c109f3184bd64)

### What the last full browser run proved
- Run #53215195438 passed the actual submit-mnemonic / mnemonic-patrol handler and authenticated Storage integration.
- The moderator browser reached Manage posts, showed computed evidence and signed private preview, saved all four reasoned signal outcomes through the real UI/RPC, rejected a stale-signal write, hid the signal post with audit, approved a separate pending image through the real Approve & publish modal, verified private access denied before approval and published-reader access afterward, and resolved the synthetic report while verifying reporter-contact erasure and report/post/signal separation.
- It failed only at the final console-errors assertion. The stale-signal test deliberately changes the fingerprint and the RPC correctly rejects the stale write with SQLSTATE 40001 / HTTP 500 after showing the expected Screening changed toast. The harness incorrectly treated this deliberate negative-path HTTP response as an unexpected app error.

### Latest patch and evidence
- Commit d02e37c logs a known stale-signal conflict as a warning instead of an unexpected moderator error, and explicitly whitelists exactly one browser-generated HTTP 500 message produced by that intentional stale RPC. All unrelated console errors and all failed requests remain fatal.
- Tests #53215520634 passed 268/268.
- Health #53215520569 passed.
- Pages build/deployment #53215519430 passed.
- Fresh disposable migration/handler/Storage/Playwright run #53215520586 was still in progress at handoff time. Do not claim Gate 3 passed until terminal success.

### Next few bounded patches
1. Inspect terminal result of #53215520586. If it passes, the remaining Gate 3 items are a separate ordinary-member browser upload/file-picker journey and an actual browser click for audited Remove.
2. For the member browser flow, keep the test-only moderation stub available while Playwright submits through the real form. The local Deno submit handler remains on 127.0.0.1:8781 with OPENAI_MODERATIONS_URL on 127.0.0.1:8783; the main handler harness currently closes its stub before launching Playwright. A bounded fix is to start a second test stub on 8783 from the Playwright harness after the handler harness closes its stub, while the Deno handler remains alive, and route only /functions/v1/submit-mnemonic in the same-origin browser proxy to 127.0.0.1:8781. Verify the stub sees text-only Moderations payloads; do not allow images/data URLs.
3. Use a second Playwright browser context seeded with memberSession, upload a synthetic PNG via #mediaInput, complete the real Submit form (#inputTitle, #inputHookEditor, #inputExplanationEditor, tag pill, #legalCheckbox), and verify the resulting image post remains private/pending. The moderator context should then inspect the signed preview and use the audited action.
4. Add an actual Manage posts Remove click on a synthetic post. Verify the required reason, mnemonic_remove actor, report_id null, and before/after state; assert report resolution leaves the removed post removed.
5. After Gates 1–3 pass, prepare the read-only production parity diff for submit v18 / patrol v21 and privacy wording; stop for explicit owner approval.

### Do not repeat
- Do not revisit detector accuracy, semantic vision, face/barcode/UPC-E completeness or OCR-engine comparisons as a launch blocker.
- Do not re-run the already-proven same-origin Auth/navigation debugging unless a fresh log identifies it.
- Do not write moderation dispositions directly from a service-role browser test; use the real browser click, authenticated RPC, read-back and render path.
- Do not alter the five-attempt/minute submission throttle to accommodate test fixtures.
- Do not touch production data, Storage, functions, migrations, secrets, providers or billing.

## Deferred UX and communications polish — owner-requested, non-blocking (2027-01-02)

These are **documentation-only backlog items** requested by the project owner. They are intentionally separate from the computed moderation / human moderation release gates. Do not start implementation while working on the current moderation patch series unless the owner explicitly reprioritizes them. No production, delivery-provider, or account configuration changes are authorized by recording these tasks.

| Task ID | Area | Priority | Status | Scope / acceptance notes |
|---|---|---:|---|---|
| UX-LOGIN-LOADING-001 | Authentication UX | P2 | Implemented on Solo; owner browser verification pending | Added an immediate branded post-login activity screen with identity/library stages, a non-numeric indeterminate animation, a slow-connection option to continue browsing, retry after failure, and reduced-motion support. |
| UX-SUBMISSION-LOADING-001 | Contribution UX | P2 | Implemented on Solo; owner browser verification pending | Added shared staged feedback for private image upload, server validation/review checks, and library refresh. Submission is single-flight, the submit button stays disabled while saving, failures preserve the form, and reduced-motion behavior is supported. |
| EMAIL-BRAND-AVATAR-001 | Automated email identity / branding | P2 | Deferred / discovery needed | Give MedHooks automated emails a recognizable profile picture / sender identity. First inventory the current sender/domain/provider and templates, then distinguish (a) an avatar shown by the recipient's mail client, which may depend on provider/client account or domain-level mechanisms, from (b) a logo/avatar embedded in the email header as a reliable fallback. Recommend the lowest-maintenance option compatible with the existing sender and delivery setup. Do not change provider, DNS, sender identity, secrets, or billing without explicit owner approval. Acceptance: documented implementation choice, square brand asset with appropriate dimensions/format, consistent appearance across account, moderation and notification emails, and rendering tested in representative clients. |
| DEMO-REFERENCE-LINKS-001 | Demo content policy | P2 | **Production complete: seven curated demos updated and verified** | Seed content omits source URLs. Production cleanup migrations are applied; read-back confirms all seven curated demo explanations have no `Reference:` footer or URL and retain the educational text. The moderation note identifies them as educational summaries, not AI medical-accuracy reviews. |

### Sequencing / boundaries
1. The owner explicitly authorized implementation of UX-LOGIN-LOADING-001, UX-SUBMISSION-LOADING-001, and DEMO-REFERENCE-LINKS-001 on 2027-01-02. Keep these improvements separate from the human-moderation release acceptance gate.
2. EMAIL-BRAND-AVATAR-001 remains deferred and explicitly out of scope; do not change email sender identity, provider, templates, DNS, secrets, or branding.
3. Owner-led browser verification of login loading, text submission, and image submission remains outstanding before the invite-only launch.
2. When scheduled, inspect the current login and submit flows before choosing animation or implementation details; reuse a shared loading-state pattern if it fits both.
3. For email avatar work, inspect the existing automated email templates and sender setup before deciding between embedded branding and provider/client avatar mechanisms.
4. For demo links, make the default rule explicit first; review existing examples in a separate content-only pass with a change list before editing any records.
5. This entry records requests only. No UI, email, demo data, production or provider changes were made.

## Current execution handoff — 2027-01-02 (Solo / 4353144056d5b5b4cd7ad27d7b49cf7f7302bbee)

### Verified
- Moderator browser journey passed in disposable #53215520586: authenticated moderator navigation, computed evidence/private preview, all four reasoned signal outcomes, stale-signal conflict, Hide, image approval/private-to-public transition, report dismissal, reporter-contact erasure, and report/post/signal separation.
- Direct Hide→Remove browser journey passed in #53215892945 with reason, actor, null report linkage, hidden→removed audit before/after state, and removal surviving unrelated report resolution.
- Source tests #53217746479 passed 271/271; health #53217746577 passed; Pages #53217745558 was pending.
- Previous member-browser run #53217060510 passed handler/Storage but failed at the contributor page's rich-text editor: #inputHookEditor was reported not visible after opening Submit.

### Current member-browser implementation and diagnostic
- Commits 9bba6e8 and cfd9286 add scripts/moderation-browser-member-journey.mjs and wire it into the existing browser run. It uses a separate synthetic ordinary-member session, the real #mediaInput PNG file picker and Submit form, real Storage upload under the member path, and the actual local submit-mnemonic function.
- scripts/moderation-browser-server.mjs forwards only exact /functions/v1/submit-mnemonic requests to 127.0.0.1:8781; Auth/REST/Storage remain routed to disposable Supabase on 54321.
- The member helper starts a loopback-only Moderations stub at 8783 after the handler harness closes its initial stub. It rejects image material, returns a synthetic text-only result, and asserts exactly one text-only moderation call for the member upload.
- The moderator browser then inspects the same member-uploaded image via signed preview and uses the existing audited Approve & publish action.
- 08c13ce adds computed style, dimensions, and ancestor-chain diagnostics for the hidden submit editor. 4353144 adds the new helper path to .github/workflows/migration-validation.yml so helper edits trigger disposable acceptance; a source regression test enforces this.

### Current validation
- Fresh disposable run #53217746570 is in progress. Do not infer success from source tests. If the editor is still hidden, use the emitted editorState, activeTab, auth status and toast to fix the specific view/editor state. Do not set styles or inject text directly to bypass the real form.
- Current source tests #53217746479: 271/271. Health #53217746577: pass. Pages #53217745558: pending.

### Do not repeat
- Do not revisit detector accuracy, semantic vision, OCR/barcode/face recall or provider selection as launch blockers.
- Do not weaken the five-attempt/minute submit throttle.
- Do not write member submissions directly through HTTP/service-role in place of the real browser form; that was the coverage gap this patch is closing.
- Do not allow image bytes/data URLs into the text Moderations stub or external vision provider.
- Do not touch production functions, migrations, data, Storage, secrets, providers or billing.
- After the member-browser run passes, perform the remaining launch-readiness read-only review and prepare the production parity diff for submit v18 / patrol v21; stop for explicit owner approval.

## UX-LOADING-ANIMATION-001 — branded MedHooks loading animation (2027-01-02)

- Owner approved the custom hook/ECG splash prototype for production integration.
- Replaced the previous abstract orbital loader in the shared login/submission activity overlay with the branded animated scene.
- The stethoscope and hook remain one rigid, unjointed SVG assembly. The ECG uses the owner's exact supplied path, scaled proportionally, with short teal extensions. MedHooks wordmark sits below with clear spacing.
- Navy droplets are individually generated SVG paths whose outlines remodel every animation frame and whose orientation follows instantaneous velocity. The ECG remains stationary; only the droplets/crown and rigid logo assembly animate.
- Animation runs with requestAnimationFrame only while the overlay is visible and stops when hidden. Reduced-motion mode disables particle motion. Existing auth/submission messages, slow/error/retry/dismiss states, and submission duplicate guard are retained.
- No moderation logic, backend functions, policies, secrets, migrations, data, or email branding changed.
- Follow-up: verify live deployment and owner-led real-account login/submission experience. Treat logo hook geometry/colors as provisional reconstruction until replaced by verified vector trace.


## POST-SCREENING-COVERAGE-001 — overall screening coverage in exports (2027-01-02)

- Add a compact coverage summary to every exported moderator screening report.
- Count saved policy-module statuses as Complete, Incomplete, or Not configured; keep Not applicable visible but excluded from applicable-check totals.
- Treat missing, unknown, failed, and unrecognized statuses conservatively as Incomplete. If no module breakdown exists, explicitly state that coverage cannot be calculated.
- Show positive findings separately from coverage: a completed check can still produce a finding requiring human review. Do not present coverage as a clearance score.
- Regression coverage added for status classification, unknown-state fallback, missing breakdown, and separate positive findings. Frontend-only; no backend, production data, provider, secrets, or hosting changes.


### POST-SCREENING-COVERAGE-001 verification

- Source/tests/docs are committed on `Solo` at head `a66b7a3def606ac9757324d3cb626b7dc3e17f35`.
- GitHub Actions Tests #53284966217 passed **283/283**; MedHooks health checks #53284966363 passed; GitHub Pages deployment #53284965403 succeeded on the same head.
- This confirms the frontend update was deployed through the primary GitHub Pages path. Netlify was not used.


## SCREENING-FOLLOW-UP-001 — moderator queue for incomplete screening (2027-01-02)

- **Status:** Implemented on Solo; Tests #53286417623 passed and health checks #53286417649 passed. GitHub Pages deployment status not independently confirmed in this run.
- **Queue taxonomy:** Category 2 (Automated review) takes precedence whenever there is an unresolved positive detector finding or legacy automated moderation/copyright flag. Category 3 (Screening follow-up) is only for posts with one or more failed/incomplete policy modules and no open positive finding. A positive finding remains Category 2 even when other modules are incomplete. A signal already dispositioned as false-positive/corrected does not keep reopening Category 2; any remaining incomplete modules can then place the post in Category 3.
- **UI:** Added a dedicated Screening follow-up tab/count to Moderator Queue. It reuses the Manage posts card renderer and actions, filters to Category 3 only, and labels those cards with the number of incomplete checks. Existing broad failed/incomplete filter remains available as a diagnostic filter.
- **Safety:** No auto-hide, auto-remove, auto-flag, report creation, or publication change. Incomplete checks remain uncertainty, not a positive finding or clearance.
- **Verification:** Regression coverage added for queue visibility and Category 2 precedence. Run the full test suite, health checks and GitHub Pages deployment on Solo. Do not use Netlify or mutate production backend/data.


### UX-LOADING-VIEWPORT-001 — Center loading screen and prevent scrolling
- **Status:** Implemented on `Solo`; automated verification and GitHub Pages deployment pending.
- **Requirement:** The shared login/submission loading overlay must occupy the viewport, keep the full branded animation and MedHooks title centered and visible, and prevent both overlay and background-page scrolling.
- **Implementation:** Replaced vertical overlay scrolling with a fixed viewport-sized, overflow-hidden layer; sized the scene against viewport height on desktop and mobile; lock document scrolling while visible and restore it when hidden.
- **Scope:** Preserve animation, login/submission stages, retry/dismiss actions, accessibility and reduced-motion behavior. No moderation, backend, production data, email branding, or Netlify changes.
- **Verification:** Regression assertions added for viewport sizing and scroll-lock lifecycle. Run full tests, health checks and GitHub Pages deployment on `Solo`.


## PATROL-ZERO-WORK-002 — distinguish current screening from deferred images (2027-01-02)

- **Status:** Implemented on Solo; Tests #53286918125 passed and health checks #53286918159 passed.
- A patrol with zero selected posts no longer labels every published post as up-to-date. It reports `totalPublished`, `upToDate`, `deferredForManualReview`, and `deferredForProviderQuota` separately.
- The moderator toast now includes the published total, current count, deferred counts, and backend explanation when `checked === 0`. Zero signals are not presented as clearance.
- This is a reporting/observability correction; it does not force-rescreen posts, bypass manual-review/privacy gates, or change screening policy.
- Supabase Edge Function `mnemonic-patrol` deployed successfully to production project `nyfmtjewncporixcowcf` as version 23 (`verify_jwt=true`). Deployment used the exact Solo source and all 13 transitive local dependencies. Netlify not used. GitHub Pages frontend deployment for the toast change is not independently confirmed.


## AUTOMATED-REVIEW-QUEUE-001 — make Category 2 review-required posts directly actionable (2027-01-02)

- **Priority:** P1. **Status:** Implemented and regression-verified on `Solo`. **Owner:** project engineering agent.
- **Problem:** Category 2 posts are recognized by the Manage posts `Automated review signals` filter, but there is no dedicated, counted top-level Moderator Queue tab for them. A post whose saved policy envelope says `review_required` with zero recorded signals can therefore be technically classified as Category 2 yet remain undiscoverable without manually opening Manage posts and changing a filter.
- **Scope:** Add an **Automated review** tab and live count alongside Reports and Screening follow-up. It must route to the existing Manage posts card renderer filtered to Category 2; retain Category 3 as a separate incomplete-only queue. On opening Moderator Queue, load the moderator library and show an actionable in-panel notice when Category 2 items exist, so the owner does not have to discover or manually select a filter. Ensure the Category 2 predicate includes unresolved positive signals, legacy flags, and an explicit `policy_screening.review_required` state even when the signal array is empty. Keep human dispositions authoritative: false-positive/corrected signals close only their exact version and must not be re-opened solely by a stale aggregate when versioned signals exist.
- **Acceptance:** (1) A post with positive findings and incomplete modules appears in Category 2, never Category 3. (2) A post with `review_required=true`, zero recorded signals, and incomplete modules appears in Category 2 and is included in its visible count. (3) A post with incomplete modules but no positive finding or review-required state appears in Category 3. (4) False-positive/corrected dispositions do not reopen Category 2 for a versioned signal envelope. (5) Cards expose existing evidence/export and audited moderation actions. (6) No automated visibility, report, flag, or sanction side effects. (7) Full `npm test`, health checks, and GitHub Pages deployment pass on the same `Solo` head.
- **Implementation:** Added a counted Automated review tab, automatic moderator-queue-entry library load, and an in-panel actionable notice with a Review now action whenever Category 2 items exist. Category 3 remains separate. The existing predicate already treated `policy_screening.review_required=true` with zero signals as Category 2; the defect was discoverability, not category computation.
- **Verification:** Latest full regression suite #53297895795 passed 294/294 on `Solo` head `218438d17406350b6b218dcc25feb50ae17ebafa`; health #53297895691 passed; GitHub Pages deployment #53297894861 succeeded. This includes the Category 2/3 precedence and discoverability regression tests. No production backend/data/function changes.
- **Constraints:** Frontend/test/docs only unless source inspection proves a backend contract defect. Do not run live patrol, mutate production data/Storage, deploy Supabase functions, change secrets/providers/billing, or use Netlify. GitHub Pages on `Solo` remains primary.

## SCREENING-COVERAGE-PROGRESSION-001 — improve screening coverage without gating small-group launch (2027-01-02)

- **Priority:** P1 engineering track, explicitly **not a launch blocker**. **Status:** Phase 1 OCR-confidence integration implemented on Solo; verification pending.
- **Owner requirement:** Screening coverage must improve incrementally as an additive moderation capability. The invite-only/small-group launch must not wait for every detector, every historical post, 100% coverage, semantic vision, or medical-accuracy automation to be complete.
- **Launch boundary:** Preserve the existing launch safety baseline and manual moderator authority. Text-only submissions continue through the existing required safety/copyright gate. Image-bearing submissions remain private/pending until an authenticated human moderator approves them; no new detector may silently publish, hide, reject, report, flag, strike, or ban. An incomplete optional detector must not become a new global launch prerequisite. No launch-gate relaxation is implied.
- **Coverage taxonomy:** For every module, distinguish (a) complete, (b) complete with a positive advisory finding, (c) retryable incomplete, (d) unavailable/not configured, and (e) intentionally human-only. Retryable checks should be retried through bounded, explainable local paths. Not configured must never be shown as clear. Human-only is an explicit terminal outcome for that check, not a forever-retrying failure.
- **Phase 1 — OCR confidence (active):** Use Tesseract word-level confidence exposed by the pinned WASM library; derive a conservative lower-decile score from at least three usable words; pass that score to text-PII preflight. Keep positive PII detections actionable even at low confidence; low/missing confidence with no signal remains incomplete. Never persist raw OCR text or word boxes. Add synthetic runtime proof and regression tests.
- **Phase 2 — OCR retry/preprocessing:** Benchmark bounded local preprocessing variants (orientation, contrast/thresholding, resize/crop as appropriate) against synthetic/public-domain fixtures. Retry only when the first pass is incomplete and within CPU/memory/time limits. Record attempts/version/reason, not OCR text. Do not mark complete solely because a retry ran.
- **Phase 3 — local visual PII:** Evaluate local face and barcode detectors, including model/code/weight licence, provenance, edge-runtime CPU/memory/size, synthetic precision/recall, and privacy behavior. QR/barcode payloads must be discarded. Keep unvalidated detectors explicitly unavailable.
- **Phase 4 — image safety/content triage:** Evaluate local-first image-safety and page/illustration triage. External image transfer remains disabled unless the owner explicitly approves the exact provider, model, privacy/retention terms, region, and cost.
- **Phase 5 — specialist advisory policies:** Add medical-accuracy and dedicated spam/abuse only with separate evaluation, versioning, evidence and uncertainty. Medical accuracy remains advisory and requires human source verification.
- **Acceptance for each phase:** synthetic/public-domain tests; bounded resource use; explicit status and version; privacy-safe evidence; no raw OCR/QR/face data persistence; no publication or sanction side effects; no new small-group launch dependency; full regression, health checks and Pages verification on the same Solo head.
- **Current Phase 1 implementation:** image-ocr-screening.mjs exports summarizeOcrWordConfidence, using Tesseract's per-word confidence and a lower-decile aggregate (minimum three usable words). image-ocr-runtime.ts v2.1.0 supplies this score to text-PII screening and reports only the aggregate. Manage posts now exposes a per-post Retry local checks action only for published image posts with incomplete retryable local modules; it calls the existing authenticated targeted patrol path with that post ID, which audits the retry before work starts. Human-only image-content checks and not-configured detectors are not offered as retryable. Tests cover confidence aggregation, launch-gate independence and targeted retry routing; runtime smoke verifies the local OCR path.
- **Constraints:** Do not deploy Supabase functions, run live patrol, mutate production data/Storage, enable external vision, change secrets/providers/billing, or use Netlify as part of this phase without separate explicit approval. GitHub Pages on Solo remains primary.


### SCREENING-COVERAGE-PROGRESSION-001 implementation addendum — 2027-01-02

- Phase 1 is CI-verified: 289/289 regression tests passed on final code head cf033f8f7e7a31de1b54866e25c916962b8f55d3; health checks and GitHub Pages deployment passed. The local image inspection runtime proofs, local image policy envelope integration, and isolated Tesseract release-gate proof passed on the preceding OCR-code head c6f32cdfd71837ce0d234362199d92adeeda27e3.
- Added per-post Retry local checks in Manage posts for published image posts with incomplete retryable local modules (OCR, text/non-text PII, geometry, perceptual duplicate). The action uses the already deployed authenticated mnemonic-patrol postIds targeted retry path; pending/unpublished posts are not eligible. It does not retry not_configured or intentionally human-only external image-content checks.
- Next acceptance: authenticated moderator opens a Category 3 post, clicks Retry local checks, verifies the targeted patrol checks only that published post, sees one actor-attributed retry audit, and inspects the refreshed screening report. No live retry has been executed by this engineering patch.
- Production Supabase functions were not changed by this patch. Read-only Supabase function listing shows mnemonic-patrol v23 ACTIVE with verify_jwt=true; prior task log records that v23 was deployed from the Solo source with targeted retry support. No production patrol was run here.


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


## PRIVACY-LEGAL-AUDIT-001 — comprehensive privacy, data-handling, and legal statement audit (2027-01-02)

- **Priority:** P0; **Mission:** M-04; **Status:** Statements updated and verified (`9749ff2bc0d51f8d6e376319b33649fff272d916`); technical fixes queued below for engineering agent per owner read-only code rule; **Owner:** Antigravity audit session.
- **Scope:** Read-only audit of live Supabase database schema/RLS/grants/cron/Edge Functions, GitHub Actions backups/workflows, frontend browser storage/subprocessors, and third-party licensing; cross-matched against `Terms & Policies` (`view-legal`), `CONTENT-LICENSE.md`, and `docs/moderation-policy.md`. Updated only the legal/privacy statements (and matching policy-text assertion in `tests/cloud-integration.test.js`) in plain, reader-focused language; zero technical application, Edge Function, database, or Storage mutations.
- **Statement updates completed (`9749ff2bc0d51f8d6e376319b33649fff272d916`):** Added 16+ minimum age eligibility, confidential/recalled live-exam prohibition, plain-English "as-is" beta warranty & liability limitation (preserving mandatory statutory rights), complete third-party processor disclosures (Cloudflare Turnstile & `cdnjs`, `esm.sh`, GitHub Actions 28-day encrypted backups, active Resend welcome/deletion/moderation emails), full browser local-storage disclosure, explicit delete-all-posts default on account deletion vs. soft-removal on single-post deletion, and an interim transparency note regarding image folder prefixes on anonymous image posts.

### Technical follow-ups discovered during `PRIVACY-LEGAL-AUDIT-001` (for engineering agent — not modified during audit)

- **`PRIVACY-ANON-IMAGE-PATH-001` (P0 — Privacy / Anonymity):** `private.sync_public_mnemonic_projection()` copies `NEW.image_path` (`<author_id>/<uuid>.webp`) verbatim into `public.published_mnemonics.image_path`, and `backend/supabase-client.js` mints signed URLs from that path. For published anonymous posts with images (1 live row currently affected), this exposes the contributor's account UUID in the public projection/image URL and allows cross-linking with attributed image posts by the same author. Engineering fix: store or copy approved published images under a non-identifying object key (or proxy without `<author_id>`) and rotate the existing published anonymous image path.
- **`PRIVACY-CLOUD-IDB-CACHE-001` (P1 — Shared-Device Privacy):** `persistAppState()` in `MedHooks - Community Mnemonics Hub Prototype.html` writes `state.mnemonics` to browser `IndexedDB` (`medhooks_local_db`) on bookmark, share, and Anki export actions even when `cloudMode === true`, and neither `SIGNED_OUT` nor `confirmAccountDeletion()` clears `IndexedDB`. When a moderator is signed in, `state.mnemonics` includes real author identities of anonymous posts and internal flag reasons. Engineering fix: make `persistAppState()` / `hydrateAppState()` no-ops in `cloudMode`, disable the demo JSON backup export in `cloudMode`, and clear local IndexedDB state on sign-out and account deletion.
- **`LEGACY-POST-LICENCE-001` (P1 — Content Licensing Hygiene):** Read-only aggregate SQL check found 3 early non-demo (`is_demo = false`) published posts from `2026-12-31` with `license_accepted_at IS NULL` and `legacy_rights_reconfirmed_at IS NULL` (including 1 image post). Have their active contributors re-save/reconfirm via Edit (which records `license_accepted_at` truthfully) or unpublish them if they were early test posts.
- **`OPS-SOURCE-PARITY-002` (P1 — Repo / Production Parity):** (1) Active production Edge Function `send-welcome-email` v1 is not checked into `supabase/functions/` or `supabase/config.toml` and hardcodes single-origin CORS (`https://medhooks.app`) instead of the standard `allowedOrigins` set. (2) The 4 latest applied migrations in live `supabase_migrations.schema_migrations` (`20270102000834`, `20270102000848`, `20270102083815`, `20270102083833`) have different filename timestamps in `supabase/migrations/` (`20270101020000`, `20270101030000`, `20270102090000`, `20270102090100`); reconcile filenames per `DEC-003` before the next migration or restore drill.
- **`STORAGE-QUOTA-GUARD-001` (P2 — Abuse & Backup Resilience):** `storage.objects` INSERT policy `"Members upload own images"` does not check `NOT (is_suspended OR posting_blocked)` and enforces no per-user object count or orphan-file cleanup; ~12 unreferenced 4.5 MB uploads could trip `backup.yml`'s 50 MiB encrypted artifact limit.
- **`RETENTION-REMOVED-POSTS-001` (P2 — Data Minimization):** (1) Author-deleted (`delete-mnemonic`) and moderator-removed posts remain `status = 'removed'` in `public.mnemonics` indefinitely unless the entire account is deleted; add a bounded retention window (e.g., 24 months, or immediate hard-delete for unflagged author deletions without moderation history) to `private.cleanup_medhooks_retention()`. (2) In `public.claim_moderation_notification_batch`, set `recipient_email = NULL` when marking `attempts >= 20` rows `failed` so erasure does not wait for the 7-day safety cron.
- **`ANKI-CSP-CDNJS-001` (P2 — CSP / Functional Alignment):** `anki-export.js` loads `sql.js` from `https://cdnjs.cloudflare.com`, which is omitted from `<meta http-equiv="Content-Security-Policy">`, causing browser `.apkg` exports to fail CSP and silently fall back to `.txt` without images. Prefer vendoring `sql.js` locally (eliminating an external CDN request) or updating CSP.

### OCR confidence interpretation follow-up — SCREENING-OCR-CONFIDENCE-INVESTIGATION-001 (2027-01-02)

- Status: API/data-format verification complete; image-specific interpretation of the saved 0% result remains conservatively incomplete.
- Owner E2E result: after general screening, owner clicked Retry local checks for published post 2c3228e7-e1c6-4195-98ae-7ed43cc5b03b (Prevotella Spp.). Fresh report at 2027-01-02T11:53:55.787Z records OCR runtime image-ocr-runtime-v2.1.0, extraction complete (75 characters, 331 ms), lower-decile word confidence 0.0%, and text-PII preflight incomplete with confidence unknown. Targeted retry successfully refreshed persisted evidence.
- Read-only DB confirmation: saved image_ocr_screening has v2.1.0, ocr_confidence_percent 0, text_pii.confidence null, no PII signals; extraction complete. Post remains published. No moderation/visibility change.
- Resolved finding: the pinned v0.11.0 API shape and decimal [0,1] scale match the adapter. The observed 0.0% is a valid numeric confidence result; the synthetic runtime proof cannot establish the exact per-word cause on the Prevotella image. No production adapter change is justified.
- Guardrails: keep 80% preflight threshold; do not lower it to force completion. Do not retain raw OCR text/word boxes, transfer images externally, run broad patrols, or change post visibility/moderation outcomes. Low/missing confidence with no positive PII match remains incomplete; positive PII signals remain actionable regardless of confidence.
- **Pinned upstream API verified:** `tesseract-wasm@0.11.0` tag `v0.11.0` defines `TextItem` as `{ rect, flags, confidence, text }`; `confidence` is documented in `[0,1]`. Its `src/lib.cpp` converts Tesseract's native 0–100 score using `iter->Confidence(level) * 0.01`. The application adapter's decimal-to-percent conversion is therefore correct; do not divide/multiply again.
- **Observed zero remains unresolved as a recognition-quality result, not an established adapter defect.** The previous smoke proof called `getText()` but did not call `getTextBoxes("word")` or record safe aggregate confidence diagnostics. The patch now exercises the real pinned API on a synthetic fixture and reports only numeric aggregates: word count, usable confidence sample count, zero-score count, min/median/lower-decile/max. Per-word text and rectangles are discarded before returning the diagnostic response.
- Added regression coverage for the full documented `TextItem` shape, decimal input scale, rejection of out-of-range values, and the exact 80% boundary (79.9 incomplete; 80 complete).
- **Verified result:** Tesseract release-gate run [#53296044470](https://github.com/liorab001/MedHooks/actions/runs/53296044470) passed against the actual pinned WASM runtime. Synthetic fixture: documented API shape valid; 4 word items / 4 valid confidence samples; 0 zero-score words; min 91.04%, median 96.4%, lower-decile 91%, max 96.64%. This demonstrates the actual API and decimal-to-percent scale, without exposing text or coordinates. Final regression run [#53296198281](https://github.com/liorab001/MedHooks/actions/runs/53296198281) passed 293/293, including an explicit valid-zero-confidence assertion; health [#53296198315](https://github.com/liorab001/MedHooks/actions/runs/53296198315) passed; Pages build/deploy [#53296043108](https://github.com/liorab001/MedHooks/actions/runs/53296043108) passed.
- **Conclusion:** no Tesseract API shape/scale defect was found, so no production OCR adapter change is justified. A numeric zero is a valid endpoint of the documented confidence scale and must remain low confidence, not be coerced to missing or raised. The Prevotella 0% result remains incomplete; the synthetic proof cannot establish the exact per-word cause on that image. No additional live retry is required for this code-level finding.
- Launch: this investigation is additive hardening and must not block invite-only small-group launch. Incomplete checks remain visible as limitations for human review.


## Human moderation workflow — current patch checkpoint (2027-01-02)

- Resumed from the append-only taskflow/handoff on `Solo`; scope is computed moderation and human moderation only. The separate privacy/legal audit stream is excluded.
- Existing synthetic Gate 3 coverage remains in place: ordinary-member real file-picker upload through the actual form and local submit handler; image remains private/pending; moderator signed preview; reasoned approval; all four computed-signal dispositions; stale-signal conflict rejection; audited Hide→Remove; report resolution/contact erasure; and report/post/signal separation.
- Re-ran the disposable acceptance after run #53296951338 exposed a harness race: the test sampled the auth header before the app's asynchronous identity refresh had updated it. Supabase session restoration and moderator role had already been verified; the header temporarily still read “Community library”.
- Fixed the harness to wait for the real app header to reflect the verified synthetic moderator identity. Added a regression assertion for this synchronization. Commits: `0f2d444805111709d74c8f6e6ffb6a15a24b853a` and `218438d17406350b6b218dcc25feb50ae17ebafa`.
- Latest verification on head `218438d17406350b6b218dcc25feb50ae17ebafa`: Tests #53297895795 passed 294/294; health #53297895691 passed; GitHub Pages #53297894861 succeeded. Disposable migration/browser acceptance #53297895737 completed but failed after the real member upload and private Storage assertions succeeded: the browser emitted one generic 404 resource-load console error. The exact URL was not captured in that run. Added response-status/URL diagnostics in commits `6c975a41925702993aa8f491c0b0f693f160fb84` and `ea6e8c1f9d98329d1e3dcb3d1f84d6c6102e86d8`; rerun #53298370405 passed. Its logs explicitly confirm `[moderation-browser-integration] passed`, including the real member-browser file picker/submit, moderator approval, private-to-public image access, all four human outcomes, stale-signal rejection, audited Hide/Remove, separate report dismissal/contact erasure, and post/signal/report separation. The generic 404 did not reproduce; the new URL diagnostics remain in place for any future occurrence.
- No production function, database, Storage, secret, provider, billing, or hosting-backup changes were made. GitHub Pages on `Solo` remains primary; Netlify was not used.
- **Next:** inspect #53297895737 to terminal completion. If it passes, mark the synthetic human-moderation workflow gate complete and give the owner the short real-account browser acceptance checklist. If it fails, fix only the exact new failure and rerun once; do not restart detector/OCR research or repeat already-passed gates.


### Follow-up — exact member-browser 404 diagnosis (2027-01-02)

- The first auth-synchronization fix worked: run #53297895737 passed handler integration, ordinary-member form submission, image file-picker upload, pending/private state, owner-only Storage read, anonymous denial, and the text-only Moderations assertion. It then failed because a browser resource returned HTTP 404 and emitted a console error.
- Added a response listener to capture status, method and exact URL for all HTTP error responses; the console assertion now includes those diagnostics. This is instrumentation only and does not suppress or whitelist 404s.
- Commits: `6c975a41925702993aa8f491c0b0f693f160fb84`, `ea6e8c1f9d98329d1e3dcb3d1f84d6c6102e86d8`. Latest source Tests #53298370422 passed; health #53298370397 passed. Disposable acceptance #53298370405 was in progress. Pages #53298369203 had not yet reached terminal status.
- Next: inspect the exact 404 URL from #53298370405, correct the specific missing/incorrect resource path (do not blanket-ignore 404s), then rerun the disposable acceptance once. No production changes.


### Final synthetic human-moderation acceptance — 2027-01-02

- **Synthetic E2E passed.** Disposable migration/browser acceptance #53298370405 completed successfully on code head `ea6e8c1f9d98329d1e3dcb3d1f84d6c6102e86d8`. The log explicitly records both `[moderation-handler-integration] passed` and `[moderation-browser-integration] passed`.
- End-to-end proof includes real synthetic ordinary-member sign-in/session, actual Submit view and file-picker image upload through the form, pending/private state, owner-only Storage access and anonymous denial, text-only Moderations stub, moderator private signed preview, reasoned approval and public access after approval, four reasoned signal outcomes, stale-signal conflict rejection, audited Hide→Remove, separate report dismissal/contact erasure, and independent report/post/signal state.
- Regression Tests #53298370422 passed; health #53298370397 passed. Pages run #53298369203 was cancelled by subsequent documentation-only pushes; latest Pages deployment #53298602040 was pending at this checkpoint. Application HTML/source was not changed by the 404 diagnostics.
- The 404 observed in #53297895737 did not reproduce on the instrumented rerun; no blanket exception was added. Exact HTTP error URLs are now captured if a future 4xx occurs.
- **Remaining release action:** owner-led real-account browser acceptance is still required: sign in, submit text and image, verify image remains pending/private, open Moderator Queue/Automated review as appropriate, inspect signed preview, approve, verify public access, and verify report handling remains separate. Do not represent synthetic acceptance as the owner's real-account test.
- No production backend/data/Storage/function/secret/provider/billing changes; no Netlify usage. OCR coverage progression remains additive and is not a launch gate.


## Closed — OCR confidence and Category 3 queue visibility (2027-01-02)

- **Owner-confirmed production UI result:** owner reports that, after opening the moderator queue, the new amber/yellow banner explicitly indicated that a post needs review. This confirms the Category 3 callout is visible in the owner's authenticated moderator session; do not treat this as merely a static-test result.
- Owner then exported a fresh Prevotella Spp. report at 2027-01-02T13:20:50.121Z. It still shows 8 complete, 3 incomplete, 2 not configured, zero positive findings, OCR extraction complete (75 characters) with lower-decile confidence 0.0%, and text-PII preflight incomplete. The post remains published. This is consistent with the earlier diagnosis; it is not a new adapter regression or a positive signal.
- **Close SCREENING-OCR-CONFIDENCE-INVESTIGATION-001 and SCREENING-QUEUE-VISIBILITY-001.** No more targeted retries, confidence API research, threshold changes, broad patrols, or queue-banner rework absent new concrete evidence.
- No human moderation disposition was made for Prevotella by this work. Do not silently approve, hide, remove, or otherwise change its status. Human inspection/decision remains the moderator's responsibility.
- **Next agent's task:** continue the remaining owner-led real-account acceptance checklist for the human moderation workflow. The banner visibility check is now complete and must not be asked again. Still verify (or ask the owner to perform, if not yet done): (1) submit a text mnemonic; (2) submit an image mnemonic; (3) confirm image remains pending/private before approval; (4) inspect the signed private preview; (5) approve with a reason; (6) verify public access after approval; (7) verify report handling remains independent. Record only steps actually completed. Do not represent synthetic CI or the banner check as completion of the whole checklist.
- Existing synthetic handler/browser E2E, regression tests, health checks and GitHub Pages deployment are green on the latest recorded Solo head. GitHub Pages on Solo remains primary; do not use Netlify. Privacy/legal audit remains owned by the other agent and is out of scope.


## Privacy-only integration checkpoint — 2027-01-02

Canonical task: PRIVACY-LEGAL-READINESS-001. Integration branch: feat/privacy-solo-integration-20270102, created directly from current Solo and ahead-only. Production branch Solo remains unchanged. No production migration, Storage mutation, Edge Function deployment, GitHub Pages release, provider/secret/billing change, or live user-data mutation was performed.

- P0 PRIVACY-ANON-IMAGE-PATH-001: all new uploads use identity-independent images/<random-uuid>.<extension> keys. The current submit-mnemonic handler validates the path format and verifies storage.objects.owner_id matches the authenticated contributor for new/changed paths. An unchanged path on that contributor's own existing post remains supported during the migration window.
- New migration 20270102121618_privacy_anon_image_storage_owner_paths.sql updates Storage INSERT/SELECT/DELETE policies and the member-write trigger. Existing Solo protections were retained: five-per-ten-minute direct-write DB throttle, forced pending review for direct member writes, demo/AI-field protections, and licence timestamp clearing. The trigger validates random keys only for inserts or changed paths so text-only edits to legacy image posts are not unnecessarily blocked while migration is pending.
- Guarded migration script scripts/migrate-image-paths-to-identity-independent.mjs is dry-run by default; apply requires explicit flags/environment gate. It copies first, rewrites the base row, verifies the published projection, and only then removes the old object. Runbook: docs/anonymous-image-path-migration-runbook.md.
- P1 PRIVACY-CLOUD-IDB-CACHE-001: cloud mode no longer persists or hydrates server content through legacy IndexedDB/localStorage state. Startup clears legacy cloud cache and fails closed on cleanup failure; sign-out and account deletion clear in-memory and persistent moderator/member state, with visible warnings if cleanup fails. Local backup/import/reset controls are unavailable in cloud mode.
- Moderator navigation now requires a resolved current cloud identity with an active moderator/admin role; stale demo/account role state is reset before cloud identity resolution.
- Synthetic handler, browser-member and production-smoke fixtures now use identity-independent paths. The old account-prefixed path remains only as a negative test proving the legacy format is rejected.

Validation:
- Regression suite: 302/302 passed, run #53306958714.
- Clean disposable Supabase migration + PostgreSQL + moderation handler + Playwright browser workflow passed, run #53306958693. Logs explicitly confirm moderation-handler-integration and moderation-browser-integration passed.
- Browser workflow covered actual member form/file-picker upload, pending/private image state, owner access, second-member/anonymous denial, moderator preview, human approval and public access after approval, plus existing report/signal/moderation behavior.
- One earlier run found a legacy account-prefixed upload path in the test harness; the harness and production smoke fixture were corrected and the latest full run passed.
- Temporary branch-only validation workflow removed after its successful run; it is not part of the proposed production change.

Current production read-only status:
- Supabase project nyfmtjewncporixcowcf: ACTIVE_HEALTHY, eu-west-1.
- 35 migrations applied through 20270102083833; privacy migration 20270102121618 is not applied.
- submit-mnemonic v20 and mnemonic-patrol v24 remain ACTIVE with JWT verification enabled.
- Aggregate read-only check still finds one active image post, one active UUID-folder path and one published UUID-folder path. The P0 leak therefore remains live in production.
- No production state was changed by this integration.

Release gates:
1. Review the draft change against Solo and obtain explicit owner approval before any merge that can trigger the GitHub Pages production path.
2. Before production migration, verify a current encrypted backup can actually be restored and the passphrase has cryptographic entropy; do not disclose the secret.
3. Production sequence requires separate explicit owner approval: verified backup → pause image uploads → apply SQL migration → dry-run inventory → owner-approved guarded Storage copy/path rewrite → verify base row and published projection → deploy tested submit-mnemonic → release frontend from Solo → synthetic production smoke → verify all paths/access → resume uploads.
4. After deployed P1 fix, owner performs same-browser moderator sign-in → sign-out → reload/IndexedDB/localStorage inspection and account-deletion cleanup acceptance.
5. Finite conditional owner checks: genuine licence reconfirmation or unpublish of three legacy posts; applicable vendor DPA/transfer terms; OpenAI API data-sharing setting; Google-OAuth-only Auth provider configuration.

Do not promote post-launch items into blockers without new concrete evidence: upload quotas/orphan cleanup, removed-post/outbox retention, moderator direct-write defense-in-depth, self-service export, Anki CSP/CDN, or broad international legal expansion. Do not reopen OCR/detector perfection. Human moderation remains authoritative.


### Draft review handoff — 2027-01-02

- Draft PR #4 opened: https://github.com/liorab001/MedHooks/pull/4
- Base: Solo at 5b57d004633c67bf6aeafb5443fafaef7ca00732. Head: feat/privacy-solo-integration-20270102 at 5b06bd80da20fc7d8f1d5320ea1c582518054fca.
- PR is open, draft, unmerged and mergeable. Do not merge automatically: Solo is the GitHub Pages production path and merge/deployment requires explicit owner approval.
- Latest branch-head regression run #53307433839 passed 302/302. Disposable migration/browser proof remains #53306958693 (passed).


### PRIVACY-LEGAL-READINESS-001 — surgical integration review update (2027-01-02)

- Focused source review completed for the new Storage helper, replacement member-write trigger, Storage policies, submit-mnemonic ownership validation, cache cleanup and legacy image migration runbook.
- Corrected the only concrete issue found in this pass: helper execution is now granted only to `anon` and `authenticated`, not `PUBLIC`. Added regression coverage for the exact privilege boundary.
- Current integration head: `9c18b98c100358a32c411b48790da23f57653341`. GitHub Actions #53308913409: 302/302 passed.
- Preserve PR #4 as draft pending the remaining review/owner release decision. Do not merge, apply the migration, mutate Storage, deploy Edge Functions or release GitHub Pages without explicit owner approval.


### PRIVACY-LEGAL-READINESS-001 — Data API compatibility refinement

- Replaced the Edge Function's direct PostgREST query to `storage.objects` with `public.medhooks_storage_object_owner_matches(text, uuid)`, a service_role-only SECURITY DEFINER boolean RPC using an empty search path. PUBLIC, anon and authenticated execution are revoked.
- Reason: local `supabase/config.toml` exposes the Storage schema, but production Data API exposure was not verified. The RPC removes that hidden environment dependency without exposing Storage metadata.
- Regression tests now assert the RPC call, absence of `admin.schema("storage")`, server-only grants and valid SQL dollar-quote delimiter.
- The earlier disposable migration/browser workflow #53306958693 passed before this final RPC adaptation. A new manual-dispatch disposable run against the final SQL/Edge Function is still required before merge. Do not claim that earlier run validates this later change.
- Production remains untouched.


### PRIVACY-LEGAL-READINESS-001 — final disposable validation on integration branch

- Scoped the existing migration-validation workflow to also run on `feat/privacy-solo-integration-20270102`; checkout now uses `${{ github.ref }}`. Solo push behavior remains unchanged.
- Current branch head: `3c6736de06afe140f7dc53e0fb3641b7def46502`.
- Tests #53309525304 passed 302/302.
- Disposable migration validation #53309525320 is in progress. Its clean migration replay, PostgreSQL integration, real handler integration and Playwright browser journey must all pass before this integration is presented as merge-ready.
- Production remains untouched.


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


## 2027-01-02 — Post-restore production privacy rollout preparation
- Fresh backup #13 and isolated restore #45 are complete and verified. Current read-only production check reconfirmed: 35 migrations applied; privacy Storage migration 20270102121618 is not applied; 2 legacy Storage objects remain; 3 published non-demo posts still lack either license_accepted_at or legacy_rights_reconfirmed_at. Existing INSERT policy still requires first Storage folder = auth.uid(), while Solo frontend now uploads to images/<random-uuid>.webp. This is a live compatibility mismatch and should be prioritized in the coordinated rollout.
- Rights exceptions are contributor-consent work, not an engineering migration prerequisite. Do not write timestamps or change content on contributors' behalf. The actual contributor must sign in and edit/re-save with the rights checkbox confirmed, or the post should be unpublished if it was only a test post. Keep these three records visible as a separate P1 task until genuine confirmation or unpublishing is verified.
- Image inventory is exactly: active published image post Prevotella Spp. (2c3228e7-e1c6-4195-98ae-7ed43cc5b03b) and a second image referenced only by removed post טסט Seven Seven (397aaa0d-7c64-433d-8ab4-88c0ea0410e4). The existing migration script selects status != removed, so it migrates only the active image; the removed-post image must remain untouched pending an explicit retention decision.
- Production sequence must be coordinated: agree maintenance window and pause uploads; apply the exact privacy Storage migration; run image migration in dry-run and reconcile expected one active candidate; then obtain separate explicit approval before applying object copy/row update/old-object cleanup. Verify projection and access before deploying/confirming the current frontend path and resuming uploads. No production mutation has been performed in this preparation step.
- Note: the latest Solo Pages deployment is successful, so the current frontend path mismatch is potentially user-visible for new image uploads until Storage policies are updated. Do not roll back unrelated moderation/OCR/privacy features. Obtain owner approval explicitly before applying the production migration or mutating Storage.


## 2027-01-02 — Production Storage migration applied; image move staged
- Owner explicitly authorized the live privacy Storage migration and image migration. Applied the exact migration SQL from the Solo privacy migration file to Supabase project nyfmtjewncporixcowcf. Supabase recorded it as version 20270102153833, name privacy_anon_image_storage_owner_paths; this tool-generated version differed from the repository filename 20270102121618. To preserve DEC-003 and restore reproducibility, renamed the checked-in migration file to supabase/migrations/20270102153833_privacy_anon_image_storage_owner_paths.sql and removed the stale pre-apply filename. Do not edit or rename this applied migration again.
- Read-only verification confirms the new INSERT policy accepts only random UUID paths under images/, DELETE checks owner or linked-post ownership, SELECT allows owner/moderator/published image access. Regex was tested: valid UUID v4 path matches; malformed two-backslash pattern does not. Existing two legacy objects and their DB references remain intact at this stage.
- Added guarded workflow .github/workflows/identity-independent-image-migration.yml. Owner must run it in dry-run mode first. Expected: exactly one active candidate (the published Prevotella Spp. image). Removed-post image is deliberately excluded. Only after dry-run output confirms exactly one candidate should owner run apply mode with confirm_live_data_change=true, under the explicit approval already given. Workflow uses SUPABASE_SERVICE_ROLE_KEY repository secret and never prints IDs/object paths.
- Three historical published posts still lack license acceptance/reconfirmation timestamps. Owner states they are the sole contributor and approves the changes, but do not write legal-consent timestamps until owner explicitly affirms they created/own or control the rights for each named post and confirm CC BY-SA 4.0 licensing. Future renewal/reconfirmation UX should combine email notice with an in-app/login prompt and require an affirmative per-post action; email/login notice alone is not consent. Existing CC BY-SA grants do not generally expire and should not be framed as requiring periodic renewal absent a specific legal reason.
- No Storage object has yet been copied/deleted/repointed; no contributor rights timestamps changed; no Edge Function deployment or Pages release performed in this step.


## 2027-01-02 — Owner's explicit legacy rights reconfirmation recorded
- Owner explicitly confirmed consent to license the three named existing posts under CC BY-SA 4.0, in response to the request to confirm they created them or control the rights. Owner has also stated they are the sole contributor.
- Read-only precheck verified all three exact records are published, non-demo, content_license CC-BY-SA-4.0, attributed to the same contributor account, and had both license_accepted_at and legacy_rights_reconfirmed_at NULL.
- Recorded the owner's explicit legacy reconfirmation by setting only legacy_rights_reconfirmed_at=2027-01-02 15:43:52.151853+00 for these exact three post IDs: MOA: Tetracyclines (47f7348e-804a-4c1a-bef0-d44a8672f342), Which benzos should be used in patients with liver disease? (84c488f1-727e-4a02-8812-fd5d16b81832), Prevotella Spp. (2c3228e7-e1c6-4195-98ae-7ed43cc5b03b). The update was constrained by exact IDs, author_id, published status, is_demo=false, CC-BY-SA-4.0, and both timestamps still NULL. Verified all three timestamps after commit.
- Did not alter original license_accepted_at, content, status, authorship, attribution, or image paths. Other anonymous/test posts were not touched.
- Future renewal workflow design: email notification plus persistent in-app/login prompt, with explicit affirmative per-post action and timestamp; notice alone is not consent. Do not frame a valid CC BY-SA grant as periodically expiring absent a concrete legal basis.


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
