# MedHooks backend setup (Supabase + Google login + AI screening)

This is the independent backend path, so MedHooks can launch while an AIMS/ScienceAbroad integration is still being discussed. The app can later exchange Supabase Auth for the organization's SSO provider without changing the core database model.

## What's in this repository

- PostgreSQL migration for member profiles, mnemonics, tags, votes, reports, and moderation audit records.
- Row Level Security policies for public published content, member submissions, votes, reports, and moderator-only operations.
- A private image bucket with PNG/JPEG/WebP upload limits.
- Browser Supabase client helper for Google OAuth sign-in/sign-out.
- Supabase Edge Function `ai-moderate`, which calls OpenAI's free Moderation API for text and optional image safety screening.
- The moderation function returns flags/categories; it does not ban users, issue strikes, approve publication, or make copyright/medical-accuracy judgments.

**Important:** this is backend foundation and auth wiring, not a complete conversion of the current single-file prototype. The current prototype still saves its posts/votes/reports in browser storage. Do not treat successful Google sign-in as proof that mnemonic content is already being shared online. The next integration phase must replace local data operations with Supabase queries and route all submission/moderation decisions through the server.

## Accounts/services to create

1. Create a Supabase project at https://supabase.com/dashboard. Choose a region near your expected audience (Europe is a sensible default). Start on the free tier; do not enable paid compute or spend limits without reviewing them.
2. In Project Settings → API, copy the project URL and publishable/anon key. These are browser-safe only when RLS is active. Never use the service-role key in the frontend.
3. In Authentication → Providers, enable Google.
4. Create a Google Cloud project at https://console.cloud.google.com/ and configure OAuth consent:
   - Set app name to MedHooks and a contact email.
   - Choose External audience if anyone with a Google account should be able to sign in.
   - Add test users while in Testing; for public launch, complete Google's consent-screen publishing/verification requirements that apply to your scopes and branding.
   - Configure OAuth client as Web application.
   - Authorized JavaScript origins: your local test origin and the eventual deployed MedHooks origin.
   - Authorized redirect URI: copy the exact callback URL shown by Supabase's Google provider setup (usually `https://<project-ref>.supabase.co/auth/v1/callback`).
   - Copy the Google client ID and secret into Supabase's Google provider configuration. Keep the client secret server-side in Supabase; never put it in website code or Git.
5. In Supabase Authentication → URL Configuration, set Site URL and allow-list the local and eventual production callback/redirect URLs. Only allow origins you control.
6. Apply the migration:
   - Install the Supabase CLI: https://supabase.com/docs/guides/cli
   - Run `supabase login`
   - Run `supabase link --project-ref YOUR_PROJECT_REF`
   - Run `supabase db push`
   - Or apply the migration through the Supabase SQL Editor if you prefer the dashboard.
7. Deploy the moderation function and add its server secret:
   - `supabase functions deploy ai-moderate`
   - `supabase secrets set OPENAI_API_KEY=YOUR_OPENAI_API_KEY`
   - The function also uses the Supabase-provided `SUPABASE_URL` and `SUPABASE_ANON_KEY` environment values.
   - OpenAI's Moderation API is free to use, but still requires an API account/key and is subject to provider terms and availability. Do not call paid general-purpose models unless you explicitly choose to add them.
8. Add browser config using the example in `backend/supabase-config.example.js`:
   - Set `window.MEDHOOKS_SUPABASE_CONFIG` before importing `backend/supabase-client.js`.
   - Only URL + publishable/anon key go in browser config.
   - Never commit secrets; use deployment environment variables/build-time config when moving to a build-based frontend.
9. Add a moderator by first allowing the person to sign in, then use the Supabase SQL editor as project owner to update their profile role:
   `update public.profiles set role = 'moderator' where id = 'AUTH_USER_UUID';`
   Never expose moderator promotion in public UI. Human review remains mandatory for account bans/suspensions.

## Free-tier cautions

Supabase free projects may pause when inactive, have quota caps, and do not provide all production backup/recovery guarantees. Keep an export/backup plan and monitor usage. OpenAI's Moderation API is free; OCR, copyright matching, medical fact checking, or a more capable general AI review agent are not included in that free moderation endpoint.

## Before public launch

- Finish Google OAuth provider setup and confirm sign-in on the GitHub Pages origin.
- Validate cloud browse, submission, image upload, voting, reporting, and moderator actions with real member/moderator accounts.
- Connect the remaining prototype-only profile counters, saved/bookmark data, and moderation strike/warning workflows to their production equivalents.
- Replace the prototype's demo role selector with authenticated server-side roles.
- Make public reads return published rows only; pending/hidden/removed items must never leak.
- Enforce rate limits and image size/dimension checks.
- Add a copyright report intake, appeal/review path, and a human moderator queue.
- Add a backup/export and restore test.
- Publish privacy, user-content, copyright, and community policies.
- Test RLS using anonymous, member, suspended member, and moderator accounts.
- Never put a service-role key or OpenAI API key in browser JavaScript.
