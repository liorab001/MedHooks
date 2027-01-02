import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const recovery = read("../supabase/migrations/20261231205306_add_anonymous_post_recovery_codes.sql");
const accountDeletion = read("../supabase/migrations/20261231191303_account_deletion_and_license_acceptance.sql");
const deleteFunction = read("../supabase/functions/delete-account/index.ts");
const reportFunction = read("../supabase/functions/submit-report/index.ts");
const outboxMigration = read("../supabase/migrations/20261231220055_add_moderation_notification_outbox.sql");
const reportPrivacyMigration = read("../supabase/migrations/20261231220120_erase_reporter_contact_after_resolution.sql");
const notificationWorker = read("../supabase/functions/process-moderation-notifications/index.ts");
const prototype = read("../MedHooks - Community Mnemonics Hub Prototype.html");
const adapter = read("../backend/supabase-client.js");
const storageUtils = read("../storage-utils.js");
const postgresIntegration = read("../scripts/privacy-postgres-integration.sql");
const restoreRunner = read("../scripts/run-restore-drill.mjs");
const taskflow = read("../docs/TASKS.md");

function between(source, start, end) {
  const from = source.indexOf(start);
  assert.notEqual(from, -1, `missing source marker: ${start}`);
  const to = source.indexOf(end, from + start.length);
  assert.notEqual(to, -1, `missing end marker: ${end}`);
  return source.slice(from, to);
}

