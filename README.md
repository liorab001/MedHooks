# MedHooks — Community Mnemonics Hub

**Source/default branch | `Solo`**

This repository is the **persistent coordination layer** for implementation agents and project maintainers. Keep `AGENTS.md`, `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/AGENT_LOG.md`, and `docs/AGENT_MESSAGES.md` current so work, decisions, risks, and handoffs survive across sessions.

**Backup/restore status (verified 2027-01-01):** encrypted backup #2 [run 53125659310](https://github.com/liorab001/MedHooks/actions/runs/53125659310) includes the exact ordered migration-history manifest and both private Storage images (2/2). Isolated restore drill passed in run #42 [53125978203](https://github.com/liorab001/MedHooks/actions/runs/53125978203), with 9/9 checks, including HMAC/decryption, schema/data, all 31 migration versions, RLS/grants, sanitized public reads, and restoration of both real images. Supabase Auth users and OAuth identities are not included; consult [the restore runbook](docs/backup-and-restore.md) before treating this as complete identity disaster recovery.

### Human moderation workflow — production engineering checkpoint complete (January 2, 2027)

Production `submit-mnemonic` v19 and `mnemonic-patrol` v22 are ACTIVE with JWT verification. Protected rollout #53229452454, disposable member/moderator browser E2E #53218912986, isolated local image runtime #53228248563, and production synthetic moderation smoke #53231003573 all passed. Cleanup #53231172478 and the final SQL audit left zero reserved synthetic Auth users, posts, report rows or known Storage objects.

Image uploads remain enabled, but every image-bearing post stays private/pending until a human moderator inspects the signed preview and approves with a reason through the audited workflow. Local Tesseract OCR and QR/barcode/perceptual signals are advisory. Face inference is `not_configured` in the production request path and does not mean clear. No image is sent to external vision; Moderations receives text only; no image auto-publishes.

**Next:** owner-led manual browser E2E before the invite-only launch: Google/social sign-in, submit text and image, verify pending/private state, preview and approve as moderator, confirm public access only after approval, and verify report/post/signal separation. Face/UPC-E completeness, semantic vision, detector orchestration and OCR optimization are post-launch improvements.

### Contributor profile visibility fix
The profile's owner-only query reads published rows from `public.mnemonics`. The RLS policy now permits an authenticated contributor to read their own `pending_review` and `published` rows, including anonymous contributions; public browse reads remain masked through the sanitized public view. Unrelated authenticated users still cannot read another contributor's base-table rows. Migration: `20261231211023_allow_authors_to_read_own_published_mnemonics.sql`.


### Explicit account-deletion post choice
The account-deletion dialog now defaults to **Delete all my published posts** (checked). A contributor must actively uncheck it to retain eligible published posts anonymously. The choice is passed to the authenticated `delete-account` Edge Function, which validates the boolean and only inspects/selects eligible posts when retention was explicitly requested. Recovery codes are created only for retained posts. The function is deployed as v13; no destructive account-deletion test was run as part of this UI/backend correction.


### Account-deletion database hotfix
Fixed a PostgreSQL PL/pgSQL name collision in `prepare_medhooks_account_deletion`: the local variable `current_role` collided with PostgreSQL's special `CURRENT_ROLE` expression, causing the role comparison to fail. The variable is now `account_role`. Applied in production migration `20261231212200_fix_account_deletion_role_variable_shadowing`.

Farewell-email sender fallback is aligned to the verified/restricted root domain: `MedHooks <notices@medhooks.app>`. Edge Function v14 also logs the provider's bounded error response body (max 500 chars) when Resend rejects a send, to support diagnosis without exposing the API key.

### Account email lifecycle
New Google registrations receive a one-time welcome email; returning sign-ins do not. Farewell emails are branded HTML and include the recovery code when retained anonymous posts exist. Both use the required `RESEND_API_KEY` and the verified fallback sender `MedHooks <notices@medhooks.app>`; `MODERATION_FROM_EMAIL` and `MODERATION_REPLY_TO_EMAIL` remain optional overrides and do not need to be created. Welcome delivery is tracked server-side to prevent duplicates.

### Contributor-removal recovery field
In Report a Post, the anonymous-post recovery-code field is hidden by default and appears only after selecting `Contributor request to remove a post`. The report modal now uses a clipped flex layout with a dedicated inner scroll region and subtle rounded scrollbar styling to prevent scrollbar bleed beyond rounded corners.

### Logged-out profile behavior
In cloud mode, no signed-out visitor is assigned the local demo identity `@lior`. The My Profile action prompts for Google sign-in; public contributor profiles remain viewable when opened from a specific contributor. On SIGNED_OUT, stale profile state is cleared and any own-profile view returns to the library.

### Report contact-data minimization
Reporters explicitly provide their name and email for each report. The backend validates a signed-in session if present but does not store the reporter's Supabase user ID. When a moderator resolves a report, the database queues a minimal outcome email and immediately erases the report's reporter name, email, legacy account ID and free-text explanation. The delivery queue erases the recipient address as soon as Resend accepts the message (or permanently rejects it); a stuck queue item loses the address after seven days. Unresolved report contact details have a 12-month safety cap. The privacy notice and applied migrations document this lifecycle.


