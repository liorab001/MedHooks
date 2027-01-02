-- Moderator report disposition and its audit event are one atomic operation.
-- The existing AFTER UPDATE trigger queues the minimal notification and erases
-- reporter contact/free text in this same transaction.
CREATE OR REPLACE FUNCTION public.resolve_report_with_audit(
  p_report_id uuid,
  p_status text,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_report public.reports%rowtype;
  v_reason text := nullif(trim(p_reason), '');
BEGIN
  IF v_actor IS NULL OR NOT private.is_moderator() THEN
    RAISE EXCEPTION 'Moderator access is required.' USING errcode = '42501';
  END IF;

  IF p_status NOT IN ('dismissed', 'action_taken', 'duplicate') THEN
    RAISE EXCEPTION 'Unsupported report disposition.' USING errcode = '22023';
  END IF;

  IF v_reason IS NULL OR char_length(v_reason) < 8 OR char_length(v_reason) > 1000 THEN
    RAISE EXCEPTION 'Enter a resolution rationale between 8 and 1000 characters.' USING errcode = '22023';
  END IF;

  SELECT * INTO v_report
  FROM public.reports
  WHERE id = p_report_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Report not found or access denied.' USING errcode = 'P0002';
  END IF;

  IF v_report.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending reports can be resolved.' USING errcode = '22023';
  END IF;

  -- Both this audit and the following UPDATE are in one transaction. If the
  -- audit insert, status update, notification trigger or erasure trigger fails,
  -- PostgreSQL rolls back the entire operation.
  INSERT INTO public.moderation_actions (
    mnemonic_id, report_id, actor_id, action_type, reason,
    before_state, after_state
  ) VALUES (
    v_report.mnemonic_id, v_report.id, v_actor, 'report_' || p_status, v_reason,
    jsonb_build_object('status', v_report.status),
    jsonb_build_object('status', p_status)
  );

  UPDATE public.reports
  SET status = p_status::public.report_status,
      resolved_at = now()
  WHERE id = p_report_id;

  RETURN jsonb_build_object(
    'id', v_report.id,
    'status', p_status,
    'mnemonic_id', v_report.mnemonic_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_report_with_audit(uuid, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_report_with_audit(uuid, text, text)
  TO authenticated;
