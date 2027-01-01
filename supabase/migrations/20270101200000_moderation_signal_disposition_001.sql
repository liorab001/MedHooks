-- Reasoned human dispositions for the current computed moderation signals.
-- Dispositions are audit events, not screening output or post-state actions.
-- The exact content + engine + module policy version tuple makes stale decisions
-- stop matching automatically when content or policy versions materially change.

CREATE OR REPLACE FUNCTION public.record_moderation_signal_disposition(
  p_mnemonic_id uuid,
  p_content_fingerprint text,
  p_engine_version text,
  p_module_id text,
  p_module_version text,
  p_signal_category text,
  p_outcome text,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_policy jsonb;
  v_reason text := nullif(pg_catalog.btrim(p_reason), '');
  v_engine_version text := nullif(pg_catalog.btrim(p_engine_version), '');
  v_module_id text := nullif(pg_catalog.btrim(p_module_id), '');
  v_module_version text := nullif(pg_catalog.btrim(p_module_version), '');
  v_signal_category text := nullif(pg_catalog.btrim(p_signal_category), '');
  v_previous_outcome text;
  v_action_id uuid;
  v_created_at timestamptz;
BEGIN
  IF v_actor IS NULL OR NOT private.is_moderator() THEN
    RAISE EXCEPTION 'Active moderator access is required.'
      USING errcode = '42501';
  END IF;

  IF p_mnemonic_id IS NULL THEN
    RAISE EXCEPTION 'A mnemonic ID is required.' USING errcode = '22023';
  END IF;
  IF p_content_fingerprint IS NULL THEN
    RAISE EXCEPTION 'A content fingerprint is required.' USING errcode = '22023';
  END IF;
  IF pg_catalog.char_length(p_content_fingerprint) <> 71 THEN
    RAISE EXCEPTION 'The content fingerprint must use the canonical SHA-256 format.' USING errcode = '22023';
  END IF;
  IF pg_catalog.left(p_content_fingerprint, 7) <> 'sha256:' THEN
    RAISE EXCEPTION 'The content fingerprint must use the canonical SHA-256 prefix.' USING errcode = '22023';
  END IF;
  IF pg_catalog.translate(pg_catalog.substr(p_content_fingerprint, 8), '0123456789abcdef', '') <> '' THEN
    RAISE EXCEPTION 'The content fingerprint must contain lowercase hexadecimal characters.' USING errcode = '22023';
  END IF;
  IF v_engine_version IS NULL THEN
    RAISE EXCEPTION 'The moderation engine version is required.' USING errcode = '22023';
  END IF;
  IF pg_catalog.char_length(v_engine_version) > 120 THEN
    RAISE EXCEPTION 'The moderation engine version is too long.' USING errcode = '22023';
  END IF;
  IF v_module_id IS NULL THEN
    RAISE EXCEPTION 'The signal module ID is required.' USING errcode = '22023';
  END IF;
  IF pg_catalog.char_length(v_module_id) > 80 THEN
    RAISE EXCEPTION 'The signal module ID is too long.' USING errcode = '22023';
  END IF;
  IF v_module_version IS NULL THEN
    RAISE EXCEPTION 'The module policy version is required.' USING errcode = '22023';
  END IF;
  IF pg_catalog.char_length(v_module_version) > 120 THEN
    RAISE EXCEPTION 'The module policy version is too long.' USING errcode = '22023';
  END IF;
  IF v_signal_category IS NULL THEN
    RAISE EXCEPTION 'The signal category is required.' USING errcode = '22023';
  END IF;
  IF pg_catalog.char_length(v_signal_category) > 160 THEN
    RAISE EXCEPTION 'The signal category is too long.' USING errcode = '22023';
  END IF;

  IF p_outcome IS NULL OR p_outcome NOT IN ('confirmed_concern', 'false_positive', 'corrected', 'needs_follow_up') THEN
    RAISE EXCEPTION 'Unsupported signal disposition outcome.'
      USING errcode = '22023';
  END IF;

  IF v_reason IS NULL OR pg_catalog.char_length(v_reason) < 8
     OR pg_catalog.char_length(v_reason) > 1000 THEN
    RAISE EXCEPTION 'Enter a signal-disposition rationale between 8 and 1000 characters.'
      USING errcode = '22023';
  END IF;

  -- Lock the post while validating and writing so a concurrent screening refresh
  -- cannot make a stale moderator decision appear current.
  SELECT m.ai_moderation_categories->'policy_screening'
    INTO v_policy
  FROM public.mnemonics AS m
  WHERE m.id = p_mnemonic_id
  FOR UPDATE;

  IF NOT FOUND OR pg_catalog.jsonb_typeof(v_policy) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'The current screening record was not found; refresh the moderator queue.'
      USING errcode = 'P0002';
  END IF;

  IF v_policy->>'content_fingerprint' IS DISTINCT FROM p_content_fingerprint
     OR v_policy->>'engine_version' IS DISTINCT FROM v_engine_version
     OR v_policy->'modules'->v_module_id->>'policy_version' IS DISTINCT FROM v_module_version THEN
    RAISE EXCEPTION 'This signal changed after it was loaded. Refresh the moderator queue before recording a disposition.'
      USING errcode = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.jsonb_array_elements(
      CASE
        WHEN pg_catalog.jsonb_typeof(v_policy->'signals') = 'array' THEN v_policy->'signals'
        ELSE '[]'::jsonb
      END
    ) AS current_signal(signal)
    WHERE current_signal.signal->>'module_id' = v_module_id
      AND current_signal.signal->>'policy_version' = v_module_version
      AND current_signal.signal->>'category' = v_signal_category
  ) THEN
    RAISE EXCEPTION 'This computed signal is no longer present in the current screening result.'
      USING errcode = '22023';
  END IF;

  SELECT a.after_state->>'outcome'
    INTO v_previous_outcome
  FROM public.moderation_actions AS a
  WHERE a.mnemonic_id = p_mnemonic_id
    AND a.action_type = 'signal_disposition'
    AND a.after_state->>'content_fingerprint' = p_content_fingerprint
    AND a.after_state->>'engine_version' = v_engine_version
    AND a.after_state->>'module_id' = v_module_id
    AND a.after_state->>'module_version' = v_module_version
    AND a.after_state->>'signal_category' = v_signal_category
  ORDER BY a.created_at DESC, a.id DESC
  LIMIT 1;

  INSERT INTO public.moderation_actions (
    mnemonic_id, report_id, actor_id, action_type, reason, before_state, after_state
  ) VALUES (
    p_mnemonic_id,
    NULL,
    v_actor,
    'signal_disposition',
    v_reason,
    pg_catalog.jsonb_build_object(
      'outcome', coalesce(v_previous_outcome, 'unreviewed')
    ),
    pg_catalog.jsonb_build_object(
      'outcome', p_outcome,
      'content_fingerprint', p_content_fingerprint,
      'engine_version', v_engine_version,
      'module_id', v_module_id,
      'module_version', v_module_version,
      'signal_category', v_signal_category
    )
  )
  RETURNING id, created_at INTO v_action_id, v_created_at;

  RETURN pg_catalog.jsonb_build_object(
    'id', v_action_id,
    'outcome', p_outcome,
    'created_at', v_created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_moderation_signal_disposition(
  uuid, text, text, text, text, text, text, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_moderation_signal_disposition(
  uuid, text, text, text, text, text, text, text
) TO authenticated;


CREATE OR REPLACE FUNCTION public.get_moderation_signal_dispositions(
  p_mnemonic_ids uuid[]
)
RETURNS TABLE (
  id uuid,
  mnemonic_id uuid,
  content_fingerprint text,
  engine_version text,
  module_id text,
  module_version text,
  signal_category text,
  outcome text,
  reason text,
  actor_id uuid,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_moderator() THEN
    RAISE EXCEPTION 'Active moderator access is required.'
      USING errcode = '42501';
  END IF;

  IF p_mnemonic_ids IS NULL OR pg_catalog.cardinality(p_mnemonic_ids) = 0 THEN
    RETURN;
  END IF;

  IF pg_catalog.cardinality(p_mnemonic_ids) > 250 THEN
    RAISE EXCEPTION 'A maximum of 250 posts may be queried at once.'
      USING errcode = '22023';
  END IF;

  -- Return only decisions matching a signal in the post's current envelope.
  -- A changed content fingerprint, engine version, module version or category
  -- therefore has no matching disposition and returns to the review queue.
  RETURN QUERY
  WITH current_signals AS (
    SELECT
      m.id AS current_mnemonic_id,
      policy->>'content_fingerprint' AS current_content_fingerprint,
      policy->>'engine_version' AS current_engine_version,
      signal->>'module_id' AS current_module_id,
      signal->>'policy_version' AS current_module_version,
      signal->>'category' AS current_signal_category
    FROM public.mnemonics AS m
    CROSS JOIN LATERAL (
      SELECT m.ai_moderation_categories->'policy_screening' AS policy
    ) AS current_policy
    CROSS JOIN LATERAL pg_catalog.jsonb_array_elements(
      CASE
        WHEN pg_catalog.jsonb_typeof(current_policy.policy->'signals') = 'array'
          THEN current_policy.policy->'signals'
        ELSE '[]'::jsonb
      END
    ) AS current_signals_json(signal)
    WHERE m.id = ANY(p_mnemonic_ids)
      AND policy->>'content_fingerprint' IS NOT NULL
      AND policy->>'engine_version' IS NOT NULL
      AND signal->>'module_id' IS NOT NULL
      AND signal->>'policy_version' IS NOT NULL
      AND signal->>'category' IS NOT NULL
      AND policy->'modules'->(signal->>'module_id')->>'policy_version'
          = signal->>'policy_version'
  )
  SELECT DISTINCT ON (
    current_signals.current_mnemonic_id,
    current_signals.current_content_fingerprint,
    current_signals.current_engine_version,
    current_signals.current_module_id,
    current_signals.current_module_version,
    current_signals.current_signal_category
  )
    a.id,
    current_signals.current_mnemonic_id,
    current_signals.current_content_fingerprint,
    current_signals.current_engine_version,
    current_signals.current_module_id,
    current_signals.current_module_version,
    current_signals.current_signal_category,
    a.after_state->>'outcome',
    a.reason,
    a.actor_id,
    a.created_at
  FROM current_signals
  JOIN public.moderation_actions AS a
    ON a.mnemonic_id = current_signals.current_mnemonic_id
   AND a.action_type = 'signal_disposition'
   AND a.after_state->>'content_fingerprint' = current_signals.current_content_fingerprint
   AND a.after_state->>'engine_version' = current_signals.current_engine_version
   AND a.after_state->>'module_id' = current_signals.current_module_id
   AND a.after_state->>'module_version' = current_signals.current_module_version
   AND a.after_state->>'signal_category' = current_signals.current_signal_category
  ORDER BY
    current_signals.current_mnemonic_id,
    current_signals.current_content_fingerprint,
    current_signals.current_engine_version,
    current_signals.current_module_id,
    current_signals.current_module_version,
    current_signals.current_signal_category,
    a.created_at DESC,
    a.id DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_moderation_signal_dispositions(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_moderation_signal_dispositions(uuid[]) TO authenticated;

     OR v_engine_version IS NULL OR pg_catalog.char_length(v_engine_version) > 120
     OR v_module_id IS NULL OR pg_catalog.char_length(v_module_id) > 80
     OR v_module_version IS NULL OR pg_catalog.char_length(v_module_version) > 120
     OR v_signal_category IS NULL OR pg_catalog.char_length(v_signal_category) > 160 THEN
    RAISE EXCEPTION 'A complete current signal identity is required.'
      USING errcode = '22023';
  END IF;

  IF p_outcome IS NULL OR p_outcome NOT IN ('confirmed_concern', 'false_positive', 'corrected', 'needs_follow_up') THEN
    RAISE EXCEPTION 'Unsupported signal disposition outcome.'
      USING errcode = '22023';
  END IF;

  IF v_reason IS NULL OR pg_catalog.char_length(v_reason) < 8
     OR pg_catalog.char_length(v_reason) > 1000 THEN
    RAISE EXCEPTION 'Enter a signal-disposition rationale between 8 and 1000 characters.'
      USING errcode = '22023';
  END IF;

  -- Lock the post while validating and writing so a concurrent screening refresh
  -- cannot make a stale moderator decision appear current.
  SELECT m.ai_moderation_categories->'policy_screening'
    INTO v_policy
  FROM public.mnemonics AS m
  WHERE m.id = p_mnemonic_id
  FOR UPDATE;

  IF NOT FOUND OR pg_catalog.jsonb_typeof(v_policy) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'The current screening record was not found; refresh the moderator queue.'
      USING errcode = 'P0002';
  END IF;

  IF v_policy->>'content_fingerprint' IS DISTINCT FROM p_content_fingerprint
     OR v_policy->>'engine_version' IS DISTINCT FROM v_engine_version
     OR v_policy->'modules'->v_module_id->>'policy_version' IS DISTINCT FROM v_module_version THEN
    RAISE EXCEPTION 'This signal changed after it was loaded. Refresh the moderator queue before recording a disposition.'
      USING errcode = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.jsonb_array_elements(
      CASE
        WHEN pg_catalog.jsonb_typeof(v_policy->'signals') = 'array' THEN v_policy->'signals'
        ELSE '[]'::jsonb
      END
    ) AS current_signal(signal)
    WHERE current_signal.signal->>'module_id' = v_module_id
      AND current_signal.signal->>'policy_version' = v_module_version
      AND current_signal.signal->>'category' = v_signal_category
  ) THEN
    RAISE EXCEPTION 'This computed signal is no longer present in the current screening result.'
      USING errcode = '22023';
  END IF;

  SELECT a.after_state->>'outcome'
    INTO v_previous_outcome
  FROM public.moderation_actions AS a
  WHERE a.mnemonic_id = p_mnemonic_id
    AND a.action_type = 'signal_disposition'
    AND a.after_state->>'content_fingerprint' = p_content_fingerprint
    AND a.after_state->>'engine_version' = v_engine_version
    AND a.after_state->>'module_id' = v_module_id
    AND a.after_state->>'module_version' = v_module_version
    AND a.after_state->>'signal_category' = v_signal_category
  ORDER BY a.created_at DESC, a.id DESC
  LIMIT 1;

  INSERT INTO public.moderation_actions (
    mnemonic_id, report_id, actor_id, action_type, reason, before_state, after_state
  ) VALUES (
    p_mnemonic_id,
    NULL,
    v_actor,
    'signal_disposition',
    v_reason,
    pg_catalog.jsonb_build_object(
      'outcome', coalesce(v_previous_outcome, 'unreviewed')
    ),
    pg_catalog.jsonb_build_object(
      'outcome', p_outcome,
      'content_fingerprint', p_content_fingerprint,
      'engine_version', v_engine_version,
      'module_id', v_module_id,
      'module_version', v_module_version,
      'signal_category', v_signal_category
    )
  )
  RETURNING id, created_at INTO v_action_id, v_created_at;

  RETURN pg_catalog.jsonb_build_object(
    'id', v_action_id,
    'outcome', p_outcome,
    'created_at', v_created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_moderation_signal_disposition(
  uuid, text, text, text, text, text, text, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_moderation_signal_disposition(
  uuid, text, text, text, text, text, text, text
) TO authenticated;


CREATE OR REPLACE FUNCTION public.get_moderation_signal_dispositions(
  p_mnemonic_ids uuid[]
)
RETURNS TABLE (
  id uuid,
  mnemonic_id uuid,
  content_fingerprint text,
  engine_version text,
  module_id text,
  module_version text,
  signal_category text,
  outcome text,
  reason text,
  actor_id uuid,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_moderator() THEN
    RAISE EXCEPTION 'Active moderator access is required.'
      USING errcode = '42501';
  END IF;

  IF p_mnemonic_ids IS NULL OR pg_catalog.cardinality(p_mnemonic_ids) = 0 THEN
    RETURN;
  END IF;

  IF pg_catalog.cardinality(p_mnemonic_ids) > 250 THEN
    RAISE EXCEPTION 'A maximum of 250 posts may be queried at once.'
      USING errcode = '22023';
  END IF;

  -- Return only decisions matching a signal in the post's current envelope.
  -- A changed content fingerprint, engine version, module version or category
  -- therefore has no matching disposition and returns to the review queue.
  RETURN QUERY
  WITH current_signals AS (
    SELECT
      m.id AS current_mnemonic_id,
      policy->>'content_fingerprint' AS current_content_fingerprint,
      policy->>'engine_version' AS current_engine_version,
      signal->>'module_id' AS current_module_id,
      signal->>'policy_version' AS current_module_version,
      signal->>'category' AS current_signal_category
    FROM public.mnemonics AS m
    CROSS JOIN LATERAL (
      SELECT m.ai_moderation_categories->'policy_screening' AS policy
    ) AS current_policy
    CROSS JOIN LATERAL pg_catalog.jsonb_array_elements(
      CASE
        WHEN pg_catalog.jsonb_typeof(current_policy.policy->'signals') = 'array'
          THEN current_policy.policy->'signals'
        ELSE '[]'::jsonb
      END
    ) AS current_signals_json(signal)
    WHERE m.id = ANY(p_mnemonic_ids)
      AND policy->>'content_fingerprint' IS NOT NULL
      AND policy->>'engine_version' IS NOT NULL
      AND signal->>'module_id' IS NOT NULL
      AND signal->>'policy_version' IS NOT NULL
      AND signal->>'category' IS NOT NULL
      AND policy->'modules'->(signal->>'module_id')->>'policy_version'
          = signal->>'policy_version'
  )
  SELECT DISTINCT ON (
    current_signals.current_mnemonic_id,
    current_signals.current_content_fingerprint,
    current_signals.current_engine_version,
    current_signals.current_module_id,
    current_signals.current_module_version,
    current_signals.current_signal_category
  )
    a.id,
    current_signals.current_mnemonic_id,
    current_signals.current_content_fingerprint,
    current_signals.current_engine_version,
    current_signals.current_module_id,
    current_signals.current_module_version,
    current_signals.current_signal_category,
    a.after_state->>'outcome',
    a.reason,
    a.actor_id,
    a.created_at
  FROM current_signals
  JOIN public.moderation_actions AS a
    ON a.mnemonic_id = current_signals.current_mnemonic_id
   AND a.action_type = 'signal_disposition'
   AND a.after_state->>'content_fingerprint' = current_signals.current_content_fingerprint
   AND a.after_state->>'engine_version' = current_signals.current_engine_version
   AND a.after_state->>'module_id' = current_signals.current_module_id
   AND a.after_state->>'module_version' = current_signals.current_module_version
   AND a.after_state->>'signal_category' = current_signals.current_signal_category
  ORDER BY
    current_signals.current_mnemonic_id,
    current_signals.current_content_fingerprint,
    current_signals.current_engine_version,
    current_signals.current_module_id,
    current_signals.current_module_version,
    current_signals.current_signal_category,
    a.created_at DESC,
    a.id DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_moderation_signal_dispositions(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_moderation_signal_dispositions(uuid[]) TO authenticated;
