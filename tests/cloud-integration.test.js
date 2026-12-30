import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../MedHooks - Community Mnemonics Hub Prototype.html', import.meta.url), 'utf8');
const cloud = readFileSync(new URL('../backend/supabase-client.js', import.meta.url), 'utf8');
const config = readFileSync(new URL('../backend/supabase-config.js', import.meta.url), 'utf8');
const hardening = readFileSync(new URL('../supabase/migrations/20261230225856_harden_rls_and_published_images.sql', import.meta.url), 'utf8');

test('prototype loads cloud config and adapter before the application script', () => {
  assert.match(html, /backend\/supabase-config\.js/);
  assert.match(html, /type="module" src="\.\/backend\/supabase-client\.js"/);
  assert.ok(html.indexOf('backend/supabase-config.js') < html.indexOf('const { normalizeTagKey }'));
});

test('public browser config uses only the Supabase publishable key', () => {
  assert.match(config, /sb_publishable_/);
  assert.doesNotMatch(config, /service_role|OPENAI_API_KEY|postgres(?:ql)?:\/\//i);
});

test('cloud adapter enforces authenticated submissions and votes', () => {
  assert.match(cloud, /status: 'pending_review'/);
  assert.match(cloud, /author_id: user\.id/);
  assert.match(cloud, /user_id: user\.id/);
  assert.match(cloud, /provider: 'google'/);
  assert.match(cloud, /content_license: 'CC-BY-SA-4\.0'/);
});

test('cloud UI removes demo role controls and guards member actions', () => {
  assert.match(html, /demoRoleControls/);
  assert.match(html, /cloudMode && tab === 'submit' && !cloudUser/);
  assert.match(html, /cloudMode && tab === 'moderator' && state\.role !== 'moderator'/);
  assert.match(html, /cloudApi\.toggleVote/);
});

test('hardening migration removes exposed privileged RPC helpers', () => {
  assert.match(hardening, /create or replace function private\.handle_new_user/);
  assert.match(hardening, /create or replace function private\.is_moderator/);
  assert.match(hardening, /drop function if exists public\.is_moderator/);
  assert.match(hardening, /Authors or moderators update mnemonics/);
  assert.match(hardening, /Published mnemonic images and owners may read/);
});
