-- Durable moderation decision email queue. This migration is prepared but should only
-- be applied after the Resend sender domain and server-side credentials are ready.
CREATE TABLE public.moderation_notification_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key text NOT NULL UNIQUE CHECK (char_length(event_key) BETWEEN 1 AND 256),
  event_type text NOT NULL CHECK (event_type IN ('report_resolution', 'contributor_post_review')),
  recipient_email text NOT NULL CHECK (char_length(btrim(recipient_email)) BETWEEN 3 AND 254),
  report_id uuid REFERENCES public.reports(id) ON DELETE SET NULL,
  mnemonic_id uuid REFERENCES public.mnemonics(id) ON DELETE SET NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'sent', 'failed')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0 AND attempts <= 20),
  first_attempt_at timestamptz,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz,
  provider_message_id text,
  last_error_code text CHECK (last_error_code IS NULL OR char_length(last_error_code) <= 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);

CREATE INDEX moderation_notification_outbox_due_idx
  ON public.moderation_notification_outbox (next_attempt_at, created_at)
  WHERE status IN ('pending', 'processing');

ALTER TABLE public.moderation_notification_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.moderation_notification_outbox FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON public.moderation_notification_outbox TO service_role;

-- Claims a small batch atomically. SKIP LOCKED prevents concurrent workers from
-- sending the same queue row. Expired processing locks are reclaimable.
CREATE OR REPLACE FUNCTION public.claim_moderation_notification_batch(p_limit integer DEFAULT 10)
RETURNS SETOF public.moderation_notification_outbox
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  daily_sent_count integer;
  safe_batch_limit integer;
BEGIN
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 50 THEN
    RAISE EXCEPTION 'Invalid moderation notification batch size';
  END IF;

  -- Serialize all claims so two workers cannot reserve overlapping capacity.
  PERFORM pg_catalog.pg_advisory_xact_lock(20261231, 18000);

  -- A claimed/ambiguous send reserves quota before the network call. Keep the
  -- reservation for 24 hours; only explicit provider quota rejections are free.
  SELECT count(*)::integer
  INTO daily_sent_count
  FROM public.moderation_notification_outbox
  WHERE first_attempt_at >= now() - interval '24 hours'
    AND coalesce(last_error_code, '') NOT IN ('daily_quota_exceeded', 'monthly_quota_exceeded');

  -- Resend Free allows 100/day and 3,000/month. Cap this project at 80 sends
  -- per rolling 24 hours, leaving headroom for any account-level non-project use.
  safe_batch_limit := least(p_limit, greatest(0, 80 - daily_sent_count));
  IF safe_batch_limit = 0 THEN
    RETURN;
  END IF;

  UPDATE public.moderation_notification_outbox AS outbox
  SET status = 'failed', locked_until = NULL,
      last_error_code = coalesce(outbox.last_error_code, 'retry_attempt_limit')
  WHERE outbox.attempts >= 20
    AND ((outbox.status = 'pending' AND outbox.next_attempt_at <= now())
      OR (outbox.status = 'processing' AND outbox.locked_until < now()));

  RETURN QUERY
  WITH candidate_ids AS (
    SELECT outbox.id
    FROM public.moderation_notification_outbox AS outbox
    WHERE outbox.attempts < 20
      AND (
        (outbox.status = 'pending' AND outbox.next_attempt_at <= now())
        OR (outbox.status = 'processing' AND outbox.locked_until < now())
      )
    ORDER BY outbox.next_attempt_at ASC, outbox.created_at ASC
    FOR UPDATE SKIP LOCKED
    LIMIT safe_batch_limit
  )
  UPDATE public.moderation_notification_outbox AS outbox
  SET
    status = 'processing',
    attempts = outbox.attempts + 1,
    first_attempt_at = CASE
      WHEN outbox.last_error_code IN ('daily_quota_exceeded', 'monthly_quota_exceeded') THEN now()
      ELSE coalesce(outbox.first_attempt_at, now())
    END,
    last_error_code = CASE
      WHEN outbox.last_error_code IN ('daily_quota_exceeded', 'monthly_quota_exceeded') THEN NULL
      ELSE outbox.last_error_code
    END,
    locked_until = now() + interval '5 minutes'
  FROM candidate_ids
  WHERE outbox.id = candidate_ids.id
  RETURNING outbox.*;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_moderation_notification_batch(integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_moderation_notification_batch(integer)
  TO service_role;

-- The report submitter is notified only when a moderator transitions a report
-- out of pending. The report's free-text explanation is deliberately excluded.
CREATE OR REPLACE FUNCTION private.enqueue_report_resolution_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  event_timestamp text;
BEGIN
  IF OLD.status IS NOT DISTINCT FROM NEW.status
     OR NEW.status::text NOT IN ('dismissed', 'action_taken', 'duplicate')
     OR NEW.reporter_email IS NULL
     OR char_length(btrim(NEW.reporter_email)) < 3 THEN
    RETURN NEW;
  END IF;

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
    lower(btrim(NEW.reporter_email)),
    NEW.id,
    NEW.mnemonic_id,
    jsonb_build_object(
      'status', NEW.status::text,
      'post_reference', NEW.post_reference,
      'reason_code', NEW.reason_code
    )
  )
  ON CONFLICT (event_key) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.enqueue_report_resolution_notification()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS enqueue_report_resolution_notification ON public.reports;
