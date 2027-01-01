import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20261231233354_moderator_direct_actions_and_atomic_audit.sql', import.meta.url), 'utf8');
const cloud = readFileSync(new URL('../backend/supabase-client.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../MedHooks - Community Mnemonics Hub Prototype.html', import.meta.url), 'utf8');
const integration = readFileSync(new URL('../scripts/privacy-postgres-integration.sql', import.meta.url), 'utf8');
const policy = readFileSync(new URL('../docs/moderation-policy.md', import.meta.url), 'utf8');

test('direct moderator actions are atomic, attributable, and independent of community reports', () => {
  assert.match(migration, /moderator_flagged boolean not null default false/);
  assert.match(migration, /moderator_flag_reason text/);
  assert.match(migration, /moderate_mnemonic_with_audit/);
  assert.match(migration, /security invoker/i);
  assert.match(migration, /private\.is_moderator\(\)/);
  assert.match(migration, /length\(trim\(p_reason\)\) < 8/);
  assert.match(migration, /p_action not in \('publish', 'hide', 'remove', 'flag', 'unflag'\)/);
  assert.match(migration, /p_report_id uuid default null/);
  assert.match(migration, /r\.id = p_report_id and r\.mnemonic_id = p_mnemonic_id/);
  assert.match(migration, /update public\.mnemonics[\s\S]*?insert into public\.moderation_actions/);
  assert.match(migration, /before_state, after_state/);
  assert.match(migration, /revoke all on function public\.moderate_mnemonic_with_audit[\s\S]*?from public, anon/i);
  assert.match(migration, /grant execute on function public\.moderate_mnemonic_with_audit[\s\S]*?to authenticated/i);
});

test('cloud adapter uses the atomic moderation RPC and exposes the moderator library and audit', () => {
  assert.match(cloud, /async function getModeratorLibrary\(\)/);
  assert.match(cloud, /async function getModeratorAuditLog\(\)/);
  assert.match(cloud, /client\.rpc\('moderate_mnemonic_with_audit'/);
  assert.match(cloud, /p_report_id: reportId/);
  const moderateFunction = cloud.slice(cloud.indexOf('async function moderateMnemonic'), cloud.indexOf('async function resolveReport'));
  assert.doesNotMatch(moderateFunction, /client\.from\('moderation_actions'\)\.insert/);
});

test('moderator can search any post and flag, hide, remove, restore, or unflag with a reason', () => {
  assert.match(html, /id="modTabContent"/);
  assert.match(html, /id="moderatorPostSearch"/);
  assert.match(html, /getModeratorLibrary\(\)/);
  assert.match(html, /Flag for moderator follow-up/);
  assert.ok(html.includes("\\'flag\\'"));
  assert.ok(html.includes("\\'hide\\'"));
  assert.ok(html.includes("\\'remove\\'"));
  assert.ok(html.includes("\\'publish\\'"));
  assert.match(html, /cloudConfirmModerationAction/);
  assert.match(html, /Reason \(required\)/);
  assert.match(html, /8–1000 characters/);
  assert.match(html, /Direct action · no report/);
  assert.match(html, /getModeratorAuditLog\(\)/);
});

test('disposable PostgreSQL integration exercises direct moderation and rejects non-moderators', () => {
  assert.match(integration, /Synthetic direct moderator flag for review/);
  assert.match(integration, /report_id IS NULL AND action_type = 'mnemonic_flag'/);
  assert.match(integration, /Direct moderation created a community report/);
  assert.match(integration, /Direct hide action did not hide the post/);
  assert.match(integration, /Direct unflag action did not clear the flag/);
  assert.match(integration, /Direct remove action did not soft-remove the post/);
  assert.match(integration, /Non-moderator authenticated user invoked direct moderation RPC/);
});

test('moderation policy distinguishes moderator-originated actions from community reports', () => {
  assert.match(policy, /Direct moderator actions/);
  assert.match(policy, /do not create a community report/i);
  assert.match(policy, /does not hide the post or change its public visibility/i);
  assert.match(policy, /8–1000 characters/);
});


test('moderator can flag a browse card in one click without interrupting the active tag patrol', () => {
  assert.match(html, /cloudQuickFlagPost\(\$\{htmlJsArg\(m\.id\)\}, this\)/);
  assert.match(html, /Flagged during moderator browsing patrol for later review/);
  assert.match(html, /Added to the top of Manage posts/);
  const quickFlag = html.slice(html.indexOf('async function cloudQuickFlagPost'), html.indexOf('async function cloudOpenReportedPost'));
  assert.match(quickFlag, /moderateMnemonic\(id, 'flag',[\s\S]*?, null\)/);
  assert.doesNotMatch(quickFlag, /(?:await\s+)?(?:refreshCloudContent|renderBrowse|switchTab)\s*\(/);
  const managedRenderer = html.slice(html.indexOf('function renderCloudModeratorContentResults'), html.indexOf('async function renderCloudModeratorContent'));
  assert.match(managedRenderer, /Number\(Boolean\(b\.moderatorFlagged\)\) - Number\(Boolean\(a\.moderatorFlagged\)\)/);
});
