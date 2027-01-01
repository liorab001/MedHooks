#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
runtime_image="${SUPABASE_EDGE_RUNTIME_IMAGE:-supabase/edge-runtime:v1.85.0}"
port="${EDGE_RUNTIME_SMOKE_PORT:-19000}"
container_name="medhooks-edge-runtime-smoke-${GITHUB_RUN_ID:-local}-${GITHUB_RUN_ATTEMPT:-1}"

cleanup() {
  local exit_code=$?
  if [[ $exit_code -ne 0 ]]; then
    docker logs "$container_name" 2>&1 || true
  fi
  docker rm -f "$container_name" >/dev/null 2>&1 || true
  exit "$exit_code"
}
trap cleanup EXIT

docker pull "$runtime_image"
docker run --detach \
  --name "$container_name" \
  --publish "$port:9000" \
  --volume "$repo_root:/workspace:ro" \
  "$runtime_image" \
  start --main-service /workspace/scripts/edge-runtime-image-smoke/main -p 9000

ready=false
for attempt in $(seq 1 60); do
  if curl --silent --show-error --fail "http://127.0.0.1:$port/_internal/health" >/dev/null 2>&1; then
    ready=true
    break
  fi
  running="$(docker inspect --format '{{.State.Running}}' "$container_name" 2>/dev/null || true)"
  if [[ "$running" != "true" ]]; then
    break
  fi
  sleep 2
done

if [[ "$ready" != "true" ]]; then
  echo "Supabase Edge Runtime did not become ready." >&2
  exit 1
fi

response="$(curl --silent --show-error --fail-with-body --max-time 120 \
  --request POST "http://127.0.0.1:$port/image-runtime-smoke")"
printf '%s\n' "$response"

printf '%s' "$response" | node --input-type=module -e '
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const result = JSON.parse(raw);
const checks = [
  ["OCR extracted the synthetic image", result.ocr_extraction_status === "complete"],
  ["OCR blocked synthetic patient identifiers", result.ocr_text_pii_status === "blocked"],
  ["raw OCR text was not retained", result.ocr_raw_text_retained === false],
  ["external image vision remains disabled", result.external_vision_allowed === false],
  ["QR presence blocks non-text image clearance", result.non_text_pii_status === "blocked"],
  ["face detection remains explicitly unconfigured", result.face_detection_status === "not_configured"],
  ["barcode detection remains explicitly unconfigured", result.barcode_detection_status === "not_configured"],
  ["PII-positive image skipped perceptual storage", result.pii_positive_fingerprint_skipped === true],
  ["ImageScript decoded a neutral synthetic image", result.neutral_image_decoded === true],
  ["local QR detector flagged the synthetic QR", result.qr_detected === true],
  ["QR payload was not returned or retained", result.qr_payload_absent === true],
  ["raw synthetic identifiers were absent", result.raw_fixture_values_absent === true],
  ["all Edge Runtime checks passed", result.ok === true],
];
for (const [label, passed] of checks) {
  console.log((passed ? "PASS " : "FAIL ") + label);
}
if (checks.some(([, passed]) => !passed)) process.exit(1);
'
