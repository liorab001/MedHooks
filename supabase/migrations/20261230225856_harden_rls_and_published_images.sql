-- Harden MedHooks helper functions and expose published images only.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

-- First remove every policy that depends on the public is_moderator helper.
drop policy if exists "Users read own role state" on public.user_roles;
drop policy if exists "Published mnemonics are public" on public.mnemonics;
drop policy if exists "Authors edit pending submissions" on public.mnemonics;
drop policy if exists "Moderators update mnemonic moderation state" on public.mnemonics;
drop policy if exists "Moderators read reports" on public.reports;
drop policy if exists "Moderators resolve reports" on public.reports;
drop policy if exists "Moderators read audit trail" on public.moderation_actions;
drop policy if exists "Moderators add audit entries" on public.moderation_actions;
drop policy if exists "Owners and moderators read images" on storage.objects;

drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();
drop function if exists public.is_moderator();

create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      'MedHooks member'
    )
  )
  on conflict (id) do nothing;
  insert into public.user_roles (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public, anon, authenticated;
grant execute on function private.handle_new_user() to supabase_auth_admin;
create trigger on_auth_user_created after insert on auth.users
for each row execute function private.handle_new_user();

create or replace function private.is_moderator()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles r
    where r.user_id = auth.uid()
      and r.role in ('moderator', 'admin')
      and not r.is_suspended
  );
$$;
revoke all on function private.is_moderator() from public;
grant execute on function private.is_moderator() to anon, authenticated;

drop policy if exists "Users may update their public profile" on public.profiles;
create policy "Users may update their public profile" on public.profiles
for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "Users read own role state" on public.user_roles
for select to authenticated
using (user_id = (select auth.uid()) or (select private.is_moderator()));

create policy "Published mnemonics are public" on public.mnemonics
for select to public
using (
  status = 'published'
  or author_id = (select auth.uid())
  or (select private.is_moderator())
);

drop policy if exists "Signed-in members submit own pending mnemonics" on public.mnemonics;
create policy "Signed-in members submit own pending mnemonics" on public.mnemonics
for insert to authenticated
with check (
  author_id = (select auth.uid())
  and status = 'pending_review'
  and not exists (
    select 1 from public.user_roles r
    where r.user_id = (select auth.uid())
      and (r.is_suspended or r.posting_blocked)
  )
);

create policy "Authors or moderators update mnemonics" on public.mnemonics
for update to authenticated
using (
  (author_id = (select auth.uid()) and status = 'pending_review')
  or (select private.is_moderator())
)
with check (
  (author_id = (select auth.uid()) and status = 'pending_review')
  or (select private.is_moderator())
);

drop policy if exists "Votes visible on published mnemonics" on public.votes;
create policy "Votes visible on published mnemonics" on public.votes
for select to public
using (exists (
  select 1 from public.mnemonics m
  where m.id = mnemonic_id and m.status = 'published'
));

drop policy if exists "Members vote once on published posts" on public.votes;
create policy "Members vote once on published posts" on public.votes
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.mnemonics m
    where m.id = mnemonic_id and m.status = 'published'
  )
);

drop policy if exists "Members remove own vote" on public.votes;
create policy "Members remove own vote" on public.votes
for delete to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Anyone can submit a report" on public.reports;
create policy "Anyone can submit a report" on public.reports
for insert to anon, authenticated
with check (
  good_faith_confirmed = true
  and (reporter_user_id is null or reporter_user_id = (select auth.uid()))
);

create policy "Moderators read reports" on public.reports
for select to authenticated using ((select private.is_moderator()));
create policy "Moderators resolve reports" on public.reports
for update to authenticated
using ((select private.is_moderator()))
with check ((select private.is_moderator()));

create policy "Moderators read audit trail" on public.moderation_actions
for select to authenticated using ((select private.is_moderator()));
create policy "Moderators add audit entries" on public.moderation_actions
for insert to authenticated with check ((select private.is_moderator()));

create policy "Published mnemonic images and owners may read" on storage.objects
for select to public
using (
  bucket_id = 'medhooks-images'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select private.is_moderator())
    or exists (
      select 1 from public.mnemonics m
      where m.image_path = name and m.status = 'published'
    )
  )
);

create index if not exists mnemonics_moderation_reviewed_by_idx on public.mnemonics (moderation_reviewed_by);
create index if not exists reports_mnemonic_id_idx on public.reports (mnemonic_id);
create index if not exists reports_reporter_user_id_idx on public.reports (reporter_user_id);
create index if not exists reports_assigned_to_idx on public.reports (assigned_to);
create index if not exists moderation_actions_mnemonic_id_idx on public.moderation_actions (mnemonic_id);
create index if not exists moderation_actions_report_id_idx on public.moderation_actions (report_id);
create index if not exists moderation_actions_actor_id_idx on public.moderation_actions (actor_id);
create index if not exists votes_mnemonic_id_idx on public.votes (mnemonic_id);
