# Netlify Hosting & Domain Migration Checklist (`OPS-DOMAIN-001`)

- **Cost:** **\$0 / free tier** (Netlify Starter).
- **Status:** Repo prepared (`netlify.toml` added). Waiting for the owner to create the Netlify site and confirm the final `https://<site>.netlify.app` URL before switching OAuth/CORS/canonical URLs.
- **Note:** Keep `https://liorab001.github.io` active until the Netlify URL is fully verified (login, submit, upload, vote, report, delete).

## Step 1 — Owner creates the Netlify site (~3 minutes, free)
1. Sign in at [app.netlify.com](https://app.netlify.com) with GitHub.
2. Click **Add new site → Import an existing project → GitHub → `liorab001/MedHooks`**.
3. Set **Branch to deploy:** `Solo` (leave Build command empty, Publish directory `.` — `netlify.toml` handles the rest).
4. Under **Site configuration → General → Change site name**, pick a clean name (e.g. `medhooks` → `https://medhooks.netlify.app`, or the closest available name).
5. Share the exact final `https://<your-site>.netlify.app` URL in chat so we can update the repo safely.

## Step 2 — Auth & OAuth URL updates (manual in dashboards)
Add the new Netlify URL **alongside** the existing GitHub Pages URL while transitioning:
- **Google Cloud Console → OAuth 2.0 Client:**
  - Authorized JavaScript origins: add `https://<your-site>.netlify.app`
  - Authorized redirect URIs: Supabase callback stays `https://nyfmtjewncporixcowcf.supabase.co/auth/v1/callback` (unchanged).
- **Supabase Dashboard → Authentication → URL Configuration:**
  - **Redirect URLs:** add `https://<your-site>.netlify.app/**`
  - Once verified, switch **Site URL** from `https://liorab001.github.io/MedHooks/` to `https://<your-site>.netlify.app/`.

## Step 3 — Repository URL & CORS updates (agent can do right after Step 1)
- `supabase/config.toml` (`site_url`, `additional_redirect_urls`)
- CORS `allowedOrigins` in Edge Functions (then redeploy):
  - `supabase/functions/submit-mnemonic/index.ts`
  - `supabase/functions/submit-report/index.ts`
  - `supabase/functions/mnemonic-patrol/index.ts`
  - `supabase/functions/delete-mnemonic/index.ts`
  - `supabase/functions/ai-moderate/index.ts`
- Canonical / OpenGraph / Twitter meta tags in:
  - `index.html`
  - `MedHooks - Community Mnemonics Hub Prototype.html`
- Privacy notice service-provider disclosure (add Netlify alongside / replacing GitHub Pages once cut over).
- `README.md` and `docs/PROJECT_STATE.md`.

## Step 4 — Smoke test on Netlify
1. Open the Netlify URL, verify page loads cleanly over HTTPS with no console/CORS errors.
2. Sign in with Google and confirm redirect lands back on Netlify.
3. Submit a test mnemonic, upload an image, vote, report, and delete/moderate.
