#!/usr/bin/env bash
# Synthetic-only disposable migration and PostgreSQL integration validation.
set -euo pipefail
export GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID:-local-migration-validation-placeholder}"
export GOOGLE_CLIENT_SECRET="${GOOGLE_CLIENT_SECRET:-local-migration-validation-placeholder}"

supabase start -x studio,edge-runtime,logflare,vector,imgproxy,mailpit
cleanup() { supabase stop --no-backup || true; }
trap cleanup EXIT

supabase db reset --local --no-seed
STATUS_ENV="$(supabase status -o env)"
DB_URL="$(printf '%s\n' "$STATUS_ENV" | sed -n 's/^DB_URL="\?\([^"]*\)"\?$/\1/p' | head -n 1)"
if [[ -z "$DB_URL" ]]; then
  echo "Could not read disposable local database URL." >&2
  exit 1
fi
psql "$DB_URL" -v ON_ERROR_STOP=1 -f scripts/privacy-postgres-integration.sql
