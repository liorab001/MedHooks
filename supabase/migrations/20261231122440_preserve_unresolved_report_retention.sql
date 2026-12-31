-- Keep unresolved reports available for moderator triage.
-- Only resolved reports and moderation audit rows expire after 24 months.
CREATE OR REPLACE FUNCTION private.cleanup_medhooks_retention()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.report_rate_limits
  WHERE created_at < now() - interval '24 hours';

  -- Retain unresolved reports until moderators resolve them. Resolved reports
  -- and moderation audit records have a 24-month retention period.
  DELETE FROM public.reports
  WHERE status <> 'pending'
    AND created_at < now() - interval '24 months';

  DELETE FROM public.moderation_actions
  WHERE created_at < now() - interval '24 months';

  DELETE FROM cron.job_run_details
  WHERE end_time < now() - interval '14 days';
END;
$$;