CREATE TRIGGER enqueue_report_resolution_notification
AFTER UPDATE OF status ON public.reports
FOR EACH ROW
EXECUTE FUNCTION private.enqueue_report_resolution_notification();

-- Notify the contributor only for an explicitly reviewed moderation status
-- change. Author-initiated deletion and automatic submission publication do
-- not set moderation_reviewed_by and therefore do not enqueue a notice.
CREATE OR REPLACE FUNCTION private.enqueue_contributor_post_review_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  recipient text;
  event_timestamp text;
BEGIN
  IF OLD.status IS NOT DISTINCT FROM NEW.status
     OR NEW.status::text NOT IN ('published', 'hidden', 'removed')
     OR NEW.moderation_reviewed_by IS NULL
     OR NEW.moderation_reviewed_at IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT users.email
  INTO recipient
  FROM auth.users AS users
  WHERE users.id = NEW.author_id;

  IF recipient IS NULL OR char_length(btrim(recipient)) < 3 THEN
    RETURN NEW;
  END IF;

  event_timestamp := to_char(
    NEW.moderation_reviewed_at AT TIME ZONE 'UTC',
    'YYYYMMDD"T"HH24MISSMS"Z"'
  );

  INSERT INTO public.moderation_notification_outbox (
    event_key, event_type, recipient_email, mnemonic_id, payload
  )
  VALUES (
    'contributor-post-review/' || NEW.id::text || '/' || NEW.status::text || '/' || event_timestamp,
    'contributor_post_review',
    lower(btrim(recipient)),
    NEW.id,
    jsonb_build_object(
      'status', NEW.status::text,
      'title', NEW.title,
      'mnemonic_id', NEW.id::text
    )
  )
  ON CONFLICT (event_key) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.enqueue_contributor_post_review_notification()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS enqueue_contributor_post_review_notification ON public.mnemonics;
CREATE TRIGGER enqueue_contributor_post_review_notification
AFTER UPDATE OF status ON public.mnemonics
FOR EACH ROW
EXECUTE FUNCTION private.enqueue_contributor_post_review_notification();

-- Extend the existing daily retention job: retain sent/failed queue metadata for
-- 90 days, but never silently purge pending or processing notifications.
CREATE OR REPLACE FUNCTION private.cleanup_medhooks_retention()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.report_rate_limits
  WHERE created_at < now() - interval '24 hours';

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
