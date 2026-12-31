-- Erase reporter contact and account linkage as soon as a moderator resolves a report.
-- The recipient address is copied to the private transactional outbox first.
ALTER TABLE public.reports
  ALTER COLUMN reporter_name DROP NOT NULL,
  ALTER COLUMN reporter_email DROP NOT NULL;

ALTER TABLE public.moderation_notification_outbox
  ALTER COLUMN recipient_email DROP NOT NULL;

CREATE OR REPLACE FUNCTION private.enqueue_report_resolution_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  event_timestamp text;
  recipient text;
BEGIN
  IF OLD.status IS NOT DISTINCT FROM NEW.status
     OR NEW.status::text NOT IN ('dismissed', 'action_taken', 'duplicate') THEN
    RETURN NEW;
  END IF;

  recipient := lower(btrim(coalesce(NEW.reporter_email, '')));
  IF char_length(recipient) >= 3 THEN
    event_timestamp := to_char(
      coalesce(NEW.resolved_at, now()) AT TIME ZONE 'UTC',
      'YYYYMMDD"T"HH24MISSMS"Z"'
    );

    INSERT INTO public.moderation_notification_outbox (
      event_key, event_type, recipient_email, report_id, mnemonic_id, payload
    )
    VALUES (
      'report-resolution/' || NEW.id::text || '/' || NEW.status::text || '/' || event_timestamp,
      'report_resolution',
      recipient,
      NEW.id,
      NEW.mnemonic_id,
      jsonb_build_object(
        'status', NEW.status::text,
        'post_reference', NEW.post_reference,
        'reason_code', NEW.reason_code
      )
    )
    ON CONFLICT (event_key) DO NOTHING;
  END IF;

  -- Contact details and free text are no longer needed once the case is closed.
  UPDATE public.reports
  SET reporter_name = NULL,
      reporter_email = NULL,
      reporter_user_id = NULL,
      explanation = 'Reporter contact details and explanation erased after report resolution.'
  WHERE id = NEW.id;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.enqueue_report_resolution_notification()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.cleanup_medhooks_retention()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.report_rate_limits
  WHERE created_at < now() - interval '24 hours';

  -- A delivery that has not succeeded within seven days loses its recipient.
  UPDATE public.moderation_notification_outbox
  SET recipient_email = NULL,
      status = CASE WHEN status IN ('pending', 'processing') THEN 'failed' ELSE status END,
      locked_until = NULL,
      last_error_code = CASE
        WHEN status IN ('pending', 'processing') THEN 'recipient_retention_expired'
        ELSE coalesce(last_error_code, 'recipient_retention_expired')
      END
  WHERE recipient_email IS NOT NULL
    AND created_at < now() - interval '7 days';

  -- Safety cap for abandoned reports that never reach a moderator.
  UPDATE public.reports
  SET reporter_name = NULL,
      reporter_email = NULL,
      reporter_user_id = NULL,
      explanation = 'Reporter contact details and explanation erased after 12-month unresolved-report retention period.'
  WHERE status = 'pending'
    AND created_at < now() - interval '12 months'
    AND (reporter_name IS NOT NULL OR reporter_email IS NOT NULL OR reporter_user_id IS NOT NULL);

  DELETE FROM public.reports
  WHERE status <> 'pending'
    AND created_at < now() - interval '24 months';

  DELETE FROM public.moderation_actions
  WHERE created_at < now() - interval '24 months';

  DELETE FROM public.moderation_notification_outbox
  WHERE status IN ('sent', 'failed')
    AND created_at < now() - interval '90 days';

  DELETE FROM cron.job_run_details
  WHERE end_time < now() - interval '14 days';
END;
$$;

REVOKE ALL ON FUNCTION private.cleanup_medhooks_retention()
  FROM PUBLIC, anon, authenticated, service_role;

-- Current production reports are pending; no previously resolved contact data
-- exists to migrate. Keep this defensive for any legacy rows.
UPDATE public.reports
SET reporter_name = NULL,
    reporter_email = NULL,
    reporter_user_id = NULL,
    explanation = 'Reporter contact details and explanation erased after report resolution.'
WHERE status <> 'pending';
