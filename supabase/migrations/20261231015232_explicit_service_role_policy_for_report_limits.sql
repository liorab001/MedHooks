
DROP POLICY IF EXISTS "Server role manages report rate limits" ON public.report_rate_limits;
CREATE POLICY "Server role manages report rate limits" ON public.report_rate_limits
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);
