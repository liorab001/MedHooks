# MedHooks backend setup (Supabase + Google login + AI screening)

This is the independent backend path, so MedHooks can launch while an AIMS/ScienceAbroad integration is still being discussed. The app can later exchange Supabase Auth for the organization's SSO provider without changing the core database model.

This setup targets the **current single-file prototype** served canonically from GitHub Pages at https://medhooks.app/ (with Netlify retained as a separate deployment that may be used again after its credit allowance resets); the browser application remains a classic HTML/JavaScript page with a small ES-module Supabase adapter.

## What's in this repository

- PostgreSQL migration for member profiles, mnemonics, tags, votes, reports, and moderation audit records.
- Row Level Security policies for public published content, member submissions, votes, reports, and moderator-only operations.
- A private image bucket with PNG/JPEG/WebP upload limits.
- Browser Supabase client helper for Google OAuth sign-in/sign-out.
- Supabase Edge Function `submit-mnemonic`, the server-authoritative submission endpoint. It validates the user, posting restrictions, fields, and owned image paths; checks image signatures/dimensions; screens text and eligible stored images; and decides publication on the server.
- Supabase Edge Function `submit-report` handles anonymous and signed-in reports, validates fields, requires extra copyright declarations, and applies HMAC-based rate limits without persisting raw IP addresses.
- The legacy `ai-moderate` endpoint now returns HTTP 410; the live browser uses only `submit-mnemonic` for submission screening.
- Sanitized `published_mnemonics` and `published_vote_counts` projection tables expose only public content and aggregate vote totals.
- A report-rate-limit table is private to the server role. A daily Supabase Cron cleanup removes rate-limit hashes after 24 hours and reports/audit rows after 24 months.
- Database guard triggers force unverified direct member writes into `pending_review`, reset forged AI results, and apply a per-account submission throttle.
- AI screening is safety-only. It does not verify copyright, medical accuracy, malware, or user bans.

**Current implementation status (2026-12-31):** the public `Solo` branch is served canonically at `https://medhooks.app/` by GitHub Pages. Netlify's Free team's credit allowance is exhausted and recent production deploys are skipped. The owner reports that Google OAuth/Supabase URL settings were updated for the custom domain and that all five tested core flows succeeded on `medhooks.app`; these are owner-reported checks, not independent dashboard read-backs. The connected Supabase organization is on the Free plan. All nine exposed application tables have RLS enabled. Public browse uses a sanitized projection table that omits author UUIDs; public vote totals use a separate aggregate-only table, while individual vote rows are visible only to their owners. Anonymous users cannot read base mnemonics, profiles, vote rows, reports, rate-limit hashes, or moderation records. Table-wide `TRUNCATE` and other unnecessary structural privileges were revoked from API roles. Public browser roles cannot insert reports directly; they must use the server-side report endpoint.

The browser uses only the Supabase publishable key. The OpenAI key is stored as a Supabase Edge Function secret. Live submissions now go through the `submit-mnemonic` Edge Function, which validates the signed-in user, checks posting restrictions, verifies ownership and file signatures for attached images, screens content, and assigns status on the server. A database trigger prevents direct authenticated table writes from forging a green AI result or publishing a post. Automatic publication is now **enabled server-side**: a submission goes live only when screening completes successfully, no safety category is flagged, and every attached image is screened. Flagged, unavailable, unsupported, or oversized images remain in the moderator queue. The browser cannot supply or override the publication decision. The project owner's admin role is assigned.

## Accounts/services to create

