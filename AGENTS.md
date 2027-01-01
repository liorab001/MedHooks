# AGENTS.md — instructions for coding agents

This repository is a persistent workspace shared by the project owner, human contributors, and multiple AI agents. Treat the coordination files as part of the product's engineering system, not optional documentation.

## Start every session here

1. Confirm the repository's current default branch. It is currently `Solo`; use the live GitHub setting rather than relying on an old note.
2. Read `README.md`.
3. Read `docs/PROJECT_STATE.md` for current facts and current caveats.
4. Read `docs/ROADMAP.md` and `docs/TASKS.md` to understand missions and existing work.
5. Read `docs/DECISIONS.md` before revisiting an established decision.
6. Read `docs/privacy-architecture.md` before changing account deletion, anonymous recovery, report intake/resolution, notification delivery, or retention. Its identity-separation rules are mandatory.
7. Read the latest entries in `docs/AGENT_LOG.md` and any open messages in `docs/AGENT_MESSAGES.md`.

Do not ask the user to repeat information already present in these files. If the repository contradicts a note, inspect the live system, establish which source is authoritative, and update the documentation.

## Task management is mandatory

- Before substantial work, create or update a task in `docs/TASKS.md`. This applies to large missions and small fixes.
- Give each task a stable ID. Keep the ID when its status changes; do not recycle completed IDs.
- Record priority, status, scope, acceptance criteria, dependencies/blockers, and the responsible person/agent where known.
- Split large missions into small testable tasks. Link child tasks to their parent mission.
- Do not silently delete, rewrite, or mark someone else's task complete. Add a note explaining any superseding decision.
- Mark a task complete only after its acceptance criteria are verified. Distinguish implemented, locally tested, CI-passed, deployed, and live-verified states.

## Inter-agent communication and logging

- Append a journal entry to `docs/AGENT_LOG.md` after every work session that changes code, configuration, database state, tests, or project documentation.
- A journal entry must include: date/time (UTC), agent identity (or tool/session label), task IDs, concise summary, files/database objects changed, commit SHA, tests/checks actually run and their outcomes, and remaining work or blockers.
- Use `docs/AGENT_MESSAGES.md` for messages addressed to the next agent or a named agent. Messages are append-only: reply with a new entry rather than silently editing or deleting an earlier message.
- Every handoff must say what is safe to do next, what must not be repeated, what remains unverified, and where the evidence lives.
- Update `docs/PROJECT_STATE.md`, `docs/ROADMAP.md`, and `docs/TASKS.md` when their facts or statuses change. Keep the README as the human-friendly entry point.

## Branch and change policy

- The current default branch is `Solo`, and GitHub Pages publishes that branch to `medhooks.app` (see the repository CNAME and Pages deployment history).
- The project owner explicitly authorized non-published development for computed image moderation. Continue this work on `feat/image-moderation-isolated`; do not push routine work to `Solo`.
- A push to `Solo` is a public website release. Do not push to, merge into, or change the Pages source branch without the owner's explicit release approval.
- Do not create additional feature branches, pull requests, or merges merely by habit. Use the authorized work branch until the owner changes the workflow.
- Do not delete `main` or any other branch without an explicit request.
- Keep commits scoped and clearly named. Do not claim that a change is deployed merely because it was committed.
- The production Edge Function deployment workflow for image screening is hard-disabled. Do not re-enable it until exact package, transitive dependency, WASM/model/weight/language-data and NOTICE/licence checks are complete, the required synthetic Edge Runtime gates pass, and the project owner separately approves a production release. The licence review document is due diligence, not a legal opinion.
- Keep experimental local OCR, face, barcode and fingerprint engines on the development branch. CI may exercise only synthetic/rights-cleared fixtures; do not ship these assets or runtime code to production while their exact legal/provenance gates remain open.

## Owner direction: freeze detector expansion; finish the moderation aid

The project owner explicitly clarified on 2027-01-01 that exhaustive computed image detection has become a work sink. MedHooks needs a useful, conservative aid for human moderators, not a near-perfect automated image-classification system. This direction supersedes older detector-first next steps in task files, evaluation notes and handoffs.

- **Freeze further detector development.** Do not implement independent OCR/face/barcode/fingerprint runtime jobs, a detector registry/aggregator, new model/decoder alternatives, broad corpus expansion, accuracy/recall campaigns, resource benchmarking, or repeated combined-worker experiments. Do not treat the existing `IMAGE-PIPELINE-SPLIT-001` contract slice as a mandate to continue.
- **Retain existing useful signals as advisory evidence only.** A positive or similarity/metadata signal is a review lead, not proof of infringement or PII. No-match, missing, disabled, failed, low-confidence, unavailable or incomplete is unknown, never clearance.
- **Keep the human workflow central.** Image-bearing posts remain private and pending until an authenticated moderator has inspected the original image and taken an audited action. Present a useful signed preview and the evidence already available, with clear incomplete/unknown labels. Non-moderators must not access pending images. Text-only moderation remains independent.
- **No external image transfer or automatic image publication.** Do not re-enable external image providers, detector deployments or auto-publish paths as part of this work. The existing production code mismatch is a separate, owner-approved reconciliation issue; the repo deployment lock does not alter already-deployed functions.
- Reopen a detector issue only when a specific, reproducible moderation-workflow problem cannot reasonably be handled by the human reviewer, and only with a narrow scope and explicit owner approval. Do not pursue detector completeness as a release criterion.

