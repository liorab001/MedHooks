#!/usr/bin/env bash
# Runs the real Edge Function handlers against synthetic data in the already-started
# disposable local Supabase stack. Deno processes can reach loopback only.
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

STATUS_ENV="$(supabase status -o env)"
status_value() {
  local key="$1"
  printf '%s\n' "$STATUS_ENV" |
    awk -v key="$key" 'index($0, key "=") == 1 { value=substr($0, index($0, "=") + 1); sub(/^"/, "", value); sub(/"$/, "", value); print value; exit }'
}

export SUPABASE_URL="$(status_value API_URL)"
export SUPABASE_ANON_KEY="$(status_value ANON_KEY)"
export SUPABASE_SERVICE_ROLE_KEY="$(status_value SERVICE_ROLE_KEY)"

if [[ -z "$SUPABASE_URL" || -z "$SUPABASE_ANON_KEY" || -z "$SUPABASE_SERVICE_ROLE_KEY" ]]; then
  echo "Could not read local Supabase API URL and keys from 'supabase status -o env'." >&2
  exit 1
fi
case "$SUPABASE_URL" in
  http://127.0.0.1:54321|http://localhost:54321) ;;
  *)
    echo "Refusing to run handler integration against a non-loopback Supabase URL: $SUPABASE_URL" >&2
    exit 1
    ;;
esac

SUBMIT_PORT=8781
PATROL_PORT=8782
MOCK_PORT=8783
export MOCK_MODERATION_PORT="$MOCK_PORT"
export SUBMIT_HANDLER_URL="http://127.0.0.1:$SUBMIT_PORT"
export PATROL_HANDLER_URL="http://127.0.0.1:$PATROL_PORT"

TMP_DIR="$(mktemp -d)"
SUBMIT_PID=""
PATROL_PID=""
WEB_PID=""
CONFIG_BACKUP="$TMP_DIR/supabase-config.js.original"

cleanup() {
  local exit_status="$?"
  trap - EXIT
  if [[ "$exit_status" -ne 0 ]]; then
    echo "Disposable submit-mnemonic handler log follows:" >&2
    cat "$TMP_DIR/submit-mnemonic.log" >&2 2>/dev/null || true
    echo "Disposable mnemonic-patrol handler log follows:" >&2
    cat "$TMP_DIR/mnemonic-patrol.log" >&2 2>/dev/null || true
  fi
  for pid in "$WEB_PID" "$SUBMIT_PID" "$PATROL_PID"; do
    if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; fi
  done
  for pid in "$WEB_PID" "$SUBMIT_PID" "$PATROL_PID"; do
    if [[ -n "$pid" ]]; then wait "$pid" 2>/dev/null || true; fi
  done
  if [[ -f "$CONFIG_BACKUP" ]]; then cp "$CONFIG_BACKUP" backend/supabase-config.js; fi
  rm -rf "$TMP_DIR"
  exit "$exit_status"
}
trap cleanup EXIT

export OPENAI_API_KEY="synthetic-local-test-key"
export OPENAI_MODERATIONS_URL="http://127.0.0.1:$MOCK_PORT/v1/moderations"
export DENO_NO_UPDATE_CHECK=1
export DENO_NO_PROMPT=1
export DENO_DIR="${DENO_DIR:-${RUNNER_TEMP:-/tmp}/medhooks-handler-deno}"

echo "Caching the two handler module graphs before disabling all non-loopback runtime networking."
deno cache --node-modules-dir=auto \
  supabase/functions/submit-mnemonic/index.ts \
  supabase/functions/mnemonic-patrol/index.ts

