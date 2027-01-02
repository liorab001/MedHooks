#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
runtime_image="${SUPABASE_EDGE_RUNTIME_IMAGE:-supabase/edge-runtime:v1.85.0}"
port="${EDGE_RUNTIME_SMOKE_PORT:-19000}"
container_name="medhooks-edge-runtime-smoke-${GITHUB_RUN_ID:-local}-${GITHUB_RUN_ATTEMPT:-1}"
tmpdir="$(mktemp -d)"
barcode_fixture_path="$repo_root/scripts/edge-runtime-image-smoke/fixtures/barcode-matrix-png.mjs"

cleanup() {
  local exit_code=$?
  if [[ $exit_code -ne 0 ]] && docker inspect "$container_name" >/dev/null 2>&1; then
    docker logs "$container_name" 2>&1 || true
  fi
  docker rm -f "$container_name" >/dev/null 2>&1 || true
  printf '%s\n' 'export const BARCODE_MATRIX_PNG_BASE64 = {};' 'export const BARCODE_MATRIX_FIXTURE_COUNT = 0;' > "$barcode_fixture_path"
  rm -rf "$tmpdir"
  exit "$exit_code"
}
trap cleanup EXIT

cd "$repo_root"
deno run --node-modules-dir=auto --allow-read --allow-write=scripts/edge-runtime-image-smoke/fixtures scripts/generate-barcode-matrix-fixtures.ts

if [[ "${1:-}" == "--barcode-candidates-only" ]]; then
  deno run --node-modules-dir=auto --allow-read scripts/inspect-barcode-matrix-fixtures.ts
  exit $?
fi

if [[ "${1:-}" == "--barcode-local-only" ]]; then
  deno run --node-modules-dir=auto --allow-read scripts/inspect-barcode-matrix-fixtures.ts
  exit $?
fi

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

if [[ "${1:-}" == "--tesseract-only" ]]; then
  tesseract_response="$(curl --silent --show-error --max-time 120 \
    --header "x-medhooks-force-create: true" \
    --request POST "http://127.0.0.1:$port/image-runtime-tesseract-only-smoke")"
  printf '%s\\n' "$tesseract_response"
  printf '%s' "$tesseract_response" | node --input-type=module -e '
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const result = JSON.parse(raw);
const checks = [
  ["lightweight local Tesseract WASM detected synthetic PII", result.ok === true && result.pii_status === "blocked"],
  ["getTextBoxes returns the documented TextItem shape", result.confidence_api_shape_valid === true],
  ["word-level confidence sample is non-empty", result.word_count > 0 && result.confidence_sample_count >= 3],
  ["confidence is normalized to a bounded 0..100 aggregate", Number.isFinite(result.ocr_confidence_percent) && result.ocr_confidence_percent >= 0 && result.ocr_confidence_percent <= 100 && result.lower_decile_confidence_percent === result.ocr_confidence_percent],
  ["word-level diagnostics retain aggregates only", !("word_items" in result) && !("word_boxes" in result) && !("recognized_text" in result)],
  ["Tesseract OCR used only local assets", result.network_required === false && result.network_attempts === 0],
  ["OCR text was not retained", result.raw_text_retained === false],
  ["external image vision stayed disabled", result.external_vision_allowed === false],
  ["WASM and bundled compressed model fit their size bounds", result.wasm_bytes > 0 && result.wasm_bytes <= 10 * 1024 * 1024 && result.compressed_model_bytes > 0 && result.compressed_model_bytes <= 6 * 1024 * 1024 && result.model_bytes > 0 && result.model_bytes <= 24 * 1024 * 1024],
];
for (const [label, passed] of checks) console.log((passed ? "PASS " : "FAIL ") + label);
console.log("MEASURED_TESSERACT_ONLY " + JSON.stringify({
  engine: result.engine,
  wasm_variant: result.wasm_variant,
  wasm_bytes: result.wasm_bytes,
  compressed_model_bytes: result.compressed_model_bytes,
  model_bytes: result.model_bytes,
  elapsed_ms: result.elapsed_ms,
  word_count: result.word_count,
  confidence_sample_count: result.confidence_sample_count,
  zero_confidence_word_count: result.zero_confidence_word_count,
  min_confidence_percent: result.min_confidence_percent,
  median_confidence_percent: result.median_confidence_percent,
  lower_decile_confidence_percent: result.lower_decile_confidence_percent,
  max_confidence_percent: result.max_confidence_percent,
  pii_status: result.pii_status,
  network_attempts: result.network_attempts,
}));
if (checks.some(([, passed]) => !passed)) process.exit(1);
'
  exit $?