1. Create a Supabase project at https://supabase.com/dashboard. Choose a region near your expected audience (Europe is a sensible default). Start on the free tier; do not enable paid compute or spend limits without reviewing them.
2. The development branch already contains the Project URL and publishable key in `backend/supabase-config.js`. The publishable key is safe for browser use because RLS and explicit table grants are in place. Never use the service-role key in the frontend.
3. In Authentication → Providers, enable Google.
4. Create a Google Cloud project at https://console.cloud.google.com/ and configure OAuth consent:
   - Set app name to MedHooks and a contact email.
   - Choose External audience if anyone with a Google account should be able to sign in.
   - Add test users while in Testing; for public launch, complete Google's consent-screen publishing/verification requirements that apply to your scopes and branding.
   - Configure OAuth client as Web application.
   - Authorized JavaScript origins: `https://medhooks.app` and `https://www.medhooks.app`, plus the local development origin. Keep `https://medhooks.netlify.app` and `https://liorab001.github.io` as rollback origins while those routes are retained.
   - Authorized redirect URI: `https://nyfmtjewncporixcowcf.supabase.co/auth/v1/callback` (confirm the exact value shown in Supabase's Google provider panel).
   - Copy the Google client ID and secret into Supabase's Google provider configuration. Keep the client secret server-side in Supabase; never put it in website code or Git.
5. In the **hosted Supabase Dashboard** → Authentication → URL Configuration, the intended Site URL is `https://medhooks.app/`; Redirect URLs should include `https://medhooks.app/**` and `https://www.medhooks.app/**`. The owner reports saving both custom-domain hosts. Keep `https://medhooks.netlify.app/**` and `https://liorab001.github.io/MedHooks/**` as temporary legacy rollback routes. Only allow URLs you control. Editing `supabase/config.toml` in Git is not, by itself, proof that hosted Auth settings were updated.
6. Apply database migrations (fresh or already-linked environments):
   - Install the Supabase CLI: https://supabase.com/docs/guides/cli
   - Run `supabase login`
   - Run `supabase link --project-ref nyfmtjewncporixcowcf`
   - For a remote project, use `supabase db push --remote` (Supabase CLI v3 targets local by default unless `--remote` is supplied).
   - **Production migration history reconciled (2026-12-31):** the live database has 17 applied migration records and `Solo` has 17 matching migration files with aligned timestamp prefixes and normalized SQL. Two follow-up migrations were applied through the Supabase migration tool and committed to Git. Keep this alignment: before every future production change, run `supabase migration list --remote`, inspect the diff, and add a new migration. Never edit an applied migration or run a blind reset/repair/push. The initial schema, RLS hardening, and Data API grants have already been applied to the connected Supabase project; the same migration files are the repeatable setup path for a fresh environment.
7. Deploy the server-authoritative submission function and configure the no-cost moderation secret:
   - Deploy with `supabase functions deploy submit-mnemonic` (JWT verification must remain enabled).
   - The function uses Supabase-provided `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and the server-only `SUPABASE_SERVICE_ROLE_KEY`. Never expose the service-role key in browser code or Git.
   - Create a restricted OpenAI project key with only Moderations → Request permission and store it as the Supabase Edge Function secret `OPENAI_API_KEY`.
   - OpenAI's Moderation endpoint is free to use and its calls do not count toward API usage limits. Do not add prepaid credit or enable paid generation models for this workflow.
   - If the key is absent, invalid, or the endpoint is unavailable, the function saves the content as `pending_review`; it never publishes on an unavailable result.
   - Automatic publication is enabled server-side only for a complete, unflagged safety result when every attached image has also been screened. Flagged, unavailable, unsupported, or oversized images stay in the moderator queue.
   - The browser cannot provide or override the moderation result or publication status.
8. Configure public report intake:
   - Deploy `submit-report` with JWT verification disabled only because the endpoint explicitly validates any real bearer session and allows anonymous submissions.
   - The server requires the public Supabase API key, validates a real user token when one is present, and writes reports using the server-only service role.
   - The endpoint enforces a 16 KiB JSON body cap and string/length validation. Rate limits are 8 reports per network per hour where the edge network supplies a client-IP header, and a temporary launch allowance of 10 per email address per 24 hours (review on/after 2027-01-30). Only HMAC digests are stored; raw IP addresses are not.
   - The form also uses a honeypot, a minimum completion time, and extra rights-holder declarations for copyright reports. Cloudflare Turnstile is enabled. The public Site Key is configured in backend/supabase-config.js, the owner saved TURNSTILE_SECRET_KEY directly in Supabase Edge Function Secrets, browser turnstileEnabled=true, and server enforcement is active in submit-report v17. A real owner-completed browser challenge and legitimate report insertion have been verified. Contributor removal and privacy/identity categories are also accepted, and are reviewed by humans without automatically hiding a post. Siteverify checks success, allowed hostname and action=anonymous_report; if the secret is missing or validation fails, the endpoint fails closed.
9. Add browser config using the example in `backend/supabase-config.example.js`:
   - Set `window.MEDHOOKS_SUPABASE_CONFIG` before importing `backend/supabase-client.js`.
   - Only URL + publishable/anon key go in browser config.
   - Never commit secrets; use deployment environment variables/build-time config when moving to a build-based frontend.
10. Add a moderator only after the person has signed in, then use the Supabase SQL editor as project owner to update the protected role table:
   `update public.user_roles set role = 'moderator' where user_id = 'AUTH_USER_UUID';`
   Never expose role promotion in public UI. Human review remains mandatory for account bans/suspensions.

## Free-tier cautions

The connected Supabase organization is currently on the Free plan. Supabase Free includes 500,000 Edge Function invocations per month and does not bill Edge Function overages on the Free plan; keep usage within the included quota. Do not upgrade the organization or project for this setup. OpenAI states its Moderation endpoint is free to use and calls do not count toward API usage limits. The required provider credential for AI screening is an OpenAI API key stored as a Supabase server secret. Report intake and the server-side submission pipeline use the Supabase-provided service-role secret only inside Edge Functions.

Supabase Free projects do not include automatic database backups. MedHooks now uses an encrypted database + Storage backup workflow on its default `Solo` branch. It supports manual runs and a weekly Monday 03:30 UTC schedule. The workflow requires three GitHub Actions repository secrets: `SUPABASE_DB_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `BACKUP_ENCRYPTION_PASSPHRASE`. A full manual backup completed successfully on 2026-12-31 and uploaded an encrypted artifact. The current workflow now verifies the HMAC, decrypts the archive on the runner, checks the database exports, and verifies Storage objects against the manifest before upload. An isolated restore drill passed in run [52980109525](https://github.com/liorab001/MedHooks/actions/runs/52980109525); do not repeat it unless restore logic, schema, RLS or Storage behavior changes. See [docs/backup-and-restore.md](backup-and-restore.md). Free projects may pause after inactivity. The project is encrypted by Supabase at rest and over HTTPS in transit, but this does not replace access controls, retention limits, privacy notices, or backups. OpenAI API inputs are not used to train models by default; abuse-monitoring logs may retain prompts, images, and classifier metadata for up to 30 days. The free moderation endpoint does not provide medical fact-checking, copyright matching, or malware scanning.

## Operational hardening for the live public beta

- The canonical origin is `https://medhooks.app/`. The owner reports that Google OAuth/Supabase URL settings are saved for apex and www and that the five tested core user flows succeed there. The owner also confirms their Google account has admin/moderator access. Dashboard settings are owner-reported rather than independently readable through the connected tools.
- Disable the Supabase Email provider in Authentication → Sign In / Providers if the service is intended to remain Google-only; the current website UI exposes Google sign-in only.
- Test cloud browse, submission, image upload, voting, reporting, and moderator actions with real anonymous/member/moderator accounts after each deployment.
- The demo role selector is removed from cloud mode. The project owner's first admin role has been assigned and audited; add moderators through a controlled owner-only process.
- Public reads are routed through sanitized published-only projections; pending/hidden/removed rows stay out of public browse. Anonymous browsing is already supported. The account-gated guest/member interaction model in DEC-019 is approved but not implemented: bookmarks remain browser-local, and official share/individual Anki export still need account checks and server-backed event records.
- Report intake is server-side, HMAC-rate-limited, and has a honeypot/time check. Turnstile is currently enabled for anonymous report submissions; keep the public site key in browser config and the secret only in Supabase Function Secrets.
- The published privacy and terms notice identifies the operator label `liorab001` and contact `abk6.yt@gmail.com`; the owner considers this disclosure complete for the current non-commercial beta. This technical repository does not certify legal compliance. Reassess if the operating model or processing changes.
- The encrypted backup workflow is active on the default `Solo` branch with manual dispatch and a weekly schedule. A full backup completed successfully on 2026-12-31. The workflow now checks HMAC/decryption and validates the SQL exports and Storage manifest before artifact upload; the latest restore drill passed in run [53011622850](https://github.com/liorab001/MedHooks/actions/runs/53011622850).
- Netlify response security headers are configured in `netlify.toml`; the HTML meta CSP remains a baseline policy for the current classic application. It allows inline/eval scripts for the current classic HTML/Tailwind design; moving to build-based hosting is needed for a strict CSP and full header controls.
- The browser upload path re-encodes images to WebP and strips metadata, with pixel limits; the server checks file signatures and dimensions. Malware scanning is not implemented. Direct clients that bypass the browser re-encoding path may still submit accepted raster metadata.
- Ordinary contributors cannot edit published posts. A published-post version-history and re-screening workflow is required before that feature is enabled. Continuous post-publication patrol is not deployed.
- `submit-mnemonic` v12 requires explicit CC BY-SA 4.0 acceptance and records the server timestamp in `license_accepted_at`; historical rows are never backfilled as though an earlier checkbox had been recorded.
- The JWT-protected `delete-account` v3 function removes a member's profile, role row, private Storage objects and Auth identity; eligible published text is detached from the member and displayed as Anonymous. Old posts without a recorded grant are individually reconfirmed at deletion or removed. Administrator accounts cannot use the self-service route. A destructive end-to-end test still needs a disposable non-admin Google account.
- The email/password provider is disabled (confirmed by the project owner); the generic leaked-password-protection advisor warning is therefore not applicable to the current Google-only login configuration.
- Never put a service-role key or OpenAI API key in browser JavaScript.


## Production copyright screening rollout — 2027-01-01

Production rollout verified:
- Migration: `20270101005138_copyright_moderation_and_screening_triage`.
- Active Edge Functions: `submit-mnemonic` v14, `mnemonic-patrol` v13, `submit-report` v26, `process-moderation-notifications` v3.
- The initial patrol and v1.1 re-screen both completed successfully. Production `submit-mnemonic` v15 and `mnemonic-patrol` v14 use shared moderation engine v1.1.0. Read-only SQL verified all 27 published posts carry v1.1 metadata and remain published, with zero safety/copyright flags.
- Moderator RPC remains SECURITY INVOKER with empty `search_path`; anon execute is denied and authenticated execute is granted.
- The daily patrol schedule remains enabled. Do not remove the service-role secret or expose it in browser code.