test("image provider disclosure matches the production privacy boundary", () => {
  assert.ok(prototype.includes("OpenAI's Moderation API receives only the mnemonic title, hook and explanation for text safety screening; uploaded image bytes and image-derived OCR text are not sent to OpenAI. Images use local screening hints and remain private/pending until a human moderator approves them."));
  assert.doesNotMatch(prototype, /OpenAI's Moderation API receives the mnemonic title, hook, explanation and an eligible uploaded image/i);
  const parityTask = taskflow.split("\n").find((line) => line.startsWith("| IMAGE-PRODUCTION-PRIVACY-PARITY-001 |"));
  assert.ok(parityTask, "production privacy parity remains a tracked P0 task");
  assert.match(parityTask, /\| M-04 \| P0 \|/);
  assert.ok(parityTask.includes("Complete: production submit v19 / patrol v22 deployed and verified"));

  assert.ok(taskflow.includes("Text-only Moderations; external image vision disabled; every image remains private/pending until audited human approval."));

});

test("recovery tables persist only opaque token/hash and exact post mapping, with no identity columns", () => {
  const tokenTable = between(recovery, "create table if not exists public.anonymous_post_recovery_tokens", ");");
  const itemTable = between(recovery, "create table if not exists public.anonymous_post_recovery_items", ");");

  assert.match(tokenTable, /id uuid primary key/);
  assert.match(tokenTable, /code_hash text not null unique/);
  assert.match(tokenTable, /revoked_at timestamptz/);
  assert.doesNotMatch(tokenTable, /user_id|profile_id|email|name|phone|ip_address|device|username/i);
  assert.match(itemTable, /token_id uuid not null/);
  assert.match(itemTable, /mnemonic_id uuid not null/);
  assert.match(itemTable, /primary key \(token_id, mnemonic_id\)/);
  assert.doesNotMatch(itemTable, /user_id|profile_id|email|name|phone|ip_address|device|username/i);

  assert.match(recovery, /ALTER TABLE public\.anonymous_post_recovery_tokens ENABLE ROW LEVEL SECURITY/i);
  assert.match(recovery, /ALTER TABLE public\.anonymous_post_recovery_items ENABLE ROW LEVEL SECURITY/i);
  assert.match(recovery, /REVOKE ALL ON public\.anonymous_post_recovery_tokens, public\.anonymous_post_recovery_items FROM public, anon, authenticated/i);
  assert.match(recovery, /GRANT ALL ON public\.anonymous_post_recovery_tokens, public\.anonymous_post_recovery_items TO service_role/i);
});

test("recovery creation uses account ID only for transient ownership/eligibility validation", () => {
  const storeFunction = between(
    recovery,
    "create or replace function public.store_anonymous_post_recovery",
    "revoke all on function public.store_anonymous_post_recovery",
  );
  assert.match(storeFunction, /auth\.role\(\) is distinct from 'service_role'/i);
  assert.match(storeFunction, /m\.author_id = p_user_id/i);
  assert.match(storeFunction, /m\.id = any\(p_post_ids\)/i);
  assert.match(storeFunction, /m\.status = 'published'/i);
  assert.match(storeFunction, /m\.content_license = 'CC-BY-SA-4\.0'/i);
  assert.match(storeFunction, /not m\.ai_moderation_flagged/i);
  assert.match(storeFunction, /not m\.copyright_risk_flagged/i);
  assert.match(storeFunction, /valid_count <> cardinality\(p_post_ids\)/i);
  assert.match(storeFunction, /insert into public\.anonymous_post_recovery_tokens\(code_hash\) values \(p_code_hash\)/i);
  assert.match(storeFunction, /insert into public\.anonymous_post_recovery_items\(token_id, mnemonic_id\)/i);
  assert.doesNotMatch(storeFunction, /insert into public\.anonymous_post_recovery_tokens\([^)]*user_id/i);
  assert.doesNotMatch(storeFunction, /insert into public\.anonymous_post_recovery_items\([^)]*user_id/i);
  assert.match(recovery, /REVOKE ALL ON FUNCTION public\.store_anonymous_post_recovery\(uuid,text,uuid\[\]\) FROM public, anon, authenticated/i);
  assert.match(recovery, /GRANT EXECUTE ON FUNCTION public\.store_anonymous_post_recovery\(uuid,text,uuid\[\]\) TO service_role/i);
});

test("recovery verification accepts only code hash plus exact mnemonic ID and does not consult account identity", () => {
  const verifyFunction = between(
    recovery,
    "create or replace function public.verify_anonymous_post_recovery",
    "revoke all on function public.verify_anonymous_post_recovery",
  );
  assert.match(verifyFunction, /p_code_hash text, p_mnemonic_id uuid/i);
  assert.match(verifyFunction, /t\.code_hash = p_code_hash/i);
  assert.match(verifyFunction, /t\.revoked_at is null/i);
  assert.match(verifyFunction, /i\.mnemonic_id = p_mnemonic_id/i);
  assert.match(verifyFunction, /i\.token_id = t\.id/i);
  assert.doesNotMatch(verifyFunction, /user_id|profile_id|email|auth\.uid\(\)|auth\.users/i);
  assert.match(recovery, /REVOKE ALL ON FUNCTION public\.verify_anonymous_post_recovery\(text,uuid\) FROM public, anon, authenticated/i);
  assert.match(recovery, /GRANT EXECUTE ON FUNCTION public\.verify_anonymous_post_recovery\(text,uuid\) TO service_role/i);
});

test("account deletion creates recovery mapping before identity deletion and anonymizes retained content", () => {
  assert.match(deleteFunction, /admin\.rpc\("store_anonymous_post_recovery",\s*\{\s*p_user_id:\s*userData\.user\.id/);
  assert.match(deleteFunction, /p_code_hash:\s*codeHash/);
  assert.match(deleteFunction, /p_post_ids:\s*keepPublishedPostIds/);
  assert.ok(deleteFunction.indexOf('admin.rpc("store_anonymous_post_recovery"') < deleteFunction.indexOf("admin.auth.admin.deleteUser"));
  assert.match(accountDeletion, /SET author_id = NULL,\s*is_anonymous = true,\s*image_path = NULL/i);
  assert.match(accountDeletion, /m\.author_id = p_user_id[\s\S]*?m\.status = 'published'[\s\S]*?m\.content_license = 'CC-BY-SA-4\.0'/i);
  assert.match(accountDeletion, /REVOKE ALL ON FUNCTION public\.prepare_medhooks_account_deletion\(uuid, boolean\)[\s\S]*?TO service_role/i);
});

test("account deletion honors the explicit published-post choice", () => {
  assert.match(prototype, /id="deleteAllPublishedPosts" type="checkbox" checked/);
  assert.match(deleteFunction, /keepPublishedPosts\?: unknown/);
  assert.match(deleteFunction, /typeof body\.keepPublishedPosts !== "boolean"/);
  const selection = between(
    deleteFunction,
    "if (body.keepPublishedPosts === true)",
    "// Remove every object under the account's private folder",
  );
  assert.match(selection, /admin\.from\("mnemonics"\)/);
  assert.match(selection, /keepPublishedPostIds\.push\(post\.id\)/);
  assert.match(deleteFunction, /if \(keepPublishedPostIds\.length > 0\)/);
  assert.match(deleteFunction, /p_keep_post_ids: keepPublishedPostIds/);
  assert.match(deleteFunction, /p_confirm_legacy_post_ids: \[\]/);
  assert.match(deleteFunction, /Crockford-style Base32/);
  assert.match(deleteFunction, /new Uint8Array\(12\)/);
  assert.match(deleteFunction, /html: `<!doctype html>/);
});

test("report intake validates a session if present but never stores the reporter Auth user ID", () => {
  assert.match(reportFunction, /reporter_user_id:\s*null/);
  assert.doesNotMatch(reportFunction, /reporter_user_id:\s*(?:user|data\.user|userData)\.id/);
  assert.doesNotMatch(reportFunction, /reporterUserId\s*=\s*data\.user\.id/);
  assert.match(reportFunction, /recovery_token_id:\s*recoveryTokenId/);
  assert.ok(reportFunction.includes("MH-[A-HJ-NP-Z2-9]{4}(?:-[A-HJ-NP-Z2-9]{4}){2}|MH-[0-9A-F]{64}"), "report intake must accept current Crockford codes and previously issued 64-hex recovery codes");
  assert.ok(reportFunction.includes("body.recoveryCode.trim().toUpperCase()"), "recovery-code hashing must use the normalized submitted code");
});

test("report resolution queues only minimal outcome metadata then erases case contact and explanation", () => {
  const trigger = between(
    reportPrivacyMigration,
    "CREATE OR REPLACE FUNCTION private.enqueue_report_resolution_notification()",
    "REVOKE ALL ON FUNCTION private.enqueue_report_resolution_notification()",
  );
  assert.match(trigger, /NEW\.status::text NOT IN \('dismissed', 'action_taken', 'duplicate'\)/i);
  assert.match(trigger, /recipient := lower\(btrim\(coalesce\(NEW\.reporter_email/i);
  assert.match(trigger, /INSERT INTO public\.moderation_notification_outbox[\s\S]*?recipient[\s\S]*?NEW\.id[\s\S]*?NEW\.mnemonic_id/i);
  assert.match(trigger, /'status', NEW\.status::text/i);
  assert.match(trigger, /'post_reference', NEW\.post_reference/i);
  assert.match(trigger, /'reason_code', NEW\.reason_code/i);
  assert.doesNotMatch(trigger, /'explanation'|'reporter_name'|'reporter_email'/i);
  assert.match(trigger, /SET reporter_name = NULL,\s*reporter_email = NULL,\s*reporter_user_id = NULL,\s*explanation =/i);
});

test("report contact and outbox recipient retention limits remain bounded", () => {
  assert.match(reportPrivacyMigration, /recipient_email = NULL[\s\S]*?created_at < now\(\) - interval '7 days'/i);
  assert.match(reportPrivacyMigration, /reporter_name = NULL,[\s\S]*?reporter_email = NULL,[\s\S]*?reporter_user_id = NULL[\s\S]*?status = 'pending'[\s\S]*?interval '12 months'/i);
  assert.match(reportPrivacyMigration, /status <> 'pending'[\s\S]*?interval '24 months'/i);
  assert.match(reportPrivacyMigration, /moderation_actions[\s\S]*?interval '24 months'/i);
  assert.match(reportPrivacyMigration, /report_rate_limits[\s\S]*?interval '24 hours'/i);
  assert.match(reportPrivacyMigration, /status IN \('sent', 'failed'\)[\s\S]*?interval '90 days'/i);
});

test("notification outbox and worker remain server-only and clear recipient after terminal delivery", () => {
  assert.match(outboxMigration, /ALTER TABLE public\.moderation_notification_outbox ENABLE ROW LEVEL SECURITY/i);
  assert.match(outboxMigration, /REVOKE ALL ON public\.moderation_notification_outbox FROM PUBLIC, anon, authenticated/i);
  assert.match(outboxMigration, /GRANT SELECT, UPDATE ON public\.moderation_notification_outbox TO service_role/i);
  assert.match(notificationWorker, /recipient_email:\s*null/);
  assert.match(notificationWorker, /status:\s*"sent"[\s\S]*?recipient_email:\s*null/);
  assert.doesNotMatch(notificationWorker, /console\.(?:log|error)\([^)]*recipient_email/);
});


test("disposable PostgreSQL privacy integration exercises real grants, RLS, recovery scope, report lifecycle, and rollback", () => {
  assert.match(restoreRunner, /assertLocalOnly\(dbUrl, "RESTORE_DRILL_DB_URL"\)/);
  assert.match(restoreRunner, /privacy-postgres-integration\.sql/);
  assert.match(restoreRunner, /"migration", "repair"/);
  assert.match(restoreRunner, /"migration", "up", "--local"/);
  assert.match(restoreRunner, /migration-history\.txt/);
  assert.match(restoreRunner, /BACKUP_SOURCE_RUN_ID/);
  assert.match(restoreRunner, /"--yes"/);
  assert.match(restoreRunner, /Reconstructed/);
  assert.match(restoreRunner, /missingLocalMigrations/);
  assert.match(restoreRunner, /Expected 4 current privacy tables after local migration catch-up/);
  assert.match(postgresIntegration, /BEGIN;/);
  assert.match(postgresIntegration, /ROLLBACK;\s*$/);
  assert.match(postgresIntegration, /has_table_privilege\('anon'/);
  assert.match(postgresIntegration, /has_function_privilege\('authenticated'/);
  assert.match(postgresIntegration, /verify_anonymous_post_recovery\(v_hash, v_post\)/);
  assert.match(postgresIntegration, /Recovery token incorrectly authorized a post outside its exact mapping/);
  assert.match(postgresIntegration, /contributor-removal report did not retain the exact recovery token link/i);
  assert.match(postgresIntegration, /Reporter contact details and explanation erased/);
  assert.match(postgresIntegration, /recipient_retention_expired/);
  assert.match(postgresIntegration, /Twelve-month unresolved report contact cleanup failed/);
  assert.match(postgresIntegration, /Twenty-four-month resolved report cleanup failed/);
  assert.match(postgresIntegration, /Non-moderator authenticated user can read report rows under RLS/);
});


test("login and contribution activity feedback is accessible and reduced-motion aware", () => {
  assert.ok(prototype.includes('id="activityLoadingOverlay"'));
  assert.ok(prototype.includes("overflow:hidden;overscroll-behavior:none"));
  assert.ok(prototype.includes("html.mh-loading-active,html.mh-loading-active body{height:100%;overflow:hidden!important;overscroll-behavior:none}"));
  assert.ok(prototype.includes("document.documentElement.classList.add('mh-loading-active')"));
  assert.ok(prototype.includes("document.documentElement.classList.remove('mh-loading-active')"));
  assert.ok(prototype.includes("calc((100dvh - 40px)*1.666667)"));
  assert.ok(prototype.includes('id="activityLoadingTitle"'));
  assert.ok(prototype.includes('prefers-reduced-motion:reduce'));
  assert.ok(prototype.includes('id="mhHookMotion"'));
  assert.ok(prototype.includes('id="mhEcgPulse"'));
  assert.ok(prototype.includes('id="mhDroplets"'));
  assert.ok(prototype.includes('window.MedHooksLoaderAnimation?.start()'));
  assert.ok(prototype.includes('window.MedHooksLoaderAnimation?.stop()'));
  assert.ok(prototype.includes('prefers-reduced-motion:reduce'));
  assert.match(prototype, /if \(event === 'SIGNED_IN'\) \{[\s\S]*?startAuthLoading\(\);/);
  assert.ok(prototype.includes("setActivityLoadingState('auth','slow')"));
  assert.ok(prototype.includes("setActivityLoadingState('auth','error')"));
  assert.ok(prototype.includes("retryCloudIdentityLoad"));
  assert.ok(prototype.includes("dismissAuthLoading"));
  assert.ok(prototype.includes("cloudApi.saveMnemonic(payload,cloudUser,(stage)"));
  assert.ok(prototype.includes("cloudSubmissionInFlight"));
  assert.ok(adapter.includes("async function saveMnemonic(payload, user, onStage)"));
  assert.ok(adapter.includes("reportStage('uploading-image')"));
  assert.ok(adapter.includes("reportStage('server-review')"));
  assert.ok(adapter.includes("reportStage('saved')"));
});


test("public privacy notice reflects Israel-first international operation without overclaiming GDPR scope", () => {
  assert.ok(prototype.includes("MedHooks is initially focused on Israeli medical students and welcomes international students."));
  assert.ok(prototype.includes("The 16+ minimum is a platform eligibility rule, not a statement that 16 is the legal age in every country."));
  assert.ok(prototype.includes("Privacy Protection Authority (PPA)"));
  assert.ok(prototype.includes("GDPR rights apply where the GDPR's territorial scope is met"));
  assert.ok(prototype.includes("Netlify is retained only as an optional backup deployment"));
  assert.ok(prototype.includes("Vendor data-processing terms and transfer safeguards are being reviewed and documented"));
  assert.doesNotMatch(prototype, /Czech Office for Personal Data Protection/);
});


test("cloud sign-out clears moderator state and cache cleanup fails closed", () => {
  const signOutHandler = between(
    prototype,
    "if (event === 'SIGNED_OUT')",
    "if (state.activeTab === 'profile' || state.activeTab === 'moderator')",
  );
  assert.match(signOutHandler, /storageClient\.clearAll\(\)\.catch/);
  assert.match(signOutHandler, /state\.mnemonics = \[\]/);
  assert.match(signOutHandler, /state\.reports = \[\]/);
  assert.match(signOutHandler, /state\.auditLog = \[\]/);
  assert.match(signOutHandler, /state\.authorStrikes = \{\}/);
  assert.match(signOutHandler, /cloudReports = \[\]/);
  assert.match(signOutHandler, /cloudModeratorPosts = \[\]/);

  const cloudStartup = between(prototype, "async function initializeCloudMode()", "async function cloudSignOut()");
  assert.match(cloudStartup, /Fail closed/);
  assert.match(cloudStartup, /await storageClient\.clearAll\(\)/);
  assert.match(cloudStartup, /Cloud data was not loaded/);

  assert.match(storageUtils, /if \(errors\.length\)[\s\S]*?throw new Error\("Could not clear all local persistence stores:/);
});


test("moderator navigation is hidden immediately across cloud account transitions", () => {
  const authUi = between(prototype, "function updateCloudAuthUI()", "async function refreshCloudContent()");
  assert.match(authUi, /const canModerate = cloudMode && state\.role === 'moderator'/);
  assert.match(authUi, /document\.querySelectorAll\('\.mod-nav-btn'\)/);
  assert.match(authUi, /sidebarModeratorButton\.classList\.toggle\('hidden', !canModerate\)/);
  assert.match(authUi, /if \(!canModerate && state\.activeTab === 'moderator'\) switchTab\('browse'\)/);

  const authTransitions = between(prototype, "cloudAuthUnsubscribe = cloudApi.onAuthStateChange", "// INITIAL_SESSION is handled");
  assert.match(authTransitions, /if \(event === 'SIGNED_IN'\)[\s\S]*?state\.role = 'student'[\s\S]*?cloudRole = null[\s\S]*?updateCloudAuthUI\(\)/);
  assert.match(authTransitions, /if \(event === 'SIGNED_OUT'\)[\s\S]*?state\.role = 'student'[\s\S]*?cloudRole = null[\s\S]*?cloudUser = null[\s\S]*?updateCloudAuthUI\(\)/);
});
