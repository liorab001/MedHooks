#!/usr/bin/env bash
# Synthetic-only disposable migration and PostgreSQL integration validation.
set -euo pipefail
export GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID:-local-migration-validation-placeholder}"
export GOOGLE_CLIENT_SECRET="${GOOGLE_CLIENT_SECRET:-local-migration-validation-placeholder}"

FIXTURE_MIGRATION="supabase/migrations/20261231091310_add_demo_flag_and_expand_sample_library.sql"
MIGRATION_BACKUP="$(mktemp)"
cp "$FIXTURE_MIGRATION" "$MIGRATION_BACKUP"

restore_fixture_migration() {
  if [[ -f "$MIGRATION_BACKUP" ]]; then
    cp "$MIGRATION_BACKUP" "$FIXTURE_MIGRATION"
    rm -f "$MIGRATION_BACKUP"
  fi
}
cleanup() {
  restore_fixture_migration
  supabase stop --no-backup || true
}
trap cleanup EXIT

supabase start -x studio,edge-runtime,logflare,vector,imgproxy,mailpit

# The legacy demo seed uses a fixed author UUID but assumes a matching Auth
# identity already exists. In this disposable checkout only, prepend a minimal
# Auth fixture to that seed migration. The existing on_auth_user_created trigger
# creates its profile/role; explicit idempotent inserts cover clean-stack differences. Restore the exact tracked migration on every exit.
MIGRATION_WITH_FIXTURE="$(mktemp)"
cat > "$MIGRATION_WITH_FIXTURE" <<'SQL'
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

-- Be explicit as the seed author is referenced through profiles.author_id.
-- This is idempotent and only runs against the clean disposable local database.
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
cat "$FIXTURE_MIGRATION" >> "$MIGRATION_WITH_FIXTURE"
cat "$MIGRATION_WITH_FIXTURE" > "$FIXTURE_MIGRATION"
rm -f "$MIGRATION_WITH_FIXTURE"

# Replay the complete checked-in migration chain in the disposable local stack.
supabase db reset --local --no-seed
STATUS_ENV="$(supabase status -o env)"
DB_URL="$(printf '%s\n' "$STATUS_ENV" | sed -n 's/^DB_URL="\?\([^"]*\)"\?$/\1/p' | head -n 1)"
if [[ -z "$DB_URL" ]]; then
  echo "Could not read disposable local database URL." >&2
  exit 1
fi

psql "$DB_URL" -v ON_ERROR_STOP=1 -f scripts/privacy-postgres-integration.sql
