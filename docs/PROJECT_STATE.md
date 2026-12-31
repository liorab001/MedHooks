# Project state

_Last verified: 2026-12-31 (UTC). Current-state summary updated after the owner-reported custom-domain smoke tests and Netlify credit investigation._

## Source of truth

- GitHub repository: `liorab001/MedHooks`
- Default/development/publishing branch: `Solo`
- **Canonical public URL:** https://medhooks.app/ (GitHub Pages custom domain from `Solo`; owner confirmed homepage load and five successful core-flow checks).
- **Netlify status:** the Free team's credit allowance was exhausted and production builds were then stopped by the owner in Netlify → Manage → Build and deploy. Netlify's control explicitly says the currently live deployment keeps running. No future pushes to `Solo` should trigger Netlify builds. Do not rely on the Netlify hostname as a rollback until builds are deliberately re-enabled after a future decision and a successful deployment is verified.
- Legacy GitHub Pages route: https://liorab001.github.io/MedHooks/ (kept in auth/CORS allowlists for compatibility).
- Legacy branch: `main` is retained; it is not the active development/publishing source.
- Latest verified restore-drill implementation: commit `55169b0d87f5e8ed661e7414050d0e1a194de72c` (2026-12-31); latest full rerun is [53011622850](https://github.com/liorab001/MedHooks/actions/runs/53011622850).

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
- All five Supabase Edge Functions now allow both `https://medhooks.app` and `https://www.medhooks.app`, while retaining Netlify, legacy GitHub Pages, and localhost origins. Deployed versions: `submit-mnemonic` v10 (JWT required), `submit-report` v11 (JWT not required), `delete-mnemonic` v5 (JWT required), `ai-moderate` v8 (JWT required), and `mnemonic-patrol` v10 (JWT required).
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
| `submit-mnemonic` | Active, version 12 | Required | Validates explicit CC BY-SA 4.0 acceptance and timestamps it; screens text/images and assigns publication state server-side |
| `submit-report` | Active, version 17 | Not required at gateway | Public report intake; validates any supplied user session, requires Turnstile, applies HMAC limits (8/network/hour; 10/email/24h during launch), and supports human-reviewed removal/privacy request reasons |
| `mnemonic-patrol` | Active, version 11 | Required | Scheduled moderation/similarity patrol |
| `delete-mnemonic` | Active, version 7 | Required | Server-authorized author deletion with retryable private-image cleanup |
| `delete-account` | Active, version 3 | Required | Self-service account erasure; removes private images, eligible/ineligible content per licence policy, reports' personal details, role/profile rows and Auth identity; published retained text becomes Anonymous |
| `ai-moderate` | Active legacy endpoint, version 9 | Required | Retired; returns HTTP 410; not the active submission flow |

All six functions allow `https://medhooks.app` and `https://www.medhooks.app` plus the legacy Netlify and GitHub Pages origins in `allowedOrigins`; deployed custom-domain versions are submit-mnemonic v12, submit-report v17, mnemonic-patrol v11, delete-mnemonic v7, delete-account v3 and ai-moderate v9.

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
- After later automated reruns exposed a runner-version mismatch, the backup and restore workflows were aligned on Supabase CLI `3.8.0` and the current `mailpit` exclusion name. The old CLI `2.122.1` booted GoTrue `v2.197.0`, which lacked the Auth-managed `custom_oauth_providers` relation needed by the exported data; the known-good current stack booted GoTrue `v2.200.0`. This was a disposable Auth service-version mismatch, not missing MedHooks application schema or a production data change.
- Latest repeat restore run [53011622850](https://github.com/liorab001/MedHooks/actions/runs/53011622850) on commit `55169b0d87` passed end-to-end: HMAC/decryption; strict roles, schema and data restore; 9/9 RLS flags; anonymous private-table denial; 19 sanitized public projection rows; and private Storage verification with one synthetic 68-byte PNG (the encrypted source manifest still had zero real objects). Disposable containers and temporary files were removed after the run.
- Regression suite [53012314346](https://github.com/liorab001/MedHooks/actions/runs/53012314346) passed 121/121; production health check [53012898005](https://github.com/liorab001/MedHooks/actions/runs/53012898005) passed all four probes; GitHub Pages build/deployment [53012312423](https://github.com/liorab001/MedHooks/actions/runs/53012312423) succeeded on the same docs-updated branch head. These checks are independent of restore verification; Netlify deployment was not independently inspected through a Netlify connector in this session.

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
- The active v9 bundle read back from Supabase still contained `.select("id").single()` after the INSERT, despite the old v8 resolution note. A read-only live grants query confirmed `service_role` can INSERT but cannot SELECT on `public.reports` (and browser roles cannot INSERT).
- **Fixed and deployed as `submit-report` v10:** the handler now performs a plain INSERT and returns only `{ received: true }`, matching the browser client's needs. No grant, RLS policy, or schema change was made.
- Added a 16 KiB streaming JSON-body cap (including for requests without `Content-Length`), rejects non-object JSON, enforces string types for all report text fields, and caps copyright-work descriptions at 3,000 characters.
- Cloudflare Turnstile client and server-side Siteverify are prepared and regression-tested; server version 15 is deployed with Siteverify success, allowed-hostname and action=anonymous_report checks. The owner has saved TURNSTILE_SECRET_KEY in Supabase; browser turnstileEnabled and server enforcement are active.
- GitHub Actions run [53003621372](https://github.com/liorab001/MedHooks/actions/runs/53003621372) passed 111/111. Supabase read-back confirms v10 is ACTIVE with the plain INSERT and request-size guard. A fresh browser report attempt after v10 is not yet independently verified.

- **Curated demo library:** 23 published demo cards are live (16 existing + 7 new). The new seven are source-linked in the explanation and flagged `is_demo=true` / `curated_demo_sample`; migration file `20261231190500_add_curated_medical_demo_samples.sql` is recorded in Supabase as `20261231180035`. The public `published_mnemonics` projection contains all seven new cards.
## Current known limitations and open work

- [MOD-NOTICES-001] Resend Free moderation email pipeline is prepared in `docs/email-notification-setup.md` (private outbox migration, triggers, JWT-protected worker, capped 80 reserved sends/rolling day with serialized quota claims, retries and gated five-minute scheduler). It is not active until sender subdomain DNS is verified, three Supabase secrets and GitHub variable are configured, and the privacy notice is updated.
- [MOD-ABUSE-001] Review rate-limit fallback paths, request size/field bounds and abuse controls.
- [MOD-STRIKES-001] Implement a persistent warning/restriction/appeal state machine; the published policy does not imply these workflows are fully automated.
- [CONTENT-SEED-001] Done: 7 original, reference-linked curated samples added; live demo library now contains 23 published cards.
- [OPS-MONITORING-001] No-cost production monitoring is running on pushes and every 30 minutes. Production probes passed 4/4 in [run 53012314307](https://github.com/liorab001/MedHooks/actions/runs/53012314307). GitHub Actions failure-email notification preferences remain an owner-account setting.
- [OPS-OFFSITE-001] Current encrypted GitHub artifact is a short-term off-site copy only; public repo readers can download ciphertext and it expires after 28 days. R2 Free is the recommended candidate (10 GB-month, private bucket, project hard cap 3 GiB, 400-day lifecycle), but activation requires owner confirmation of account-wide remaining free quota and acceptance of pay-as-you-go overage risk. No R2 bucket or keys exist yet.
- [AUTH-GUEST-MODE-001] Finish the guest/member access boundary. Public browse via the sanitized projection already works, but bookmarks remain localStorage-only and the share dialog/single-card Anki export are not currently account-gated.
- [AUTH-ACCOUNT-ACTIONS-001] Add per-account cloud bookmarks and minimal account-linked share/export event records; private event details, aggregate public counts only, and no view/scroll tracking.
- [AUTH-EXPORT-001] Build a self-service export of the requesting member's own data.
- [AUTH-DELETE-001] Implemented/deployed as `delete-account` v3 with per-post legacy rights reconfirmation and explicit role/profile cleanup. Real destructive E2E acceptance remains untested until a disposable non-admin Google account is available; project-owner admin deletion is blocked.
- [LICENSE-ACCEPTANCE-001] New submissions and edits require explicit server-checked CC BY-SA 4.0 acceptance. `license_accepted_at` is set by the trusted submission Edge Function; no historical rows were backfilled (live count remains zero).
- [CONTENT-REMOVAL-001] Report form and `submit-report` v17 accept contributor post-removal and privacy/identity requests; requests enter human review without automatically hiding the post.
- [CONTENT-REVISION-001] Design published-post version history, re-screening and rollback before enabling published edits for ordinary contributors.
- [PRIV-LEGAL-001] Operator label `liorab001` and contact `abk6.yt@gmail.com` are published; the owner considers the notice complete for the current non-commercial beta. Reassess if the operating model or processing changes.
- The restore regression introduced by pinning the local stack to the older CLI v2 line is resolved and verified by [run 53011622850](https://github.com/liorab001/MedHooks/actions/runs/53011622850). Keep backup and restore workflows on the same pinned Supabase CLI release; repeat the drill after future changes to dump format, Supabase CLI/local service versions, schema/RLS, or Storage handling—not simply to re-prove an unchanged backup.
- Email/password remains disabled, so the Supabase leaked-password-protection advisor warning is not an active password-login exposure. Reassess if password-based auth is enabled.
- The Supabase advisor reported seven unused indexes; do not remove them without workload evidence.


### Turnstile activation and launch-phase report quota — 2026-12-31
- The owner supplied the Cloudflare public Site Key and had already added `TURNSTILE_SECRET_KEY` to Supabase as instructed.
- Browser widget is enabled in `backend/supabase-config.js`; server-side enforcement is enabled in the canonical Edge Function source and deployed as `submit-report` v16 (ACTIVE). Live read-back confirms the gate, Siteverify action binding (`anonymous_report`) and hostname checks.
- Enforcement is fail-closed if the server secret is absent. The secret value is not exposed to the repository or chat.
- The owner then retried after the launch quota change and received the app's success confirmation. A read-only Supabase query verified a newly created `public.reports` record at `2026-12-31 18:28:16.476911+00` with status `pending`; no report text, email or name was copied into the work log. The moderator-queue implementation fetches `public.reports` with `.eq('status', 'pending')`, so this record is eligible for the queue. The moderator UI itself was not separately opened in this session.
- `submit-report` v16 remains ACTIVE with mandatory Turnstile, network limit 8/hour and temporary email limit 10/24h.
- Recheck the email quota after at least 30 days of live report data (not before 2027-01-30); reduce toward 3/day once volume stabilizes. See MOD-RATE-LIMIT-REVIEW-001.
- Quota-adjustment commit `3e0723d072bf239653bd13d4dc53237e65956d51` is verified: tests [53016872127](https://github.com/liorab001/MedHooks/actions/runs/53016872127) passed 122/122, health [53016872171](https://github.com/liorab001/MedHooks/actions/runs/53016872171) passed 4/4, and Pages deployment [53016870589](https://github.com/liorab001/MedHooks/actions/runs/53016870589) succeeded.


### Approved product access model — 2026-12-31
- Direction approved in DEC-019: guests can browse/search/read public cards and profiles and submit reports without an account. Google sign-in is required for account-scoped actions, including saving, the official share tool, Anki export, voting, contribution and editing. Shared post links remain guest-readable.
- Implementation audit: anonymous browse already uses published_mnemonics; bookmarks are currently stored in browser localStorage; the share dialog and individual Anki export are not account-gated; the cloud adapter returns zero save/share/Anki counts and has no bookmark or interaction-event table. Existing votes and mnemonic submission already require a user.
- Account deletion is not currently supported. Live FK review found mnemonics.author_id -> profiles.id uses ON DELETE RESTRICT; vote rows cascade and report/selected audit actor references are set null. Storage objects owned by a user must be deleted or reassigned before Supabase Auth user deletion. A published-content retention/anonymization decision is required first.


### Account erasure and contribution licensing implementation — 2026-12-31
- Production migrations are applied and match the repository: `20261231191303_account_deletion_and_license_acceptance`, `20261231191437_complete_account_erasure_cleanup`, and `20261231191720_individual_legacy_post_rights_confirmations` (live migration history: 21 entries). `mnemonics.author_id` is nullable with `ON DELETE SET NULL`; licence acceptance timestamps exist and historical rows were not backfilled.
- `submit-mnemonic` v12 requires `licenseAccepted === true` and stores `license_accepted_at`. Direct authenticated member writes have that field cleared by the database trigger and are forced to pending review. The browser requires a fresh licence confirmation for edits.
- `delete-account` v3 is ACTIVE with JWT verification. It authenticates the current user rather than accepting a client-supplied user id, blocks administrator accounts, lists the member's published posts with pagination, validates individually selected legacy IDs, retains only published/non-flagged CC BY-SA text with a recorded or reconfirmed grant, detaches author identity and displays retained content as Anonymous, redacts personal report details, deletes account-owned private Storage objects, explicitly deletes `user_roles` and `profiles`, then deletes the Supabase Auth user.
- The database deletion RPC can be executed only by `service_role`; live privilege checks show anon/authenticated cannot execute it. `profiles` and `user_roles` have no cascading FK to `auth.users`, so explicit removal was added. Auth deletion does not retroactively revoke already-issued access-token JWTs; sensitive operations continue to validate the current Auth user.
- `delete-mnemonic` v7 also retries private image deletion after the post is hidden, keeping its image path until Storage confirms removal. `submit-report` v17 accepts contributor-specific post-removal and privacy/identity review reasons; those reports do not auto-hide content.
- Live counts after the migrations: 26 published base rows and 26 projection rows; zero author_id-null posts; zero historical licence timestamps were invented. A rollback-only transaction verified that changing an eligible published row to author_id NULL updates the public projection author to Anonymous; the transaction was rolled back and no content data was changed.
- The complete destructive account-deletion journey has not yet been executed against a disposable non-admin Google user; do not test it against the project-owner admin account. No existing account or contribution has been deleted.


### Account deletion dialog scroll polish — 2026-12-31
- Added a modal-scoped scrollbar style with improved contrast and a wider thumb, stable gutter, contained smooth scrolling, and dark-mode support. No deletion behavior or data handling changed. Commit: `460f8a9606fb0b24370084f9aaa43d09ab05b9e8`.


### Account deletion dialog scrollbar geometry — 2026-12-31
- Corrected the initial visual treatment after screenshot review: the rounded outer dialog now clips overflow, while an inset child owns scrolling. The thin rounded thumb and transparent track stay within the dialog. No account-deletion behavior changed. Commit: `2e4d784047ca1525b36c46c2dce93774c07e17ce`.


### Account deletion content policy — 2026-12-31
- Eligible published posts with recorded licence acceptance or an individual legacy rights reconfirmation remain anonymously by default. Ineligible, flagged, unpublished and unlicensed legacy posts are removed.
- Contributors may request individual post removal before or after account deletion using Report a Post; human moderators review reasonable contextual claims without requiring impossible proof of original ideation.
- UI no longer presents a per-post retention checklist. Deletion function v5 selects eligible posts server-side.


### Anonymous-post recovery — 2026-12-31
- Added private anonymous_post_recovery_tokens and anonymous_post_recovery_items tables. Browser roles cannot read them; only service-role functions can access them. The token table stores a SHA-256 hash, and the item table stores retained mnemonic IDs. Neither table stores email, contributor name, or Auth user ID.
- delete-account v7 creates a 256-bit random MH- code, stores its hash and post mapping, anonymizes eligible posts using the existing deletion RPC, deletes Storage/Auth data, then attempts a Resend farewell email. The successful response includes the code so the browser can show it even if email delivery fails.
- The account-deletion UI prompts the former contributor to save the code. The Report a Post form now accepts an optional recovery code; submit-report v19 verifies it server-side against the exact post and attaches the verified token ID to the report. The request remains pending human review; code does not auto-remove posts.
- Live database privilege check passed: anon cannot read recovery tokens, authenticated cannot read recovery items, anon cannot execute the verification RPC, and service_role can.
- No destructive account-deletion journey was run against a real contributor. Remaining checks: verify the Resend secret/sender configuration in the Dashboard and complete a full deletion/recovery/removal acceptance test with a disposable non-admin Google account. No secret values were accessed or exposed.


### Follow-up hardening — 2026-12-31
- `delete-account` is now v10. Private account images are removed before database anonymization so a partial storage failure cannot strand an undisclosed recovery code after posts have been anonymized. If Auth deletion itself fails after preparation, the code is returned in the error response and the UI prompts the user to save it before retrying.
- The farewell email is attempted for every successfully deleted account, whether or not a recovery code was needed. It includes the code only when eligible posts were retained.
- Provider delivery has not been live-tested. Edge Function secrets cannot be listed or modified through the currently connected Supabase actions, so the presence/value of `RESEND_API_KEY` and sender/reply-to configuration remains unverified. Function uses configured values if present and falls back to the MedHooks sender/reply-to addresses described in the implementation.
