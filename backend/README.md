# MedHooks backend modules

- `supabase-config.js`: public Supabase URL and publishable key used by the cloud-enabled prototype.
- `supabase-client.js`: browser Supabase adapter for identity, Google OAuth, public browsing, pending submissions, image uploads, votes, reports, and moderator actions.
- `auth-demo.html`: standalone OAuth diagnostic page (not the primary application integration).

The cloud-enabled UI is integrated into the main prototype HTML and is deployed from the repository's default `Solo` branch through GitHub Pages. The `main` branch is retained as legacy material and is not the active deployment source. Follow [backend setup](../docs/backend-setup.md).

Never put the database password, service-role key, secret key, or OpenAI API key in browser code or Git. The publishable key in `supabase-config.js` is intended for browser use and is constrained by database grants and RLS.
