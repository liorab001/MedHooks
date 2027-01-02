-- Allow trusted server-side maintenance workflows to verify the published projection.
-- This does not grant access to anon/authenticated clients and does not change RLS policies.
GRANT SELECT ON TABLE public.published_mnemonics TO service_role;
