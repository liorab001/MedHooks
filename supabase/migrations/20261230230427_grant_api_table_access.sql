-- Explicit, least-privilege Data API grants for the MedHooks RLS-protected tables.
-- RLS policies remain the row-level authorization boundary; these grants only enable the relevant API verbs.

grant usage on schema public to anon, authenticated;

grant select on public.profiles to anon, authenticated;
grant update on public.profiles to authenticated;

grant select on public.user_roles to authenticated;

grant select on public.mnemonics to anon, authenticated;
grant insert, update on public.mnemonics to authenticated;

grant select on public.votes to anon, authenticated;
grant insert, delete on public.votes to authenticated;

grant insert on public.reports to anon, authenticated;
grant select, update on public.reports to authenticated;

grant select, insert on public.moderation_actions to authenticated;

-- The auth service invokes the signup trigger; grant it schema resolution as well as function execution.
grant usage on schema private to supabase_auth_admin;
