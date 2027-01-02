import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const smoke = readFileSync(new URL("../scripts/production-moderation-smoke.mjs", import.meta.url), "utf8");

test("production moderation smoke is owner-gated, project-pinned, synthetic-only, and never invokes patrol", () => {
  assert.match(smoke, /MEDHOOKS_PRODUCTION_SMOKE_APPROVED !== "true"/);
  assert.match(smoke, /GITHUB_REF !== "refs\/heads\/Solo"/);
  assert.match(smoke, /EXPECTED_SUPABASE_URL = "https:\/\/nyfmtjewncporixcowcf\.supabase\.co"/);
  assert.match(smoke, /SYNTHETIC_OCR_PII_IMAGE/);
  assert.match(smoke, /SYNTHETIC_BENIGN_TEXT_IMAGE/);
  assert.match(smoke, /@example\.invalid/);
  assert.ok(smoke.includes("/auth/v1/admin/generate_link"));
  assert.ok(smoke.includes('type: "magiclink"'));
  assert.ok(smoke.includes("token_hash: tokenHash"));
  assert.ok(smoke.includes("usePreprovisionedSyntheticModerator"));
  assert.ok(smoke.includes("const moderator = await usePreprovisionedSyntheticModerator()"));
  assert.ok(!smoke.includes('createSyntheticUser("moderator"'));
  assert.ok(smoke.includes("p_keep_post_ids: [], p_confirm_legacy_post_ids: []"));
  assert.ok(smoke.includes("prepared.removed_posts"));
  assert.ok(smoke.includes("cleanupStaleSyntheticUser"));
  assert.ok(smoke.includes("MEDHOOKS_CLEANUP_STALE_SYNTHETIC_ONLY"));
  assert.ok(smoke.includes("[medhooks-synthetic-cleanup-only]"));
  assert.ok(smoke.includes("provisionSyntheticModeratorOnly"));
  assert.ok(smoke.includes("role_assignment: \"pending_owner_sql\""));
  assert.ok(smoke.includes("MEDHOOKS_STALE_SYNTHETIC_USER_IDS"));
  assert.ok(smoke.includes("prepared.retained_published_posts"));

  assert.doesNotMatch(smoke, /user_roles\?user_id=eq/);
  assert.doesNotMatch(smoke, /grant_type=password/);
  assert.doesNotMatch(smoke, /Synthetic moderator role assignment/);
  assert.match(smoke, /record_moderation_signal_disposition/);
  assert.match(smoke, /resolve_report_with_audit/);
  assert.match(smoke, /moderate_mnemonic_with_audit/);
  assert.match(smoke, /async function cleanup\(\)/);
  assert.match(smoke, /prepare_medhooks_account_deletion/);
  assert.match(smoke, /license_accepted_at: null/);
  assert.doesNotMatch(smoke, /DELETE.*\/rest\/v1\/mnemonics/);
  assert.doesNotMatch(smoke, /mnemonic-patrol|PATROL_URL/);
});

test("production moderation smoke JavaScript parses under the active Node runtime", () => {
  const scriptPath = fileURLToPath(new URL("../scripts/production-moderation-smoke.mjs", import.meta.url));
  const result = spawnSync(process.execPath, ["--check", scriptPath], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr || result.stdout || "node --check failed");
});