fi

if [[ "${1:-}" == "--ocr-only" ]]; then
  ocr_response="$(curl --silent --show-error --max-time 120 \
    --header "x-medhooks-force-create: true" \
    --request POST "http://127.0.0.1:$port/image-runtime-ocr-only-smoke")"
  printf '%s\n' "$ocr_response"
  printf '%s' "$ocr_response" | node --input-type=module -e '
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const result = JSON.parse(raw);
const checks = [
  ["OCR module import made no outbound requests", result.module_import_network_attempts === 0],
  ["OCR initialization/extraction made no outbound requests", result.extraction_network_attempts === 0],
  ["synthetic PII OCR extraction completed", result.extraction_status === "complete"],
  ["synthetic PII was detected", result.text_pii_status === "blocked"],
  ["raw OCR text was not retained", result.raw_text_retained === false],
  ["external image vision stayed disabled", result.external_vision_allowed === false],
];
for (const [label, passed] of checks) console.log((passed ? "PASS " : "FAIL ") + label);
console.log("MEASURED_OCR_ONLY " + JSON.stringify({
  module_import_ms: result.module_import_ms,
  extraction_wall_ms: result.extraction_wall_ms,
  module_import_network_attempts: result.module_import_network_attempts,
  extraction_network_attempts: result.extraction_network_attempts,
  network_attempt_targets: result.network_attempt_targets,
  extraction_status: result.extraction_status,
  text_pii_status: result.text_pii_status,
  raw_text_retained: result.raw_text_retained,
}));
if (checks.some(([, passed]) => !passed)) process.exit(1);
'
  exit $?
fi

if [[ "${1:-}" == "--face-only" ]]; then
  positive_response="$(curl --silent --show-error --fail-with-body --max-time 120 \
    --header "x-medhooks-force-create: true" \
    --request POST "http://127.0.0.1:$port/image-runtime-face-smoke")"
  astronaut_response="$(curl --silent --show-error --fail-with-body --max-time 120 \
    --request POST "http://127.0.0.1:$port/image-runtime-face-astronaut-smoke")"
  negative_response="$(curl --silent --show-error --fail-with-body --max-time 120 \
    --request POST "http://127.0.0.1:$port/image-runtime-face-negative-smoke")"
  printf '%s\n' "$positive_response"
  printf '%s\n' "$astronaut_response"
  printf '%s\n' "$negative_response"
  FACE_POSITIVE_RESPONSE="$positive_response" FACE_ASTRONAUT_RESPONSE="$astronaut_response" FACE_NEGATIVE_RESPONSE="$negative_response" node --input-type=module -e '
