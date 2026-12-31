import test from "node:test";
import assert from "node:assert/strict";
import { isRecentSuccessfulBackup, parsePublicSupabaseConfig, runHealthChecks } from "../scripts/check-health.mjs";

test("public Supabase config extracts only the browser URL and publishable key", () => {
  const parsed = parsePublicSupabaseConfig(
    "window.MEDHOOKS_SUPABASE_CONFIG = { url: 'https://example.supabase.co', anonKey: 'sb_publishable_public' };",
  );
  assert.deepEqual(parsed, { url: "https://example.supabase.co", apiKey: "sb_publishable_public" });
  assert.throws(() => parsePublicSupabaseConfig("window.CONFIG = { url: 'http://localhost' };"));
});

test("backup freshness accepts a recent successful run and ignores failed/newer runs", () => {
  const now = Date.parse("2026-12-31T12:00:00Z");
  const runs = [
    { status: "completed", conclusion: "failure", completed_at: "2026-12-31T11:00:00Z" },
    { status: "in_progress", conclusion: null, created_at: "2026-12-31T11:30:00Z" },
    { status: "completed", conclusion: "success", completed_at: "2026-12-25T03:30:00Z" },
  ];
  assert.equal(isRecentSuccessfulBackup(runs, now), true);
  assert.equal(isRecentSuccessfulBackup(runs.slice(0, 2), now), false);
  assert.equal(isRecentSuccessfulBackup(runs, now, 24 * 60 * 60 * 1000), false);
});

test("health checks verify the canonical site, Supabase browse, CORS and encrypted backup freshness", async () => {
  const calls = [];
  const now = Date.parse("2026-12-31T12:00:00Z");
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url) === "https://medhooks.app/") return new Response("ok", { status: 200 });
    if (String(url).includes("/rest/v1/published_mnemonics")) return new Response("[]", { status: 200 });
    if (String(url).endsWith("/functions/v1/submit-report")) {
      return new Response("ok", { status: 200, headers: { "access-control-allow-origin": "https://medhooks.app" } });
    }
    if (String(url).includes("/actions/workflows/backup.yml/runs")) {
      return new Response(JSON.stringify({
        workflow_runs: [{ status: "completed", conclusion: "success", completed_at: "2026-12-30T03:30:00Z" }],
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    throw new Error("Unexpected health-check URL: " + url);
  };
  const logs = [];
  const result = await runHealthChecks({
    fetchImpl,
    env: { GITHUB_REPOSITORY: "liorab001/MedHooks", GITHUB_TOKEN: "test-token" },
    now,
    log: (message) => logs.push(message),
  });
  assert.equal(result.ok, true);
  assert.equal(result.results.length, 4);
  assert.equal(calls.length, 4);
  assert.ok(calls.some((call) => call.options.method === "OPTIONS"));
  const backupHistoryCall = calls.find((call) => call.url.includes("/actions/workflows/backup.yml/runs"));
  assert.ok(backupHistoryCall?.url.includes("per_page=100"), "inspect enough recent runs to see a successful backup behind failed retries");
  assert.ok(logs.some((line) => line.includes("4/4 passed")));
});

test("health checks fail when the latest backup success is stale", async () => {
  const now = Date.parse("2026-12-31T12:00:00Z");
  const fetchImpl = async (url) => {
    if (String(url) === "https://medhooks.app/") return new Response("ok", { status: 200 });
    if (String(url).includes("/rest/v1/published_mnemonics")) return new Response("[]", { status: 200 });
    if (String(url).endsWith("/functions/v1/submit-report")) {
      return new Response("ok", { status: 200, headers: { "access-control-allow-origin": "https://medhooks.app" } });
    }
    if (String(url).includes("/actions/workflows/backup.yml/runs")) {
      return new Response(JSON.stringify({
        workflow_runs: [{ status: "completed", conclusion: "success", completed_at: "2026-12-01T03:30:00Z" }],
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    throw new Error("Unexpected health-check URL: " + url);
  };
  const result = await runHealthChecks({
    fetchImpl,
    env: { GITHUB_REPOSITORY: "liorab001/MedHooks", GITHUB_TOKEN: "test-token" },
    now,
    log: () => {},
  });
  assert.equal(result.ok, false);
  assert.equal(result.results.filter((item) => item.ok).length, 3);
});
