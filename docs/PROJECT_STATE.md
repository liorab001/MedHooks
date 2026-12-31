# Project state

_Last verified: 2026-12-31 (UTC). Update this file when deployment, architecture, secrets setup, or operational status changes._

## Source of truth

- GitHub repository: `liorab001/MedHooks`
- Default/development/publishing branch: `Solo`
- Public Netlify URL: https://medhooks.netlify.app/ (published from `Solo`; verified returning `HTTP 200` publicly on 2026-12-31).
- Legacy GitHub Pages mirror: https://liorab001.github.io/MedHooks/ (retained from `Solo` during cutover).
- Legacy branch: `main` is retained; it is not the active development/publishing source.
- Latest verified application/restore-drill baseline before this coordination update: commit `9e39740f` (2026-12-31).

## Product status

MedHooks is a public early beta, an English-first community library for focused medical mnemonics. The intended direction is one shared global core with optional organization-specific capabilities and localized curriculum packs; do not create organization-specific forks. We are **not** currently targeting a specific university; the only practical near-to-mid-term partner scenario is optionally integrating with a **student organization's website** that already manages its own users, if that comes up.

The current site is a standalone HTML/CSS/JavaScript application with shared helper modules. It uses Supabase for authentication, PostgreSQL, private Storage, and Edge Functions.

## Live Supabase environment

- Project ref: `nyfmtjewncporixcowcf`
- Region: `eu-west-1` (Ireland)
- Project status: `ACTIVE_HEALTHY`
- Database: PostgreSQL 17
- Auth: Google OAuth via on-demand Google Identity Services popup (`signInWithIdToken` with SHA-256 cryptographic nonce, avoiding `nyfmtjewncporixcowcf.supabase.co` on the Google prompt, plus browser-redirect fallback); Email/password provider disabled.
- Browser configuration contains only public identifiers (Supabase project URL, publishable key, and public Google OAuth Web Client ID). Never copy server-side credentials or OAuth client secrets into this file.
- Private Storage bucket: `medhooks-images`, private, PNG/JPEG/WebP, 5 MiB limit.
- Nine exposed public application tables currently have RLS enabled.

### Active Edge Functions

| Function | Status | JWT verification | Role |
|---|---|---:|---|
| `submit-mnemonic` | Active, version 8 | Required | Validates submissions, performs safety screening, assigns publication state server-side |
| `submit-report` | Active, version 7 | Not required at gateway | Public report intake; validates any supplied user session and rate-limits |
| `mnemonic-patrol` | Active, version 9 | Required | Scheduled moderation/similarity patrol |
| `delete-mnemonic` | Active, version 4 | Required | Server-authorized mnemonic deletion |
| `ai-moderate` | Active legacy endpoint, version 7 | Required | Retired; returns HTTP 410; not the active submission flow |

All five functions allow both `https://medhooks.netlify.app` and `https://liorab001.github.io` in `allowedOrigins` and were deployed and CORS-verified on 2026-12-31.

## GitHub Actions

