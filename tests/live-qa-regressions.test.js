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
