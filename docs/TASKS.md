# Task board

_Last updated: 2026-12-31. Keep task IDs stable. Append evidence when status changes._

Status vocabulary: **Open**, **In progress**, **Blocked**, **Done**, **Deferred**. “Done” requires acceptance evidence; “deployed” and “live-verified” are separate claims.

## Completed

| ID | Priority | Scope | Status | Acceptance evidence |
|---|---|---|---|---|
| GIT-DEFAULT-001 | P1 | Promote `Solo` to default and current development/publishing branch | Done | GitHub repo metadata reports `default_branch: Solo`; Pages source confirmed by owner |
| OPS-BACKUP-001 | P1 | Enable direct scheduled and manual encrypted backup on `Solo` | Done | Workflow active; Monday 03:30 UTC schedule and manual dispatch in default branch |
| OPS-BACKUP-002 | P1 | Verify full database + Storage backup export, encryption, integrity sidecar, and artifact upload | Done | Run [52961480479](https://github.com/liorab001/MedHooks/actions/runs/52961480479) completed successfully; encrypted archive and HMAC sidecar verified inside artifact |
| DB-MIGRATION-001 | P1 | Reconcile checked-in migrations with live Supabase history | Done | 17/17 live records match `Solo` migration version prefixes and normalized SQL |
| DB-MIGRATION-002 | P1 | Record missing default-privilege hardening and unresolved-report retention as forward migrations | Done | Applied to Supabase as versions `20261231122431` and `20261231122440`; both migration files committed |
| CI-001 | P1 | Ensure regression suite passes after branch, migration, and coordination changes | Done | Latest run [52965084396](https://github.com/liorab001/MedHooks/actions/runs/52965084396): 109 tests passed, 0 failed |
| DOC-COORD-001 | P1 | Establish persistent multi-agent coordination files and protocol | Done | `AGENTS.md`, project state, roadmap, task board, decisions, journal, and mailbox added |
| OPS-BACKUP-003 | P1 | Dispatch backup workflow on `Solo` to verify real secret-backed HMAC/decrypt check and artifact upload | Done | Run [52966637788](https://github.com/liorab001/MedHooks/actions/runs/52966637788) on `Solo` succeeded (1m18s); `Verify encrypted backup integrity and contents` and artifact upload passed |
| GIT-PR-CLEANUP-001 | P2 | Triage and close superseded PR #2 (`feat/supabase-backend-auth-moderation` -> `main`) | Done | PR [#2](https://github.com/liorab001/MedHooks/pull/2) closed on 2026-12-31 with comment noting `Solo` is the active default branch |

## Open / blocked

| ID | Parent mission | Priority | Status | Task and acceptance criteria |
|---|---|---|---|---|
| OPS-RESTORE-001 | M-01 / M-05 | P1 | Blocked | Restore the encrypted backup into a disposable Supabase environment. Verify HMAC, decrypt, restore roles/schema/data/Storage, and document what works/fails. A new paid project/branch requires a cost quote and owner approval; never test against production. The passphrase stays in the owner's password manager. |
| QA-LIVE-001 | M-01 | P1 | Blocked | Perform authenticated smoke tests using a real member account: sign in, submit a mnemonic, attach an image, edit pending content, vote, report, and verify moderator review. Record only outcomes, never personal tokens or reporter details. |
| ORG-ARCH-001 | M-03 | P1 | In progress | Drafted [org-architecture-design.md](./org-architecture-design.md) covering global vs org-only visibility, membership, verified affiliation, roles, SSO, cross-org sharing, content ownership, and leaving an institution. Awaiting owner design review before any schema changes. |
| I18N-001 | M-02 | P1 | In progress | Drafted [i18n-design.md](./i18n-design.md) covering UI locale vs mnemonic language vs curriculum/region packs, fallback, RTL, Hebrew, search, tag overlays, and translation ownership. Awaiting owner design review before implementation. |
| PRIV-LEGAL-001 | M-01 / M-04 | P1 | Blocked | Obtain and publish the operator's complete legal identity and postal address and confirm privacy notice/legal review before broad EU public launch. Requires owner input. |
| AUTH-EXPORT-001 | M-04 | P2 | Open | Design user data export, account deletion, identity/session revocation, storage cleanup, moderation/audit retention, and legal-hold behavior. |
| MOD-TURNSTILE-001 | M-04 | P2 | Open | Decide whether to add Turnstile/CAPTCHA to anonymous reporting. Document abuse impact, accessibility, privacy, and operating cost before implementation. |
| MOD-NOTICES-001 | M-04 | P2 | Open | Design a reliable email provider/queue with delivery status, retry handling, templates, and notices for contributors/reporters. |
| MOD-STRIKES-001 | M-04 | P2 | Open | Define proportionate warnings, strikes, suspensions, and appeal/reinstatement workflow with immutable audit records. |
| OPS-OFFSITE-001 | M-05 | P2 | Open | Decide on a private off-site backup destination and retention policy beyond 28-day GitHub Actions artifacts. Keep encryption client-side and verify restores. |
| SEC-LEAKED-PASSWORD-001 | M-05 | P3 | Deferred | Reassess Supabase leaked-password protection only if email/password authentication is enabled. Current Email/password provider is disabled, so the advisor warning is not a current password-login exposure. |
| OPS-MONITORING-001 | M-05 | P2 | Open | Define actionable uptime/error monitoring, Edge Function alerting, backup-failure notification, and incident ownership. |
| CONTENT-REVISION-001 | M-04 | P2 | Open | Design published-post edit/version history, re-screening, and rollback before enabling live edits for ordinary contributors. |

## How to maintain this board

- Add a task before substantial work, including short operational fixes.
- Use one task ID per outcome. Split unrelated acceptance criteria into separate tasks.
- Add dependencies and evidence links. Never mark blocked work as done because a document exists.
- When a task changes status, append the reason/evidence and update the project-state or roadmap if the change affects current facts.
- Completed tasks remain here as history; do not erase them. Add a superseding task if new work is required.
