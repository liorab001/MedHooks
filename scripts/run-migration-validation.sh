#!/usr/bin/env bash
# Synthetic-only disposable migration and PostgreSQL integration validation.
set -euo pipefail
export GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID:-local-migration-validation-placeholder}"
export GOOGLE_CLIENT_SECRET="${GOOGLE_CLIENT_SECRET:-local-migration-validation-placeholder}"

# This timestamp sorts after the initial schema/policy migrations and immediately
# before the legacy demo seed that expects this fixed local author identity.
FIXTURE_MIGRATION="supabase/migrations/20261231091259_disposable_demo_author_fixture.sql"
if [[ -e "$FIXTURE_MIGRATION" ]]; then
  echo "Disposable demo author fixture path already exists; refusing to overwrite it." >&2
  exit 1
fi

cleanup() {
  rm -f "$FIXTURE_MIGRATION"
  supabase stop --no-backup || true
}
trap cleanup EXIT

cat > "$FIXTURE_MIGRATION" <<'SQL'
-- This migration exists only inside the isolated CI checkout.
-- The legacy sample seed uses a fixed author UUID; keep it valid locally.
INSERT INTO auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, is_super_admin
) VALUES (
  'ca133287-c011-4714-840f-955de130020e',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated',
  'medhooks-demo-bootstrap@invalid.example', '',
  now(), now(), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Local demo content owner"}'::jsonb,
  false
)
ON CONFLICT (id) DO NOTHING;

-- Explicit, idempotent rows make the fixture independent of Auth-trigger state.
INSERT INTO public.profiles (id, display_name)
VALUES (
  'ca133287-c011-4714-840f-955de130020e',
  'Local demo content owner'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_roles (user_id)
VALUES ('ca133287-c011-4714-840f-955de130020e')
ON CONFLICT (user_id) DO NOTHING;
SQL

supabase start -x studio,edge-runtime,logflare,vector,imgproxy,mailpit

# Replay every checked-in migration plus the temporary fixture in timestamp order.
supabase db reset --local --no-seed
STATUS_ENV="$(supabase status -o env)"
DB_URL="$(printf '%s\n' "$STATUS_ENV" | sed -n 's/^DB_URL="\?\([^"]*\)"\?$/\1/p' | head -n 1)"
if [[ -z "$DB_URL" ]]; then
  echo "Could not read disposable local database URL." >&2
  exit 1
fi

psql "$DB_URL" -v ON_ERROR_STOP=1 -f scripts/privacy-postgres-integration.sql

# Execute the actual HTTP handlers, authenticated Storage flow, and moderator action
# against this same disposable stack. The runner refuses all non-loopback backends.
bash scripts/run-moderation-handler-integration.sh