const positive = JSON.parse(process.env.FACE_POSITIVE_RESPONSE);
const astronaut = JSON.parse(process.env.FACE_ASTRONAUT_RESPONSE);
const negative = JSON.parse(process.env.FACE_NEGATIVE_RESPONSE);
const checks = [
  ["offline BlazeFace model initialized", positive.ready?.status === "ready"],
  ["TFJS CPU backend selected", positive.ready?.backend === "cpu"],
  ["no outbound network was attempted", positive.network_attempts === 0 && negative.network_attempts === 0],
  ["model load used no remote model fetch", positive.ready?.network_model_fetches === 0],
  ["rights-cleared positive face was detected", positive.positive_status === "detected"],
  ["positive box/keypoints match upstream reference", positive.positive_fixture_match === true],
  ["positive face geometry was not retained", positive.positive_raw_face_data_retained === false],
  ["second NASA public-domain positive face was detected", astronaut.positive_status === "detected"],
  ["second positive retained no face geometry", astronaut.raw_face_data_retained === false],
  ["second positive made no outbound requests", astronaut.network_attempts === 0],
  ["neutral negative remained unverified", negative.negative_status === "no_match_unverified"],
  ["negative face geometry was not retained", negative.negative_raw_face_data_retained === false],
  ["Edge CPU and memory limits were not relaxed", positive.resource_limits?.cpu_soft_limit_ms === 1500 && positive.resource_limits?.cpu_hard_limit_ms === 2000 && positive.resource_limits?.memory_limit_mb === 256],
  ["cold/warm timing measurements were returned", Number.isFinite(positive.timings_ms?.module_import) && Number.isFinite(positive.timings_ms?.model_initialization) && Number.isFinite(positive.timings_ms?.positive_inference) && Number.isFinite(positive.timings_ms?.request_total)],
  ["external image vision stayed disabled", positive.external_vision_allowed === false && negative.external_vision_allowed === false],
  ["isolated face proof passed", positive.ok === true && astronaut.ok === true && negative.ok === true],
];
for (const [label, passed] of checks) console.log((passed ? "PASS " : "FAIL ") + label);
if (checks.some(([, passed]) => !passed)) { console.log(JSON.stringify({positive,astronaut,negative})); process.exit(1); }
'
  # Robustness probe: derived variants of the two existing rights-cleared
  # photographs. These are correlated transformations, not independent people
  # and must never be counted as additional source-disjoint positives.
  for source in portrait astronaut; do
    for variant in rotate-15 rotate-45 rotate-90 small-50 small-25 occlude-central; do
      variant_response="$(curl --silent --show-error --fail-with-body --max-time 120 \
        --request POST "http://127.0.0.1:$port/image-runtime-face-variant?source=$source&variant=$variant")"
      printf '%s\n' "$variant_response"
      printf '%s' "$variant_response" | node --input-type=module -e '
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const result = JSON.parse(raw);
const checks = [
  ["variant fixture completed or conservatively abstained", result.ok === true && ["detected", "no_match_unverified"].includes(result.status)],
  ["variant retained no face geometry", result.raw_face_data_retained === false],
  ["variant made no outbound requests", result.network_attempts === 0],
  ["external image vision stayed disabled", result.external_vision_allowed === false],
  ["variant is correctly marked as derived, not independent", result.derived_from_existing_fixture === true],
];
for (const [label, passed] of checks) console.log((passed ? "PASS " : "FAIL ") + label);
console.log("MEASURED_FACE_VARIANT " + JSON.stringify({
  source: result.source,
  variant: result.variant,
  status: result.status,
  elapsed_ms: result.elapsed_ms,
  dimensions: result.dimensions,
}));
if (checks.some(([, passed]) => !passed)) { console.log(JSON.stringify(result)); process.exit(1); }
'
    done
  done
  exit 0
fi

if [[ "${1:-}" == "--barcode-only" ]]; then
  # Synthetic barcode-format recall matrix. Payloads are test-only and the
  # detector result must never echo or retain them.
  barcode_failures=0
  for format in UPC_A UPC_E EAN_8 EAN_13 CODE_39 CODE_93 CODE_128 CODABAR ITF DATA_MATRIX AZTEC PDF_417; do
    barcode_response="$(curl --silent --show-error --max-time 120 \
      --header "x-medhooks-force-create: true" \
      --request POST "http://127.0.0.1:$port/image-runtime-barcode-matrix?format=$format")"
    printf '%s\n' "$barcode_response"
    if printf '%s' "$barcode_response" | node --input-type=module -e '
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const result = JSON.parse(raw);
const expectedPayloads = {
UPC_A: "042100005264", UPC_E: "01234565", EAN_8: "96385074", EAN_13: "5901234123457",
CODE_39: "MEDHOOKS123", CODE_93: "MEDHOOKS123", CODE_128: "MEDHOOKS123",
CODABAR: "A123456B", ITF: "1234567890", DATA_MATRIX: "MEDHOOKS123",
AZTEC: "MEDHOOKS123", PDF_417: "MEDHOOKS123",
};
const serialized = JSON.stringify(result);
const expectedPayload = expectedPayloads[result.format];
const expectedNonBlockingUpcEMiss = result.format === "UPC_E" && result.status === "no_match" && result.signal_present === false;
const checks = [
["barcode format was detected, or UPC-E safely remained unverified as a documented non-blocking limitation",
  (result.ok === true && result.status === "detected" && result.signal_present === true) || expectedNonBlockingUpcEMiss],
["decoded payload was absent", result.payload_absent === true && result.raw_payload_retained === false &&
  typeof expectedPayload === "string" && !serialized.includes(expectedPayload)],
["no outbound network was attempted", result.network_attempts === 0],
["external image vision stayed disabled", result.external_vision_disabled === true],
];
for (const [label, passed] of checks) console.log((passed ? "PASS " : "FAIL ") + label);
console.log("MEASURED_BARCODE_FORMAT " + JSON.stringify({
format: result.format,
status: result.status,
detected: result.signal_present,
expected_non_blocking_upc_e_miss: expectedNonBlockingUpcEMiss,
payload_absent: result.payload_absent,
}));
if (expectedNonBlockingUpcEMiss) console.log("EXPECTED_NON_BLOCKING UPC-E is not detected by this bounded decoder; image remains unverified and pending.");
if (checks.some(([, passed]) => !passed)) { console.log(JSON.stringify(result)); process.exit(1); }
'
    then
      :
    else
      barcode_failures=$((barcode_failures + 1))
    fi
  done
  if [[ "$barcode_failures" -gt 0 ]]; then
    echo "Barcode-format matrix had $barcode_failures failed formats."
    exit 1
  fi
  exit 0
