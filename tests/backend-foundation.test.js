import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20261230225445_initial_medhooks_backend.sql', import.meta.url), 'utf8');
const authClient = readFileSync(new URL('../backend/supabase-client.js', import.meta.url), 'utf8');
const legacyModeration = readFileSync(new URL('../supabase/functions/ai-moderate/index.ts', import.meta.url), 'utf8');
const submission = readFileSync(new URL('../supabase/functions/submit-mnemonic/index.ts', import.meta.url), 'utf8');
const setup = readFileSync(new URL('../docs/backend-setup.md', import.meta.url), 'utf8');
const moderationTestConfig = readFileSync(new URL('../supabase/functions/_shared/moderation-test-config.mjs', import.meta.url), 'utf8');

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

test('server submission endpoint performs safety screening without trusting browser state', () => {
  assert.match(submission, /resolveOpenAIModerationsEndpoint/);
  assert.match(submission, /fetch\(moderationEndpoint,/);
  assert.doesNotMatch(submission, /api\.openai\.com\/v1\/moderations/);
  assert.match(moderationTestConfig, /DEFAULT_OPENAI_MODERATIONS_ENDPOINT = "https:\/\/api\.openai\.com\/v1\/moderations"/);
  assert.match(submission, /omni-moderation-latest/);
  assert.match(submission, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(submission, /const autoPublishEnabled = true/);
  assert.match(submission, /moderationStatus === "complete" && !flagged && imageSafeToPublish/);
  assert.doesNotMatch(submission, /body\.status|body\.ai_moderation_flagged/);
});

test('legacy standalone moderation endpoint is retired', () => {
  assert.match(legacyModeration, /retired/);
  assert.match(legacyModeration, /status: 410/);
});

test('setup guide keeps server secrets out of browser configuration', () => {
  assert.match(setup, /Never use the service-role key in the frontend/);
  assert.match(setup, /OPENAI_API_KEY/);
  assert.match(setup, /current single-file prototype/);
});
