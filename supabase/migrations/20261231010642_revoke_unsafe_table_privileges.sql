
-- RLS does not protect against TRUNCATE. Keep API roles on the minimum
-- table privileges required by MedHooks' explicit grants and RLS policies.
REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN
  ON ALL TABLES IN SCHEMA public
  FROM anon, authenticated, service_role, PUBLIC;