### Moderator report review
Community report cards display the linked post, provide an exact-post detail action, and expose hide/remove controls. Post moderation is deliberately separate from dismissing, resolving, or marking a report as a duplicate.


### Permanent privacy architecture rule
Anonymous-post recovery is intentionally detached from account identity: store only a one-way recovery-code hash, opaque token ID, and the exact retained post IDs it authorizes. The trusted creation RPC may receive the current user ID transiently only to validate ownership/eligibility of those post IDs; it must never persist that ID or use it during verification or post-removal authorization. Never add email, name, Supabase Auth user ID, profile ID, or any stable account-derived identifier to recovery records or lookup paths. Reporter contact details are a separate, explicitly supplied, case-scoped channel; keep them only while a report is pending and erase them after resolution/notification delivery under the documented retention rules. Any change to this model requires an explicit new architecture decision and privacy review; do not silently reintroduce account linkage.

### Moderator report handling rule
A report is a case record, not a substitute for post moderation. Moderators must be able to inspect/open the exact linked post and separately hide or remove it. If the nested report-to-post relation is missing but `mnemonic_id` exists, the moderator UI must hydrate the linked post through the moderator-only lookup rather than hiding those controls. Dismissing, resolving, or marking a report duplicate must never implicitly hide/remove the post; hiding/removing a post must not silently resolve the report.

### Privacy architecture (permanent requirement)
The detailed engineering contract is in [`docs/privacy-architecture.md`](docs/privacy-architecture.md). Anonymous-post recovery must remain identity-detached: only a one-way recovery-code hash, opaque token ID, and exact authorized post IDs are permitted. Report contact is a separate, temporary, case-scoped channel. Future agents must read and preserve this contract; any proposed change requires an explicit decision and project-owner approval.


### January 1, 2027 — Recovery and restore hardening
- Production `delete-account` Edge Function v17 now requires the explicit `keepPublishedPosts` boolean and honors the contributor's choice; it retains eligible posts only when the user opted in.
- Production `submit-report` v25 accepts both the current `MH-XXXX-XXXX-XXXX` Crockford recovery code format and previously issued `MH-`-prefixed 64-hex recovery codes.
- Restore drill #35 passed, including a transactional PostgreSQL integration of actual grants/RLS and recovery/report lifecycle. Tests #747 passed 137/137; health checks #390 passed 4/4.
- New backups will include an exact migration-history manifest. The next backup run and restore from that new artifact remain outstanding.

### Direct moderator actions

Moderators can also flag a post directly from its browse card while patrolling a tag or the general feed. This is a one-click action with a predefined audit reason; it does not open a modal, rerender the browse list, change the selected tags, or reset scroll position. Newly flagged posts are prioritized at the top of Manage posts, where moderators can review the reason and take a separately reasoned action.

