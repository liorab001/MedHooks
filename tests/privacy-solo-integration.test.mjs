import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const html = read("MedHooks - Community Mnemonics Hub Prototype.html");
const storage = read("storage-utils.js");
const cloud = read("backend/supabase-client.js");
const submit = read("supabase/functions/submit-mnemonic/index.ts");
const migration = read("supabase/migrations/20270102153833_privacy_anon_image_storage_owner_paths.sql");

test("cloud mode never persists or hydrates cloud collections through the legacy local cache", () => {
  assert.match(html, /async function persistAppState\(\)\s*\{\s*if \(cloudMode\) return \{ persisted: false, backend: 'cloud' \}/);
  assert.match(html, /async function hydrateAppState\(\)\s*\{\s*if \(cloudMode\) return \{ snapshot: null, backend: 'cloud' \}/);
  assert.match(html, /Fail closed: never load cloud data if legacy local persistence cannot be cleared/);
});

test("sign-out and account deletion clear local cloud state and fail visibly on cleanup errors", () => {
  assert.match(storage, /Could not clear all local persistence stores/);
  assert.match(html, /SIGNED_OUT[\s\S]*?storageClient\.clearAll\(\)\.catch/);
  assert.match(html, /cloudSignOutInProgress = true/);
  assert.match(html, /cloudAccountDeletionInProgress = true/);
  assert.match(html, /await storageClient\.clearAll\(\);[\s\S]*?Account was deleted, but local browser cache cleanup failed/);
});

test("moderator navigation is hidden until the current identity resolves to an active moderator", () => {
  assert.match(html, /const canModerate = cloudMode && Boolean\(cloudUser\?\.id\) && \['moderator', 'admin'\]\.includes\(cloudRole\?\.role\)/);
  assert.match(html, /cloudMode = true;[\s\S]*?state\.role = 'student';[\s\S]*?cloudRole = null;/);
  assert.match(html, /state\.role = 'student';[\s\S]*?cloudRole = null;[\s\S]*?updateCloudAuthUI\(\)/);
});

test("cloud-mode local backup/import/reset controls cannot expose server data", () => {
  assert.match(html, /Local demo backups are unavailable in cloud mode/);
  assert.match(html, /Local demo backups cannot be imported in cloud mode/);
  assert.match(html, /Local demo data cannot be reset in cloud mode/);
  assert.match(html, /Local demo backup and reset tools are unavailable in cloud mode/);
});

test("new uploads use identity-independent keys and the server verifies Storage ownership", () => {
  assert.match(cloud, /const path = 'images\/' \+ crypto\.randomUUID\(\) \+ '\.webp'/);
  assert.doesNotMatch(cloud, /userId \+ '\/' \+ crypto\.randomUUID/);
  assert.match(submit, /safeNewUploadPath = \/\^images\\\//);
  assert.match(submit, /admin\.rpc\(\s*"medhooks_storage_object_owner_matches"/);
  assert.doesNotMatch(submit, /admin\.schema\("storage"\)/);
});

test("privacy migration preserves Solo direct-write throttle and moderation safeguards", () => {
  assert.match(migration, /interval '10 minutes'/);
  assert.match(migration, /NEW\.status := 'pending_review'/);
  assert.match(migration, /NEW\.is_demo := false/);
  assert.match(migration, /NEW\.ai_moderation_flagged := false/);
  assert.match(migration, /NEW\.license_accepted_at := NULL/);
  assert.match(migration, /NEW\.legacy_rights_reconfirmed_at := NULL/);
  assert.match(migration, /owner_id = NEW\.author_id::text/);
  assert.match(migration, /TG_OP = 'INSERT' OR NEW\.image_path IS DISTINCT FROM OLD\.image_path/);
  assert.match(migration, /CREATE POLICY "Published mnemonic images and owners may read"/);
  assert.match(migration, /REVOKE ALL ON FUNCTION private\.is_mnemonic_image_owner\(text\) FROM PUBLIC, anon, authenticated;\s*--[\s\S]*?GRANT EXECUTE ON FUNCTION private\.is_mnemonic_image_owner\(text\) TO anon, authenticated;/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.medhooks_storage_object_owner_matches/);
  assert.match(migration, /AS \$function\$[\s\S]*?FROM storage\.objects AS o[\s\S]*?\$function\$;/);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.medhooks_storage_object_owner_matches\(text, uuid\)\s+FROM PUBLIC, anon, authenticated;\s+GRANT EXECUTE ON FUNCTION public\.medhooks_storage_object_owner_matches\(text, uuid\)\s+TO service_role;/);
});

const publishedProjectionGrant = read("supabase/migrations/20270102161000_grant_service_role_read_published_mnemonics.sql");

test("trusted maintenance workflow can verify published projection without widening client access", () => {
  assert.match(publishedProjectionGrant, /GRANT SELECT ON TABLE public\.published_mnemonics TO service_role;/);
  assert.doesNotMatch(publishedProjectionGrant, /GRANT SELECT ON TABLE public\.published_mnemonics TO (?:PUBLIC|anon|authenticated)/);
});

const imageFinalizer = read("scripts/finalize-image-path-migration.mjs");

test("image finalizer inventories nested Storage folders before cleanup", () => {
  assert.match(imageFinalizer, /const prefixes = \["images", active\.author\]/);
  assert.match(imageFinalizer, /Storage list is folder-scoped/);
  assert.match(imageFinalizer, /name: `\$\{prefix\}\/\$\{row\.name\}`/);
});
