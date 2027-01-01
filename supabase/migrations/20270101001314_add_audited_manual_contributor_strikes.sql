-- Persistent, manual contributor strikes tied to the post that prompted them.
-- A strike is an audited enforcement record; it does not automatically suspend
-- or block an account. Posting restrictions remain a separate moderator decision.
alter table public.moderation_actions
  add column if not exists target_user_id uuid references public.profiles(id) on delete set null;
create index if not exists moderation_actions_target_user_strikes_idx
  on public.moderation_actions (target_user_id, created_at desc)
  where action_type = 'member_strike';
create or replace function public.issue_member_strike_with_audit(
  p_target_user_id uuid, p_mnemonic_id uuid, p_reason text
)
returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_post_author_id uuid;
  v_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
  v_prior_strikes integer;
  v_new_strikes integer;
begin
  if v_actor_id is null or not private.is_moderator() then
    raise exception 'Moderator access is required' using errcode = '42501';
  end if;
  if p_target_user_id is null or p_mnemonic_id is null then
    raise exception 'A contributor and source post are required' using errcode = '22023';
  end if;
  if p_target_user_id = v_actor_id then
    raise exception 'You cannot issue a strike against your own account' using errcode = '22023';
  end if;
  if pg_catalog.length(v_reason) < 8 or pg_catalog.length(v_reason) > 1000 then
    raise exception 'Enter a moderation reason between 8 and 1000 characters' using errcode = '22023';
  end if;
  select m.author_id into v_post_author_id from public.mnemonics as m
   where m.id = p_mnemonic_id for share;
  if not found or v_post_author_id is distinct from p_target_user_id then
    raise exception 'The selected post does not belong to this contributor' using errcode = '22023';
  end if;
  perform 1 from public.profiles as p where p.id = p_target_user_id;
  if not found then
    raise exception 'Contributor account not found' using errcode = '22023';
  end if;
  select count(*)::integer into v_prior_strikes from public.moderation_actions as a
   where a.target_user_id = p_target_user_id and a.action_type = 'member_strike';
  v_new_strikes := v_prior_strikes + 1;
  insert into public.moderation_actions (
    mnemonic_id, report_id, actor_id, target_user_id, action_type, reason, before_state, after_state
  ) values (
    p_mnemonic_id, null, v_actor_id, p_target_user_id, 'member_strike', v_reason,
    pg_catalog.jsonb_build_object('strike_count', v_prior_strikes),
    pg_catalog.jsonb_build_object('strike_count', v_new_strikes, 'posting_blocked', false)
  );
  return pg_catalog.jsonb_build_object(
    'target_user_id', p_target_user_id, 'mnemonic_id', p_mnemonic_id,
    'strike_count', v_new_strikes, 'posting_blocked', false
  );
end;
$$;
revoke all on function public.issue_member_strike_with_audit(uuid, uuid, text) from public, anon;
grant execute on function public.issue_member_strike_with_audit(uuid, uuid, text) to authenticated;
