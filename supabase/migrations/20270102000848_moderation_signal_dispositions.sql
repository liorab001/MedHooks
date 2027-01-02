-- Durable human review decisions for exact computed moderation signals.
-- This is a review-state record, not a visibility action or a moderation_actions event.
CREATE TABLE public.moderation_signal_dispositions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mnemonic_id uuid NOT NULL REFERENCES public.mnemonics(id) ON DELETE CASCADE,
  content_fingerprint text NOT NULL
    CHECK (content_fingerprint ~ '^sha256:[0-9a-f]{64}$'),
  engine_version text NOT NULL
    CHECK (char_length(btrim(engine_version)) BETWEEN 1 AND 128),
  module_id text NOT NULL
    CHECK (char_length(btrim(module_id)) BETWEEN 1 AND 96),
  policy_version text NOT NULL
    CHECK (char_length(btrim(policy_version)) BETWEEN 1 AND 128),
  signal_category text NOT NULL
    CHECK (char_length(btrim(signal_category)) BETWEEN 1 AND 128),
  disposition text NOT NULL
    CHECK (disposition IN ('confirmed_concern', 'false_positive', 'corrected', 'needs_follow_up')),
  reason text NOT NULL
    CHECK (char_length(btrim(reason)) BETWEEN 8 AND 1000),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT moderation_signal_dispositions_scope_key
    UNIQUE (mnemonic_id, content_fingerprint, engine_version, module_id, policy_version, signal_category)
);

CREATE INDEX moderation_signal_dispositions_post_updated_idx
  ON public.moderation_signal_dispositions (mnemonic_id, updated_at DESC);

ALTER TABLE public.moderation_signal_dispositions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.moderation_signal_dispositions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.moderation_signal_dispositions TO authenticated;

CREATE POLICY "Active moderators read computed signal dispositions"
  ON public.moderation_signal_dispositions
  FOR SELECT TO authenticated
  USING (private.is_moderator());

CREATE OR REPLACE FUNCTION public.record_moderation_signal_disposition(
  p_mnemonic_id uuid,
  p_content_fingerprint text,
  p_engine_version text,
  p_module_id text,
  p_policy_version text,
  p_signal_category text,
  p_disposition text,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_post public.mnemonics%rowtype;
  v_reason text := nullif(trim(p_reason), '');
  v_now timestamptz := clock_timestamp();
  v_result public.moderation_signal_dispositions%rowtype;
BEGIN
  IF v_actor IS NULL OR NOT private.is_moderator() THEN
    RAISE EXCEPTION 'Moderator access is required.' USING errcode = '42501';
  END IF;

  IF p_disposition IS NULL OR p_disposition NOT IN ('confirmed_concern', 'false_positive', 'corrected', 'needs_follow_up') THEN
    RAISE EXCEPTION 'Unsupported human signal disposition.' USING errcode = '22023';
  END IF;

  IF p_content_fingerprint IS NULL OR p_content_fingerprint !~ '^sha256:[0-9a-f]{64}$'
     OR p_engine_version IS NULL OR char_length(btrim(p_engine_version)) NOT BETWEEN 1 AND 128
     OR p_module_id IS NULL OR char_length(btrim(p_module_id)) NOT BETWEEN 1 AND 96
     OR p_policy_version IS NULL OR char_length(btrim(p_policy_version)) NOT BETWEEN 1 AND 128
     OR p_signal_category IS NULL OR char_length(btrim(p_signal_category)) NOT BETWEEN 1 AND 128 THEN
    RAISE EXCEPTION 'A complete screening fingerprint, engine version, module, policy version and signal category are required.'
      USING errcode = '22023';
  END IF;

  IF v_reason IS NULL OR char_length(v_reason) < 8 OR char_length(v_reason) > 1000 THEN
    RAISE EXCEPTION 'Enter a human review rationale between 8 and 1000 characters.' USING errcode = '22023';
  END IF;

  -- Lock and verify the live post snapshot. A stale browser cannot disposition
  -- a signal from content or a policy version that has since changed.
  SELECT * INTO v_post
  FROM public.mnemonics
  WHERE id = p_mnemonic_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Post not found or access denied.' USING errcode = 'P0002';
  END IF;

  IF v_post.ai_moderation_categories #>> '{policy_screening,content_fingerprint}' IS DISTINCT FROM p_content_fingerprint
     OR v_post.ai_moderation_categories #>> '{policy_screening,engine_version}' IS DISTINCT FROM p_engine_version THEN
    RAISE EXCEPTION 'Screening changed; refresh the moderator queue before recording a decision.' USING errcode = '40001';
  END IF;

  IF NOT (
    CASE
      WHEN jsonb_typeof(v_post.ai_moderation_categories #> '{policy_screening,signals}') = 'array' THEN
        EXISTS (
          SELECT 1
          FROM jsonb_array_elements(v_post.ai_moderation_categories #> '{policy_screening,signals}') AS signal_item(signal)
          WHERE signal_item.signal->>'module_id' = p_module_id
            AND signal_item.signal->>'policy_version' = p_policy_version
            AND signal_item.signal->>'category' = p_signal_category
        )
      ELSE false
    END
  ) THEN
    RAISE EXCEPTION 'The selected signal is no longer present in the current screening result.' USING errcode = '40001';
  END IF;

  INSERT INTO public.moderation_signal_dispositions (
    mnemonic_id, content_fingerprint, engine_version, module_id, policy_version,
    signal_category, disposition, reason, actor_id, created_at, updated_at
  ) VALUES (
    p_mnemonic_id, p_content_fingerprint, p_engine_version, p_module_id, p_policy_version,
    p_signal_category, p_disposition, v_reason, v_actor, v_now, v_now
  )
  ON CONFLICT ON CONSTRAINT moderation_signal_dispositions_scope_key
  DO UPDATE SET
    disposition = EXCLUDED.disposition,
    reason = EXCLUDED.reason,
    actor_id = EXCLUDED.actor_id,
    updated_at = EXCLUDED.updated_at
  RETURNING * INTO v_result;

  RETURN jsonb_build_object(
    'id', v_result.id,
    'mnemonic_id', v_result.mnemonic_id,
    'content_fingerprint', v_result.content_fingerprint,
    'engine_version', v_result.engine_version,
    'module_id', v_result.module_id,
    'policy_version', v_result.policy_version,
    'signal_category', v_result.signal_category,
    'disposition', v_result.disposition,
    'reason', v_result.reason,
    'actor_id', v_result.actor_id,
    'created_at', v_result.created_at,
    'updated_at', v_result.updated_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_moderation_signal_disposition(uuid, text, text, text, text, text, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_moderation_signal_disposition(uuid, text, text, text, text, text, text, text)
  TO authenticated;
