# Project state

_Last verified: 2026-12-31 (UTC). Update this file when deployment, architecture, secrets setup, or operational status changes._

## Source of truth

- GitHub repository: `liorab001/MedHooks`
- Default/development/publishing branch: `Solo`
- Public Netlify URL: https://medhooks.netlify.app/ (published from `Solo`; verified returning `HTTP 200` publicly on 2026-12-31).
- Legacy GitHub Pages mirror: https://liorab001.github.io/MedHooks/ (retained from `Solo` during cutover).
- Legacy branch: `main` is retained; it is not the active development/publishing source.
- Latest verified restore-drill implementation baseline: commit `3a4e137b` (2026-12-31).

## Product status

MedHooks is a public early beta, an English-first community library for focused medical mnemonics. The intended direction is one shared global core with optional organization-specific capabilities and localized curriculum packs; do not create organization-specific forks. We are **not** currently targeting a specific university; the only practical near-to-mid-term partner scenario is optionally integrating with a **student organization's website** that already manages its own users, if that comes up.

The current site is a standalone HTML/CSS/JavaScript application with shared helper modules. It uses Supabase for authentication, PostgreSQL, private Storage, and Edge Functions.


## Planned $0 branded-domain migration (not yet started)

- Owner approved pursuing `https://medhooks.edu.eu.org/` through EU.org's open `EDU.eu.org` namespace, with the existing GitHub Pages deployment as the eventual static host. This preserves a branded URL without paying for a domain or Netlify plan. This is a target, **not an acquired/available/approved domain**.
- EU.org's official open-domain registry describes `EDU.eu.org` as intended for educational sites. The official registration guide requires nameservers to be configured before the request and says each request is human-validated; timing and approval are not guaranteed. EU.org is a volunteer namespace and states it has no relation to the European Union.
- The official EU.org contact-creation form requests real contact details and explicitly warns that Gmail rejects its validation emails. The owner must create the contact handle directly with a reachable non-Gmail address and choose the private/WHOIS-hidden option. Do not put personal contact details or passwords in Git, chat, agent logs, or messages.
- DNS host candidate: Hostry Free DNS advertises a free external-domain DNS service and lists `ns1.hostry.com`, `ns2.hostry.com`, `ns3.hostry.com`, and `ns4.hostry.com`. Its interface must be checked to confirm it accepts and serves the `medhooks.edu.eu.org` zone before EU.org delegation. DNSExit is **not** the pre-delegation choice: its own setup page says the domain must already point to DNSExit nameservers before creating the DNS zone, which creates a circular dependency for the EU.org application.
- After domain approval, configure GitHub Pages custom domain and DNS, enable GitHub HTTPS, then update canonical/OG/Twitter metadata, Supabase Auth Site URL and redirect allowlist, Google OAuth authorized JavaScript origin, `allowedOrigins` in all relevant Edge Functions, and any CSP/Netlify-specific references. Test Google GIS and OAuth fallback plus report, submit, edit, upload, vote, and moderator journeys.
- Keep `https://medhooks.netlify.app/` as canonical production until the new domain passes all checks. Do not point visitors to `https://liorab001.github.io/MedHooks/` as the final URL, do not add `CNAME`/custom-domain files before domain control is confirmed, and do not cancel Netlify yet.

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
| `submit-report` | Active, version 8 | Not required at gateway | Public report intake; validates any supplied user session, rate-limits, and inserts reports using its INSERT-only private-table grant |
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
- First disposable restore-drill run [`52975980135`](https://github.com/liorab001/MedHooks/actions/runs/52975980135) failed at the anonymous base-table ACL assertion because the fresh local target had broader default privileges than the hosted source. A read-only query against live Supabase independently confirmed `anon` has no SELECT privilege on `mnemonics`, `profiles`, `reports`, or `user_roles`. The runner now resets target defaults before replaying the source dump.
- Corrected restore-drill run [`52980109525`](https://github.com/liorab001/MedHooks/actions/runs/52980109525) succeeded: HMAC/decryption, roles/schema/data restore, all 9 RLS flags, anonymous base-table denial, 19 sanitized published rows, and private Storage bucket checks passed. The source manifest had zero actual objects; one synthetic 68-byte PNG was uploaded only to the disposable local bucket to exercise the object restore path.
- Regression tests [run `52980109568`](https://github.com/liorab001/MedHooks/actions/runs/52980109568) passed 110/110, and GitHub Pages build/deployment [run `52980107633`](https://github.com/liorab001/MedHooks/actions/runs/52980107633) succeeded. These are GitHub checks; Netlify deployment was not independently inspected through a Netlify connector in this session.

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


### 2026-12-31 live QA findings

- Owner's Netlify-hosted mobile smoke test confirmed Google-authenticated requests reached live Supabase Edge Functions.
- Published mnemonic edit failed because `submit-mnemonic` version 8 accepted `published` in its lookup but only updated rows whose status was `pending_review`. Live function logs showed the update matched no row. The edit update is being corrected to permit the two already-authorized statuses while retaining the author-ID predicate.
- Report submission for the observed test was rejected with HTTP 400 because its explanation contained fewer than the server's 10 required characters. The form did not declare the minimum and the browser client displayed only the generic SDK non-2xx message. The server-side minimum remains; UI validation and readable error extraction are being corrected.
- The user-posted report was **not inserted**; the Edge Function rejected it before database insertion.
- Netlify's injected badge is not part of the application bundle. The Netlify team is Free and was created on 2026-12-31. Netlify's published plan rules lock global badge removal for such Free teams. No plan upgrade or hosting cutover has been performed; owner decision is required.


### 2026-12-31 report persistence follow-up

- Owner's follow-up report passed the 10-character validation and reached the database, but the live function returned HTTP 500. Supabase function logs recorded `Report insert failed permission denied for table reports`.
- Live table grants confirmed `service_role` has INSERT but not SELECT on private `public.reports`. The handler chained `.select("id").single()` to an insert, requiring unnecessary SELECT to return a row ID that the frontend never uses.
- **Fixed and deployed as `submit-report` version 8**: removed the read-back and return only `{ received: true }`. Did not add any privilege, change RLS, or create a migration. Re-read the deployed source to confirm the plain insert and receipt response.
- The live report has not yet been re-submitted after v8, so report persistence is not yet live-verified.

## Known limitations and open work

- [QA-EDIT-001] Corrected owner edits for pending and published mnemonics; repeat a live edit after deployment.
- [QA-REPORT-001] Clarified report explanation validation and Edge Function errors; repeat a live report with a sufficiently detailed explanation after deployment.
- [QA-LIVE-001] Verify a real authenticated submission (and edit, upload, vote, report, and moderation flows) after the latest deployed function and frontend versions. This needs the owner's Google-authenticated session; agents without that session must not fake the test.
- [NETLIFY-BADGE-001] Decide whether to retain Netlify with the injected badge or approve a paid plan / free hosting cutover. No upgrade or cutover was performed.
- [AUTH-NETLIFY-001] Confirm the **live Supabase Auth → URL Configuration** has Site URL `https://medhooks.netlify.app/` and redirect allowlist entry `https://medhooks.netlify.app/**`. The repository `supabase/config.toml` does not itself prove the hosted Auth dashboard setting was changed. Retain the GitHub Pages redirect entry while that mirror remains in use.
- [PRIV-LEGAL-001] Privacy notice updated with operator label `liorab001` and contact email `abk6.yt@gmail.com` (`DEC-010`); no personal phone number or home address published for this free non-commercial beta.
- [AUTH-EXPORT-001] Design account export/deletion workflow.
- [MOD-TURNSTILE-001] Decide whether to add CAPTCHA/Turnstile for anonymous report intake.
- [MOD-NOTICES-001] Design reliable email notices and warning/strike/appeal history.
- [ORG-ARCH-001] Specify organization, affiliation, SSO, and institutional content-pack architecture before coding.
- [I18N-001] Specify internationalization/localized curriculum pack model.
- Email/password remains disabled, so the Supabase leaked-password-protection advisor warning is not an active password-login exposure. Reassess if password-based auth is ever enabled.
- The Supabase advisor also reports seven currently unused indexes; don't remove them without workload evidence.
