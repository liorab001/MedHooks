import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../supabase/migrations/20261231190500_add_curated_medical_demo_samples.sql", import.meta.url),
  "utf8",
);

test("new demo migration adds seven evidence-linked samples idempotently", () => {
  const titles = [
    "Cerebrospinal fluid circulation",
    "Rotator cuff muscles — SITS",
    "Facial nerve terminal branches",
    "Cervical dermatomes — C6, C7, C8",
    "Brachial plexus — five levels",
    "Acute pancreatitis — the 2-of-3 rule",
    "Immunoglobulin classes — MAGE-D",
  ];
  for (const title of titles) assert.ok(migration.includes(title), "missing demo title: " + title);
  assert.equal((migration.match(/ARRAY\['/g) || []).length, 7);
  assert.equal((migration.match(/https:\/\//g) || []).length, 7);
  assert.match(migration, /'CC-BY-SA-4\.0'/);
  assert.match(migration, /'curated_demo_sample'/);
  assert.match(migration, /existing\.title = seed\.title\s+AND existing\.is_demo = true/);
  assert.match(migration, /'published'::public\.mnemonic_status/);
});
