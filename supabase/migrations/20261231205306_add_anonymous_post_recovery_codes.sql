-- Recovery credentials for eligible anonymous contributions retained on account deletion.
create table if not exists public.anonymous_post_recovery_tokens (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create table if not exists public.anonymous_post_recovery_items (
  token_id uuid not null references public.anonymous_post_recovery_tokens(id) on delete cascade,
  mnemonic_id uuid not null references public.mnemonics(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (token_id, mnemonic_id)
);
alter table public.anonymous_post_recovery_tokens enable row level security;
alter table public.anonymous_post_recovery_items enable row level security;
revoke all on public.anonymous_post_recovery_tokens, public.anonymous_post_recovery_items from public, anon, authenticated;
grant all on public.anonymous_post_recovery_tokens, public.anonymous_post_recovery_items to service_role;
alter table public.reports add column if not exists recovery_token_id uuid references public.anonymous_post_recovery_tokens(id) on delete set null;
create or replace function public.store_anonymous_post_recovery(p_user_id uuid, p_code_hash text, p_post_ids uuid[])
returns uuid language plpgsql security definer set search_path = ''
as $$
declare new_token_id uuid; valid_count integer;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Service role required'; end if;
  if p_user_id is null or p_code_hash !~ '^[0-9a-f]{64}$'
     or cardinality(coalesce(p_post_ids, '{}'::uuid[])) < 1
     or cardinality(p_post_ids) > 1000 then raise exception 'Invalid recovery-code request'; end if;
  select count(*) into valid_count from public.mnemonics m
  where m.author_id = p_user_id and m.id = any(p_post_ids)
    and m.status = 'published' and m.content_license = 'CC-BY-SA-4.0'
    and not m.ai_moderation_flagged and not m.copyright_risk_flagged
    and (m.license_accepted_at is not null or m.legacy_rights_reconfirmed_at is not null);
  if valid_count <> cardinality(p_post_ids) then raise exception 'Recovery posts do not match eligible account contributions'; end if;
  insert into public.anonymous_post_recovery_tokens(code_hash) values (p_code_hash) returning id into new_token_id;
  insert into public.anonymous_post_recovery_items(token_id, mnemonic_id) select new_token_id, unnest(p_post_ids);
  return new_token_id;
end; $$;
revoke all on function public.store_anonymous_post_recovery(uuid,text,uuid[]) from public, anon, authenticated;
grant execute on function public.store_anonymous_post_recovery(uuid,text,uuid[]) to service_role;
create or replace function public.verify_anonymous_post_recovery(p_code_hash text, p_mnemonic_id uuid)
returns uuid language sql security definer set search_path = ''
as $$
  select t.id from public.anonymous_post_recovery_tokens t
  join public.anonymous_post_recovery_items i on i.token_id = t.id
  where t.code_hash = p_code_hash and t.revoked_at is null and i.mnemonic_id = p_mnemonic_id limit 1
$$;
revoke all on function public.verify_anonymous_post_recovery(text,uuid) from public, anon, authenticated;
grant execute on function public.verify_anonymous_post_recovery(text,uuid) to service_role;