- `.github/workflows/test.yml`: tests on pushes to `Solo`/feature branches, pull requests, and manual dispatch.
- `.github/workflows/daily-medhooks-ai-patrol.yml`: daily at 04:15 UTC, plus manual dispatch.
- `.github/workflows/backup.yml`: weekly Monday at 03:30 UTC, manual dispatch, and reusable `workflow_call`.
- Required backup repository secrets are `SUPABASE_DB_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `BACKUP_ENCRYPTION_PASSPHRASE`. Never record their values here.

### Backup state

- Latest manual encrypted backup run on `Solo`: [52966637788](https://github.com/liorab001/MedHooks/actions/runs/52966637788) (completed `success` in 1m18s; includes live secret-backed `scripts/verify-backup.mjs` HMAC/decrypt/manifest check and artifact upload). Previous run on `main`: [52961480479](https://github.com/liorab001/MedHooks/actions/runs/52961480479) (`medhooks-encrypted-backup-52961480479`, expires 2027-01-28).
- Artifacts contain encrypted archive plus HMAC sidecar; no plaintext SQL/Storage files are uploaded.
- Database roles/schema/data and private Storage objects are included.
- Auth users, OAuth identities, sessions, refresh tokens, and MFA secrets are not included.
- Export, encryption, live HMAC/decrypt verification, and artifact upload succeeded in run [`52966637788`](https://github.com/liorab001/MedHooks/actions/runs/52966637788).
- First disposable restore-drill run [`52975980135`](https://github.com/liorab001/MedHooks/actions/runs/52975980135) passed HMAC/decryption, roles/schema/data replay, and bucket creation, then failed at the anonymous base-table ACL assertion. A read-only query against live Supabase independently confirms `anon` has no SELECT privilege on `mnemonics`, `profiles`, `reports`, or `user_roles`; the failure is consistent with broader default grants on the fresh local target, as described in the Supabase restore guide. The runner is being corrected to normalize destination defaults before restoring.
- The backup Storage manifest contained zero actual objects. The disposable restore drill adds one synthetic 1×1 PNG to the temporary manifest to exercise a non-empty Storage upload; it never touches production.

## Migration history

As of 2026-12-31, the live database has 17 migration records. The `Solo` branch now has 17 migration files with matching timestamp prefixes and SQL statements (ignoring comments/formatting). The 15 historical entries were aligned to the live record; two unapplied follow-up changes were then applied through Supabase and committed as migrations:

- `20261231122431_revoke_default_structural_privileges`
- `20261231122440_preserve_unresolved_report_retention`

The second migration explicitly preserves pending reports until moderator resolution; resolved reports and moderation audit rows are retained for 24 months, rate-limit hashes for 24 hours, and old cron run details for 14 days.

**Migration rule:** keep applied migration files immutable. For every future production schema change, add a new migration, verify it in an isolated environment, and compare the remote migration list before applying it. Never replay or repair migration history blindly.

## Verified capabilities

- Public browsing uses sanitized published-content projections and aggregate vote counts.
- Individual vote rows are not publicly readable.
- Anonymous readers cannot access private base records, report contents, or moderation records.
- Reports are submitted through a server endpoint with HMAC rate limiting.
- Submissions are checked server-side; only complete, unflagged safety checks with eligible screened images may auto-publish. Incomplete/flagged/unsupported cases stay pending review.
- Direct authenticated writes are forced to pending review and have a per-account submission throttle.
- Private image access is enforced by Storage policies and ownership/published-content checks.

## Known limitations and open work

- [OPS-RESTORE-001] Run a complete restore drill on a disposable Supabase environment. A new paid project/branch needs an explicit price quote and user approval. The backup passphrase must stay in the user's password manager; do not request it in chat.
- [QA-LIVE-001] Verify a real authenticated submission (and, ideally, edit, upload, vote, report, and moderation flows) after the latest deployed function versions. This needs the owner's Google-authenticated session; agents without that session must not fake the test.
- [AUTH-NETLIFY-001] Confirm the **live Supabase Auth → URL Configuration** has Site URL `https://medhooks.netlify.app/` and redirect allowlist entry `https://medhooks.netlify.app/**`. The repository `supabase/config.toml` does not itself prove the hosted Auth dashboard setting was changed. Retain the GitHub Pages redirect entry while that mirror remains in use.
- [PRIV-LEGAL-001] Privacy notice updated with operator label `liorab001` and contact email `abk6.yt@gmail.com` (`DEC-010`); no personal phone number or home address published for this free non-commercial beta.
- [AUTH-EXPORT-001] Design account export/deletion workflow.
- [MOD-TURNSTILE-001] Decide whether to add CAPTCHA/Turnstile for anonymous report intake.
- [MOD-NOTICES-001] Design reliable email notices and warning/strike/appeal history.
- [ORG-ARCH-001] Specify organization, affiliation, SSO, and institutional content-pack architecture before coding.
- [I18N-001] Specify internationalization/localized curriculum pack model.
- Email/password remains disabled, so the Supabase leaked-password-protection advisor warning is not an active password-login exposure. Reassess if password-based auth is ever enabled.
- The Supabase advisor also reports seven currently unused indexes; don't remove them without workload evidence.
