-- Persist one welcome-email delivery per newly registered Auth user.
create table if not exists public.welcome_email_deliveries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null default 'sending' check (status in ('sending','sent','failed')),
  provider_message_id text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.welcome_email_deliveries enable row level security;
revoke all on public.welcome_email_deliveries from public, anon, authenticated;
grant all on public.welcome_email_deliveries to service_role;

create or replace function public.claim_welcome_email(p_user_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare claimed uuid;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Service role required'; end if;
  insert into public.welcome_email_deliveries(user_id,status,updated_at)
  values (p_user_id,'sending',now())
  on conflict (user_id) do update
    set status='sending', updated_at=now(), last_error=null
    where public.welcome_email_deliveries.status='failed'
       or (public.welcome_email_deliveries.status='sending' and public.welcome_email_deliveries.updated_at < now() - interval '10 minutes')
  returning user_id into claimed;
  return claimed is not null;
end;
$$;
revoke all on function public.claim_welcome_email(uuid) from public, anon, authenticated;
grant execute on function public.claim_welcome_email(uuid) to service_role;