fi

# Measure OCR + full visual-PII preflight together in a fresh worker for each
# rights-cleared photograph. A hard CPU timeout is a recorded fail-closed result,
# not a reason to relax the worker's existing limits.
for source in portrait astronaut; do
  combined_response="$(curl --silent --show-error --max-time 120 \
    --header "x-medhooks-force-create: true" \
    --request POST "http://127.0.0.1:$port/image-runtime-combined-face-smoke?source=$source")"
  printf '%s\n' "$combined_response"
  printf '%s' "$combined_response" | node --input-type=module -e '
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const result = JSON.parse(raw);
if (result.combined_blocked === true) {
  const checks = [
    ["combined OCR/visual workload failed closed after worker non-completion", result.ok === true],
    ["timeout returned no OCR text", result.raw_text_retained === false],
    ["timeout returned no face geometry", result.raw_face_data_retained === false],
    ["timeout kept external image vision disabled", result.external_vision_allowed === false],
  ];
  for (const [label, passed] of checks) console.log((passed ? "PASS " : "FAIL ") + label);
  console.log("MEASURED_COMBINED_PIPELINE " + JSON.stringify({ combined_blocked: true, reason: result.reason }));
  if (checks.some(([, passed]) => !passed)) process.exit(1);
  console.log("FAIL combined preflight did not complete under current runtime limits");
  process.exit(1);
} else {
  const checks = [
    ["combined OCR/visual workload completed safely", result.ok === true],
    ["raw OCR text and image pixels were not retained", result.raw_text_retained === false && result.raw_pixels_retained === false],
    ["face detector is explicitly deferred, not treated as clear", result.face_status === "not_configured" && result.face_detector_deferred === true && result.face_detection_clearance === false],
    ["barcode payload was not retained", result.raw_payload_retained === false],
    ["no outbound network was attempted", result.network_attempts === 0],
    ["external image vision stayed disabled", result.external_vision_allowed === false],
    ["runtime limits were unchanged", result.resource_limits?.cpu_soft_limit_ms === 1500 && result.resource_limits?.cpu_hard_limit_ms === 2000 && result.resource_limits?.memory_limit_mb === 256],
  ];
  for (const [label, passed] of checks) console.log((passed ? "PASS " : "FAIL ") + label);
  console.log("MEASURED_COMBINED_PIPELINE " + JSON.stringify({
    source: result.source,
    ocr_extraction_status: result.ocr_extraction_status,
    text_pii_status: result.text_pii_status,
    face_status: result.face_status,
    barcode_status: result.barcode_status,
    qr_status: result.qr_status,
    ocr_wall_ms: result.ocr_wall_ms,
    visual_wall_ms: result.visual_wall_ms,
    total_wall_ms: result.total_wall_ms,
    memory_snapshot: result.memory_snapshot,
  }));
  if (checks.some(([, passed]) => !passed)) { console.log(JSON.stringify(result)); process.exit(1); }
}
'
done