HANDLER_PID=""
start_handler() {
  local name="$1"
  local entry="$2"
  local port="$3"
  env \
    SUPABASE_URL="$SUPABASE_URL" \
    SUPABASE_ANON_KEY="$SUPABASE_ANON_KEY" \
    SUPABASE_SERVICE_ROLE_KEY="$SUPABASE_SERVICE_ROLE_KEY" \
    OPENAI_API_KEY="$OPENAI_API_KEY" \
    OPENAI_MODERATIONS_URL="$OPENAI_MODERATIONS_URL" \
    MEDHOOKS_LOCAL_TEST_PORT="$port" \
    DENO_NO_UPDATE_CHECK=1 \
    DENO_NO_PROMPT=1 \
    deno run --cached-only --node-modules-dir=auto \
      --allow-net="127.0.0.1:54321,127.0.0.1:$SUBMIT_PORT,127.0.0.1:$PATROL_PORT,127.0.0.1:$MOCK_PORT" \
      --allow-env=SUPABASE_URL,SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY,OPENAI_API_KEY,OPENAI_MODERATIONS_URL,MEDHOOKS_LOCAL_TEST_PORT,DENO_NO_UPDATE_CHECK,DENO_NO_PROMPT \
      --allow-read --allow-write \
      "$entry" >"$TMP_DIR/$name.log" 2>&1 &
  HANDLER_PID="$!"
}

wait_for_handler() {
  local name="$1"
  local port="$2"
  local pid="$3"
  local status="000"

  for _ in $(seq 1 90); do
    status="$(curl --silent --show-error --max-time 2 \
      --output /dev/null --write-out '%{http_code}' \
      "http://127.0.0.1:$port/" 2>/dev/null || true)"
    if [[ "$status" == "405" ]]; then return 0; fi
    if ! kill -0 "$pid" 2>/dev/null; then
      echo "$name handler exited before becoming ready. Log follows:" >&2
      cat "$TMP_DIR/$name.log" >&2
      return 1
    fi
    sleep 1
  done

  echo "Timed out waiting for $name handler. Log follows:" >&2
  cat "$TMP_DIR/$name.log" >&2
  return 1
}

start_handler submit-mnemonic supabase/functions/submit-mnemonic/index.ts "$SUBMIT_PORT"
SUBMIT_PID="$HANDLER_PID"
start_handler mnemonic-patrol supabase/functions/mnemonic-patrol/index.ts "$PATROL_PORT"
PATROL_PID="$HANDLER_PID"

wait_for_handler submit-mnemonic "$SUBMIT_PORT" "$SUBMIT_PID"
wait_for_handler mnemonic-patrol "$PATROL_PORT" "$PATROL_PID"

export MODERATION_BROWSER_STATE_FILE="$TMP_DIR/browser-state.json"
node scripts/moderation-handler-integration.mjs

# The browser is pointed at the same disposable local project, never the deployed
# public project. This config exists only in this ephemeral CI checkout.
cp backend/supabase-config.js "$CONFIG_BACKUP"
cat > backend/supabase-config.js <<EOF
window.MEDHOOKS_SUPABASE_CONFIG = Object.freeze({
  url: "http://127.0.0.1:8000",
  anonKey: "$SUPABASE_ANON_KEY",
  googleClientId: "",
  turnstileEnabled: false,
  turnstileSiteKey: ""
});
EOF

MEDHOOKS_BROWSER_PORT=8000 node scripts/moderation-browser-server.mjs >"$TMP_DIR/static-web.log" 2>&1 &
WEB_PID="$!"
for _ in $(seq 1 30); do
  if curl --silent --fail http://127.0.0.1:8000/index.html >/dev/null; then break; fi
  if ! kill -0 "$WEB_PID" 2>/dev/null; then
    echo "Static app server exited before becoming ready. Log follows:" >&2
    cat "$TMP_DIR/static-web.log" >&2
    exit 1
  fi
  sleep 1
done
curl --silent --fail http://127.0.0.1:8000/index.html >/dev/null || {
  echo "Static app server did not become ready." >&2
  cat "$TMP_DIR/static-web.log" >&2
  exit 1
}

node scripts/moderation-browser-integration.mjs "$MODERATION_BROWSER_STATE_FILE"
