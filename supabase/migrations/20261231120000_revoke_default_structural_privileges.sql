-- Restrict structural privileges on tables created in the public schema in future migrations.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLES
  FROM anon, authenticated, service_role, PUBLIC;