# The Edge Runtime worker resolves npm: specifiers from the mounted workspace's node_modules.
# Pre-cache the QR fixture generator used only by the combined visual smoke route.
deno cache --node-modules-dir=auto npm:qrcode-generator@2.0.4

# Run bounded synthetic image size-tier and cold/warm OCR measurements after isolated cold/warm face checks and a second NASA public-domain positive.
deno run --node-modules-dir=auto --allow-net --allow-read \
  scripts/image-resource-benchmark.ts "http://127.0.0.1:$port"

# Run the baseline only after the benchmark, so the first OCR request is genuinely cold.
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
  ["face detector intentionally excluded from this separate baseline benchmark", result.face_detection_status === "not_configured"],
  ["general barcode detector completed the neutral image", result.barcode_detection_status === "no_match"],
  ["synthetic Code 128 barcode was detected", result.synthetic_barcode_detected === true],
  ["decoded barcode payload was not returned or retained", result.barcode_payload_absent === true],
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
if (checks.some(([, passed]) => !passed)) { console.log(JSON.stringify(result)); process.exit(1); }
'


deno run --node-modules-dir=auto --allow-net --allow-read --allow-write \
  scripts/generate-edge-runtime-stress-fixtures.ts \
  "$tmpdir/ocr-stress.json" "$tmpdir/ocr-large-stress.json" "$tmpdir/visual-stress.json"

for fixture in ocr-stress ocr-large-stress visual-stress; do
  response="$(curl --silent --show-error --max-time 120 \
    --header "Content-Type: application/json" \
    --header "x-medhooks-force-create: true" \
    --request POST \
    --data-binary @"$tmpdir/$fixture.json" \
    "http://127.0.0.1:$port/image-runtime-stress")"
  printf '%s\n' "$response"
  printf '%s' "$response" | node --input-type=module -e '
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const result = JSON.parse(raw);
const checks = [
  ["stress operation completed within the 1.5s wall-time target (CPU limits enforced separately)", result.ok === true && result.total_elapsed_ms <= 1500],
  ["stress image stayed within the 6MP pixel bound", result.image_pixels <= 6000000],
  ["external image vision stayed disabled", result.external_vision_allowed === false],
  ["raw OCR text was not retained", result.raw_text_retained === false],
  ["raw pixels were not retained", result.raw_pixels_retained === false],
  ["QR payload was not retained", result.raw_qr_payload_retained === false],
  ["OCR stress fixture detected PII or safely abstained without clearance", result.kind !== "ocr" || (result.ocr_status === "complete" && result.text_pii_status === "blocked") || (result.text_pii_status === "incomplete" && result.external_vision_allowed === false && result.raw_text_retained === false)],
  ["visual stress fixture produced regional fingerprints", result.kind !== "visual" || (result.fingerprint_status === "complete" && result.fingerprint_regions > 0)],
];
for (const [label, passed] of checks) {
  console.log((passed ? "PASS " : "FAIL ") + label + (passed ? "" : " — " + JSON.stringify(result)));
}
if (checks.some(([, passed]) => !passed)) process.exit(1);
'
done

# Force a synthetic worker to exceed the hard CPU limit. The main adapter must
# report a redacted fail-closed abstention; normal completion is a test failure.
timeout_response="$(curl --silent --show-error --fail-with-body --max-time 12 \
  --header "x-medhooks-force-create: true" \
  --request POST "http://127.0.0.1:$port/image-runtime-timeout")"
printf '%s\n' "$timeout_response"
printf '%s' "$timeout_response" | node --input-type=module -e '
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const result = JSON.parse(raw);
const checks = [
  ["hard CPU timeout was converted to a blocked result", result.ok === true && result.timeout_blocked === true],
  ["external image vision stayed disabled", result.external_vision_allowed === false],
  ["no timeout payload was retained", result.raw_payload_retained === false],
];
for (const [label, passed] of checks) {
  console.log((passed ? "PASS " : "FAIL ") + label);
}
if (checks.some(([, passed]) => !passed)) process.exit(1);
'
