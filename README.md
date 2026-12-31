# MedHooks

**An open, student-led library of focused medical mnemonics.** MedHooks helps medical students share, find, and improve memorable explanations without advertisements or commercial tracking.

> **Project status:** Public early beta. The canonical public site is [medhooks.app](https://medhooks.app/), served by GitHub Pages from the repository's default `Solo` branch. Netlify retains a deployment, but its Free team's credit allowance is currently exhausted and recent production deploys are being skipped. The original GitHub Pages URL is retained as a legacy route. The cloud-backed community features use Supabase. This is an educational study aid, not a clinical reference or a replacement for textbooks, guidelines, or professional judgement.

## Current operating status

| Area | Current state |
|---|---|
| Source/default branch | `Solo` |
| Public hosting | GitHub Pages custom domain (`https://medhooks.app/`) from `Solo`; Netlify currently credit-exhausted |
| Supabase | Connected project is active and healthy |
| Authentication | Google OAuth; Email/password provider disabled |
| Public community data | Published mnemonics and aggregate vote counts use sanitized projections |
| Submissions | Server-validated; complete, unflagged safety screens can publish automatically; flagged or incompletely screened posts remain pending review |
| Reports | Server-side intake with validation and HMAC-based rate limits |
| Moderation | Role-checked moderator actions and audit records |
| Private images | Supabase Storage bucket `medhooks-images` |
| Automated tests | `npm test` and GitHub Actions on `Solo` |
| AI patrol | Scheduled daily at 04:15 UTC |
| Encrypted backup | Scheduled Mondays at 03:30 UTC; manual dispatch also available |
| Backup verification | Encrypted backup and isolated restore drill passed; Auth identities remain outside backup scope |

The legacy `main` branch is retained as historical/legacy branch material. **New development and documentation updates belong on `Solo` unless the project owner explicitly directs otherwise.**

## Product features in the public beta

- Browse and search published mnemonics by text and tags without signing in (guest read access through the sanitized public projection).
- Explore 23 published curated demo mnemonics across anatomy, physiology, pathology, pharmacology, microbiology, and clinical reasoning. Newer samples include source links for follow-up reading.
- Submit focused mnemonics with an explanation, tags, and optional image.
- Sign in with Google to vote, contribute, and edit your own submissions. Account-gated bookmarks, official share and Anki actions are the next access-control milestone; the current UI does not yet enforce that policy.
- Create contributor profiles and show published contributions and aggregate votes.
- Report public content without signing in.
- Review pending submissions and reports using server-controlled moderator permissions.
- Keep user-uploaded images private by default and expose only images permitted by the storage policies.

The submission pipeline lives in the `submit-mnemonic` Edge Function. It verifies the authenticated member, checks restrictions and image ownership, validates image signatures/dimensions, performs the configured OpenAI safety screen, and makes the publication decision server-side. The legacy `ai-moderate` function is retired; it is not the active submission path. The current public UI offers Google sign-in only, and the Email/password provider is disabled in Supabase.

Report intake goes through `submit-report`, not direct browser inserts. It validates reports and applies privacy-preserving HMAC rate limits (8 per network per hour; temporarily 10 per email per 24 hours during launch, pending review after 30 days of live data). Turnstile verification is enabled for anonymous reports with server-side Siteverify, hostname and action checks. The Resend Free moderation-email pipeline is prepared but not activated until sender DNS and server credentials are configured. The published community moderation and appeal policy is available in the Terms & Policies section of the app and `docs/moderation-policy.md`.

## Operations and known limitations

- The live Supabase project is active. All nine exposed application tables have RLS enabled, the image bucket is private, and the daily database retention-cleanup job is active.
- GitHub Actions runs regression tests on pushes to `Solo` and feature branches.
- The encrypted backup includes PostgreSQL roles/schema/data and private Storage objects. It does **not** include Supabase Auth users, OAuth identities, sessions, refresh tokens, or MFA secrets. A restored environment needs identity reconciliation and users may need to sign in again.
- Every new backup is HMAC-checked, decrypted on the temporary runner, and checked for expected SQL exports and Storage objects before upload. The first backup artifact is retained for 28 days. Keep an encrypted copy in separate private storage for longer-term retention; GitHub Actions artifacts alone are not an off-site disaster-recovery strategy.
- Encrypted export, HMAC/decryption verification, artifact upload, and the isolated restore drill have all succeeded. The original drill [run 52980109525](https://github.com/liorab001/MedHooks/actions/runs/52980109525) and latest repeat [run 53011622850](https://github.com/liorab001/MedHooks/actions/runs/53011622850) restored roles/schema/data; the latest run also verified RLS on all nine application tables, anonymous denial on private base tables, 19 sanitized published rows, and private Storage restoration using one synthetic PNG in the disposable bucket (the encrypted source backup had zero real image objects). The latest runner pins the same Supabase CLI `3.8.0` in backup and restore workflows and normalizes target default privileges before replaying the dump. Supabase Auth users, OAuth identities, sessions, refresh tokens, and MFA secrets are not included in the archive and require a separate identity-reconciliation plan in a real disaster.
- Self-service account export, account-gated and account-attributed bookmark/share/Anki actions, moderation decision emails, and a private long-term off-site backup destination remain open. Self-service account deletion and its published-contribution anonymization policy are implemented and deployed, but the destructive journey still needs acceptance testing with a disposable non-admin Google account. The live anonymous-report Turnstile challenge and report insertion have been verified. The current short-term GitHub artifact is encrypted but accessible as ciphertext to public-repository readers and retained 28 days. The operator/contact disclosure and privacy/terms notice are published for the current non-commercial beta; this is not a legal-compliance certification.
- A complete warning/strike/appeal workflow and full synchronization of bookmarks/study preferences across devices remain future work.
- The current service is English-first. Organization-specific sharing, verified affiliation, institutional SSO, and localized curriculum packs are roadmap work; do not build separate forks for each institution.

## Repository map

| Path | Purpose |
|---|---|
| `MedHooks - Community Mnemonics Hub Prototype.html` | Main standalone application |
| `backend/` | Supabase browser adapter, public configuration, and OAuth diagnostic page |
| `supabase/functions/` | Server-side submission, report, moderation patrol, and delete functions |
| `supabase/migrations/` | Versioned database history, kept aligned with live Supabase migration records |
| `scripts/` | Encrypted-backup Storage export and Storage restore helpers |
| `tests/` | Node.js regression and integration-contract tests |
| `docs/architecture.md` | Application, identity, data, and API architecture |
| `docs/security-and-operations.md` | Security posture, moderation, privacy, and operations |
| `docs/moderation-policy.md` | Concise public community rules and appeal route |
| `docs/backend-setup.md` | Supabase, OAuth, migrations, functions, and deployment setup |
| `docs/backup-and-restore.md` | Backup scope, secrets, verification, and restore procedure |
| `AGENTS.md` | Required instructions for coding agents and automated contributors |
| `docs/PROJECT_STATE.md` | Current system state and source-of-truth facts |
| `docs/ROADMAP.md` | Long-term missions and milestones |
| `docs/TASKS.md` | Active, blocked, and completed actionable tasks |
| `docs/DECISIONS.md` | Durable product and technical decisions |
| `docs/AGENT_LOG.md` | Append-only work journal and handoffs |
| `docs/AGENT_MESSAGES.md` | Append-only inter-agent mailbox |

## Working on MedHooks

**Before making changes, read [AGENTS.md](./AGENTS.md).** It explains how agents should inspect the current state, track work, avoid unsafe database operations, test changes, and hand off context to the next agent.

The shared coordination files are deliberately part of the repository:
- [Project state](./docs/PROJECT_STATE.md) tells the next agent what is true now.
- [Roadmap](./docs/ROADMAP.md) records the long-term missions.
- [Task board](./docs/TASKS.md) tracks big and small deliverables.
- [Decision log](./docs/DECISIONS.md) preserves decisions and their rationale.
- [Agent work journal](./docs/AGENT_LOG.md) records completed work, checks, commits, and remaining issues.
- [Agent mailbox](./docs/AGENT_MESSAGES.md) carries explicit handoffs and messages between agents.

These files are the persistent coordination layer for agents working through GitHub. Every agent must read them, create/update tasks before substantial work, append a journal entry after work, and leave an explicit handoff where another agent needs to continue. Do not silently drop open tasks or claim a task passed without evidence.

## Operations

A no-cost [MedHooks health-check workflow](./.github/workflows/health-check.yml) runs after pushes to `Solo` and every 30 minutes. It checks the canonical site, public Supabase browse API, report-function CORS preflight, and whether an encrypted backup has completed successfully within nine days. Failed checks create a failed GitHub Actions run. To receive email alerts, enable GitHub Actions failure notifications in your GitHub notification settings; this is account-level configuration and is not changed by repository code.

## Run locally

The prototype is a standalone HTML file. With Python 3 installed:

```bash
python -m http.server 8000
```

Open:

[http://localhost:8000/MedHooks%20-%20Community%20Mnemonics%20Hub%20Prototype.html](http://localhost:8000/MedHooks%20-%20Community%20Mnemonics%20Hub%20Prototype.html)

The prototype loads Tailwind CSS and Google Fonts from their CDNs, so those resources need an internet connection.

## Run the tests

Requires **Node.js 20 or newer**. No package installation is currently required.

```bash
npm test
```

Use regression tests when changing shared helpers, moderation, storage, or cloud integration. Run the tests before handing off changes and record the result in `docs/AGENT_LOG.md`.

## Production direction

MedHooks should evolve as **one shared, international core platform** with optional organization-specific capabilities layered on top. We are **not** currently aiming to partner with a specific university; the most practical future partner scenario is optionally integrating with a **student organization's website** (adapting its existing user system if that happens) rather than building university-specific systems or separate code forks. See [the roadmap](./docs/ROADMAP.md), [the organization design note](./docs/org-architecture-design.md), and [the architecture](./docs/architecture.md).

Identity, tenant membership, permissions, votes, publication state, reports, and moderation decisions must be enforced server-side. Never trust a browser-supplied role or publication decision. Before a production database change, inspect migration history and create a versioned migration; see [backend setup](./docs/backend-setup.md).

## Content and licensing

MedHooks is intended for educational memory aids, not for replacing authoritative medical sources. Keep contributions focused, understandable, and appropriately sourced.

- **Application source code:** [MIT License](./LICENSE).
- **Mnemonic text, explanations, and original diagrams:** intended to be contributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), subject to the contributor's rights and the full license terms.

See [CONTENT-LICENSE.md](./CONTENT-LICENSE.md). Do not contribute textbook scans, paid illustrations, copied question-bank material, patient records, or material you do not have permission to share.

---

**MedHooks is built by and for the medical student community.** The goal is to make useful memory hooks easier to share, discover, and improve—openly and responsibly.


### Anonymous-post recovery codes
Account deletion now prepares a high-entropy recovery code for eligible retained anonymous posts. Only SHA-256 code hashes and retained post IDs are stored; recovery records contain no contributor identity or email. The code is shown after successful deletion and included in a Resend farewell email when the provider key is available. The Report a Post form accepts the code for contributor removal requests; server-side verification links the request to an authorized retained post. Human moderation remains required. Full destructive acceptance testing still requires a disposable non-admin account.
