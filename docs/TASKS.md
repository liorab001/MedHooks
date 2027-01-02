
### SCREENING-OCR-RETRY-UNBLOCK-001 — verification update
- **Status:** implemented; 291/291 tests passed, health checks passed, and GitHub Pages deployment succeeded on source head `cad8e86b4f60510c9fc6b4856236c89495e24ca4`. Runs: [tests #53293008718](https://github.com/liorab001/MedHooks/actions/runs/53293008718), [health #53293008743](https://github.com/liorab001/MedHooks/actions/runs/53293008743), [Pages #53293007554](https://github.com/liorab001/MedHooks/actions/runs/53293007554).
- **Still pending:** authenticated moderator must click the targeted Retry local checks control on Prevotella Spp. and export the refreshed report. The live retry cannot be executed from this session without the moderator's authenticated browser session. Do not run broad patrol.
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
| OPS-RESTORE-001 | M-05 | P1 | Done; latest restore drill #42 passed 9/9 from backup #2 | Restored fresh encrypted backup from run `53125659310` in a disposable local Supabase stack. Verified HMAC/decryption, 31 migration baseline records + all checked-in migrations, schema/data, 9/9 RLS tables, anon base-table denial, 27 published projection rows, private bucket and both real image objects, plus PostgreSQL privacy integration. Temporary files/containers were removed. |
| ORG-ARCH-001 | M-03 | P2 | Design note completed and security/privacy constraints added; awaiting owner review | `docs/org-architecture-design.md` now covers global/org-only/org-shared visibility, membership verification, delegated moderation, OIDC/account linking, RLS/Storage boundaries, 30-day exit export, zero-cost constraint, privacy exclusions, and open account-deletion policy. No schema or UI implementation. |

| BACKUP-MANIFEST-001 | M-05 | P1 | Verified in production backup #2 and restore drill #42 | Backup #2 (run `53125659310`) exported exact ordered migration versions and both private Storage objects (2/2; 1,890,965 bytes), cross-checked against `storage.objects`. Encrypted artifact HMAC/decrypt/manifest passed; artifact is ~1.93 MB with 28-day retention. Restore #42 passed 9/9 from this exact artifact. |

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

- **Priority:** P1. **Status:** Implemented on `Solo`; automated regression run pending at handoff. **Owner:** project engineering agent.
- **Problem:** Category 2 posts are recognized by the Manage posts `Automated review signals` filter, but there is no dedicated, counted top-level Moderator Queue tab for them. A post whose saved policy envelope says `review_required` with zero recorded signals can therefore be technically classified as Category 2 yet remain undiscoverable without manually opening Manage posts and changing a filter.
- **Scope:** Add an **Automated review** tab and live count alongside Reports and Screening follow-up. It must route to the existing Manage posts card renderer filtered to Category 2; retain Category 3 as a separate incomplete-only queue. On opening Moderator Queue, load the moderator library and show an actionable in-panel notice when Category 2 items exist, so the owner does not have to discover or manually select a filter. Ensure the Category 2 predicate includes unresolved positive signals, legacy flags, and an explicit `policy_screening.review_required` state even when the signal array is empty. Keep human dispositions authoritative: false-positive/corrected signals close only their exact version and must not be re-opened solely by a stale aggregate when versioned signals exist.
- **Acceptance:** (1) A post with positive findings and incomplete modules appears in Category 2, never Category 3. (2) A post with `review_required=true`, zero recorded signals, and incomplete modules appears in Category 2 and is included in its visible count. (3) A post with incomplete modules but no positive finding or review-required state appears in Category 3. (4) False-positive/corrected dispositions do not reopen Category 2 for a versioned signal envelope. (5) Cards expose existing evidence/export and audited moderation actions. (6) No automated visibility, report, flag, or sanction side effects. (7) Full `npm test`, health checks, and GitHub Pages deployment pass on the same `Solo` head.
- **Implementation:** Added a counted Automated review tab, automatic moderator-queue-entry library load, and an in-panel actionable notice with a Review now action whenever Category 2 items exist. Category 3 remains separate. The existing predicate already treated `policy_screening.review_required=true` with zero signals as Category 2; the defect was discoverability, not category computation.
- **Current verification:** Health #53288538366 passed and GitHub Pages deployment #53288536873 succeeded on commit `a6b180c2499cb98a8f6368b9e8c73d76ab2916c5`. Tests #53288538392 is still pending/queued; do not mark the task fully verified until it completes. No production backend/data/function changes.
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


## PRIVACY-LEGAL-READINESS-001 — Israel-first, internationally sound privacy readiness (2027-01-02)

- **Priority:** P0/P1 coordination task; **Mission:** M-04 + M-05; **Status:** implementation in progress; source fixes committed; CI 300/300 passed; disposable migration/browser validation passed; production unchanged; **Working branch:** `feat/privacy-legal-readiness-20270102`; **Production:** `Solo` unchanged.
- **Canonical plan:** `docs/PRIVACY-LEGAL-READINESS-PLAN.md`.
- **Product direction:** Israel-first initial community, internationally open product, one global platform. Do not fork by jurisdiction or assume that leaving Czechia removes GDPR applicability. Confirm actual controller/operator, establishment, users, targeting and processing with qualified counsel.
- **Execution order:** (0) read-only baseline/evidence; (1) `PRIVACY-ANON-IMAGE-PATH-001` P0; (2) `PRIVACY-CLOUD-IDB-CACHE-001` P1; (3) `OPS-SOURCE-PARITY-002` P1; (4) `LEGACY-POST-LICENCE-001` owner action; (5) P2 storage/retention/Anki fixes; (6) Israeli legal review and GDPR/jurisdiction assessment.
- **Release effect:** P0 anonymous image-path leak and P1 cloud-mode IndexedDB exposure become concrete invite-only release blockers. Existing owner-led browser E2E and the frozen image moderation release contract remain required. Do not reopen detector research, semantic vision or unrelated feature work.
- **Safety:** separate working branch only. No merge/push to `Solo`, Pages release, Supabase production deployment/migration, live patrol, provider/secret/billing change or live user-data/Storage mutation without separate explicit owner approval. Preserve identity-detached anonymous recovery and human-only consequential moderation.
- **Acceptance evidence:** every task distinguishes source implementation, local/synthetic tests, production verification and owner browser acceptance. No fabricated licence timestamps or secret values in Git/issues/chat.


### PRIVACY-CLOUD-IDB-CACHE-001 — source implementation checkpoint (2027-01-02)

- **Status:** implemented on `feat/privacy-legal-readiness-20270102`; **verification:** CI #53299332946 passed 300/300, 0 failures.
- **Changes:** cloud mode no longer persists/hydrates server-sourced mnemonic collections; cloud startup clears in-memory state before persistent cleanup and fails closed if cleanup fails; `clearAll()` clears both IndexedDB stores plus localStorage fallback and propagates failures; sign-out clears mnemonic, report, audit and moderator-only in-memory state; account deletion and local reset show explicit cleanup warnings; cloud demo backup/import/reset remains blocked.
- **Verification:** CI #53299332946 passed 300/300. Disposable migration/browser validation [#53299191400](https://github.com/liorab001/MedHooks/actions/runs/53299191400) passed against the feature branch.
- **Not yet complete:** no production deployment and no owner browser acceptance. Preserve local demo-mode persistence.
- **Next manual E2E:** use one browser profile; sign in as moderator; load anonymous-post contributor details and moderation reasons; sign out; confirm the same profile shows no moderator/member cloud rows, reports or audit details; inspect IndexedDB `MedHooksDB` stores `state` and `media` (both empty) and confirm cloud backup/export is unavailable. Repeat after reload. Then test account deletion separately.


### PRIVACY-ANON-IMAGE-PATH-001 — live evidence and implementation design (2027-01-02)

- **Status:** source implementation committed on `feat/privacy-legal-readiness-20270102`; CI 300/300 passed; disposable migration/browser validation [#53298352967](https://github.com/liorab001/MedHooks/actions/runs/53298352967) passed. Production rows and Storage objects remain unchanged.
- **Live evidence:** one active image post, one anonymous image post, and one UUID-prefixed path. `storage.objects.owner_id` exists as text. Supabase Storage assigns it after upload; service-role/API-key-only copies have null owner. Never edit Storage metadata rows directly.
- **Implemented:** random `images/<uuid>.<extension>` client uploads; Storage RLS enforces the reserved key format; owner reads/deletes use `owner_id` plus a private security-definer row-ownership helper; the replaced `guard_member_mnemonic_writes` trigger enforces both the random path format and author ownership for direct authenticated writes; `submit-mnemonic` verifies new objects through `storage.objects.owner_id` and accepts unchanged paths only from the submitter's own row. Added migration `20270102121618_privacy_anon_image_storage_owner_paths.sql`, guarded script `scripts/migrate-image-paths-to-identity-independent.mjs`, and runbook `docs/anonymous-image-path-migration-runbook.md`.
- **Live migration order:** Storage API copy to random key; update `mnemonics.image_path`; verify `published_mnemonics` projection; only then remove old object. Script is dry-run by default and requires `--apply`, `--confirm-live-data-change`, and `MEDHOOKS_ALLOW_LIVE_STORAGE_MUTATION=1` to mutate. It reports counts only, never IDs/paths.
- **Next:** finish disposable validation, then request separate owner approval for production migration/function deployment and the one-row live object migration. Keep the public notice caveat until production verification proves UUIDs are no longer exposed.


### OPS-SOURCE-PARITY-002 — branch checkpoint (2027-01-02)

- **Welcome email function:** deployed v1 source checked into `supabase/functions/send-welcome-email/index.ts`; CORS now includes both `https://medhooks.app` and `https://www.medhooks.app`; `supabase/config.toml` declares `verify_jwt = true`. Source is not deployed.
- **Migration history:** read-only comparison shows all 35 production-applied migration versions match repository filenames exactly. The branch contains one additional unapplied migration `20270102121618_privacy_anon_image_storage_owner_paths.sql`. No production migration was run.
- **Verification:** CI #53299332946 passed 300/300; disposable migration/browser validation [#53298352967](https://github.com/liorab001/MedHooks/actions/runs/53298352967) passed.


### PRIVACY-NOTICE-ISRAEL-INTERNATIONAL-001 — public notice update (2027-01-02)

- **Status:** updated on the feature branch; CI coverage added.
- **Changes:** Israel-first and internationally open positioning; 16+ described as a platform rule, not a universal legal threshold; Israeli Privacy Protection Authority named; GDPR rights conditional on territorial scope; Netlify clarified as backup-only; vendor transfer and OpenAI API data-sharing settings accurately marked as owner checks.
- **Not production deployed.** The notice must not be treated as legal certification; Israeli counsel review and actual controller/operator details remain outstanding.


### CI validation scope correction — 2027-01-02

The earlier run #53297222433 passed but checked out `Solo` because the workflow explicitly pinned that ref; it validated the production baseline, not this feature branch. The workflow has now been corrected to check out the triggering branch by default. Actual feature-branch disposable validation [#53298352967](https://github.com/liorab001/MedHooks/actions/runs/53298352967) passed.


### P0 trigger root-cause update — 2027-01-02

- Feature-branch validation exposed the remaining legacy database guard: `private.guard_member_mnemonic_writes()` still required the Auth UUID as the first image-path segment, rejecting the new random `images/<uuid>.<extension>` path.
- The migration now replaces that trigger function. It enforces the random key format and checks `storage.objects.owner_id = NEW.author_id::text` for new/changed images submitted by authenticated users. Unchanged paths on the author's own existing row remain allowed for service-role-migrated objects with null owner_id; service-role migration still must use a valid random key.
- The exact failed-run diagnostic was `Submission insert failed: Mnemonic images must belong to the author account`; no production code/data was involved.
- CI #53299332946 passed 300/300. Feature-branch disposable migration/browser validation #53298352967 passed.


### P0 disposable validation result — 2027-01-02

- [#53298352967](https://github.com/liorab001/MedHooks/actions/runs/53298352967) passed on the feature branch (not Solo).
- The clean disposable Supabase stack applied the new image-path migration successfully.
- Actual `submit-mnemonic` / `mnemonic-patrol` HTTP integration passed, including positive/benign/incomplete image submissions, private Storage owner/member/anonymous authorization, moderator preview, human approval and public-reader access.
- Real member/moderator browser integration passed, including file picker upload, private-to-public image access and report/contact-erasure flow.
- Source regression suite passed 297/297.
- **Not production deployed:** live UUID-prefixed image remains until explicit owner-approved maintenance sequence and guarded Storage API migration.


### P1 shared-browser acceptance checklist — owner-led

1. Use a disposable moderator account in a dedicated browser profile.
2. Load the moderation queue and inspect a synthetic anonymous post so the browser has moderator-only contributor details and moderation reasons in memory.
3. Sign out without closing the browser.
4. Confirm the UI returns to public/guest state and no report, audit, contributor identity or moderation-reason data remains accessible.
5. Inspect IndexedDB database `MedHooksDB`: object stores `state` and `media` should be empty; the localStorage fallback key `medhooks_state_v1` should be absent.
6. Reload the same profile and confirm the private data does not reappear and cloud backup/export controls remain unavailable.
7. Test account deletion separately, including the warning path if local cleanup fails.

This owner-led browser acceptance is still required before the invite-only launch; the 300 unit/regression tests do not replace it.


## PRIVACY-LEGAL-READINESS-001 — production-candidate checkpoint (2027-01-02 13:56 UTC)

- **Working branch:** `feat/privacy-legal-readiness-20270102`; production branch remains `Solo`. No production write or deployment was performed.
- **P0 implementation:** implemented; regression-tested (300/300); disposable migration/moderation/browser integration passed in #53298352967. **Owner acceptance pending. Production approval/deployment/post-deploy verification: not started.**
- **P1 shared-browser implementation:** implemented; regression-tested (300/300); disposable browser integration passed in #53299191400. **Owner same-profile acceptance and separate account-deletion acceptance pending.**
- **Read-only production inspection (2027-01-02):** project `nyfmtjewncporixcowcf` is `ACTIVE_HEALTHY` in `eu-west-1`; production migration history contains 35 applied versions, ending at `20270102083833`; the feature migration `20270102121618_privacy_anon_image_storage_owner_paths` is not applied. Active Edge Functions include `submit-mnemonic` v20 (`verify_jwt=true`) and `mnemonic-patrol` v24 (`verify_jwt=true`). A read-only aggregate query returned 1 active UUID-prefixed image path, 1 published UUID-prefixed image path, and 1 active image post. This confirms the P0 issue remains live and the runbook is still required. No identifiers or paths were written to this record.
- **Backup gate:** not verified in this session. The existence, freshness and successful recoverability of a current encrypted backup, plus passphrase entropy/recoverability, remain owner-evidence gates. Do not infer these from historical backup/restore runs.
- **Production sequence remains frozen:** backup evidence → pause image uploads → apply SQL migration → dry-run inventory → owner-approved guarded Storage API copy/update/verify/delete → verify paths and access → deploy updated `submit-mnemonic` → release frontend via GitHub Pages on `Solo` → production smoke → resume uploads. Do not reorder or leave the old frontend active after migration.
- **Owner browser acceptance:** use a dedicated profile and disposable moderator; load synthetic anonymous contributor details/reasons; sign out without closing; verify guest UI cannot access moderator information/reports/audit/contributor identity; inspect IndexedDB `MedHooksDB` stores `state` and `media` are empty and localStorage `medhooks_state_v1` absent; reload and repeat; verify cloud backup/export remains unavailable. Test deletion separately and verify cleanup-failure warning. No manual result is claimed.
- **Other owner/legal gates remain separate:** vendor DPAs/international transfer safeguards; OpenAI data-sharing setting; genuine licence reconfirmation for three legacy posts or unpublish; Israeli legal review and GDPR territorial applicability. These are not technical implementation failures and do not retroactively invalidate completed CI evidence.
- **Release-axis status:** implementation complete; regression tested; disposable integration tested; owner acceptance pending; production approval not granted; production not deployed; post-deployment verification not started.
- **Exact next action:** owner completes the shared-browser and separate account-deletion acceptance, supplies backup evidence without sharing secrets, and explicitly authorizes each production operation before any live mutation/deployment. Engineering may continue read-only verification and dry-run preparation only.


### Integration and approval gates added after read-only inspection (2027-01-02)

- **Branch integration gate:** GitHub compare reports the feature branch and `Solo` have diverged (feature branch 132 commits ahead / 32 behind in one comparison; reverse comparison reports 35 Solo-only commits). Treat the branch as **not merge-ready**. Before any PR/merge, review the Solo-only changes, reconcile the branch against current Solo, resolve conflicts, then rerun the full source and disposable validation on the reconciled feature head. Do not force-push, merge, or deploy as part of this task.
- **Production approval checklist:** (1) owner confirms a current encrypted backup artifact and integrity sidecar exist; (2) owner independently verifies the passphrase is high-entropy and can decrypt/restore the backup in isolation, without sharing it; (3) owner approves the image-upload pause/maintenance window; (4) owner explicitly approves the SQL migration; (5) owner explicitly approves guarded Storage API copy/update/verify/delete; (6) owner explicitly approves updated `submit-mnemonic` deployment; (7) owner explicitly approves the `Solo` GitHub Pages release; (8) owner/agent completes production smoke and verifies no legacy UUID paths/access regressions before resuming uploads. No step is authorized by this checklist itself.
- **Backup evidence limitation:** the workflow definition was inspected and requires a 32-character minimum, encrypts the archive and HMAC sidecar, and retains artifacts for 28 days. This is design evidence only; the latest successful artifact and actual passphrase entropy/recoverability were not verified.


### Owner acceptance update — 2027-01-02 (user-reported)

- **Moderator navigation:** owner observed a stale `Moderator (0)` nav button after switching from an admin account to an ordinary account; clicking it was rejected by the role guard. After reload, the button disappeared. This is consistent with the UI retaining the prior in-memory role until asynchronous identity refresh; it is not evidence that the ordinary account had moderator data access. Fix committed on this branch: moderator navigation is now derived from the currently resolved cloud role, and auth transitions reset the role/UI to student until the new identity is verified. Added regression coverage. **CI rerun is pending; do not call this patch verified until the test workflow succeeds.**
- **Account deletion:** owner reports creating two test mnemonics (one anonymous, one attributed), then invoking account deletion; the UI displayed “Account deleted. Your published posts and private account data were removed.” Both posts disappeared from the owner's view. Record as **owner-observed UI acceptance only**. Backend deletion, Auth identity removal, private Storage cleanup and server-side absence of both rows have not been independently read-back verified in this checkpoint.
- **Shared-browser acceptance:** partially exercised. The stale Moderator navigation artifact was observed and disappeared after reload; the full DevTools verification of `MedHooksDB.state`, `MedHooksDB.media`, `medhooks_state_v1`, guest access to reports/audit/contributor identity, and cloud backup/export remains outstanding.
- **Account deletion cleanup-failure warning:** not tested. No cleanup failure was induced.


- **Hotfix verification update:** regression workflow #53302071241 passed on code commit `3bf85ce9782e4a8e17c39be7c858c6e0120d318f`. The disposable migration validation workflow #53302071186 was still running when checked; await its final result before marking disposable integration complete for this hotfix. This regression pass is later than the initial failing run #53301974977 and supersedes it for the corrected code.


- **Hotfix integration verification complete:** disposable migration validation #53302071186 completed successfully; all listed steps passed, including clean disposable Supabase migration replay/PostgreSQL integration and source regression suite. Together with regression run #53302071241, the moderator-navigation hotfix is regression-tested and disposable-integration-tested. Owner acceptance remains partial and production deployment remains unauthorized.


### Production read-only verification and audit follow-up — 2027-01-02

- **Owner's latest deletion test independently corroborated in production DB:** newest account_deletion_prepared audit row at 2027-01-02 13:07:41 UTC records removed_posts=2, retained_published_posts=0, deleted_profile_rows=1, and deleted_role_rows=1. This matches the owner's anonymous + attributed test posts being removed. The function's success response is emitted only after admin.auth.admin.deleteUser succeeds; however, the audit record intentionally carries no user ID and we did not independently query Auth by a known identifier. Thus post/profile/role deletion is DB-confirmed; Auth identity deletion is supported by successful flow but not separately read-back verified. No personal identifiers stored in this note.
- **Critical privacy leak remains live:** read-only query still finds exactly one published anonymous image whose public image_path contains an account-UUID folder. P0 migration/edge/frontend implementation is already regression- and disposable-integration-tested on this feature branch, but the migration is not applied in production. Keep the upload pause → migration → guarded Storage copy/path rewrite → verification → updated submit function → Solo frontend release sequence frozen behind explicit owner approval and verified backup.
- **Other audit items:** shared-browser IndexedDB/localStorage fix is implemented and CI/disposable browser-tested, but owner same-profile acceptance remains pending. Three legacy community posts still need genuine contributor licence reconfirmation or unpublishing. Public GitHub backup passphrase entropy and recoverability are unverified. Storage quota/blocked-user/orphan cleanup, removed-post retention/outbox exhaustion cleanup, moderator direct table-write grants, and self-service data export remain open. The record_moderation_signal_disposition SECURITY DEFINER RPC is executable by authenticated users but checks private.is_moderator() before any write; retain only if that explicit role gate is intentional and add regression coverage. Supabase advisor also reports password-leak protection disabled; verify Email/Password and Anonymous Auth providers are actually off before treating that as inapplicable.
- **No production mutation performed.** All checks above were read-only.


## Launch-scope decision — critical-only triage (2027-01-02; owner-directed)

This section supersedes any broader audit backlog wording that implies every listed item blocks the invite-only launch. Do not expand launch scope through speculative hardening.

### True pre-launch blockers
1. **PRIVACY-ANON-IMAGE-PATH-001 (P0):** one published anonymous image still exposes an account UUID through its public Storage path. Fix and verify production before invite-only launch. Existing feature-branch implementation and disposable tests are evidence, not production remediation. Follow the guarded backup → pause uploads → migration → dry-run → owner-approved Storage path rewrite → verification → updated function → Solo frontend release → smoke test sequence.
2. **PRIVACY-CLOUD-IDB-CACHE-001 (P1):** moderator/member cloud data could survive sign-out in browser IndexedDB/localStorage. Fix is implemented on feature branch; complete same-profile owner acceptance and ensure the corrected code is integrated/deployed before launch. This is a real shared-device exposure, not a cosmetic concern.

### Conditional checks (verify facts; do not create open-ended engineering projects)
- **Backup encryption:** public GitHub artifacts contain encrypted backups. Owner verifies the current artifact/sidecar can be restored and the passphrase was generated cryptographically. If entropy/provenance is weak or restore fails, remediate before launch; otherwise close the check. Never share the secret.
- **Legacy content rights:** three non-demo posts lack recorded licence timestamps. Ask contributors for genuine reconfirmation; unpublish only the affected posts if rights cannot be established. Do not block the platform if those posts are removed.
- **Vendor/privacy settings:** verify applicable DPAs/transfer safeguards for actual processors and the OpenAI API data-sharing setting. If a required safeguard is missing, pause the affected processing or obtain the required terms; do not invent extra engineering work. Record outcome/date, not credentials.
- **Auth provider warning:** confirm Google OAuth is the only enabled sign-in method. The leaked-password lint is not a launch blocker if password sign-in is disabled. Four internal tables with RLS and no policies are intentionally deny-by-default unless a concrete feature proves otherwise.

### Explicitly post-launch improvements — not launch gates
- Storage upload quotas, suspension guard parity and orphan-image cleanup.
- Retention schedule for removed mnemonic rows and terminal notification outbox cleanup.
- Restrict moderator direct table writes to audited RPCs (defense-in-depth; no current evidence of member privilege escalation).
- Self-service account data export; until implemented, continue handling valid requests manually within applicable legal deadlines.
- Anki `.apkg` CDN/CSP defect (functional issue; track separately from privacy/security launch readiness).
- Broader international legal/governance work, including counsel review before active targeting or expansion into additional jurisdictions.

### Triage rule
Only promote an item into the pre-launch blocker list when there is evidence of (a) unauthorized access or disclosure, (b) a material rights/consent defect in content that remains published, or (c) a concrete legal/contractual requirement currently unmet for processing actually taking place. A lint warning, hypothetical scale problem, auditability improvement or future convenience is not by itself a blocker. Every item must have an owner, evidence and a finite acceptance test.

### Current release posture
The two technical privacy fixes remain the only engineering release blockers. Production still has the anonymous-image path leak; the shared-browser fix awaits owner acceptance and branch integration. Do not deploy the divergent feature branch as-is. Reconcile against Solo and rerun validation before production changes. No production mutation is authorized by this triage note.


## 2027-01-02T14:30Z — privacy work resumed; current evidence checkpoint

- **Working branch/head:** `feat/privacy-legal-readiness-20270102` at `d0028028254c0aa472e25553a8c91b928a8db010`. **Production branch:** `Solo` at `5b57d004633c67bf6aeafb5443fafaef7ca00732`. No production writes, deployments, Storage mutations or GitHub Pages changes were made in this checkpoint.
- **Latest source verification:** regression workflow #53303564935 passed on the current feature-branch head. The role/navigation hotfix integration workflow #53302071241 passed, and disposable migration/browser workflow #53302071186 passed on code commit `3bf85ce9782e4a8e17c39be7c858c6e0120d318f` (ancestor of the current documentation-only head). Treat implementation as locally/disposable verified, not production verified.
- **Fresh read-only production check:** project `nyfmtjewncporixcowcf` is ACTIVE_HEALTHY in `eu-west-1`; 35 migrations are applied and the privacy migration `20270102121618_privacy_anon_image_storage_owner_paths` is not applied. `submit-mnemonic` v20 and `mnemonic-patrol` v24 remain ACTIVE with JWT verification enabled. Aggregate-only query still returns 1 active image post, 1 active UUID-folder image path and 1 published UUID-folder image path. The P0 anonymity leak remains live.
- **Owner deletion test:** prior production audit corroborates 2 posts removed, 0 retained published posts, and profile/role rows deleted. This confirms those database effects; Auth identity deletion was not independently read back by identifier. Do not overstate this as a complete storage/auth erasure audit.
- **True invite-only blockers remain only:** (1) migrate and verify the published anonymous image path; (2) integrate/deploy the cloud IndexedDB/localStorage cleanup and complete same-profile owner acceptance. The owner-reported stale Moderator nav issue has a fix; regression and disposable integration now pass, but production integration awaits the same branch reconciliation/release.
- **Conditional finite owner checks:** verify an actual current encrypted backup can be restored and passphrase provenance is cryptographically strong; genuinely reconfirm licence rights for the 3 legacy posts or unpublish only those posts; verify applicable vendor DPAs/transfer safeguards, OpenAI data-sharing setting and Google-OAuth-only provider configuration. Escalate only if a concrete check fails.
- **Post-launch only:** quotas/orphan cleanup, removed-post/outbox retention, moderator direct-write defense-in-depth, self-service export (manual requests meanwhile), Anki CSP/CDN, broader legal work before active international targeting. Do not promote these into launch blockers without concrete evidence.
- **Integration risk:** current GitHub compare reports feature branch 171 commits ahead and 45 behind `Solo`; merge-base `fa7522b8b97f19e9f1db140b8501f21ac1c2728b`. This is not merge-ready. Review/reconcile all Solo-only changes, preserve production changes, then rerun current-head tests and disposable migration/browser validation. Do not force-push or merge wholesale.
- **Next engineering action:** prepare a file-level reconciliation plan against current `Solo` (especially the main HTML, storage-utils, Supabase client, submit Edge Function, migration filenames/workflows and docs). No production step is authorized by this checkpoint. The live P0 sequence remains: verified restorable backup → explicit owner approval and image-upload pause → migration → dry-run inventory → separately approved guarded Storage API copy/update/projection verification/delete → updated submit function → GitHub Pages release from `Solo` → synthetic production smoke → verify all paths/access → resume uploads.
- **Owner actions still needed:** complete same-profile sign-out/reload + IndexedDB/localStorage/guest-access inspection and separate deletion cleanup-failure acceptance; provide backup evidence without sharing secrets; resolve the 3 legacy licences; confirm applicable vendor/OpenAI/Auth settings. Each production operation still requires explicit approval.


### Reconciliation inventory addendum — 2027-01-02 14:32 UTC

Reverse compare (`feat/privacy-legal-readiness-20270102` → `Solo`) narrows the current Solo-only file delta to 13 paths: the main application HTML; `docs/AGENT_LOG.md`, `docs/AGENT_MESSAGES.md`, `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, `docs/TASKS.md`; `scripts/edge-runtime-image-smoke/tesseract-poc.ts`; `scripts/moderation-browser-integration.mjs`; `scripts/moderation-browser-member-journey.mjs`; `scripts/run-edge-runtime-image-smoke.sh`; `tests/image-ocr-screening.test.mjs`; `tests/moderation-direct-actions.test.js`; and `tests/moderator-browser-preview.test.mjs`. Treat this as a reconciliation inventory, not proof that the rest of the feature branch is safe to merge. The main HTML and coordination docs are direct overlap/conflict hotspots; preserve Solo's later OCR/human-moderation fixes and manually transplant only the privacy deltas. Re-run the complete test suite and disposable migration/browser workflow after reconciliation.
