-- MedHooks initial shared backend.
-- Apply with: supabase db push
-- Moderator roles are assigned only by trusted project admins (Dashboard SQL/service role).
-- AI moderation is a flagging aid, not a ban/strike authority.

create extension if not exists pgcrypto;

create type public.medhooks_role as enum ('member', 'moderator', 'admin');
create type public.mnemonic_status as enum ('pending_review', 'published', 'hidden', 'removed');
create type public.report_status as enum ('pending', 'dismissed', 'action_taken', 'duplicate');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name varchar(80) not null default 'MedHooks member',
  handle varchar(30) unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint handle_format check (handle is null or handle ~ '^[A-Za-z0-9_]{3,30}$')
);

-- Keep authorization flags private; the public profile table only has display fields.
create table public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role public.medhooks_role not null default 'member',
  is_suspended boolean not null default false,
  posting_blocked boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.mnemonics (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete restrict,
  is_anonymous boolean not null default false,
  title varchar(180) not null check (length(trim(title)) between 3 and 180),
  hook varchar(600) not null check (length(trim(hook)) between 1 and 600),
  explanation varchar(1600) not null check (length(trim(explanation)) between 1 and 1600),
  tags text[] not null default '{}',
  image_path text,
  status public.mnemonic_status not null default 'pending_review',
  content_license text not null default 'CC-BY-SA-4.0' check (content_license = 'CC-BY-SA-4.0'),
  ai_moderation_flagged boolean not null default false,
  ai_moderation_categories jsonb not null default '{}'::jsonb,
  copyright_risk_flagged boolean not null default false,
  copyright_risk_reason text,
  moderation_reviewed_at timestamptz,
  moderation_reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  removed_at timestamptz
);

create index mnemonics_published_created_idx on public.mnemonics (published_at desc) where status = 'published';
create index mnemonics_author_idx on public.mnemonics (author_id, created_at desc);
create index mnemonics_tags_gin_idx on public.mnemonics using gin (tags);

create table public.votes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  mnemonic_id uuid not null references public.mnemonics(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, mnemonic_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  mnemonic_id uuid references public.mnemonics(id) on delete set null,
  post_reference text not null,
  reason_code varchar(80) not null,
  explanation varchar(3000) not null,
  reporter_name varchar(120) not null,
  reporter_email varchar(254) not null,
  reporter_user_id uuid references public.profiles(id) on delete set null,
  good_faith_confirmed boolean not null check (good_faith_confirmed),
  status public.report_status not null default 'pending',
  assigned_to uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index reports_pending_created_idx on public.reports (created_at asc) where status = 'pending';

create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  mnemonic_id uuid references public.mnemonics(id) on delete set null,
  report_id uuid references public.reports(id) on delete set null,
  actor_id uuid references public.profiles(id) on delete set null,
  action_type text not null,
  reason text,
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);

-- New auth.users accounts receive a private profile record automatically.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
             nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
             'MedHooks member')
  )
  on conflict (id) do nothing;
  insert into public.user_roles (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
for each row execute procedure public.set_updated_at();
create trigger mnemonics_updated_at before update on public.mnemonics
for each row execute procedure public.set_updated_at();

create or replace function public.is_moderator()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles r
    where r.user_id = auth.uid() and r.role in ('moderator', 'admin') and not r.is_suspended
  );
$$;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.mnemonics enable row level security;
alter table public.votes enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_actions enable row level security;

-- Public profiles expose display name/handle only through table access; avoid selecting email.
create policy "Profiles are publicly readable" on public.profiles
for select using (true);
create policy "Users may update their public profile" on public.profiles
for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "Users read own role state" on public.user_roles
for select to authenticated using (user_id = auth.uid() or public.is_moderator());
-- Role changes and suspensions are admin-only for now (SQL editor/service role).
-- Add a separately audited server-side moderator action before exposing this to UI.

create policy "Published mnemonics are public" on public.mnemonics
for select using (status = 'published' or author_id = auth.uid() or public.is_moderator());

create policy "Signed-in members submit own pending mnemonics" on public.mnemonics
for insert to authenticated
with check (
  author_id = auth.uid()
  and status = 'pending_review'
  and not exists (
    select 1 from public.user_roles r
    where r.user_id = auth.uid() and (r.is_suspended or r.posting_blocked)
  )
);

-- Authors can revise only their own items while they are pending review.
create policy "Authors edit pending submissions" on public.mnemonics
for update to authenticated
using (author_id = auth.uid() and status = 'pending_review')
with check (author_id = auth.uid() and status = 'pending_review');

create policy "Moderators update mnemonic moderation state" on public.mnemonics
for update to authenticated using (public.is_moderator()) with check (public.is_moderator());

create policy "Votes visible on published mnemonics" on public.votes
for select using (exists (select 1 from public.mnemonics m where m.id = mnemonic_id and m.status = 'published'));
create policy "Members vote once on published posts" on public.votes
for insert to authenticated with check (
  user_id = auth.uid()
  and exists (select 1 from public.mnemonics m where m.id = mnemonic_id and m.status = 'published')
);
create policy "Members remove own vote" on public.votes
for delete to authenticated using (user_id = auth.uid());

-- Public reports are allowed, but RLS exposes no report contents to the public.
create policy "Anyone can submit a report" on public.reports
for insert to anon, authenticated with check (
  good_faith_confirmed = true
  and (reporter_user_id is null or reporter_user_id = auth.uid())
);
create policy "Moderators read reports" on public.reports
for select to authenticated using (public.is_moderator());
create policy "Moderators resolve reports" on public.reports
for update to authenticated using (public.is_moderator()) with check (public.is_moderator());

create policy "Moderators read audit trail" on public.moderation_actions
for select to authenticated using (public.is_moderator());
create policy "Moderators add audit entries" on public.moderation_actions
for insert to authenticated with check (public.is_moderator());

-- Private upload bucket: pending images are not exposed through public URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('medhooks-images', 'medhooks-images', false, 5242880, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880,
  allowed_mime_types = array['image/png','image/jpeg','image/webp'];

create policy "Members upload own images" on storage.objects
for insert to authenticated with check (
  bucket_id = 'medhooks-images'
  and (storage.foldername(name))[1] = auth.uid()::text
);
create policy "Owners and moderators read images" on storage.objects
for select to authenticated using (
  bucket_id = 'medhooks-images'
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_moderator())
);
create policy "Owners delete own unused images" on storage.objects
for delete to authenticated using (
  bucket_id = 'medhooks-images'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- No public UPDATE/DELETE policies for audit history. No client-set role grants.
