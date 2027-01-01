#!/usr/bin/env bash
# Synthetic-only disposable migration and PostgreSQL integration validation.
set -euo pipefail
export GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID:-local-migration-validation-placeholder}"
export GOOGLE_CLIENT_SECRET="${GOOGLE_CLIENT_SECRET:-local-migration-validation-placeholder}"

supabase start -x studio,edge-runtime,logflare,vector,imgproxy,mailpit
DEFERRED_MIGRATIONS="$(mktemp -d)"
restore_deferred_migrations() {
  shopt -s nullglob
  local migration
  for migration in "$DEFERRED_MIGRATIONS"/*.sql; do
    mv "$migration" supabase/migrations/
  done
  rmdir "$DEFERRED_MIGRATIONS" 2>/dev/null || true
  DEFERRED_MIGRATIONS=""
}
cleanup() {
  if [[ -n "${DEFERRED_MIGRATIONS:-}" && -d "$DEFERRED_MIGRATIONS" ]]; then
    restore_deferred_migrations || true
  fi
  supabase stop --no-backup || true
}
trap cleanup EXIT

# One legacy sample-data migration assumes a fixed author already exists in Auth.
# Temporarily defer migrations after the last schema-only migration preceding it;
# this affects only the disposable checkout used by this runner. The files are
# restored before pending migrations are applied and are never edited.
BOOTSTRAP_CUTOFF="20261231015232"
while IFS= read -r migration; do
  filename="$(basename "$migration")"
  version="${filename%%_*}"
  if [[ "$version" -gt "$BOOTSTRAP_CUTOFF" ]]; then
    mv "$migration" "$DEFERRED_MIGRATIONS/$filename"
  fi
done < <(find supabase/migrations -maxdepth 1 -type f -name '*.sql' | sort)

supabase db reset --local --no-seed
restore_deferred_migrations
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

# Apply every deferred checked-in migration after the disposable Auth fixture exists.
supabase migration up --local --include-all
psql "$DB_URL" -v ON_ERROR_STOP=1 -f scripts/privacy-postgres-integration.sql
