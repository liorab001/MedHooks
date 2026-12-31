# MedHooks backend setup (Supabase + Google login + AI screening)

This is the independent backend path, so MedHooks can launch while an AIMS/ScienceAbroad integration is still being discussed. The app can later exchange Supabase Auth for the organization's SSO provider without changing the core database model.

This setup currently targets the **current single-file prototype** served from GitHub Pages; the browser application remains a classic HTML/JavaScript page with a small ES-module Supabase adapter.

## What's in this repository

- PostgreSQL migration for member profiles, mnemonics, tags, votes, reports, and moderation audit records.
- Row Level Security policies for public published content, member submissions, votes, reports, and moderator-only operations.
- A private image bucket with PNG/JPEG/WebP upload limits.
- Browser Supabase client helper for Google OAuth sign-in/sign-out.
- Supabase Edge Function `ai-moderate`, which calls OpenAI's free Moderation API for text and optional image safety screening.
- The moderation function returns flags/categories; it does not ban users, issue strikes, approve publication, or make copyright/medical-accuracy judgments.

**Current implementation status:** the Supabase project is already created, and the schema, hardened RLS policies, private image bucket, and explicit Data API grants have been applied. The `Solo` branch now connects the prototype to Supabase for public browsing, authenticated pending submissions, private image uploads, votes, report intake, and moderator review. The publishable key is stored in `backend/supabase-config.js`; it is designed for browser use and is not a service-role secret. Google OAuth sign-in has been verified on the live Solo deployment, and the project owner's admin role is assigned. The AI moderation Edge Function is deployed; automated screening remains unavailable until OPENAI_API_KEY is added as a server-side Supabase secret.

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
7. Enable the no-cost AI safety screen (optional; human review remains the fallback):
   - The `ai-moderate` Edge Function is deployed with JWT verification enabled.
   - Create an OpenAI API key at https://platform.openai.com/api-keys. This is separate from ChatGPT subscriptions.
   - In Supabase Dashboard → Edge Functions → Secrets, add `OPENAI_API_KEY` with that key as its value. Never put this key in browser code or Git.
   - OpenAI states that the Moderation endpoint is free to use and its calls do not count toward API usage limits. Do not add prepaid API credit or enable paid text-generation models for this workflow.
   - The function also uses Supabase-provided `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
   - If the key is absent or the endpoint is unavailable, the app still saves the submission as `pending_review` and marks automated screening as unavailable. AI never publishes, removes, or bans content.
8. Add browser config using the example in `backend/supabase-config.example.js`:
   - Set `window.MEDHOOKS_SUPABASE_CONFIG` before importing `backend/supabase-client.js`.
   - Only URL + publishable/anon key go in browser config.
   - Never commit secrets; use deployment environment variables/build-time config when moving to a build-based frontend.
9. Add a moderator by first allowing the person to sign in, then use the Supabase SQL editor as project owner to update their profile role:
   `update public.profiles set role = 'moderator' where id = 'AUTH_USER_UUID';`
   Never expose moderator promotion in public UI. Human review remains mandatory for account bans/suspensions.

## Free-tier cautions

The connected Supabase organization is currently on the Free plan. Supabase Free includes 500,000 Edge Function invocations per month and does not bill Edge Function overages on the Free plan; keep usage within the included quota. Do not upgrade the organization or project for this setup. OpenAI states its Moderation endpoint is free to use and calls do not count toward API usage limits. The only required provider credential is an OpenAI API key stored as a Supabase server secret.

Supabase free projects may pause when inactive, have quota caps, and do not provide all production backup/recovery guarantees. Keep an export/backup plan and monitor usage. OpenAI's Moderation API is free; OCR, copyright matching, medical fact checking, or a more capable general AI review agent are not included in that free moderation endpoint.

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
