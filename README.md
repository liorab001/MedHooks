# MedHooks — Community Mnemonics Hub

**Source/default branch | `Solo`**

This repository is the **persistent coordination layer** for implementation agents and project maintainers. Keep `AGENTS.md`, `docs/TASKS.md`, `docs/PROJECT_STATE.md`, `docs/AGENT_LOG.md`, and `docs/AGENT_MESSAGES.md` current so work, decisions, risks, and handoffs survive across sessions.

**Backup/restore status:** the latest isolated restore drill passed (2027-01-01: [GitHub Actions run 53055072050](https://github.com/liorab001/MedHooks/actions/runs/53055072050)). It verified migration reconstruction, RLS/grants, recovery/report privacy lifecycle, sanitized public access, and private Storage. The corrected backup workflow now writes a migration-history manifest; a new backup containing that manifest still needs to be generated and restored. The encrypted logical backup does not contain Supabase Auth users or OAuth identities; see [the restore runbook](docs/backup-and-restore.md) before treating it as complete disaster recovery.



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


### AI-assisted moderation status — 2027-01-01

The `Solo` source contains server-side safety screening, a separate copyright-specific triage module, a bounded patrol for existing published content, and a first shared per-policy result envelope used by submission and patrol. The copyright foundation passed the Tests, health, and isolated restore workflows on commit [43880cc](https://github.com/liorab001/MedHooks/commit/43880cc81ce8ccfa2d698386466d179ce17075fa). This is not yet a platform-wide moderation engine: dedicated medical-accuracy, spam, privacy/PII, and OCR/semantic image modules remain planned. OpenAI Moderations is a safety classifier, not a medical fact checker.

**Production caveat:** the deployed Supabase `submit-mnemonic` and `mnemonic-patrol` Edge Functions are older than the current Solo source, and the new copyright migration is not applied. Do not assume the latest copyright screening is live. See [the AI moderation architecture and audit](docs/ai-moderation-architecture.md).


### Production copyright screening rollout — 2027-01-01

The initial copyright screening rollout is live. Supabase migration `20270101005138` is applied; `submit-mnemonic` v14 and `mnemonic-patrol` v13 run the shared screening modules, `submit-report` v26 includes rights-holder intake, and moderation notification worker v3 is deployed. The initial patrol checked all 27 published posts, sampled five unflagged items for QA, and found no safety/copyright flags. See [the AI moderation architecture](docs/ai-moderation-architecture.md) and [medical-accuracy triage design](docs/medical-accuracy-triage.md).

Medical-accuracy triage is planned as a separate, evidence-grounded, non-blocking signal for human review. It is not currently active; OpenAI Moderations remains safety-only.
