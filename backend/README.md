# MedHooks backend modules

- `supabase-client.js`: browser Supabase client + Google OAuth helper.
- `supabase-config.example.js`: publishable URL/key config example. Copy into deployment config; don't put server secrets here.

The Supabase migration and Edge Function are under `/supabase`. Follow [backend setup](../docs/backend-setup.md).

The existing HTML prototype is still local-first. This folder does not yet redirect the prototype's submission, vote, report, or browse persistence to Supabase.
