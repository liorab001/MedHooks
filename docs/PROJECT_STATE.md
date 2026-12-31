# Project state

_Last verified: 2026-12-31 (UTC). Current-state summary updated after the owner-reported custom-domain smoke tests and Netlify credit investigation._

## Source of truth

- GitHub repository: `liorab001/MedHooks`
- Default/development/publishing branch: `Solo`
- **Canonical public URL:** https://medhooks.app/ (GitHub Pages custom domain from `Solo`; owner confirmed homepage load and five successful core-flow checks).
- **Netlify status:** https://medhooks.netlify.app/ is currently credit-exhausted; its latest production deploys were skipped. Do not rely on it as a fallback until credits reset and a fresh deploy succeeds.
- Legacy GitHub Pages route: https://liorab001.github.io/MedHooks/ (kept in auth/CORS allowlists for compatibility).
- Legacy branch: `main` is retained; it is not the active development/publishing source.
- Latest verified restore-drill implementation baseline: commit `3a4e137b` (2026-12-31).

## Product status

MedHooks is a public early beta, an English-first community library for focused medical mnemonics. The intended direction is one shared global core with optional organization-specific capabilities and localized curriculum packs; do not create organization-specific forks. We are **not** currently targeting a specific university; the only practical near-to-mid-term partner scenario is optionally integrating with a **student organization's website** that already manages its own users, if that comes up.

The current site is a standalone HTML/CSS/JavaScript application with shared helper modules. It uses Supabase for authentication, PostgreSQL, private Storage, and Edge Functions.


## Registered custom domain and current $0 GitHub Pages hosting

- Owner completed a Name.com order for `medhooks.app` on 2026-12-31. The order confirmation shows one-year registration, **$0.00 total**, and free Domain Safe. The pre-checkout renewal price was **$26.99/year**. The optional paid Domain Safe Pro and additional SSL upsell were not selected.
- GitHub Pages is now the active static host with `medhooks.app` as its custom domain; the repository root `CNAME` and GitHub Pages DNS/HTTPS checks are complete. Netlify remains a separate deployment but its Free team's credit allowance is exhausted; recent production pushes were skipped. No paid plan upgrade or automatic recharge was enabled.
- GitHub custom-domain ownership must be verified first at the owner's profile-level Settings → Pages → Add a domain. GitHub generates a TXT record named like `_github-pages-challenge-liorab001.medhooks.app`. Add that exact value at Name.com and retain the TXT record permanently. Do not configure A/CNAME records before this verification/repository association step.
- Then set `medhooks.app` in repository Settings → Pages. For a branch-published Pages site, GitHub will create/update the root `CNAME` file in the publishing branch automatically. Confirm the configured publishing source before assuming a CNAME file is required.
- Name.com DNS values for the apex GitHub Pages A records (set Host blank/root, one A record per IP): `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`. Optional IPv6 AAAA values are `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`. Set `www` CNAME to `liorab001.github.io` (do not append `/MedHooks`). Review/remove conflicting default apex records if present; never delete MX or unrelated TXT records.
- GitHub's HTTPS certificate is provided by GitHub Pages after DNS is correct and verified; do not buy a separate Name.com SSL certificate for this static site. Wait until the GitHub Pages HTTPS option is available and enable Enforce HTTPS.
- The owner reports Google OAuth Authorized JavaScript origins and Supabase Auth Site URL/redirect settings updated for `medhooks.app` and `www.medhooks.app`. All five Edge Functions were deployed with apex + www CORS origins, while retaining Netlify and legacy GitHub Pages origins. The application canonical/OG/Twitter tags, privacy hosting disclosure, README, backend setup, and local `supabase/config.toml` now point to `medhooks.app`.
- The owner reports all five tested core user flows succeeded on `https://medhooks.app/`; the custom domain is now canonical. The old Netlify endpoint is not considered a fallback while its account is at the Free credit hard limit. OAuth redirect fallback was not separately documented as a distinct test.


### Historical migration timeline (older next-step notes below are superseded by the current source-of-truth section above)

### 2026-12-31 GitHub domain ownership verified