The active image-moderation work is the manual-review capability, its moderator evidence UX, authenticated access controls, audit trail and safe release reconciliation—not detector coverage.

## Supabase and database safety

- Never place database URLs/passwords, Supabase service-role/secret keys, OpenAI keys, OAuth client secrets, backup passphrases, access tokens, or user credentials in Git, logs, task files, or chat.
- The browser may contain only the Supabase project URL and publishable key. Server-only credentials stay in Supabase/GitHub secret stores.
- Before a database change, inspect `supabase migration list --remote` (or the equivalent live history) and compare it with `supabase/migrations/`.
- Treat applied migrations as immutable history. Never edit an applied migration to change past behavior. Create a new migration for a correction or enhancement.
- Never run `supabase db push --remote`, `supabase migration repair`, a reset, or destructive SQL against production until the migration history has been checked and the exact operation is understood.
- Test migrations and restore procedures against a disposable environment before relying on them in production.
- Do not create paid projects/branches, upgrade plans, enable billing, or incur new recurring costs without quoting the cost and obtaining the project owner's explicit approval.
- Never expose private user data, reporter details, auth identifiers, or storage object paths in public logs or messages.
- Preserve `docs/privacy-architecture.md` as a hard constraint. Never add account identifiers or account-derived joins to anonymous recovery. Any proposed exception requires a new decision, explicit project-owner approval, privacy review, and regression coverage before implementation.
- Moderation actions: never require a fake community report for staff-initiated action. Use the moderator-only atomic `moderate_mnemonic_with_audit` RPC, require a reason, preserve before/after state and actor attribution, and keep direct actions separate from report disposition. Flag/unflag is an internal marker and must not silently change visibility.

## Engineering and release quality

- Inspect the implementation before modifying it. Do not invent files, APIs, secrets, credentials, or completed checks.
- Add regression tests for behavior changes and run `npm test` when the change affects the application, helpers, migrations, or workflow contracts.
- Inspect GitHub Actions results after pushing. Fix failing checks and record the final run URL and conclusion.
- For deployed Edge Functions, compare repository source with the deployed version when practical. A source match is not proof of a successful authenticated user journey.
- For backups, distinguish successful export/encryption/upload from a verified restore. Keep those statuses separate.
- Keep security, privacy, accessibility, localization, and institutional tenancy in scope when relevant.
- Do not expose Chain-of-Thought or hidden reasoning. Record concise decisions, evidence, and outcomes only.

## Handoff checklist

Before ending a session:
- [ ] Update affected task statuses and acceptance evidence.
- [ ] Append a journal entry.
- [ ] Add an agent message when another agent needs to continue.
- [ ] Update project state and roadmap if relevant.
- [ ] Run and inspect the relevant tests/checks.
- [ ] State clearly what remains unverified.

## AI moderation and copyright governance

- Read `docs/medical-accuracy-triage.md` before implementing medical-accuracy checks. Do not confuse concise/incomplete mnemonics with material errors.
- Future medical-accuracy signals must use `blocksPublicationOnSignal: false`; they may route posts to human review but may never change visibility, publish/hide/remove/edit content, issue sanctions, or block contributor accounts.
- Require proposition-level evidence from approved, versioned medical references, uncertainty labels, human-reviewed evaluation and an explicit provider/privacy/cost decision before activation. Keep the module `not_configured` until then.

- Read `docs/ai-moderation-architecture.md` before changing the screening pipeline. It records the current source/live deployment mismatch, policy-module boundaries, reliability issues, and target shared architecture.
- Keep safety, copyright, medical accuracy, spam/abuse, privacy/PII, and image-inspection modules independently versioned and independently failed/cleared. Never infer that an unconfigured or failed module is clear.
- OpenAI Moderations is a safety classifier, not a medical fact checker. A medical-accuracy module requires its own evaluation, uncertainty handling, and cost review.

- Before changing upload licensing, copyright screening, AI moderation, rights-holder intake, moderator workflows, or contributor sanctions, read docs/copyright-governance-plan.md and the governing decisions DEC-025/DEC-026.
- Treat AI as broad screening/triage capacity: cover every new submission and plan periodic re-screening of existing content. Provide explainable signals and prioritize human review.
- AI flags are not proof or moderation actions. Never let AI make final copyright findings, decide formal legal notices, issue strikes, suspend/ban contributors, or permanently delete content. Human moderators own consequential decisions through the DEC-024 audit path.
- Evaluate both false positives and missed detections; include sampled unflagged content, deduplicate alerts, and version screening logic. Do not blindly learn from moderator actions or add paid AI services without explicit owner approval.


## Moderator browse actions and contributor strikes
- Browse cards and opened post details must expose the same collapsed, moderator-only **Moderate** menu. Keep it out of ordinary student views and demo posts.
- Keep routine patrol lightweight: **Flag for review** is the one-click internal marker; it must not change visibility, create a community report, rerender Browse, or reset the selected tag/scroll position.
- Hide, remove, restore and clear-flag actions require a reason and use the atomic audited moderation RPC.
- Contributor strikes require a linked author account, exact source-post ownership validation, a reason, and one atomic audit record. Never issue strikes from AI signals alone.
- Strikes are manual records, not an automatic threshold: do not automatically suspend/block a contributor after a fixed count. Any posting restriction is a separate human moderator decision.
