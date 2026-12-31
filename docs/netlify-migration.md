# Netlify Hosting & Domain Migration Checklist (`OPS-DOMAIN-001`)

- **Cost:** **\$0 / free tier** (Netlify Starter).
- **Target URL:** `https://medhooks.netlify.app`
- **Status:** Repository code, canonical/OG tags, `supabase/config.toml`, privacy disclosures, and **all 5 live Supabase Edge Functions** (`submit-mnemonic` v8, `submit-report` v7, `mnemonic-patrol` v9, `delete-mnemonic` v4, `ai-moderate` v7) are updated and deployed. Only the 3 owner dashboard toggles below remain.

## Remaining owner dashboard steps (~2 minutes)

### 1. Make the Netlify site publicly accessible (important!)
New Netlify projects sometimes enable Netlify team login protection (`HTTP 401` / `app.netlify.com/edge-access`) by default:
- In **Netlify → `medhooks` → Project configuration → Access & security → Visitor access** (or **General → Project details / Access**), make sure access is set to **Public** (disable Netlify login / password protection) so visitors don't hit a Netlify login redirect.

### 2. Google Cloud Console → OAuth 2.0 Client
- Under **APIs & Services → Credentials → your Web application OAuth client**:
  - **Authorized JavaScript origins:** add `https://medhooks.netlify.app` (keep `https://liorab001.github.io` too while mirroring).
  - **Authorized redirect URIs:** keep `https://nyfmtjewncporixcowcf.supabase.co/auth/v1/callback`.

### 3. Supabase Dashboard → Authentication → URL Configuration
- **Site URL:** set to `https://medhooks.netlify.app/`
- **Redirect URLs:** add `https://medhooks.netlify.app/**` (keep `https://liorab001.github.io/MedHooks/**` as well if you want the mirror to keep working).

## Completed by agent (2026-12-31)
- [x] Added `netlify.toml` (publish `.` from `Solo` with security headers).
- [x] Updated `supabase/config.toml` (`site_url` and `additional_redirect_urls`).
- [x] Added `https://medhooks.netlify.app` to `allowedOrigins` in all 5 Edge Functions and deployed live (`v8`, `v7`, `v9`, `v4`, `v7`); verified live `OPTIONS` CORS preflight.
- [x] Updated canonical / OpenGraph / Twitter image URLs in `index.html` and `MedHooks - Community Mnemonics Hub Prototype.html`.
- [x] Disclosed Netlify in the privacy notice (`Service providers` and `International processing`).
- [x] Updated `README.md`, `docs/PROJECT_STATE.md`, and `docs/backend-setup.md`.