Moderators now have a separate **Manage posts** view to search the post library and act on content without a student report. They can flag/unflag posts for internal follow-up (without changing visibility), hide, soft-remove, or publish/restore posts. Every action requires a reason and is written atomically with the state change to `moderation_actions`. Direct actions have no report ID and never manufacture a community report. The Audit Log displays the moderator, post, action, reason and timestamp. See [the moderation policy](docs/moderation-policy.md) and DEC-024.
Direct moderation verification: the disposable PostgreSQL restore drill [#37](https://github.com/liorab001/MedHooks/actions/runs/53056727709) passed the atomic action/audit tests and non-moderator denial; regression tests [#783](https://github.com/liorab001/MedHooks/actions/runs/53057012279) passed 142/142; health [#426](https://github.com/liorab001/MedHooks/actions/runs/53057012230) and Pages deployment [#641](https://github.com/liorab001/MedHooks/actions/runs/53057010627) passed. Authenticated browser acceptance remains pending.

### Copyright governance
MedHooks follows a low-friction, layered copyright model inspired by Wikimedia's operational approach: one plain-English contributor licence confirmation, behind-the-scenes screening, proactive human moderation, a rights-holder complaint route, auditable decisions, and proportionate repeat-infringer handling. Do not add a multi-step copyright questionnaire to ordinary uploads. The canonical plan and future-agent instructions are in [`docs/copyright-governance-plan.md`](docs/copyright-governance-plan.md); governing direction: DEC-025. This is not a claim of automatic DMCA/DSA immunity or legal compliance.


### AI-assisted moderation principle
AI is intended to compensate for MedHooks' limited moderator capacity by screening every new submission and periodically re-screening existing content. It supplies explainable risk flags and prioritizes human review; moderators retain decision authority. AI flags are not findings or sanctions. See DEC-026 and section 5A of the copyright governance plan.

### Computed signal review outcomes — Solo implementation

Manage posts now shows each computed review signal with its module/category, priority and available explanation/evidence/uncertainty. A moderator can record a reasoned outcome — confirmed concern, false positive, corrected, or needs follow-up. The decision is tied to the exact content fingerprint and engine/module/policy versions. False-positive/corrected closes only that exact signal version in the computed review queue; confirmed concerns and follow-ups remain visible, and changed content or screening versions can return to review. These records are separate from automated observations, community reports and post actions: a signal disposition never hides, removes, publishes or strikes a post. This implementation is on `Solo`; source regression tests passed 244/244, health checks passed, and disposable migration/PostgreSQL integration passed. Authenticated browser/staging acceptance remains pending.

### First invite-only launch: image upload and local flagging

Image upload is included in the first invite-only release. Production uses local Tesseract OCR with redacted-only PII signals, plus local QR/barcode/perceptual hints. OCR text is consumed in memory only. Face inference is deferred and reports `not_configured`; that is not a negative match or clearance. All automated signals are advisory.

**Every image remains private/pending until an authenticated human moderator inspects the original through the short-lived signed preview and approves through the audited moderation action.** Images are never sent to an external vision provider and never auto-publish. Live handlers are `submit-mnemonic` v19 and `mnemonic-patrol` v22, both JWT-protected. Production synthetic smoke and cleanup passed. See the [moderation architecture](docs/ai-moderation-architecture.md) and [task register](docs/TASKS.md).

### Contextual moderator controls
Moderators can open a collapsed **Moderate** menu directly on browse cards and inside opened post details. Routine flagging stays one-click and non-punitive; hide/remove/restore and clear-flag require an audited reason. A moderator may issue a formal contributor strike from the post that prompted it. Strikes are manual audit events and do not automatically suspend or block accounts. See DEC-027 and the moderation policy.


### AI-assisted moderation and production status — 2027-01-01

The production shared moderation engine is **v1.1.0**. The copyright moderation migration `20270101005138` is applied. Active Supabase Edge Functions are `submit-mnemonic` v15 and `mnemonic-patrol` v14 (both JWT-protected), `submit-report` v26, and notification worker v3.

The v1.1 patrol re-screened the published library. Database read-back confirms all 27 published posts carry the v1.1.0 policy envelope, all remain published, and zero safety/copyright flags were recorded. The patrol selects unflagged posts for QA sampling.

The moderator action menu is now rendered in a viewport-level portal so it is not clipped by rounded cards. It flips above or below the trigger as space allows; Pages deployment #772 succeeded. Authenticated visual owner acceptance remains.

OpenAI Moderations remains a safety classifier, not a medical fact checker. A separate medical-accuracy triage design is documented in [docs/medical-accuracy-triage.md](docs/medical-accuracy-triage.md) and DEC-029. A future module may flag significant factual errors, dangerous misconceptions and materially misleading omissions for a human moderator, but it must never hide, remove, edit or block a post. The medical module is **not active**: no provider or approved source corpus has been selected, and domain-reviewed evaluation is still required.

Deterministic text PII/spam screening is active. Semantic copyright-image triage is integrated into patrol but currently receives HTTP 401 from the OpenAI Responses API and therefore records an incomplete result rather than clearing the image. OCR/text extraction, OCR-derived image PII, dedicated patrol image-safety screening and medical-accuracy review remain unconfigured. See [the full AI moderation architecture](docs/ai-moderation-architecture.md).


### January 1, 2027 — v1.2 moderation follow-up
The current source includes the v1.2 moderation envelope, deterministic text PII/spam checks, and a conservative image-copyright vision triage module. Vision is capped at 10 calls per patrol, cached by the image SHA-256, and is advisory only. The first v1.2 patrol still needs production execution and database read-back; the earlier v1.1 patrol is not evidence that the new vision module has screened the current library. OCR extraction and complete image-derived PII coverage remain incomplete; a local BlazeFace face-presence POC now passes two rights-cleared positive photographs and a blank negative in isolated Edge Runtime, but its no-match remains unverified and it is not production-deployed. Dedicated patrol image-safety moderation and medical-accuracy triage are not active. Moderation worker authentication and single-download image reuse have follow-up fixes in progress; see [the agent log](docs/AGENT_LOG.md) and [task register](docs/TASKS.md).


### January 1, 2027 — live moderation verification
The v1.2 patrol has processed 20 of 27 published posts; all 27 remain published, with no safety or copyright flags. Deterministic PII/spam checks are active. The image-copyright vision integration was exercised on one image, but the OpenAI Responses API returned HTTP 401 (`invalid_request_error`), so the image remains explicitly incomplete—not cleared. Confirm that the Supabase `OPENAI_API_KEY` has Responses API and `gpt-4.1-mini` access before retrying. The notification worker v4 accepted all three queued report-resolution notices through Resend (provider acceptance, not inbox confirmation). See the [agent log](docs/AGENT_LOG.md) and [task register](docs/TASKS.md).


### January 1, 2027 — final v1.2 coverage
All 27 published posts have been processed by v1.2 deterministic/safety screening. Deterministic PII and spam checks are complete for 27/27; all 27 remain published and no safety/copyright flags were raised. The single image-bearing post was sent to copyright vision but the OpenAI Responses API returned HTTP 401 (`invalid_request_error`), so its result remains incomplete—not cleared. Verify the Supabase `OPENAI_API_KEY` has Responses API and `gpt-4.1-mini` access before retrying. All three queued report-resolution emails were accepted by Resend. See [the agent log](docs/AGENT_LOG.md) and [task register](docs/TASKS.md).


### January 1, 2027 — moderation and recovery status
MedHooks v1.2 deterministic/safety screening covers all 27 currently published posts; deterministic PII and spam checks are complete. Clinical PII rules also detect explicitly labelled MRN/patient IDs, DOB and patient names with redacted evidence only. Semantic image copyright vision remains advisory and incomplete for the one image because the OpenAI API project has exhausted its credit balance; patrol no longer repeats calls automatically. A fresh encrypted backup captured both private image objects (2/2) and passed an isolated 9/9 restore drill. All 31 production migration versions now match the checked-in immutable migration files. OCR/image-derived PII, dedicated image-safety and medical-accuracy triage remain future work.


### January 1, 2027 — clinical privacy screening rollout
The deterministic clinical PII rules v1.1.0 have now been applied to all 27 published posts. Explicitly labelled MRN/patient ID, date of birth and patient-name patterns are flagged with redacted-only evidence. The patrol refresh checked 27, updated 27, sampled five for QA, made zero image-vision calls, and raised zero safety/copyright/similarity flags. The only image-vision item remains incomplete while OpenAI API credits are exhausted; scheduled retries are suppressed until a deliberate retry after quota restoration.

# MedHooks — Community Mnemonics Hub

**Source/default branch | `Solo`**

This repository is the **persistent coordination layer** for implementation agents and project maintainers. Keep `AGENTS.md`, `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/AGENT_LOG.md`, and `docs/AGENT_MESSAGES.md` current so work, decisions, risks, and handoffs survive across sessions.

**Backup/restore status (verified 2027-01-01):** encrypted backup #2 [run 53125659310](https://github.com/liorab001/MedHooks/actions/runs/53125659310) includes the exact ordered migration-history manifest and both private Storage images (2/2). Isolated restore drill passed in run #42 [53125978203](https://github.com/liorab001/MedHooks/actions/runs/53125978203), with 9/9 checks, including HMAC/decryption, schema/data, all 31 migration versions, RLS/grants, sanitized public reads, and restoration of both real images. Supabase Auth users and OAuth identities are not included; consult [the restore runbook](docs/backup-and-restore.md) before treating this as complete identity disaster recovery.



### Contributor profile visibility fix
The profile's owner-only query reads published rows from `public.mnemonics`. The RLS policy now permits an authenticated contributor to read their own `pending_review` and `published` rows, including anonymous contributions; public browse reads remain masked through the sanitized public view. Unrelated authenticated users still cannot read another contributor's base-table rows. Migration: `20261231211023_allow_authors_to_read_own_published_mnemonics.sql`.


### Explicit account-deletion post choice
The account-deletion dialog now defaults to **Delete all my published posts** (checked). A contributor must actively uncheck it to retain eligible published posts anonymously. The choice is passed to the authenticated `delete-account` Edge Function, which validates the boolean and only inspects/selects eligible posts when retention was explicitly requested. Recovery codes are created only for retained posts. The function is deployed as v13; no destructive account-deletion test was run as part of this UI/backend correction.


### Account-deletion database hotfix
Fixed a PostgreSQL PL/pgSQL name collision in `prepare_medhooks_account_deletion`: the local variable `current_role` collided with PostgreSQL's special `CURRENT_ROLE` expression, causing the role comparison to fail. The variable is now `account_role`. Applied in production migration `20261231212200_fix_account_deletion_role_variable_shadowing`.

Farewell-email sender fallback is aligned to the verified/restricted root domain: `MedHooks <notices@medhooks.app>`. Edge Function v14 also logs the provider's bounded error response body (max 500 chars) when Resend rejects a send, to support diagnosis without exposing the API key.

### Account email lifecycle
New Google registrations receive a one-time welcome email; returning sign-ins do not. Farewell emails are branded HTML and include the recovery code when retained anonymous posts exist. Both use the required `RESEND_API_KEY` and the verified fallback sender `MedHooks <notices@medhooks.app>`; `MODERATION_FROM_EMAIL` and `MODERATION_REPLY_TO_EMAIL` remain optional overrides and do not need to be created. Welcome delivery is tracked server-side to prevent duplicates.

### Contributor-removal recovery field
In Report a Post, the anonymous-post recovery-code field is hidden by default and appears only after selecting `Contributor request to remove a post`. The report modal now uses a clipped flex layout with a dedicated inner scroll region and subtle rounded scrollbar styling to prevent scrollbar bleed beyond rounded corners.

### Logged-out profile behavior
In cloud mode, no signed-out visitor is assigned the local demo identity `@lior`. The My Profile action prompts for Google sign-in; public contributor profiles remain viewable when opened from a specific contributor. On SIGNED_OUT, stale profile state is cleared and any own-profile view returns to the library.

### Report contact-data minimization
Reporters explicitly provide their name and email for each report. The backend validates a signed-in session if present but does not store the reporter's Supabase user ID. When a moderator resolves a report, the database queues a minimal outcome email and immediately erases the report's reporter name, email, legacy account ID and free-text explanation. The delivery queue erases the recipient address as soon as Resend accepts the message (or permanently rejects it); a stuck queue item loses the address after seven days. Unresolved report contact details have a 12-month safety cap. The privacy notice and applied migrations document this lifecycle.


### Moderator report review
Community report cards display the linked post, provide an exact-post detail action, and expose hide/remove controls. Post moderation is deliberately separate from dismissing, resolving, or marking a report as a duplicate.


### Permanent privacy architecture rule
Anonymous-post recovery is intentionally detached from account identity: store only a one-way recovery-code hash, opaque token ID, and the exact retained post IDs it authorizes. The trusted creation RPC may receive the current user ID transiently only to validate ownership/eligibility of those post IDs; it must never persist that ID or use it during verification or post-removal authorization. Never add email, name, Supabase Auth user ID, profile ID, or any stable account-derived identifier to recovery records or lookup paths. Reporter contact details are a separate, explicitly supplied, case-scoped channel; keep them only while a report is pending and erase them after resolution/notification delivery under the documented retention rules. Any change to this model requires an explicit new architecture decision and privacy review; do not silently reintroduce account linkage.

### Moderator report handling rule
A report is a case record, not a substitute for post moderation. Moderators must be able to inspect/open the exact linked post and separately hide or remove it. If the nested report-to-post relation is missing but `mnemonic_id` exists, the moderator UI must hydrate the linked post through the moderator-only lookup rather than hiding those controls. Dismissing, resolving, or marking a report duplicate must never implicitly hide/remove the post; hiding/removing a post must not silently resolve the report.

### Privacy architecture (permanent requirement)
The detailed engineering contract is in [`docs/privacy-architecture.md`](docs/privacy-architecture.md). Anonymous-post recovery must remain identity-detached: only a one-way recovery-code hash, opaque token ID, and exact authorized post IDs are permitted. Report contact is a separate, temporary, case-scoped channel. Future agents must read and preserve this contract; any proposed change requires an explicit decision and project-owner approval.


### January 1, 2027 — Recovery and restore hardening
- Production `delete-account` Edge Function v17 now requires the explicit `keepPublishedPosts` boolean and honors the contributor's choice; it retains eligible posts only when the user opted in.
- Production `submit-report` v25 accepts both the current `MH-XXXX-XXXX-XXXX` Crockford recovery code format and previously issued `MH-`-prefixed 64-hex recovery codes.
- Restore drill #35 passed, including a transactional PostgreSQL integration of actual grants/RLS and recovery/report lifecycle. Tests #747 passed 137/137; health checks #390 passed 4/4.
- New backups will include an exact migration-history manifest. The next backup run and restore from that new artifact remain outstanding.

### Direct moderator actions

Moderators can also flag a post directly from its browse card while patrolling a tag or the general feed. This is a one-click action with a predefined audit reason; it does not open a modal, rerender the browse list, change the selected tags, or reset scroll position. Newly flagged posts are prioritized at the top of Manage posts, where moderators can review the reason and take a separately reasoned action.

Moderators now have a separate **Manage posts** view to search the post library and act on content without a student report. They can flag/unflag posts for internal follow-up (without changing visibility), hide, soft-remove, or publish/restore posts. Every action requires a reason and is written atomically with the state change to `moderation_actions`. Direct actions have no report ID and never manufacture a community report. The Audit Log displays the moderator, post, action, reason and timestamp. See [the moderation policy](docs/moderation-policy.md) and DEC-024.
Direct moderation verification: the disposable PostgreSQL restore drill [#37](https://github.com/liorab001/MedHooks/actions/runs/53056727709) passed the atomic action/audit tests and non-moderator denial; regression tests [#783](https://github.com/liorab001/MedHooks/actions/runs/53057012279) passed 142/142; health [#426](https://github.com/liorab001/MedHooks/actions/runs/53057012230) and Pages deployment [#641](https://github.com/liorab001/MedHooks/actions/runs/53057010627) passed. Authenticated browser acceptance remains pending.

### Copyright governance
MedHooks follows a low-friction, layered copyright model inspired by Wikimedia's operational approach: one plain-English contributor licence confirmation, behind-the-scenes screening, proactive human moderation, a rights-holder complaint route, auditable decisions, and proportionate repeat-infringer handling. Do not add a multi-step copyright questionnaire to ordinary uploads. The canonical plan and future-agent instructions are in [`docs/copyright-governance-plan.md`](docs/copyright-governance-plan.md); governing direction: DEC-025. This is not a claim of automatic DMCA/DSA immunity or legal compliance.


### AI-assisted moderation principle
AI is intended to compensate for MedHooks' limited moderator capacity by screening every new submission and periodically re-screening existing content. It supplies explainable risk flags and prioritizes human review; moderators retain decision authority. AI flags are not findings or sanctions. See DEC-026 and section 5A of the copyright governance plan.


### Contextual moderator controls
Moderators can open a collapsed **Moderate** menu directly on browse cards and inside opened post details. Routine flagging stays one-click and non-punitive; hide/remove/restore and clear-flag require an audited reason. A moderator may issue a formal contributor strike from the post that prompted it. Strikes are manual audit events and do not automatically suspend or block accounts. See DEC-027 and the moderation policy.


### AI-assisted moderation and production status — 2027-01-01

The production shared moderation engine is **v1.1.0**. The copyright moderation migration `20270101005138` is applied. Active Supabase Edge Functions are `submit-mnemonic` v15 and `mnemonic-patrol` v14 (both JWT-protected), `submit-report` v26, and notification worker v3.

The v1.1 patrol re-screened the published library. Database read-back confirms all 27 published posts carry the v1.1.0 policy envelope, all remain published, and zero safety/copyright flags were recorded. The patrol selects unflagged posts for QA sampling.

The moderator action menu is now rendered in a viewport-level portal so it is not clipped by rounded cards. It flips above or below the trigger as space allows; Pages deployment #772 succeeded. Authenticated visual owner acceptance remains.

OpenAI Moderations remains a safety classifier, not a medical fact checker. A separate medical-accuracy triage design is documented in [docs/medical-accuracy-triage.md](docs/medical-accuracy-triage.md) and DEC-029. A future module may flag significant factual errors, dangerous misconceptions and materially misleading omissions for a human moderator, but it must never hide, remove, edit or block a post. The medical module is **not active**: no provider or approved source corpus has been selected, and domain-reviewed evaluation is still required.

Deterministic text PII/spam screening is active. Semantic copyright-image triage is integrated into patrol but currently receives HTTP 401 from the OpenAI Responses API and therefore records an incomplete result rather than clearing the image. OCR/text extraction, OCR-derived image PII, dedicated patrol image-safety screening and medical-accuracy review remain unconfigured. See [the full AI moderation architecture](docs/ai-moderation-architecture.md).


### January 1, 2027 — v1.2 moderation follow-up
The current source includes the v1.2 moderation envelope, deterministic text PII/spam checks, and a conservative image-copyright vision triage module. Vision is capped at 10 calls per patrol, cached by the image SHA-256, and is advisory only. The first v1.2 patrol still needs production execution and database read-back; the earlier v1.1 patrol is not evidence that the new vision module has screened the current library. OCR extraction, image-derived PII, dedicated patrol image-safety moderation, and medical-accuracy triage are not active. Moderation worker authentication and single-download image reuse have follow-up fixes in progress; see [the agent log](docs/AGENT_LOG.md) and [task register](docs/TASKS.md).


### January 1, 2027 — live moderation verification
The v1.2 patrol has processed 20 of 27 published posts; all 27 remain published, with no safety or copyright flags. Deterministic PII/spam checks are active. The image-copyright vision integration was exercised on one image, but the OpenAI Responses API returned HTTP 401 (`invalid_request_error`), so the image remains explicitly incomplete—not cleared. Confirm that the Supabase `OPENAI_API_KEY` has Responses API and `gpt-4.1-mini` access before retrying. The notification worker v4 accepted all three queued report-resolution notices through Resend (provider acceptance, not inbox confirmation). See the [agent log](docs/AGENT_LOG.md) and [task register](docs/TASKS.md).


### January 1, 2027 — final v1.2 coverage
All 27 published posts have been processed by v1.2 deterministic/safety screening. Deterministic PII and spam checks are complete for 27/27; all 27 remain published and no safety/copyright flags were raised. The single image-bearing post was sent to copyright vision but the OpenAI Responses API returned HTTP 401 (`invalid_request_error`), so its result remains incomplete—not cleared. Verify the Supabase `OPENAI_API_KEY` has Responses API and `gpt-4.1-mini` access before retrying. All three queued report-resolution emails were accepted by Resend. See [the agent log](docs/AGENT_LOG.md) and [task register](docs/TASKS.md).


### January 1, 2027 — moderation and recovery status
MedHooks v1.2 deterministic/safety screening covers all 27 currently published posts; deterministic PII and spam checks are complete. Clinical PII rules also detect explicitly labelled MRN/patient IDs, DOB and patient names with redacted evidence only. Semantic image copyright vision remains advisory and incomplete for the one image because the OpenAI API project has exhausted its credit balance; patrol no longer repeats calls automatically. A fresh encrypted backup captured both private image objects (2/2) and passed an isolated 9/9 restore drill. All 31 production migration versions now match the checked-in immutable migration files. OCR/image-derived PII, dedicated image-safety and medical-accuracy triage remain future work.


### January 1, 2027 — clinical privacy screening rollout
The deterministic clinical PII rules v1.1.0 have now been applied to all 27 published posts. Explicitly labelled MRN/patient ID, date of birth and patient-name patterns are flagged with redacted-only evidence. The patrol refresh checked 27, updated 27, sampled five for QA, made zero image-vision calls, and raised zero safety/copyright/similarity flags. The only image-vision item remains incomplete while OpenAI API credits are exhausted; scheduled retries are suppressed until a deliberate retry after quota restoration.

### Image copyright screening — current source and deployment boundary

The current `Solo` source includes bounded local PNG/JPEG rights-metadata inspection and exact cross-contributor image-byte reuse signals. These are advisory review clues, not legal findings. A manual-only deployment workflow has been added for the two affected Edge Functions; it requires explicit production confirmation and a `SUPABASE_ACCESS_TOKEN` Actions secret. It does not run automatically or invoke patrol. Production remains on the previously deployed versions until that workflow is deliberately run and verified.

The next work is local OCR and image-derived PII preflight, then page/layout and transformed-copy detection, improved moderator image evidence, and only then a properly evaluated semantic vision candidate. Live images remain blocked from unapproved external vision processing.


### Local image screening and moderator evidence

The current `Solo` source includes bounded local WASM OCR, redacted OCR-derived PII and copyright signals, conservative page-like layout heuristics, embedded metadata checks and exact-byte duplicate matching. OCR text is transient and never stored. Moderator review includes a short-lived signed image preview and redacted detector evidence.

**Privacy boundary:** image-derived PII coverage is not complete. A local BlazeFace POC detects two rights-cleared reference photographs, but its negative recall is unvalidated and cannot clear an image. External image vision is therefore disabled; image-bearing submissions remain pending manual review. Text-only moderation continues. This is advisory screening, not an infringement determination.

The OCR runtime is pinned and its upstream licence notices are in `THIRD_PARTY_NOTICES.md`. Production deployment remains a separate manual, explicitly confirmed workflow.


### Local image screening — runtime proof update (2027-01-01)

The current `Solo` source includes bounded local WASM OCR, redacted OCR-derived PII/copyright signals, conservative page-layout heuristics, QR-presence detection with payload discard, exact SHA-256 duplicate matching, and experimental advisory perceptual matching. The isolated Supabase Edge Runtime v1.85.0 synthetic stress workflow now passes cold/warm OCR and visual size-tier tests, including 1.56 MP OCR and 5.62 MP visual fixtures ([run 53150543672](https://github.com/liorab001/MedHooks/actions/runs/53150543672)). This is not a production deployment or full privacy clearance: OCR no-match remains incomplete, QR no-match is not clearance, and face/general-barcode detection remains unconfigured. Corrupt/animated/timeout/oversized fail-closed tests and broad labelled precision/recall evaluation remain outstanding. Production functions remain `submit-mnemonic` v18 and `mnemonic-patrol` v21; no live image is sent to an external vision provider.


### High-resolution local image screening — January 1, 2027

The synthetic Edge Runtime v1.85.0 proof now includes cold/warm OCR and OCR-derived PII checks at 1.56 MP and 5.04 MP, plus visual fingerprint processing up to 6 MP. The 5.04 MP OCR fixture detected and blocked synthetic patient identifiers; the 5.62 MP visual fixture generated six regional hashes. Corrupt PNG, unsupported GIF MIME/header and oversized-byte inputs abstained safely. [Runtime proof](https://github.com/liorab001/MedHooks/actions/runs/53151067236). This remains synthetic-only: no real-upload accuracy claim, no valid animated-GIF/timeout proof, no face/general-barcode detector, and no external vision processing. OCR no-match remains incomplete. Production Edge Functions remain unchanged.


### BlazeFace input-boundary correction — January 1, 2027

The offline BlazeFace detector now accepts the full 1024×1024 square input that can result from the production image downscale; its previous 1,000,000-pixel guard was slightly smaller than that allowed boundary. The isolated Edge Runtime v1.85.0 proof [53162151636](https://github.com/liorab001/MedHooks/actions/runs/53162151636) passed with two rights-cleared positive photographs and a 1024×1024 neutral negative (no_match_unverified), with outbound fetch blocked and no face geometry retained. Tests [53162232439](https://github.com/liorab001/MedHooks/actions/runs/53162232439) passed 224/224 and health checks [53162232369](https://github.com/liorab001/MedHooks/actions/runs/53162232369) passed. This does not establish broad face recall or false-positive rates; no-match remains unverified, image-derived PII remains incomplete, and semantic vision/production deployment remain blocked.


### Local image-derived PII evaluation expansion — January 1, 2027

The isolated image-runtime harness now includes derived BlazeFace robustness probes (rotated, small/distant and centrally occluded variants of the two existing rights-cleared photographs) and a synthetic ZXing format matrix for UPC-A/E, EAN-8/13, Code 39/93/128, Codabar, ITF, Data Matrix, Aztec and PDF417. These are evaluation harness additions, not validated recall results. Transformed face images are not independent subjects; the genuine profile candidate is not yet acquired. The format matrix uses clean synthetic symbols and does not establish real-world barcode recall. External image processing remains disabled, face no-match remains unverified, and the overall image-derived PII gate remains incomplete. See the [image-vision evaluation plan](docs/image-vision-evaluation-plan.md).


### Combined image-preflight resource audit — January 1, 2027

A fresh-worker synthetic-only probe now measures OCR followed by the full local visual-PII preflight (QR, general barcode and face) on both rights-cleared face fixtures. It reports aggregate statuses, per-stage/total wall time and available post-run memory while checking that OCR text, pixels, barcode payloads and face geometry are not retained. If the worker does not return, the parent reports a redacted combined_blocked result; this is not automatically classified as a proven CPU timeout. The TFJS dependency audit has identified MediaPipe, TFJS WebGL, TFJS converter and TFJS core as declared peer dependencies of the pinned face-detection package; actual resolved module footprint remains unmeasured. No latest-head runtime result is yet available. See the [image-vision evaluation plan](docs/image-vision-evaluation-plan.md).


The first isolated face stress run detected 9/12 derived variants: it missed a 90°-rotated portrait and both reduced-size astronaut variants. These are only transformations of two source photos, not a representative recall benchmark; the three no-match results remain unverified. The initial non-QR barcode fixture generator was also replaced after discovering the ZXing JS MultiFormatWriter is QR-only. A new independent bwip-js PNG fixture generator is now used for the pending rerun.


The TFJS dependency audit found that the current face-detection package resolves MediaPipe, TFJS WebGL and converter peers, plus deprecated transitive packages (inflight 1.0.6, rimraf 3.0.2 and glob 7.2.3). A narrower Apache-2.0 candidate, @tensorflow-models/blazeface 0.1.0, has only TFJS converter/core peers but uses a different 128×128 model and decoder. It remains an unvalidated A/B candidate, not a replacement.


### Latest image-runtime status — January 1, 2027

The latest isolated image-runtime acceptance is **not green**. OCR-only WASM initialization is fixed and passed a fresh-worker synthetic test (26 ms import, 351 ms extraction, zero outbound requests, synthetic PII blocked, raw OCR text not retained). The clean synthetic barcode matrix is **11/12**; Code 93 is fixed in the fixture generator, while UPC-E remains unresolved in the pinned ZXing JavaScript implementation. Face robustness detected 9/12 transformed variants from only two source photographs, with intermittent cold CPU-limit failures; these are not independent recall data. The combined OCR/visual worker still exceeded the Supabase Edge CPU limit. Do not interpret worker termination as a detector no-match. See the latest evidence in [the image evaluation plan](docs/image-vision-evaluation-plan.md) and [agent handoff](docs/AGENT_MESSAGES.md).

### Revised image moderation direction — January 1, 2027

DEC-031 changes the route to a **local-first, human-reviewed image MVP**. Image objects remain private and image-bearing posts stay pending until a human moderator inspects and approves them through the audited moderation workflow. No image is sent to a third-party AI/vision provider for this MVP; local OCR, face, barcode, metadata and similarity checks are advisory only. Full automated image-PII clearance and semantic vision are not prerequisites for this manual-review release.

The next priorities are production/source parity, the private pending-review flow, the repeated patrol retry fix, separately bounded detector jobs, and a short comparison of permissive open-source engines. The licence/redistribution conditions and candidate exclusions are documented in [the image tooling licence review](docs/IMAGE-TOOLING-LICENSE-REVIEW.md). Semantic vision is deferred and optional, not the next milestone.

### DEC-031 execution update — January 1, 2027

The `Solo` branch now enforces the local-first image MVP at the submission/patrol source level: image-bearing posts cannot auto-publish, external image-vision processing is disabled, and an unchanged privacy-held image is not repeatedly reprocessed on each patrol cycle. A moderator/admin can explicitly request a retry; the request is audited before work starts. Tests pass 233/233 and health checks pass on the current source. See the latest [agent handoff](docs/AGENT_MESSAGES.md) and [task register](docs/TASKS.md).

**Historical January 1 status — superseded January 2, 2027:** production parity is now deployed and verified at submit v19 / patrol v22; see the current checkpoint at the top of this README.

This does not mean image automation is complete: OCR, face and barcode coverage remain incomplete, the combined image worker remains resource-limited, and local detector no-match is not privacy or copyright clearance. Semantic vision remains deferred.


### Computed moderation review queue

The moderator's **Manage posts** view includes filters for automated review signals and failed/incomplete checks. Search covers signal categories and their redacted evidence/uncertainty, and results prioritize posts needing moderator attention. These are triage signals only; moderators still decide and record any consequential action. This Solo-source UI increment has passed CI (242/242 tests and health checks); authenticated browser verification remains pending. It is not a claim of a new production deployment.


### Moderator screening report export — January 2, 2027

Manage posts now provides an **Export screening report** action on every managed post card, including text-only posts with no positive signals. It downloads a standalone HTML report that can be shared or printed to PDF, including saved module states, redacted detector evidence and uncertainty. The export is generated locally and deliberately excludes contributor identity, reporter/contact details, raw OCR text, image bytes and signed preview URLs. Automated screening remains advisory; no-match and incomplete checks are not clearance. Regression tests #53284291489 passed 282/282 and health checks #53284291457 passed; live Pages publication was not independently verified.
