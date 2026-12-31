import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../MedHooks - Community Mnemonics Hub Prototype.html', import.meta.url), 'utf8');
const cloud = readFileSync(new URL('../backend/supabase-client.js', import.meta.url), 'utf8');
const submission = readFileSync(new URL('../supabase/functions/submit-mnemonic/index.ts', import.meta.url), 'utf8');
const report = readFileSync(new URL('../supabase/functions/submit-report/index.ts', import.meta.url), 'utf8');

test('authors can edit their own published or pending mnemonics without broadening ownership', () => {
  const updateStart = submission.indexOf('const update = await admin.from("mnemonics").update(values)');
  assert.notEqual(updateStart, -1, 'edit update query should exist');
  const updateBlock = submission.slice(updateStart, submission.indexOf('if (update.error)', updateStart));
  assert.match(updateBlock, /\.eq\("id", existing\.id\)/);
  assert.match(updateBlock, /\.eq\("author_id", user\.id\)/);
  assert.match(updateBlock, /\.in\("status", \["pending_review", "published"\]\)/);
  assert.doesNotMatch(updateBlock, /\.eq\("status", "pending_review"\)/);
});

test('report explanation length is enforced in the UI and by the server', () => {
  const textarea = html.match(/<textarea id="reportExplanation"[^>]*>/)?.[0] || '';
  assert.match(textarea, /minlength="10"/);
  assert.match(textarea, /maxlength="3000"/);
  assert.match(html, /At least 10 characters \(maximum 3,000\)/);
  assert.match(report, /explanation\.length < 10 \|\| explanation\.length > 3000/);
});

test('report form shows the Edge Function validation message instead of a generic SDK error', () => {
  assert.match(cloud, /if \(error\) throw await readableFunctionError\(error, 'Could not submit report\.'\);/);
  assert.match(cloud, /if \(!data \|\| data\.error\) throw new Error\(data\?\.error \|\| 'Could not submit report\.'\);/);
});
test('private report intake uses only its INSERT grant and does not request row read-back', () => {
  const migration = readFileSync(new URL('../supabase/migrations/20261231014139_secure_report_intake_and_schedule_retention_cleanup.sql', import.meta.url), 'utf8');
  const insertStart = report.indexOf('const inserted = await admin.from("reports").insert({');
  assert.notEqual(insertStart, -1, 'server-side report insert should exist');
  const insertEnd = report.indexOf('if (inserted.error)', insertStart);
  const insertBlock = report.slice(insertStart, insertEnd);
  assert.match(insertBlock, /\.insert\(/);
  assert.doesNotMatch(insertBlock, /\.select\(/);
  assert.match(migration, /GRANT INSERT ON public\.reports TO service_role;/i);
  assert.doesNotMatch(migration, /GRANT SELECT[^;]*ON public\.reports TO service_role/i);
  assert.match(report, /return json\(\{ received: true \}, 200, corsHeaders\);/);
  assert.doesNotMatch(report, /reportId: inserted\.data\.id/);
});
