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
