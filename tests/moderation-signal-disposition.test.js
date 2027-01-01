import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20270101200000_moderation_signal_disposition_001.sql', import.meta.url), 'utf8');
const cloud = readFileSync(new URL('../backend/supabase-client.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../MedHooks - Community Mnemonics Hub Prototype.html', import.meta.url), 'utf8');
const integration = readFileSync(new URL('../scripts/privacy-postgres-integration.sql', import.meta.url), 'utf8');

test('signal dispositions are moderator-only, reasoned and bound to the exact current screening tuple', () => {
  assert.match(migration, /record_moderation_signal_disposition/);
  assert.match(migration, /security invoker/i);
  assert.match(migration, /private\.is_moderator\(\)/);
  assert.match(migration, /for update/i);
  assert.match(migration, /content_fingerprint/);
  assert.ok(migration.includes('char_length(p_content_fingerprint) <> 71'));
  assert.ok(migration.includes("pg_catalog.left(p_content_fingerprint, 7) <> 'sha256:'"));
  assert.ok(migration.includes("translate(pg_catalog.substr(p_content_fingerprint, 8), '0123456789abcdef', '') <> ''"));
  assert.match(migration, /engine_version/);
  assert.match(migration, /module_version/);
  assert.match(migration, /signal_category/);
  assert.match(migration, /p_outcome is null or p_outcome not in \('confirmed_concern', 'false_positive', 'corrected', 'needs_follow_up'\)/i);
  assert.match(migration, /char_length\(v_reason\) < 8/);
  assert.match(migration, /char_length\(v_reason\) > 1000/);
  assert.match(migration, /insert into public\.moderation_actions/i);
  assert.match(migration, /action_type = 'signal_disposition'/);
  assert.match(migration, /revoke all on function public\.record_moderation_signal_disposition[\s\S]*?from public, anon/i);
  assert.match(migration, /grant execute on function public\.record_moderation_signal_disposition[\s\S]*?to authenticated/i);
  assert.match(migration, /grant execute on function public\.get_moderation_signal_dispositions[\s\S]*?to authenticated/i);
  assert.doesNotMatch(migration, /update public\.mnemonics|delete from public\.mnemonics|update public\.user_roles|insert into public\.reports/i);
});

test('the read RPC returns only the latest disposition matching a current signal snapshot', () => {
  const readFunction = migration.slice(
    migration.indexOf('CREATE OR REPLACE FUNCTION public.get_moderation_signal_dispositions'),
  );
  assert.match(readFunction, /security invoker/i);
  assert.match(readFunction, /private\.is_moderator\(\)/);
  assert.match(readFunction, /jsonb_array_elements/);
  assert.match(readFunction, /policy_version/);
  assert.match(readFunction, /distinct on/i);
  assert.match(readFunction, /a\.created_at desc/i);
  assert.match(readFunction, /a\.after_state->>'content_fingerprint'/);
  assert.match(readFunction, /a\.after_state->>'engine_version'/);
  assert.match(readFunction, /a\.after_state->>'module_version'/);
  assert.match(readFunction, /a\.after_state->>'signal_category'/);
});

test('moderator adapter loads current dispositions and records a reasoned outcome through RPC only', () => {
  assert.match(cloud, /client\.rpc\('get_moderation_signal_dispositions'/);
  assert.match(cloud, /signalDispositions: dispositions\.filter/);
  assert.match(cloud, /async function recordModerationSignalDisposition\(/);
  assert.match(cloud, /client\.rpc\('record_moderation_signal_disposition'/);
  assert.match(cloud, /p_content_fingerprint: contentFingerprint/);
  assert.ok(cloud.includes("/^sha256:[0-9a-f]{64}$/"));
  assert.match(cloud, /p_engine_version: engineVersion/);
  assert.match(cloud, /p_module_version: moduleVersion/);
  assert.match(cloud, /p_signal_category: signalCategory/);
  assert.match(cloud, /recordModerationSignalDisposition,/);
  const recorder = cloud.slice(
    cloud.indexOf('async function recordModerationSignalDisposition'),
    cloud.indexOf('async function runPatrol'),
  );
  assert.doesNotMatch(recorder, /client\.from\('mnemonics'\)\.update|client\.from\('moderation_actions'\)\.insert/);
});

test('moderator UI closes unchanged reviewed signals, keeps follow-up active, and never auto-hides', () => {
  assert.match(html, /function getPostSignalDisposition\(/);
  assert.match(html, /function isPostPolicySignalUnresolved\(/);
  assert.match(html, /return !disposition \|\| disposition\.outcome === 'needs_follow_up'/);
  assert.match(html, /function hasPostAutomatedReviewSignal\(/);
  assert.match(html, /if \(signals\.length\) return signals\.some\(signal => isPostPolicySignalUnresolved/);
  assert.match(html, /confirmed_concern: 'Confirmed concern'/);
  assert.match(html, /false_positive: 'False positive'/);
  assert.match(html, /corrected: 'Corrected'/);
  assert.match(html, /needs_follow_up: 'Needs follow-up'/);
  assert.match(html, /cloudRecordModerationSignalDisposition/);
  assert.match(html, /cloudApi\.recordModerationSignalDisposition/);
  assert.match(html, /does not change post visibility or contributor access/);
  assert.match(html, /Human signal outcome:/);
  assert.match(html, /signal_disposition/);
  assert.doesNotMatch(
    html.slice(html.indexOf('async function cloudRecordModerationSignalDisposition'), html.indexOf('async function cloudModeratePost')),
    /cloudApi\.moderateMnemonic|cloudApi\.issueMemberStrike|cloudApi\.deleteMnemonic/,
  );
});

test('disposable PostgreSQL integration verifies denial, stale-version reopening, stable false-positive suppression and no side effects', () => {
  assert.match(integration, /Non-moderator authenticated user recorded a signal disposition/);
  assert.match(integration, /Signal disposition accepted a too-short rationale/);
  assert.match(integration, /Signal disposition accepted a stale content fingerprint/);
  assert.match(integration, /Signal disposition accepted a stale engine version/);
  assert.match(integration, /Signal disposition accepted a stale module policy version/);
  assert.match(integration, /Signal disposition accepted a category absent from the current screening result/);
  assert.match(integration, /Unchanged reviewed signal was not stably suppressed/);
  assert.match(integration, /A changed content fingerprint incorrectly reused an old signal disposition/);
  assert.match(integration, /A changed module policy version incorrectly reused an old signal disposition/);
  assert.match(integration, /A changed engine version incorrectly reused an old signal disposition/);
  assert.match(integration, /Recording a signal disposition changed visibility or contributor permissions/);
});
