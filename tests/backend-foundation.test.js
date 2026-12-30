import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20261230225445_initial_medhooks_backend.sql', import.meta.url), 'utf8');
const authClient = readFileSync(new URL('../backend/supabase-client.js', import.meta.url), 'utf8');
const moderation = readFileSync(new URL('../supabase/functions/ai-moderate/index.ts', import.meta.url), 'utf8');
const setup = readFileSync(new URL('../docs/backend-setup.md', import.meta.url), 'utf8');

test('authorization roles are separated from public profile data', () => {
  const profileTable = migration.slice(migration.indexOf('create table public.profiles'), migration.indexOf('create table public.user_roles'));
  assert.doesNotMatch(profileTable, /role public\.medhooks_role|is_suspended|posting_blocked/);
  assert.match(migration, /create table public\.user_roles/);
  assert.match(migration, /alter table public\.user_roles enable row level security/);
  assert.doesNotMatch(migration, /Moderators manage role state/);
});

test('public mnemonic reads are restricted to published rows or owner/moderator', () => {
  assert.match(migration, /status = 'published' or author_id = auth\.uid\(\) or public\.is_moderator\(\)/);
  assert.match(migration, /status = 'pending_review'/);
  assert.match(migration, /Members vote once on published posts/);
});

test('Google OAuth helper never asks for or embeds a server secret', () => {
  assert.match(authClient, /provider: 'google'/);
  assert.match(authClient, /signInWithOAuth/);
  assert.match(authClient, /MEDHOOKS_SUPABASE_CONFIG/);
  assert.doesNotMatch(authClient, /service_role|OPENAI_API_KEY/);
});

test('AI moderation uses the moderation endpoint and is not ban authority', () => {
  assert.match(moderation, /api\.openai\.com\/v1\/moderations/);
  assert.match(moderation, /omni-moderation-latest/);
  assert.match(moderation, /does NOT determine copyright ownership, medical accuracy, or user bans/);
  assert.doesNotMatch(moderation, /\/v1\/responses|\/v1\/chat\/completions/);
});

test('setup guide keeps server secrets out of browser configuration', () => {
  assert.match(setup, /Never use the service-role key in the frontend/);
  assert.match(setup, /OPENAI_API_KEY/);
  assert.match(setup, /current single-file prototype/);
});
