import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const userWorker = readFileSync(new URL("../scripts/edge-runtime-policy-smoke/user/index.ts", import.meta.url), "utf8");
const mainWorker = readFileSync(new URL("../scripts/edge-runtime-policy-smoke/main/index.ts", import.meta.url), "utf8");
const runner = readFileSync(new URL("../scripts/run-edge-runtime-policy-smoke.sh", import.meta.url), "utf8");
const workflow = readFileSync(new URL("../.github/workflows/image-policy-envelope-integration.yml", import.meta.url), "utf8");

test("isolated Edge Runtime smoke composes local image scanners with the shared policy envelope", () => {
  for (const token of [
    "inspectImageOcr",
    "inspectImagePerceptualFingerprint",
    "inspectImageCopyrightMetadata",
    "evaluateCopyrightScreening",
    "buildModerationEnvelope",
    "imagePiiPolicyModuleStatus",
    "image_text_pii",
    "image_nontext_pii",
    "image_layout",
    "image_perceptual_duplicate",
  ]) {
    assert.ok(userWorker.includes(token), `Edge smoke is missing ${token}`);
  }
  assert.match(userWorker, /positive_pii_maps_to_completed_policy_module/);
  assert.match(userWorker, /unsupported_ocr_abstains/);
  assert.match(userWorker, /image_bearing_submission_never_auto_publishes/);
  assert.match(userWorker, /text_only_auto_publish_path_unchanged/);
  assert.match(userWorker, /no_outbound_network_attempts/);
  assert.match(userWorker, /no_raw_ocr_or_synthetic_identifier_retained/);
  assert.match(userWorker, /external_image_vision_remains_disabled/);
  assert.match(mainWorker, /cpuTimeSoftLimitMs: 1_500/);
  assert.match(mainWorker, /cpuTimeHardLimitMs: 2_000/);
  assert.match(mainWorker, /memoryLimitMb: 256/);
  assert.match(runner, /image-policy-envelope-smoke/);
  assert.match(runner, /EDGE_IMAGE_POLICY_SUMMARY/);
  assert.match(workflow, /deno check --node-modules-dir=auto/);
  assert.match(workflow, /scripts\/run-edge-runtime-policy-smoke[.]sh/);
  assert.match(workflow, /supabase\/functions\/submit-mnemonic\/index[.]ts/);
  assert.match(workflow, /supabase\/functions\/mnemonic-patrol\/index[.]ts/);
  assert.doesNotMatch(userWorker, /openai|gpt-[0-9]|image_url/);
});
