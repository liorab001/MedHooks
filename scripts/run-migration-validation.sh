#!/usr/bin/env bash
# Synthetic-only disposable migration and PostgreSQL integration validation.
set -euo pipefail
export GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID:-local-migration-validation-placeholder}"
export GOOGLE_CLIENT_SECRET="${GOOGLE_CLIENT_SECRET:-local-migration-validation-placeholder}"

supabase start -x studio,edge-runtime,logflare,vector,imgproxy,mailpit
cleanup() { supabase stop --no-backup || true; }
trap cleanup EXIT

# A pre-existing published sample-data migration references this fixed author UUID.
# Stop immediately before that data migration, insert only its disposable local auth
# fixture (the normal auth trigger creates the profile), then replay every remaining
# checked-in migration. No production database or credentials are involved.
supabase db reset --local --version 20261231015232 --no-seed
STATUS_ENV="$(supabase status -o env)"
DB_URL="$(printf '%s\n' "$STATUS_ENV" | sed -n 's/^DB_URL="\?\([^"]*\)"\?$/\1/p' | head -n 1)"
if [[ -z "$DB_URL" ]]; then
  echo "Could not read disposable local database URL." >&2
  exit 1
fi

# This identity is created only inside the freshly reset local Supabase stack.
# The auth.users trigger creates its profiles/user_roles rows for legacy sample
# migrations that seed published anonymous sample mnemonics under this UUID.
psql "$DB_URL" -v ON_ERROR_STOP=1 <<'SQL'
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
SQL

# Resume and apply every remaining migration, including the new moderation migrations.
supabase migration up --local
psql "$DB_URL" -v ON_ERROR_STOP=1 -f scripts/privacy-postgres-integration.sql
