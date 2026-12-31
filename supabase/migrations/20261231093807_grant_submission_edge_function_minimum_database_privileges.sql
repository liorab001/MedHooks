
-- These grants are for the server-only service role used inside Supabase Edge
-- Functions. No browser role receives access to these tables.
GRANT SELECT ON TABLE public.user_roles TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.mnemonics TO service_role;
GRANT SELECT, INSERT ON TABLE public.moderation_actions TO service_role;
