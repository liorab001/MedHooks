-- Account deletion now retains published contributions only when the user explicitly selects them.
DROP FUNCTION public.prepare_medhooks_account_deletion(uuid, uuid[]);
CREATE OR REPLACE FUNCTION public.prepare_medhooks_account_deletion(p_user_id uuid, p_keep_post_ids uuid[] DEFAULT '{}'::uuid[], p_confirm_legacy_post_ids uuid[] DEFAULT '{}'::uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  current_role public.medhooks_role;
  account_email text;
  retained_count integer := 0;
  removed_count integer := 0;
  redacted_report_count integer := 0;
  legacy_unconfirmed_count integer := 0;
  legacy_confirmed_count integer := 0;
  deleted_role_count integer := 0;
  deleted_profile_count integer := 0;
  now_utc timestamptz := now();
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'This operation is available only to the account deletion service';
  END IF;
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'A user identifier is required';
  END IF;

  SELECT u.email INTO account_email
  FROM auth.users AS u
  WHERE u.id = p_user_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The account no longer exists';
  END IF;

  SELECT r.role INTO current_role
  FROM public.user_roles AS r
  WHERE r.user_id = p_user_id
  FOR UPDATE;
  IF current_role = 'admin'::public.medhooks_role THEN
    RAISE EXCEPTION 'Administrator accounts cannot be deleted by the self-service workflow';
  END IF;

  IF cardinality(coalesce(p_keep_post_ids, '{}'::uuid[])) > 1000 OR cardinality(coalesce(p_confirm_legacy_post_ids, '{}'::uuid[])) > 1000 THEN
    RAISE EXCEPTION 'Too many posts selected for retention';
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(coalesce(p_confirm_legacy_post_ids, '{}'::uuid[])) AS selected(id)
    WHERE NOT (selected.id = ANY(coalesce(p_keep_post_ids, '{}'::uuid[])))
  ) THEN
    RAISE EXCEPTION 'Legacy rights confirmation must apply only to posts selected for retention';
  END IF;

  SELECT count(*)::integer INTO legacy_unconfirmed_count
  FROM public.mnemonics AS m
  WHERE m.author_id = p_user_id
    AND m.status = 'published'
    AND m.content_license = 'CC-BY-SA-4.0'
    AND m.license_accepted_at IS NULL
    AND m.legacy_rights_reconfirmed_at IS NULL;

  IF to_regclass('public.moderation_notification_outbox') IS NOT NULL THEN
    EXECUTE $sql$
      UPDATE public.moderation_notification_outbox AS o
      SET recipient_email = 'redacted@invalid.example',
          payload = '{}'::jsonb,
          status = 'failed',
          locked_until = NULL,
          last_error_code = 'recipient_erased'
      WHERE o.mnemonic_id IN (
        SELECT m.id FROM public.mnemonics AS m WHERE m.author_id = $1
      )
      OR o.report_id IN (
        SELECT r.id FROM public.reports AS r
        WHERE r.reporter_user_id = $1
           OR ($2 IS NOT NULL AND lower(r.reporter_email) = lower($2))
      )
    $sql$ USING p_user_id, account_email;
  END IF;

  UPDATE public.reports
  SET reporter_user_id = NULL,
      reporter_name = 'Former account holder',
      reporter_email = 'redacted@invalid.example',
      explanation = 'Reporter-provided personal details were erased following account deletion.'
  WHERE reporter_user_id = p_user_id
     OR (account_email IS NOT NULL AND lower(reporter_email) = lower(account_email));
  GET DIAGNOSTICS redacted_report_count = ROW_COUNT;

  -- Reconfirm only the exact legacy posts checked by the contributor.
  -- Every ID is re-validated against the authenticated account and eligible state.
  UPDATE public.mnemonics AS m
  SET legacy_rights_reconfirmed_at = now_utc
  WHERE m.author_id = p_user_id
    AND m.id = ANY(coalesce(p_keep_post_ids, '{}'::uuid[]))
    AND m.id = ANY(coalesce(p_confirm_legacy_post_ids, '{}'::uuid[]))
    AND m.status = 'published'
    AND m.content_license = 'CC-BY-SA-4.0'
    AND m.license_accepted_at IS NULL
    AND m.legacy_rights_reconfirmed_at IS NULL;
  GET DIAGNOSTICS legacy_confirmed_count = ROW_COUNT;

  UPDATE public.mnemonics AS m
  SET author_id = NULL,
      is_anonymous = true,
      image_path = NULL
  WHERE m.author_id = p_user_id
    AND m.id = ANY(coalesce(p_keep_post_ids, '{}'::uuid[]))
    AND m.status = 'published'
    AND m.content_license = 'CC-BY-SA-4.0'
    AND NOT m.ai_moderation_flagged
    AND NOT m.copyright_risk_flagged
    AND (
      m.license_accepted_at IS NOT NULL
      OR m.legacy_rights_reconfirmed_at IS NOT NULL
    );
  GET DIAGNOSTICS retained_count = ROW_COUNT;

  DELETE FROM public.mnemonics AS m
  WHERE m.author_id = p_user_id;
  GET DIAGNOSTICS removed_count = ROW_COUNT;

  -- These tables intentionally have no auth.users cascade in this project.
  -- Delete them explicitly, after detaching retained contributions and allowing
  -- the existing SET NULL / CASCADE foreign keys to preserve their intended behavior.
  DELETE FROM public.user_roles WHERE user_id = p_user_id;
  GET DIAGNOSTICS deleted_role_count = ROW_COUNT;

  DELETE FROM public.profiles WHERE id = p_user_id;
  GET DIAGNOSTICS deleted_profile_count = ROW_COUNT;

  INSERT INTO public.moderation_actions (
    action_type, reason, before_state, after_state
  )
  VALUES (
    'account_deletion_prepared',
    'Contributor identity and profile erased; only explicitly selected eligible published CC BY-SA contributions were retained without attribution.',
    jsonb_build_object(
      'retained_published_posts', retained_count,
      'removed_posts', removed_count,
      'redacted_reports', redacted_report_count,
      'legacy_rights_reconfirmed_count', legacy_confirmed_count,
      'deleted_role_rows', deleted_role_count,
      'deleted_profile_rows', deleted_profile_count
    ),
    jsonb_build_object(
      'author_identity_removed', true,
      'profile_removed', true,
      'public_attribution', 'Anonymous',
      'content_license', 'CC-BY-SA-4.0',
      'retention_policy', 'explicit_user_selection'
    )
  );

  RETURN jsonb_build_object(
    'retained_published_posts', retained_count,
    'removed_posts', removed_count,
    'redacted_reports', redacted_report_count,
    'deleted_profile_rows', deleted_profile_count,
    'legacy_unconfirmed_removed', greatest(0, legacy_unconfirmed_count - legacy_confirmed_count)
  );
END;
$function$
;
REVOKE ALL ON FUNCTION public.prepare_medhooks_account_deletion(uuid, uuid[], uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_medhooks_account_deletion(uuid, uuid[], uuid[]) TO service_role;
