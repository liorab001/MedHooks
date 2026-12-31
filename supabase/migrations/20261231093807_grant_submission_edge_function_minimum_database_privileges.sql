-- Minimal table grants for the server-only mnemonic submission Edge Function.
-- Browser roles retain no access to these tables beyond their existing RLS rules.
GRANT SELECT ON TABLE public.user_roles TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.mnemonics TO service_role;
GRANT SELECT, INSERT ON TABLE public.moderation_actions TO service_role;
