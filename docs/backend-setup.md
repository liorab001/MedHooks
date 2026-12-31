# MedHooks backend setup (Supabase + Google login + AI screening)

This is the independent backend path, so MedHooks can launch while an AIMS/ScienceAbroad integration is still being discussed. The app can later exchange Supabase Auth for the organization's SSO provider without changing the core database model.

This setup currently targets the **current single-file prototype** served from GitHub Pages; the browser application remains a classic HTML/JavaScript page with a small ES-module Supabase adapter.

## What's in this repository

- PostgreSQL migration for member profiles, mnemonics, tags, votes, reports, and moderation audit records.
- Row Level Security policies for public published content, member submissions, votes, reports, and moderator-only operations.
- A private image bucket with PNG/JPEG/WebP upload limits.
- Browser Supabase client helper for Google OAuth sign-in/sign-out.
- Supabase Edge Function `submit-mnemonic`, the server-authoritative submission endpoint. It verifies the user and posting restrictions, validates fields and owned image paths, screens text and eligible stored images, and assigns the final status server-side.
- The legacy `ai-moderate` endpoint now returns HTTP 410; the live browser uses only the server-authoritative `submit-mnemonic` endpoint.
- Sanitized `published_mnemonics` and `published_vote_counts` projection tables expose only public content and aggregate vote totals.
- Database guard triggers force unverified direct member writes into `pending_review`, reset forged AI results, and apply a basic per-account submission throttle.
- AI screening is safety-only. It does not verify copyright, medical accuracy, or user bans.

**Current implementation status (2026-12-31):** the public `Solo` branch is deployed to GitHub Pages and Google OAuth has been tested. The connected Supabase organization is on the Free plan. All six exposed public tables have RLS enabled. Public browse uses a sanitized projection table that omits author UUIDs; public vote totals use a separate aggregate-only table, while individual vote rows are visible only to their owners. Anonymous users cannot read base mnemonics, profiles, vote rows, reports, or moderation records. Table-wide `TRUNCATE` and other unnecessary structural privileges were revoked from API roles.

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
   - Authorized JavaScript origins: your local test origin and `https://liorab001.github.io`.
   - Authorized redirect URI: `https://nyfmtjewncporixcowcf.supabase.co/auth/v1/callback` (confirm the exact value shown in Supabase's Google provider panel).
   - Copy the Google client ID and secret into Supabase's Google provider configuration. Keep the client secret server-side in Supabase; never put it in website code or Git.
5. In Supabase Authentication → URL Configuration, set Site URL and allow-list the local and eventual production callback/redirect URLs. Only allow origins you control.
6. Apply the migration:
   - Install the Supabase CLI: https://supabase.com/docs/guides/cli
   - Run `supabase login`
   - Run `supabase link --project-ref nyfmtjewncporixcowcf`
   - Run `supabase db push`
   - The initial schema, RLS hardening, and Data API grants have already been applied to the connected Supabase project; this is the repeatable CLI path for a fresh environment.
7. Deploy the server-authoritative submission function and configure the no-cost moderation secret:
   - Deploy with `supabase functions deploy submit-mnemonic` (JWT verification must remain enabled).
   - The function uses Supabase-provided `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and the server-only `SUPABASE_SERVICE_ROLE_KEY`. Never expose the service-role key in browser code or Git.
   - Create a restricted OpenAI project key with only Moderations → Request permission and store it as the Supabase Edge Function secret `OPENAI_API_KEY`.
   - OpenAI's Moderation endpoint is free to use and its calls do not count toward API usage limits. Do not add prepaid credit or enable paid generation models for this workflow.
   - If the key is absent, invalid, or the endpoint is unavailable, the function saves the content as `pending_review`; it never publishes on an unavailable result.
   - `AUTO_PUBLISH_SAFE_SUBMISSIONS` is intentionally unset/off during calibration. Do not enable it until moderators have compared a meaningful sample of bot decisions with human decisions. It can only be read by the server function, never supplied by the browser.
8. Add browser config using the example in `backend/supabase-config.example.js`:
   - Set `window.MEDHOOKS_SUPABASE_CONFIG` before importing `backend/supabase-client.js`.
   - Only URL + publishable/anon key go in browser config.
   - Never commit secrets; use deployment environment variables/build-time config when moving to a build-based frontend.
9. Add a moderator only after the person has signed in, then use the Supabase SQL editor as project owner to update the protected role table:
   `update public.user_roles set role = 'moderator' where user_id = 'AUTH_USER_UUID';`
   Never expose role promotion in public UI. Human review remains mandatory for account bans/suspensions.

## Free-tier cautions

The connected Supabase organization is currently on the Free plan. Supabase Free includes 500,000 Edge Function invocations per month and does not bill Edge Function overages on the Free plan; keep usage within the included quota. Do not upgrade the organization or project for this setup. OpenAI states its Moderation endpoint is free to use and calls do not count toward API usage limits. The only required provider credential is an OpenAI API key stored as a Supabase server secret.

Supabase Free projects do not include automatic database backups. Export the database regularly with the Supabase CLI and keep an off-site copy; Supabase Storage objects need a separate backup/export plan. Free projects may pause after inactivity. The project is encrypted by Supabase at rest and over HTTPS in transit, but this does not replace access controls, retention limits, privacy notices, or backups. OpenAI API inputs are not used to train models by default; abuse-monitoring logs may retain prompts, images, and classifier metadata for up to 30 days. Disclose this processing to users. The free moderation endpoint does not provide medical fact-checking, copyright matching, or image malware scanning.

## Operational hardening for the live public beta

- Google OAuth setup and sign-in on the GitHub Pages origin have been completed and verified on the live `Solo` deployment. The project owner's account has the `admin` role.
- Disable the Supabase Email provider in Authentication → Sign In / Providers if the service is intended to remain Google-only; the current website UI exposes Google sign-in only.
- Continue validating cloud browse, submission, image upload, voting, reporting, and moderator actions with real member/moderator accounts.
- Connect the remaining prototype-only profile counters, saved/bookmark data, and moderation strike/warning workflows to their production equivalents.
- The demo role selector is removed from cloud mode. The project owner's first admin role has already been assigned and audited; assign any additional trusted moderators/admins through a controlled owner-only process.
- Make public reads return published rows only; pending/hidden/removed items must never leak.
- Enforce rate limits and image size/dimension checks.
- Add a copyright report intake, appeal/review path, and a human moderator queue.
- Add a backup/export and restore test.
- Publish privacy, user-content, copyright, and community policies.
- Test RLS using anonymous, member, suspended member, and moderator accounts.
- Never put a service-role key or OpenAI API key in browser JavaScript.