- Owner completed GitHub profile-level Pages domain verification for `medhooks.app`; screenshot confirms GitHub displayed “Successfully verified medhooks.app” and lists the domain as Verified.
- This proves ownership at the GitHub account level. It does **not** yet attach the domain to the `MedHooks` repository, configure DNS, issue HTTPS, or authorize Google/Supabase origins.
- Next owner step: open `https://github.com/liorab001/MedHooks/settings/pages`, enter `medhooks.app` in **Custom domain**, and save. Do not add website A/CNAME records until the repository accepts the custom-domain setting. Preserve the GitHub challenge TXT record.
- Netlify remains the canonical live site while the custom domain is being connected.


### 2026-12-31 repository-level GitHub Pages domain attached

- Owner saved `medhooks.app` under `liorab001/MedHooks` → Settings → Pages after profile-level TXT verification.
- GitHub automatically committed root `CNAME` with exact content `medhooks.app` on the `Solo` branch in commit [`6003a76`](https://github.com/liorab001/MedHooks/commit/6003a76bf34b9e4be4fc2fbbdcccacf9c964bb38). This confirms repository-level custom-domain association is saved.
- GitHub's DNS check still reports `NotServedByPagesError` because DNS is not yet resolving to GitHub Pages. Next configure four apex A records at Name.com and `www` CNAME to `liorab001.github.io`; preserve GitHub challenge TXT and any MX/email records. Inspect current DNS before removing anything.
- No DNS, HTTPS, Google OAuth, Supabase Auth, Edge Function CORS, or app canonical setting has changed. Netlify remains live.

### 2026-12-31 DNS/HTTPS and Edge Function origin configuration

- Owner's GitHub Pages screenshot confirms DNS check successful and Enforce HTTPS checked for `medhooks.app`; Name.com DNS export was verified to contain apex A/AAAA, `www` CNAME, and GitHub verification TXT records.
- The repository root `CNAME` contains `medhooks.app` (GitHub-created commit [`6003a76`](https://github.com/liorab001/MedHooks/commit/6003a76bf34b9e4be4fc2fbbdcccacf9c964bb38)).
- All five Supabase Edge Functions now allow both `https://medhooks.app` and `https://www.medhooks.app`, while retaining Netlify, legacy GitHub Pages, and localhost origins. Deployed versions: `submit-mnemonic` v10 (JWT required), `submit-report` v9 (JWT not required, unchanged), `delete-mnemonic` v5 (JWT required), `ai-moderate` v8 (JWT required), and `mnemonic-patrol` v10 (JWT required).
- Regression test [run 52996079374](https://github.com/liorab001/MedHooks/actions/runs/52996079374) passed **111/111** (0 failures), including the new all-functions origin allowlist test.
- The assistant's shell/browser could not resolve/open `https://medhooks.app` during this session, despite GitHub's DNS/HTTPS controls showing green. Page content, redirect behavior, certificate chain and sign-in still need a real browser check.
- Owner-side remaining configuration: add `https://medhooks.app` to the Google OAuth Web Client's Authorized JavaScript origins; set hosted Supabase Auth Site URL to `https://medhooks.app/` and add `https://medhooks.app/**` to redirect URLs. Keep Netlify and prior GitHub Pages redirect/origin entries during the transition.
- Do not update canonical/OG/Twitter metadata or retire Netlify until the user confirms the new domain loads and Google sign-in plus core authenticated flows pass.


### 2026-12-31 owner confirms custom-domain page load

- Owner explicitly confirmed `https://medhooks.app` loads in a normal browser after GitHub Pages DNS check succeeded and Enforce HTTPS was enabled.
- This verifies the homepage is reachable from the owner's browser; it does not yet verify Google sign-in, Supabase Auth redirect fallback, API/CORS on real requests, or user journeys.
- Next owner step: update Google OAuth Authorized JavaScript origins with `https://medhooks.app`; then set Supabase Auth Site URL to `https://medhooks.app/` and add `https://medhooks.app/**` to Redirect URLs. Preserve `https://medhooks.netlify.app/`, `https://medhooks.netlify.app/**`, and prior GitHub Pages redirects until cutover validation completes.
- Keep Netlify online and keep Netlify/old Pages entries in the Edge Function CORS allowlists. Do not update canonical/OG/Twitter metadata or retire the fallback until Google login and authenticated flows pass.


### 2026-12-31 owner reports Google and Supabase origins updated

- Owner confirmed they separately added `https://medhooks.app` and `https://www.medhooks.app` to Google OAuth Authorized JavaScript origins and updated Supabase Auth Site URL / Redirect URLs for the new host.
- This is owner-reported configuration; available Supabase/GitHub connectors do not expose the live Google OAuth client origin list or hosted Supabase Auth URL Configuration for independent read-back in this session.
- DNS check and HTTPS enforcement are already green; owner confirmed the homepage loads; all five Edge Functions have deployed apex and www CORS origins, while retaining Netlify and legacy GitHub Pages origins.
- Next acceptance step is a live Google sign-in on `https://medhooks.app`. Verify login completes, session persists, and any redirect fallback returns to the new domain. Then test submit, image upload, edit, vote, report, and moderation.
- Keep Netlify live and do not yet update canonical/OG/Twitter references or remove old origin allowlist entries. Do not retire the fallback until full authenticated smoke tests pass.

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
| `submit-mnemonic` | Active, version 10 | Required | Validates submissions, performs safety screening, assigns publication state server-side |
| `submit-report` | Active, version 9 | Not required at gateway | Public report intake; validates any supplied user session, rate-limits, and inserts reports using its INSERT-only private-table grant |
| `mnemonic-patrol` | Active, version 10 | Required | Scheduled moderation/similarity patrol |
| `delete-mnemonic` | Active, version 5 | Required | Server-authorized mnemonic deletion |
| `ai-moderate` | Active legacy endpoint, version 8 | Required | Retired; returns HTTP 410; not the active submission flow |

All five functions allow `https://medhooks.app` and `https://www.medhooks.app` plus the legacy Netlify and GitHub Pages origins in `allowedOrigins`; deployed custom-domain versions are submit-mnemonic v10, submit-report v9, mnemonic-patrol v10, delete-mnemonic v5 and ai-moderate v8.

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


### Historical 2026-12-31 live QA findings (the observed bugs were fixed; see current status below)

- Owner's Netlify-hosted mobile smoke test confirmed Google-authenticated requests reached live Supabase Edge Functions.
- Published mnemonic edit failed because `submit-mnemonic` version 8 accepted `published` in its lookup but only updated rows whose status was `pending_review`. Live function logs showed the update matched no row. The edit update is being corrected to permit the two already-authorized statuses while retaining the author-ID predicate.
- Report submission for the observed test was rejected with HTTP 400 because its explanation contained fewer than the server's 10 required characters. The form did not declare the minimum and the browser client displayed only the generic SDK non-2xx message. The server-side minimum remains; UI validation and readable error extraction are being corrected.
- The user-posted report was **not inserted**; the Edge Function rejected it before database insertion.
- Netlify's injected badge is not part of the application bundle. The Netlify team is Free and was created on 2026-12-31. Netlify's published plan rules lock global badge removal for such Free teams. No plan upgrade or hosting cutover has been performed; owner decision is required.


### Historical 2026-12-31 report persistence follow-up (subsequent fix and owner retest completed)

- Owner's follow-up report passed the 10-character validation and reached the database, but the live function returned HTTP 500. Supabase function logs recorded `Report insert failed permission denied for table reports`.
- Live table grants confirmed `service_role` has INSERT but not SELECT on private `public.reports`. The handler chained `.select("id").single()` to an insert, requiring unnecessary SELECT to return a row ID that the frontend never uses.
- **Fixed and deployed as `submit-report` version 8**: removed the read-back and return only `{ received: true }`. Did not add any privilege, change RLS, or create a migration. Re-read the deployed source to confirm the plain insert and receipt response.
- The live report has not yet been re-submitted after v8, so report persistence is not yet live-verified.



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
