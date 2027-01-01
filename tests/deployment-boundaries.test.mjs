import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const deployWorkflow = readFileSync(new URL("../.github/workflows/deploy-copyright-screening.yml", import.meta.url), "utf8");
const imagePocWorkflow = readFileSync(new URL("../.github/workflows/image-ocr-runtime-poc.yml", import.meta.url), "utf8");
const agentPolicy = readFileSync(new URL("../AGENTS.md", import.meta.url), "utf8");
const pagesDomain = readFileSync(new URL("../CNAME", import.meta.url), "utf8").trim();

test("experimental image engines cannot be deployed to production through the image deployment workflow", () => {
  assert.match(deployWorkflow, /HARD DISABLED/);
  assert.match(deployWorkflow, /if: \$\{\{ false \}\}/);
  assert.match(deployWorkflow, /supabase functions deploy submit-mnemonic/);
  assert.match(deployWorkflow, /supabase functions deploy mnemonic-patrol/);
  assert.match(agentPolicy, /hard-disabled/);
  assert.match(agentPolicy, /exact package, transitive dependency, WASM\/model\/weight\/language-data and NOTICE\/licence checks/);
});

test("image-runtime evaluation may run on isolated feature branches without a deployment step", () => {
  assert.match(imagePocWorkflow, /branches: \["Solo", "feat\/\*\*"\]/);
  assert.doesNotMatch(imagePocWorkflow, /supabase functions deploy/);
  assert.equal(pagesDomain, "medhooks.app");
  assert.match(agentPolicy, /feat\/image-moderation-isolated/);
  assert.match(agentPolicy, /do not push routine work to/i);
});
