import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = new URL("../", import.meta.url);
const HEALTH_TIMEOUT_MS = 12_000;
const BACKUP_MAX_AGE_MS = 9 * 24 * 60 * 60 * 1000;

export function parsePublicSupabaseConfig(source) {
  const url = source.match(/\burl\s*:\s*['"]([^'"]+)['"]/i)?.[1];
  const apiKey = source.match(/\banonKey\s*:\s*['"]([^'"]+)['"]/i)?.[1];
  if (!url || !apiKey || !/^https:\/\//i.test(url)) {
    throw new Error("Public Supabase URL/key are missing from backend/supabase-config.js");
  }
  return { url: url.replace(/\/$/, ""), apiKey };
}

export function isRecentSuccessfulBackup(runs, now = Date.now(), maxAgeMs = BACKUP_MAX_AGE_MS) {
  const successful = (Array.isArray(runs) ? runs : [])
    .filter((run) => run?.status === "completed" && run?.conclusion === "success")
    .map((run) => Date.parse(run.completed_at || run.updated_at || run.created_at))
    .filter(Number.isFinite)
    .sort((a, b) => b - a);
  if (!successful.length) return false;
  const age = now - successful[0];
  return age >= 0 && age <= maxAgeMs;
}

async function expectStatus(fetchImpl, name, url, options, allowedStatuses) {
  const response = await fetchImpl(url, {
    ...options,
    signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
  });
  if (!allowedStatuses.includes(response.status)) {
    throw new Error(name + " returned HTTP " + response.status);
  }
  return response;
}

export async function runHealthChecks({
  fetchImpl = fetch,
  env = process.env,
  now = Date.now(),
  log = (message) => console.log(message),
} = {}) {
  const configSource = await readFile(new URL("backend/supabase-config.js", projectRoot), "utf8");
  const { url: supabaseUrl, apiKey } = parsePublicSupabaseConfig(configSource);
  const siteOrigin = "https://medhooks.app";
  const results = [];

  async function check(name, run) {
    try {
      await run();
      results.push({ name, ok: true });
      log("PASS " + name);
    } catch (error) {
      results.push({ name, ok: false });
      log("FAIL " + name + ": " + (error instanceof Error ? error.message : "unknown error"));
    }
  }

  await check("GitHub Pages canonical site", async () => {
    await expectStatus(fetchImpl, "Homepage", siteOrigin + "/", { method: "GET" }, [200]);
  });

  await check("Supabase public browse API", async () => {
    const response = await expectStatus(
      fetchImpl,
      "Published mnemonic projection",
      supabaseUrl + "/rest/v1/published_mnemonics?select=id&limit=1",
      { method: "GET", headers: { apikey: apiKey, Accept: "application/json" } },
      [200],
    );
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error("Published mnemonic projection returned an unexpected response");
  });

  await check("Supabase report-function CORS preflight", async () => {
    const response = await expectStatus(
      fetchImpl,
      "Report function preflight",
      supabaseUrl + "/functions/v1/submit-report",
      {
        method: "OPTIONS",
        headers: {
          Origin: siteOrigin,
          "Access-Control-Request-Method": "POST",
          "Access-Control-Request-Headers": "apikey,authorization,content-type",
        },
      },
      [200, 204],
    );
    if (response.headers.get("access-control-allow-origin") !== siteOrigin) {
      throw new Error("Report function did not return the canonical CORS origin");
    }
  });

  await check("GitHub Actions encrypted backup freshness", async () => {
    const repository = env.GITHUB_REPOSITORY;
    const token = env.GITHUB_TOKEN;
    if (!repository || !token) throw new Error("GitHub repository/token context is unavailable");
    const apiUrl = "https://api.github.com/repos/" + repository
      + "/actions/workflows/backup.yml/runs?branch=Solo&per_page=100";
    const response = await expectStatus(
      fetchImpl,
      "Backup workflow history",
      apiUrl,
      {
        method: "GET",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: "Bearer " + token,
          "X-GitHub-Api-Version": "2022-11-28",
        },
      },
      [200],
    );
    const data = await response.json();
    if (!isRecentSuccessfulBackup(data.workflow_runs, now)) {
      throw new Error("No successful encrypted backup completed in the last nine days");
    }
  });

  const passed = results.filter((result) => result.ok).length;
  log("Health checks: " + passed + "/" + results.length + " passed.");
  return { results, ok: passed === results.length };
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : "";
if (invokedPath === fileURLToPath(import.meta.url)) {
  const result = await runHealthChecks();
  if (!result.ok) process.exitCode = 1;
}
