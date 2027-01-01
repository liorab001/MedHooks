-- Forward migration for copyright moderation triage and atomic audit tracking (COPYRIGHT-MOD-001, DEC-024, DEC-025, DEC-026).
-- Preserves SECURITY INVOKER, empty search_path, and authenticated-only execution grants.
-- Adds indexed lookup for copyright_risk_flagged posts, records copyright/AI flag state in
-- before/after audit snapshots, clears resolved automated triage flags on explicit human
-- publish approval, and supports clearing a copyright triage signal without altering visibility.

create index if not exists mnemonics_copyright_risk_flagged_idx
  on public.mnemonics (copyright_risk_flagged, updated_at desc)
  where copyright_risk_flagged = true;

create or replace function public.moderate_mnemonic_with_audit(
  p_mnemonic_id uuid,
  p_action text,
  p_reason text,
  p_report_id uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_now timestamptz := now();
  v_post public.mnemonics%rowtype;
  v_before jsonb;
  v_after jsonb;
begin
  if v_actor is null or not private.is_moderator() then
    raise exception 'Moderator access is required.' using errcode = '42501';
  end if;

  if p_action not in ('publish', 'hide', 'remove', 'flag', 'unflag', 'clear_copyright_risk') then
    raise exception 'Unsupported moderation action.' using errcode = '22023';
  end if;

  if p_reason is null or length(trim(p_reason)) < 8 or length(trim(p_reason)) > 1000 then
    raise exception 'Enter a moderation reason between 8 and 1000 characters.' using errcode = '22023';
  end if;

  select * into v_post
  from public.mnemonics
  where id = p_mnemonic_id
  for update;

  if not found then
    raise exception 'Mnemonic not found or access denied.' using errcode = 'P0002';
  end if;

  if p_report_id is not null and not exists (
    select 1 from public.reports r
    where r.id = p_report_id and r.mnemonic_id = p_mnemonic_id
  ) then
    raise exception 'The supplied report does not refer to this mnemonic.' using errcode = '22023';
  end if;

  v_before := jsonb_build_object(
    'status', v_post.status,
    'moderator_flagged', v_post.moderator_flagged,
    'moderator_flag_reason', v_post.moderator_flag_reason,
    'copyright_risk_flagged', v_post.copyright_risk_flagged,
    'copyright_risk_reason', v_post.copyright_risk_reason,
    'ai_moderation_flagged', v_post.ai_moderation_flagged
  );

  update public.mnemonics
  set
    status = case
      when p_action = 'publish' then 'published'::public.mnemonic_status
      when p_action = 'hide' then 'hidden'::public.mnemonic_status
      when p_action = 'remove' then 'removed'::public.mnemonic_status
      else status
    end,
    published_at = case
      when p_action = 'publish' then coalesce(published_at, v_now)
      else published_at
    end,
    removed_at = case
      when p_action = 'remove' then v_now
      when p_action in ('publish', 'hide') then null
      else removed_at
    end,
    moderator_flagged = case
      when p_action = 'flag' then true
      when p_action = 'unflag' then false
      else moderator_flagged
    end,
    moderator_flag_reason = case
      when p_action = 'flag' then trim(p_reason)
      when p_action = 'unflag' then null
      else moderator_flag_reason
    end,
    moderator_flagged_at = case
      when p_action = 'flag' then v_now
      when p_action = 'unflag' then null
      else moderator_flagged_at
    end,
    moderator_flagged_by = case
      when p_action = 'flag' then v_actor
      when p_action = 'unflag' then null
      else moderator_flagged_by
    end,
    copyright_risk_flagged = case
      when p_action in ('publish', 'clear_copyright_risk') then false
      else copyright_risk_flagged
    end,
    copyright_risk_reason = case
      when p_action in ('publish', 'clear_copyright_risk') then null
      else copyright_risk_reason
    end,
    ai_moderation_flagged = case
      when p_action = 'publish' then false
      else ai_moderation_flagged
    end,
    moderation_reviewed_at = v_now,
    moderation_reviewed_by = v_actor
  where id = p_mnemonic_id
  returning * into v_post;

  v_after := jsonb_build_object(
    'status', v_post.status,
    'moderator_flagged', v_post.moderator_flagged,
    'moderator_flag_reason', v_post.moderator_flag_reason,
    'copyright_risk_flagged', v_post.copyright_risk_flagged,
    'copyright_risk_reason', v_post.copyright_risk_reason,
    'ai_moderation_flagged', v_post.ai_moderation_flagged
  );

  insert into public.moderation_actions (
    mnemonic_id, report_id, actor_id, action_type, reason, before_state, after_state
  ) values (
    p_mnemonic_id, p_report_id, v_actor, 'mnemonic_' || p_action,
    trim(p_reason), v_before, v_after
  );

  return jsonb_build_object(
    'id', v_post.id,
    'status', v_post.status,
    'moderator_flagged', v_post.moderator_flagged,
    'moderator_flag_reason', v_post.moderator_flag_reason,
    'copyright_risk_flagged', v_post.copyright_risk_flagged,
    'copyright_risk_reason', v_post.copyright_risk_reason
  );
end;
$$;

revoke all on function public.moderate_mnemonic_with_audit(uuid, text, text, uuid) from public, anon;
grant execute on function public.moderate_mnemonic_with_audit(uuid, text, text, uuid) to authenticated;
