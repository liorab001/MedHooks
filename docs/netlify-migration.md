# Hosting and custom-domain cutover record

_Last updated: 2026-12-31._

## Current production configuration

- **Canonical URL:** [https://medhooks.app/](https://medhooks.app/)
- **Static host:** GitHub Pages, custom domain attached to the `Solo` publishing branch.
- **Netlify:** [https://medhooks.netlify.app/](https://medhooks.netlify.app/) is no longer used for production. The team's 300-credit Free allowance was exhausted; the owner then stopped builds in Netlify → Manage → Build and deploy. Netlify's UI explicitly says the currently live deployment keeps running when builds are off. No new GitHub pushes to `Solo` should trigger Netlify builds.
- **Legacy route:** [https://liorab001.github.io/MedHooks/](https://liorab001.github.io/MedHooks/) remains available as a legacy route.
- **Cost:** No Netlify plan upgrade or paid hosting action was taken. The custom domain was registered for $0 for its first year; the order showed a $26.99/year renewal price. Auto-renew was turned off by the owner.

## Cutover evidence (owner-reported unless stated otherwise)

- GitHub domain ownership verified at profile level; repo Settings → Pages custom domain saved.
- Name.com DNS records were reviewed from the owner's export; GitHub Pages DNS check passed and Enforce HTTPS was enabled.
- The owner confirmed the homepage loads at `https://medhooks.app/`.
- All five Supabase Edge Functions were deployed with `https://medhooks.app` and `https://www.medhooks.app` CORS origins, retaining the previous origins.
- The owner reports Google OAuth Authorized JavaScript origins and hosted Supabase Auth Site URL / redirect patterns were updated for the custom domain.
- The owner reports that all five tested core user flows succeeded on `medhooks.app`. Their Google account has admin/moderator access. These user-side checks are not independently replayable from the connected agent session.
- The repository's `CNAME`, canonical/OG/Twitter tags, Supabase local Auth configuration, privacy hosting disclosure, and setup documentation now name `medhooks.app` as primary.

## Rollback and retirement

Do not rely on the Netlify hostname as a rollback path until the credit balance has reset, builds are intentionally re-enabled, and an authenticated production deploy has succeeded. Do not upgrade or enable paid automatic recharge without explicit owner approval. Do not turn Netlify builds back on for routine repository pushes. Do not remove old auth/CORS allowlist entries without a separate approved retirement decision.

## Historical notes

- The Netlify deployment was configured as a temporary public host and still exists in the team account.
- The custom-domain DNS uses GitHub Pages apex A records, AAAA records and a `www` CNAME; keep the GitHub verification TXT record in DNS.
- The owner registered `medhooks.app` using the GitHub Student / Name.com promotion for $0 for the first year. Renewal was shown as $26.99/year. Paid add-ons were not selected.