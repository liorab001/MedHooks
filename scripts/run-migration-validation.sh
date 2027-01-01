#!/usr/bin/env bash
# Synthetic-only disposable migration and PostgreSQL integration validation.
# The historical demo-sample seed migration expects its sample profile to exist.
# Inject that profile into a TEMPORARY copy of the migration only; never edit the
# checked-in/applied migration and never create this profile in a hosted project.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
INTEGRATION_SQL="$REPO_ROOT/scripts/privacy-postgres-integration.sql"
LOCAL_PROJECT_DIR="$(mktemp -d)"
export GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID:-local-migration-validation-placeholder}"
export GOOGLE_CLIENT_SECRET="${GOOGLE_CLIENT_SECRET:-local-migration-validation-placeholder}"

cleanup() {
  if [[ -d "$LOCAL_PROJECT_DIR" ]]; then
    (cd "$LOCAL_PROJECT_DIR" && supabase stop --no-backup) || true
    rm -rf "$LOCAL_PROJECT_DIR"
  fi
}
trap cleanup EXIT

mkdir -p "$LOCAL_PROJECT_DIR/supabase"
cp "$REPO_ROOT/supabase/config.toml" "$LOCAL_PROJECT_DIR/supabase/config.toml"
cp -R "$REPO_ROOT/supabase/migrations" "$LOCAL_PROJECT_DIR/supabase/migrations"

# A clean Supabase database has no manually provisioned Auth/demo account.
# The legacy sample migration expects the fixed profile UUID to pre-exist.
# This synthetic profile exists only in the throwaway local migration copy.
python3 - "$LOCAL_PROJECT_DIR/supabase/migrations/20261231091310_add_demo_flag_and_expand_sample_library.sql" <<'PY'
from pathlib import Path
import sys

migration = Path(sys.argv[1])
sql = migration.read_text()
anchor = "-- Eight additional original-worded study samples across different subjects."
fixture = """-- Local validation fixture only: the hosted demo author profile is pre-provisioned.
SET session_replication_role = replica;
INSERT INTO public.profiles (id, display_name)
VALUES ('ca133287-c011-4714-840f-955de130020e', 'MedHooks sample library')
ON CONFLICT (id) DO NOTHING;
SET session_replication_role = origin;

"""
if anchor not in sql:
    raise SystemExit("Expected demo sample seed anchor was not found; refusing to alter the migration copy.")
if "Local validation fixture only" in sql:
    raise SystemExit("The temporary migration copy already contains the fixture.")
migration.write_text(sql.replace(anchor, fixture + anchor, 1))
PY

cd "$LOCAL_PROJECT_DIR"
supabase start -x studio,edge-runtime,logflare,vector,imgproxy,mailpit
supabase db reset --local --no-seed

STATUS_ENV="$(supabase status -o env)"
DB_URL="$(printf '%s\n' "$STATUS_ENV" | sed -n 's/^DB_URL="\?\([^"]*\)"\?$/\1/p' | head -n 1)"
if [[ -z "$DB_URL" ]]; then
  echo "Could not read disposable local database URL." >&2
  exit 1
fi

psql "$DB_URL" -v ON_ERROR_STOP=1 -f "$INTEGRATION_SQL"
