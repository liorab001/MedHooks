# Netlify Hosting & Domain Migration Checklist (`OPS-DOMAIN-001`)

- **Cost:** **\$0 / free tier** (Netlify Starter).
- **Target URL:** `https://medhooks.netlify.app`
- **Status:** The canonical Netlify URL is `https://medhooks.netlify.app/`. Repository code, canonical/OG tags, `supabase/config.toml`, privacy disclosures, and all 5 live Supabase Edge Functions (`submit-mnemonic` v8, `submit-report` v7, `mnemonic-patrol` v9, `delete-mnemonic` v4, `ai-moderate` v7) were updated and deployed on 2026-12-31. The site was recorded as public (`HTTP 200`) and the owner reported successful Google GIS popup sign-in. One hosted Supabase Auth URL setting still needs owner confirmation below.

## Remaining owner check

### Supabase Dashboard → Authentication → URL Configuration

Open the **live MedHooks project** (`nyfmtjewncporixcowcf`) and verify:
- **Site URL:** `https://medhooks.netlify.app/`
- **Redirect URLs:** include `https://medhooks.netlify.app/**`
- Keep `https://liorab001.github.io/MedHooks/**` while the legacy mirror remains in use.

The repository's `supabase/config.toml` contains these values for local/project configuration, but changing that file does **not** prove the hosted Auth dashboard setting was changed. The primary Google GIS popup uses `signInWithIdToken`, so a successful popup login does not verify the redirect allowlist used by the OAuth fallback and redirect-based Auth flows.

## Completed by agent (2026-12-31)
- [x] Added `netlify.toml` (publish `.` from `Solo` with security headers).
- [x] Updated `supabase/config.toml` (`site_url` and `additional_redirect_urls`).
- [x] Added `https://medhooks.netlify.app` to `allowedOrigins` in all 5 Edge Functions and deployed live (`v8`, `v7`, `v9`, `v4`, `v7`); verified live `OPTIONS` CORS preflight.
- [x] Updated canonical / OpenGraph / Twitter image URLs in `index.html` and `MedHooks - Community Mnemonics Hub Prototype.html`.
- [x] Disclosed Netlify in the privacy notice (`Service providers` and `International processing`).
- [x] Recorded public HTTP 200 and owner-reported successful Google GIS popup sign-in on 2026-12-31.
- [x] Updated `README.md`, `docs/PROJECT_STATE.md`, and `docs/backend-setup.md`.
