import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const html = readFileSync(new URL('../MedHooks - Community Mnemonics Hub Prototype.html', import.meta.url), 'utf8');
const cloud = readFileSync(new URL('../backend/supabase-client.js', import.meta.url), 'utf8');
const config = readFileSync(new URL('../backend/supabase-config.js', import.meta.url), 'utf8');
const hardening = readFileSync(new URL('../supabase/migrations/20261230225856_harden_rls_and_published_images.sql', import.meta.url), 'utf8');
const grants = readFileSync(new URL('../supabase/migrations/20261230230427_grant_api_table_access.sql', import.meta.url), 'utf8');
const unsafePrivileges = readFileSync(new URL('../supabase/migrations/20261231010642_revoke_unsafe_table_privileges.sql', import.meta.url), 'utf8');
const defaultPrivilegeHardening = readFileSync(new URL('../supabase/migrations/20261231122431_revoke_default_structural_privileges.sql', import.meta.url), 'utf8');
const votePrivacy = readFileSync(new URL('../supabase/migrations/20261231010734_hide_individual_votes_behind_aggregates.sql', import.meta.url), 'utf8');
const voteOwnerPrivacy = readFileSync(new URL('../supabase/migrations/20261231010915_limit_vote_reads_to_aggregates_and_owner.sql', import.meta.url), 'utf8');
const anonymousPrivacy = readFileSync(new URL('../supabase/migrations/20261231011302_mask_anonymous_author_ids_from_public_reads.sql', import.meta.url), 'utf8');
const projectionPrivacy = readFileSync(new URL('../supabase/migrations/20261231012156_replace_security_definer_browse_view_with_sanitized_table.sql', import.meta.url), 'utf8');
const voteProjection = readFileSync(new URL('../supabase/migrations/20261231012229_replace_public_vote_rpc_with_sanitized_count_table.sql', import.meta.url), 'utf8');
const demoMigration = readFileSync(new URL('../supabase/migrations/20261231091310_add_demo_flag_and_expand_sample_library.sql', import.meta.url), 'utf8');
const submitFunction = readFileSync(new URL('../supabase/functions/submit-mnemonic/index.ts', import.meta.url), 'utf8');
const reportFunction = readFileSync(new URL('../supabase/functions/submit-report/index.ts', import.meta.url), 'utf8');
const reportMigration = readFileSync(new URL('../supabase/migrations/20261231014139_secure_report_intake_and_schedule_retention_cleanup.sql', import.meta.url), 'utf8');
const reportRetentionFix = readFileSync(new URL('../supabase/migrations/20261231122440_preserve_unresolved_report_retention.sql', import.meta.url), 'utf8');
const backupWorkflow = readFileSync(new URL('../.github/workflows/backup.yml', import.meta.url), 'utf8');
const backupStorage = readFileSync(new URL('../scripts/backup-storage.mjs', import.meta.url), 'utf8');
const restoreStorage = readFileSync(new URL('../scripts/restore-storage.mjs', import.meta.url), 'utf8');
const backupVerifier = readFileSync(new URL('../scripts/verify-backup.mjs', import.meta.url), 'utf8');
const backupRunbook = readFileSync(new URL('../docs/backup-and-restore.md', import.meta.url), 'utf8');
const supabaseConfig = readFileSync(new URL('../supabase/config.toml', import.meta.url), 'utf8');
const welcomeEmailFunction = readFileSync(new URL('../supabase/functions/send-welcome-email/index.ts', import.meta.url), 'utf8');
const imagePathMigrationScript = readFileSync(new URL('../scripts/migrate-image-paths-to-identity-independent.mjs', import.meta.url), 'utf8');
const submissionGuard = readFileSync(new URL('../supabase/migrations/20261231011900_force_unverified_member_writes_to_human_review.sql', import.meta.url), 'utf8');
const imagePrivacy = readFileSync(new URL('../supabase/migrations/20261231011339_use_safe_public_view_for_image_access.sql', import.meta.url), 'utf8');
const identityIndependentStorageMigration = readFileSync(new URL('../supabase/migrations/20270102121618_privacy_anon_image_storage_owner_paths.sql', import.meta.url), 'utf8');
const licenseDeletionMigration = readFileSync(new URL('../supabase/migrations/20261231191303_account_deletion_and_license_acceptance.sql', import.meta.url), 'utf8');
const accountErasureCleanupMigration = readFileSync(new URL('../supabase/migrations/20261231191437_complete_account_erasure_cleanup.sql', import.meta.url), 'utf8');
const perPostLegacyConfirmationMigration = readFileSync(new URL('../supabase/migrations/20261231191720_individual_legacy_post_rights_confirmations.sql', import.meta.url), 'utf8');
const accountDeletionFunction = readFileSync(new URL('../supabase/functions/delete-account/index.ts', import.meta.url), 'utf8');
const deleteMnemonicFunction = readFileSync(new URL('../supabase/functions/delete-mnemonic/index.ts', import.meta.url), 'utf8');

test('prototype loads cloud config and adapter before the application script', () => {
  assert.match(html, /backend\/supabase-config\.js/);
  assert.match(html, /type="module" src="\.\/backend\/supabase-client\.js"/);
  assert.ok(html.indexOf('backend/supabase-config.js') < html.indexOf('const { normalizeTagKey }'));
});

test('public browser config uses only public identifiers and never secrets', () => {
  assert.match(config, /sb_publishable_/);
  assert.match(config, /\.apps\.googleusercontent\.com/);
  assert.doesNotMatch(config, /service_role|OPENAI_API_KEY|GOCSPX-|client_secret|postgres(?:ql)?:\/\//i);
});

test('Google Sign-In uses SHA-256 nonce-protected signInWithIdToken, loads GIS on demand only, and keeps narrow CSP', () => {
  assert.match(cloud, /signInWithIdToken\(\{/);
  assert.match(cloud, /crypto\.getRandomValues/);
  assert.match(cloud, /crypto\.subtle\.digest\('SHA-256'/);
  assert.match(cloud, /nonce:\s*hashedNonce/);
  assert.match(cloud, /nonce:\s*rawNonce/);
  assert.match(cloud, /https:\/\/accounts\.google\.com\/gsi\/client/);
  // Privacy/data minimization: GIS script must NOT be eagerly loaded on anonymous page views.
  assert.doesNotMatch(html, /<script[^>]+src=["']https:\/\/accounts\.google\.com\/gsi\/client["']/i);
  // Strict narrow GIS CSP paths:
  assert.match(html, /script-src[^;]*https:\/\/accounts\.google\.com\/gsi\/client/);
  assert.match(html, /frame-src https:\/\/accounts\.google\.com\/gsi\/ https:\/\/challenges\.cloudflare\.com;/);
  assert.match(html, /style-src[^;]*https:\/\/accounts\.google\.com\/gsi\/style/);
  assert.match(html, /connect-src[^;]*https:\/\/accounts\.google\.com\/gsi\//);
  assert.ok(html.includes('id="googleSignInModal"'));
});

test('cloud adapter enforces authenticated submissions and votes', () => {
  assert.match(cloud, /user_id: user\.id/);
  assert.match(cloud, /provider: 'google'/);
  assert.ok(cloud.includes("client.functions.invoke('submit-mnemonic'"));
  assert.ok(submitFunction.includes('author_id: user.id'));
  assert.ok(submitFunction.includes('content_license: "CC-BY-SA-4.0"'));
  assert.ok(submitFunction.includes('body.licenseAccepted !== true'));
  assert.ok(submitFunction.includes('license_accepted_at: now'));
  assert.ok(cloud.includes('licenseAccepted: true'));
  assert.ok(!cloud.includes("client.functions.invoke('ai-moderate'"));
  assert.doesNotMatch(cloud, /ai_moderation_flagged\s*:/);
  assert.doesNotMatch(cloud, /status\s*:\s*'published'/);
  assert.ok(html.includes('AI safety screen flagged:'));
  assert.ok(html.includes('AI safety screen unavailable or incomplete.'));
  assert.ok(html.includes('the image was not fully screened. Manual review required.'));
  assert.ok(cloud.includes("client.from('published_mnemonics')"));
  assert.ok(cloud.includes(".eq('author_id', identity.user.id)"));
  assert.ok(cloud.includes(".eq('status', 'pending_review')"));
  assert.ok(cloud.includes("client.from('published_vote_counts').select('mnemonic_id,vote_count')"));
  assert.ok(cloud.includes(".from('votes').select('mnemonic_id').eq('user_id', identity.user.id)"));
  assert.ok(!cloud.includes('get_my_vote_ids'));
  assert.ok(!cloud.includes('votes(count)'));
});

test('report intake runs through a server endpoint with HMAC rate limits', () => {
  assert.ok(cloud.includes("client.functions.invoke('submit-report'"));
  assert.ok(!cloud.includes("client.from('reports').insert"));
  assert.ok(reportFunction.includes('goodFaithConfirmed !== true'));
  assert.ok(reportFunction.includes('HMAC'));
  assert.ok(reportFunction.includes('cf-connecting-ip'));
  assert.ok(reportFunction.includes('network: { limit: 8, windowSeconds: 3600 }'));
  assert.ok(reportFunction.includes('email: { limit: 10, windowSeconds: 86400 }'));
  assert.ok(reportFunction.includes('p_limit: REPORT_RATE_LIMITS.network.limit'));
  assert.ok(reportFunction.includes('p_limit: REPORT_RATE_LIMITS.email.limit'));
  assert.ok(reportFunction.includes('copyrightWorkDescription'));
  assert.ok(reportFunction.includes('reporter_user_id: null'));
  assert.doesNotMatch(reportFunction, /reporterUserId\s*=\s*data\.user\.id/);
  assert.ok(reportFunction.includes('Contributor request to remove a post'));
  assert.ok(reportFunction.includes('Personal data, privacy, or identity concern'));
  assert.ok(reportFunction.includes('parseJsonBody(req, 16 * 1024)'));
  assert.ok(reportFunction.includes('reader.read()'));
  assert.ok(reportFunction.includes('body-too-large'));
  assert.ok(reportFunction.includes('const turnstileRequired = true;'));
  assert.ok(reportFunction.includes('TURNSTILE_SECRET_KEY'));
  assert.ok(reportFunction.includes('https://challenges.cloudflare.com/turnstile/v0/siteverify'));
  assert.ok(reportFunction.includes('result.action === "anonymous_report"'));
  assert.ok(reportFunction.includes('turnstileHostnames.has(result.hostname.toLowerCase())'));
  assert.ok(html.includes('id="reportTurnstileSection"'));
  assert.ok(html.includes('challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'));
  assert.ok(html.includes("action: 'anonymous_report'"));
  assert.ok(html.includes('turnstile.getResponse(reportTurnstileWidgetId)'));
  assert.match(html, /connect-src[^;]*https:\/\/challenges\.cloudflare\.com;/);
  assert.ok(cloud.includes("turnstileToken: String(payload.turnstileToken || '')"));
  assert.ok(config.includes('turnstileEnabled: true'), 'Turnstile browser widget must be enabled after owner key setup');
  assert.ok(reportFunction.includes('const turnstileRequired = true;'), 'Server-side Turnstile enforcement must be enabled after owner key setup');
  const reportInsert = reportFunction.slice(reportFunction.indexOf('const inserted = await admin.from("reports").insert({'));
  assert.ok(reportInsert.length > 0);
  assert.equal(reportInsert.includes('.select('), false, 'report insertion must not request SELECT on the INSERT-only reports table');
  assert.ok(reportInsert.includes('return json({ received: true }, 200, corsHeaders);'));
  assert.doesNotMatch(reportInsert, /reportId/);
  assert.ok(reportMigration.includes('REVOKE INSERT ON public.reports FROM anon, authenticated, PUBLIC;'));
  assert.ok(reportMigration.includes('GRANT INSERT ON public.reports TO service_role;'));
  assert.ok(reportMigration.includes('medhooks-data-retention-cleanup'));
  assert.ok(reportRetentionFix.includes("WHERE status <> 'pending'"));
  assert.ok(html.includes('id="reportWebsite"'));
  assert.ok(html.includes('id="contributorRemovalNotice"'));
  assert.ok(html.includes('id="privacyRightsNotice"'));
  assert.ok(html.includes('id="reportCopyrightWork"'));
  assert.ok(html.includes('reportCopyrightAuthority'));
  assert.ok(cloud.includes('formElapsedMs'));
});

test('encrypted backup covers database and Storage without uploading plaintext', () => {
  assert.ok(backupWorkflow.includes('SUPABASE_DB_URL'));
  assert.ok(backupWorkflow.includes('SUPABASE_SERVICE_ROLE_KEY'));
  assert.ok(backupWorkflow.includes('BACKUP_ENCRYPTION_PASSPHRASE'));
  assert.ok(backupWorkflow.includes('supabase db dump --remote='));
  assert.ok(backupWorkflow.includes('node scripts/backup-storage.mjs'));
  assert.ok(backupWorkflow.includes('openssl enc -aes-256-cbc -salt -pbkdf2'));
  assert.ok(backupWorkflow.includes('createHmac("sha256"'));
  assert.ok(backupWorkflow.includes('BACKUP_INTEGRITY_FILE'));
  assert.ok(backupWorkflow.includes('workflow_call'));
  assert.ok(backupWorkflow.includes('Verify encrypted backup integrity and contents'));
  assert.ok(backupVerifier.includes('timingSafeEqual'));
  assert.ok(backupVerifier.includes('openssl'));
  assert.ok(backupVerifier.includes('storage-manifest.json'));
  assert.ok(backupWorkflow.includes('ref: Solo'));
  assert.ok(backupWorkflow.includes('retention-days: 28'));
  assert.ok(backupWorkflow.includes('max_size=$((50 * 1024 * 1024))'));
  assert.ok(restoreStorage.includes('ensurePrivateBucket'));
  assert.ok(backupStorage.includes('/storage/v1/object/list/'));
  assert.ok(backupStorage.includes('/storage/v1/object/authenticated/'));
  assert.ok(restoreStorage.includes('/storage/v1/object/'));
  assert.ok(backupRunbook.includes('Auth users, OAuth identities'));
  assert.ok(backupRunbook.includes('default branch'));
  assert.ok(!backupWorkflow.includes('path: private-backup/'));

  const restoreDrillWorkflow = readFileSync(new URL('../.github/workflows/restore-drill.yml', import.meta.url), 'utf8');
  const restoreDrillScript = readFileSync(new URL('../scripts/run-restore-drill.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(restoreDrillWorkflow, /secrets\.SUPABASE_DB_URL|secrets\.SUPABASE_SERVICE_ROLE_KEY/);
  assert.ok(restoreDrillScript.includes('assertLocalOnly'));
  assert.ok(restoreDrillScript.includes('127.0.0.1'));
  assert.ok(restoreDrillScript.includes('scripts/restore-storage.mjs'));
  assert.ok(restoreDrillScript.includes('normalizeTargetDefaultPrivileges'));
  assert.match(restoreDrillScript, /REVOKE ALL ON TABLES FROM anon, authenticated, service_role/i);
  assert.match(restoreDrillScript, /REVOKE ALL ON SEQUENCES FROM anon, authenticated, service_role/i);
  assert.match(restoreDrillScript, /REVOKE ALL ON FUNCTIONS FROM anon, authenticated, service_role/i);
  assert.ok(
    restoreDrillScript.indexOf('await normalizeTargetDefaultPrivileges();') <
    restoreDrillScript.indexOf('await runPsqlFile(join(backupDir, "roles.sql")'),
    'destination default privileges must be normalized before restoring roles and schema',
  );
  assert.ok(restoreDrillScript.includes('__medhooks_restore_drill__'));
});

test('public policy page lists the actual contact and privacy disclosures', () => {
  assert.ok(html.includes('mailto:abk6.yt@gmail.com'));
  assert.ok(html.includes('International processing'));
  assert.ok(html.includes('<strong>Service &amp; moderation emails:</strong> Resend processes'));
  assert.ok(html.includes('Full report explanations, patient information and authentication tokens are not sent to Resend.'));
  assert.ok(html.includes('Cloudflare Turnstile human verification'));
  assert.ok(html.includes('esm.sh'));
  assert.ok(html.includes('GitHub Actions runs scheduled moderation/email background tasks and stores encrypted backup artifacts for up to 28 days'));
  assert.ok(html.includes('up to 28 days'));
  assert.ok(html.includes('Minimum age (16+):'));
  assert.ok(html.includes('“As-is” beta availability &amp; liability limit:'));
  assert.ok(html.includes('HMAC-based report-abuse rate-limit identifiers'));
  assert.ok(html.includes('Resolved reports are scheduled for deletion 24 months after submission.'));
  assert.ok(html.includes('<strong>Controller:</strong> liorab001'));
  assert.ok(html.includes('non-commercial educational beta'));
  assert.ok(html.includes('initially focused on Israeli medical students and welcomes international students'));
  assert.ok(html.includes('Privacy Protection Authority (PPA)'));
  assert.ok(html.includes('GitHub Pages hosts the public website at medhooks.app and is the normal production path; Netlify is retained only as an optional backup deployment'));
  assert.ok(html.includes('Community Moderation &amp; Appeals'));
  assert.ok(html.includes('automatic three-strike rule'));
  assert.ok(html.includes('href="https://medhooks.app/"'));
});

test('demo samples use a separate flag and IDs are shown only inside opened cards', () => {
  const browseStart = html.indexOf('const cardsHtml = list.map((m, idx) => {');
  const browseEnd = html.indexOf('function openSubmitWithActiveTags()', browseStart);
  const browse = html.slice(browseStart, browseEnd);
  const profileStart = html.indexOf('function renderProfile()');
  const profileEnd = html.indexOf('function ', profileStart + 20);
  const profile = html.slice(profileStart, profileEnd);
  const studyStart = html.indexOf('function renderStudyCard()');
  const studyEnd = html.indexOf('function scrollToAndFocusSearch()', studyStart);
  const study = html.slice(studyStart, studyEnd);
  const detailStart = html.indexOf('function renderMnemonicDetailContent(post)');
  const detailEnd = html.indexOf('function openMnemonicModal(', detailStart);
  const detail = html.slice(detailStart, detailEnd);

  assert.ok(cloud.includes('isDemo: Boolean(row.is_demo)'));
  assert.ok(cloud.includes('published_at,is_demo'));
  assert.ok(demoMigration.includes('ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false'));
  assert.ok(demoMigration.includes("tags = array_remove(tags, 'demo')"));
  assert.ok(demoMigration.includes('NEW.is_demo'));
  assert.ok(demoMigration.includes('Nephrotic versus nephritic patterns'));
  assert.ok(demoMigration.includes('Complement activation pathways'));
  assert.ok(submitFunction.includes('is_demo: false'));

  assert.match(browse, /m\.isDemo[\s\S]*?>DEMO</);
  assert.doesNotMatch(browse, /escapeHtml\(m\.id\)/);
  assert.match(profile, /post\.isDemo[\s\S]*?>DEMO</);
  assert.doesNotMatch(profile, /escapeHtml\(post\.id\)/);
  assert.match(study, /post\.isDemo[\s\S]*?>DEMO</);
  assert.doesNotMatch(study, /escapeHtml\(post\.id\)/);
  assert.match(detail, /Reference ID · \$\{escapeHtml\(post\.id\)\}/);
  assert.doesNotMatch(detail, /font-mono text-\[11px\][^\n]*escapeHtml\(post\.id\)/);
  assert.doesNotMatch(demoMigration, /tags\s*=\s*array_append\(tags,\s*'demo'\)/);
});

test('server submission endpoint validates identity, roles, content, and AI before choosing status', () => {
  assert.ok(submitFunction.includes('auth.getUser()'));
  assert.ok(submitFunction.includes('SUPABASE_SERVICE_ROLE_KEY'));
  assert.ok(submitFunction.includes('OPENAI_API_KEY'));
  assert.ok(submitFunction.includes('mnemonic_submission_attempt'));
  assert.ok(submitFunction.includes('const autoPublishEnabled = true;'));
  assert.ok(submitFunction.includes('moderationStatus === "complete" && !flagged && imageSafeToPublish'));
  assert.ok(submitFunction.includes('admin.from("mnemonics").insert(values)'));
  assert.ok(submissionGuard.includes("NEW.ai_moderation_categories := jsonb_build_object("));
  assert.ok(submissionGuard.includes("'direct_database_write_requires_human_review'"));
  assert.ok(submissionGuard.includes("'pending_review'"));
  assert.ok(demoMigration.includes('pg_advisory_xact_lock'));
  assert.ok(supabaseConfig.includes('[functions.submit-mnemonic]'));
  assert.ok(supabaseConfig.includes('verify_jwt = true'));
});


test('CC BY-SA acceptance is recorded server-side and account deletion removes identity without retaining attribution', () => {
  assert.match(licenseDeletionMigration, /add column if not exists license_accepted_at timestamptz/i);
  assert.match(licenseDeletionMigration, /add column if not exists legacy_rights_reconfirmed_at timestamptz/i);
  assert.match(licenseDeletionMigration, /alter column author_id drop not null/i);
  assert.match(licenseDeletionMigration, /foreign key \(author_id\) references public\.profiles\(id\) on delete set null/i);
  assert.match(licenseDeletionMigration, /new\.license_accepted_at := null/i);
  assert.match(licenseDeletionMigration, /new\.legacy_rights_reconfirmed_at := null/i);
  assert.match(licenseDeletionMigration, /new\.author_id is null and new\.image_path is not null/i);
  assert.match(licenseDeletionMigration, /new\.author_id is null[\s\S]*?public_author := 'Anonymous'/i);
  assert.match(licenseDeletionMigration, /auth\.role\(\) is distinct from 'service_role'/i);
  assert.match(licenseDeletionMigration, /current_role = 'admin'::public\.medhooks_role/i);
  assert.match(licenseDeletionMigration, /p_confirm_legacy_rights/i);
  assert.match(licenseDeletionMigration, /set author_id = null,[\s\S]*?is_anonymous = true,[\s\S]*?image_path = null/i);
  assert.match(licenseDeletionMigration, /reporter_email = 'redacted@invalid\.example'/i);
  assert.match(licenseDeletionMigration, /revoke all on function public\.prepare_medhooks_account_deletion/i);
  assert.match(licenseDeletionMigration, /to service_role/i);

  assert.match(accountDeletionFunction, /userClient\.auth\.getUser\(\)/);
  assert.match(accountDeletionFunction, /admin\.rpc\("prepare_medhooks_account_deletion"/);
  assert.match(accountDeletionFunction, /admin\.storage\.from\(BUCKET\)\.remove/);
  assert.match(accountDeletionFunction, /admin\.auth\.admin\.deleteUser/);
  assert.match(accountDeletionFunction, /keepPublishedPosts\?: unknown/);
  assert.match(accountDeletionFunction, /typeof body\.keepPublishedPosts !== "boolean"/);
  assert.match(accountDeletionFunction, /if \(body\.keepPublishedPosts === true\)/);
  assert.match(accountDeletionFunction, /p_keep_post_ids: keepPublishedPostIds/);
  assert.match(accountDeletionFunction, /p_confirm_legacy_post_ids: \[\]/);
  assert.match(accountDeletionFunction, /if \(keepPublishedPostIds\.length > 0\)/);
  assert.doesNotMatch(accountDeletionFunction, /p_confirm_legacy_rights/);
  assert.match(accountErasureCleanupMigration, /delete from public\.user_roles where user_id = p_user_id/i);
  assert.match(accountErasureCleanupMigration, /delete from public\.profiles where id = p_user_id/i);
  assert.match(licenseDeletionMigration, /foreign key \(author_id\) references public\.profiles\(id\) on delete set null/i);
  assert.match(perPostLegacyConfirmationMigration, /p_confirm_legacy_post_ids uuid\[\]/i);
  assert.match(perPostLegacyConfirmationMigration, /m\.id = any\(coalesce\(p_confirm_legacy_post_ids/i);
  assert.match(perPostLegacyConfirmationMigration, /cardinality\(coalesce\(p_confirm_legacy_post_ids/i);
  assert.match(perPostLegacyConfirmationMigration, /drop function public\.prepare_medhooks_account_deletion\(uuid, boolean\)/i);
  assert.match(cloud, /async function getAccountDeletionPreview\(\)/);
  assert.match(cloud, /\.eq\('status', 'published'\)/);
  assert.match(cloud, /keepPublishedPosts: options\.keepPublishedPosts === true/);
  assert.match(licenseDeletionMigration, /legacy_rights_reconfirmed_at/);
  assert.match(html, /id="deleteAllPublishedPosts" type="checkbox" checked/);
  assert.doesNotMatch(accountDeletionFunction, /body\.userId|body\.user_id/);
  assert.match(supabaseConfig, /\[functions\.delete-account\][\s\S]*?verify_jwt = true/);
  assert.match(cloud, /client\.functions\.invoke\('delete-account'/);

  assert.match(deleteMnemonicFunction, /post\.status !== "removed"/);
  assert.match(deleteMnemonicFunction, /admin\.storage\.from\("medhooks-images"\)\.remove/);
  assert.match(deleteMnemonicFunction, /image_path: null/);
});

test('public vote data exposes aggregates but not individual voter rows', () => {
  assert.ok(votePrivacy.includes('REVOKE SELECT ON public.votes FROM anon, authenticated, PUBLIC;'));
  assert.ok(votePrivacy.includes('get_public_vote_counts'));
  assert.ok(votePrivacy.includes('SECURITY DEFINER'));
  assert.ok(votePrivacy.includes("SET search_path = ''"));
  assert.ok(voteProjection.includes('DROP FUNCTION IF EXISTS public.get_public_vote_counts();'));
  assert.ok(voteProjection.includes('CREATE TABLE IF NOT EXISTS public.published_vote_counts'));
  assert.ok(voteProjection.includes('GRANT SELECT ON public.published_vote_counts TO anon, authenticated;'));
  assert.ok(voteProjection.includes('private.refresh_published_vote_count'));
  assert.ok(voteOwnerPrivacy.includes('DROP FUNCTION IF EXISTS public.get_my_vote_ids();'));
  assert.ok(voteOwnerPrivacy.includes('Members read own votes'));
  assert.ok(voteOwnerPrivacy.includes('USING (user_id = (SELECT auth.uid()));'));
});

test('public browse masks anonymous author IDs and restricts base-table reads', () => {
  assert.ok(!anonymousPrivacy.includes('  m.author_id'));
  assert.ok(anonymousPrivacy.includes("WHEN m.is_anonymous THEN 'Anonymous'"));
  assert.ok(anonymousPrivacy.includes("WHERE m.status = 'published'"));
  assert.ok(anonymousPrivacy.includes('REVOKE SELECT ON public.mnemonics FROM anon;'));
  assert.ok(anonymousPrivacy.includes('REVOKE SELECT ON public.profiles FROM anon;'));
  assert.ok(anonymousPrivacy.includes('Owners and moderators read non-public mnemonics'));
  assert.ok(projectionPrivacy.includes('CREATE TABLE IF NOT EXISTS public.published_mnemonics'));
  assert.ok(projectionPrivacy.includes('REVOKE ALL ON public.published_mnemonics FROM PUBLIC, anon, authenticated;'));
  assert.ok(projectionPrivacy.includes('GRANT SELECT ON public.published_mnemonics TO anon, authenticated;'));
  assert.ok(projectionPrivacy.includes("WHEN NEW.is_anonymous THEN 'Anonymous'"));
  assert.ok(projectionPrivacy.includes('public.published_mnemonics m'));
  assert.ok(projectionPrivacy.includes('m.image_path = objects.name'));
  assert.ok(voteProjection.includes('AFTER INSERT OR DELETE ON public.votes'));
});

test('API roles do not receive table-wide TRUNCATE or structural privileges', () => {
  assert.match(unsafePrivileges, /revoke truncate, references, trigger, maintain/i);
  assert.match(defaultPrivilegeHardening, /alter default privileges/i);
});

test('cloud UI removes demo role controls and guards member actions', () => {
  assert.match(html, /demoRoleControls/);
  assert.match(html, /cloudMode && tab === 'submit' && !cloudUser/);
  assert.match(html, /cloudMode && tab === 'moderator' && state\.role !== 'moderator'/);
  assert.match(html, /cloudApi\.toggleVote/);
});

test('main inline application script and cloud adapter are syntactically valid JavaScript', () => {
  const match = html.match(/<script>\s*(const \{ normalizeTagKey \}[\s\S]*?)<\/script>/);
  assert.ok(match, 'main inline script should be present');
  assert.doesNotThrow(() => new Function(match[1]));
  const moduleSource = cloud.replace(/^import .+;\s*/gm, '');
  assert.doesNotThrow(() => new Function(moduleSource));
});

test('Data API grants enable only the verbs protected by RLS', () => {
  assert.match(grants, /grant select on public\.mnemonics to anon, authenticated/i);
  assert.match(grants, /grant insert, update on public\.mnemonics to authenticated/i);
  assert.match(grants, /grant insert, delete on public\.votes to authenticated/i);
  assert.match(grants, /grant usage on schema private to supabase_auth_admin/i);
  assert.ok(grants.includes("grant select on public.user_roles to authenticated;"));
  assert.doesNotMatch(grants, /grant (?:insert|update|delete|all).* on public\.user_roles to authenticated/i);
});

test('hardening migration removes exposed privileged RPC helpers', () => {
  assert.match(hardening, /create or replace function private\.handle_new_user/);
  assert.match(hardening, /create or replace function private\.is_moderator/);
  assert.match(hardening, /drop function if exists public\.is_moderator/);
  assert.match(hardening, /Authors or moderators update mnemonics/);
  assert.match(hardening, /Published mnemonic images and owners may read/);
});


test('moderator report cards expose the linked post and separate post moderation from report resolution', () => {
  assert.match(cloud, /mnemonics\(id,title,hook,explanation,tags,status,image_path,is_anonymous,author_id\)/);
  assert.match(cloud, /async function getModeratorMnemonic\(id\)/);
  assert.match(cloud, /getModeratorMnemonic, getModeratorLibrary, getModeratorAuditLog, moderateMnemonic/);
  assert.match(html, /cloudOpenReportedPost\(/);
  assert.match(html, /cloudApi\.getModeratorMnemonic\(report\.mnemonic_id\)/);
  assert.match(html, /A PostgREST nested relation can be absent/);
  assert.match(html, /Open full post/);
  assert.match(html, /Hide reported post/);
  assert.match(html, /Remove reported post/);
  assert.match(html, /Post moderation and report resolution are separate/);
});


test("deployed welcome email function is checked into source with origin-aware CORS and JWT verification", () => {
  const fn = welcomeEmailFunction;
  const config = supabaseConfig;
  assert.match(fn, /https:\/\/www\.medhooks\.app/);
  assert.match(fn, /https:\/\/medhooks\.app/);
  assert.match(fn, /function corsHeadersFor\(req: Request\)/);
  assert.match(fn, /"Vary": "Origin"/);
  assert.doesNotMatch(fn, /"Access-Control-Allow-Origin": "\*"/);
  assert.match(fn, /admin\.auth\.getUser\(token\)/);
  assert.match(fn, /claim_welcome_email/);
  assert.match(config, /\[functions\.send-welcome-email\]\s*verify_jwt = true/);
});


test("image uploads use identity-independent keys and Storage owner_id access", () => {
  assert.match(cloud, /const path = 'images\/' \+ crypto\.randomUUID\(\) \+ '\.webp'/);
  assert.match(submitFunction, /admin\.schema\("storage"\)\.from\("objects"\)/);
  assert.match(submitFunction, /\.eq\("owner_id", user\.id\)/);
  assert.match(submitFunction, /isExistingImageOnOwnPost/);
  assert.match(submitFunction, /New image paths must be identity-independent/);
  assert.match(identityIndependentStorageMigration, /owner_id = \(SELECT auth\.uid\(\)\)::text/);
  assert.ok(identityIndependentStorageMigration.includes("name ~* '^images/"));
  assert.match(identityIndependentStorageMigration, /m\.author_id = \(SELECT auth\.uid\(\)\)/);
  assert.match(identityIndependentStorageMigration, /private\.is_mnemonic_image_owner\(p_object_name text\)/);
  assert.match(identityIndependentStorageMigration, /SECURITY DEFINER[\s\S]*?SET search_path = ''/);
  assert.match(identityIndependentStorageMigration, /private\.is_mnemonic_image_owner\(objects\.name\)/);
  assert.match(identityIndependentStorageMigration, /public\.published_mnemonics AS m/);
  assert.doesNotMatch(identityIndependentStorageMigration, /UPDATE\s+storage\.objects/i);
});


test("anonymous image paths are identity-independent and the one-off migration is fail-closed", () => {
  assert.match(cloud, /const path = 'images\/' \+ crypto\.randomUUID\(\) \+ '\.webp'/);
  assert.match(submitFunction, /admin\.schema\("storage"\)\.from\("objects"\)/);
  assert.match(submitFunction, /\.eq\("owner_id", user\.id\)/);
  assert.match(submitFunction, /isExistingImageOnOwnPost/);
  assert.match(submitFunction, /New image paths must be identity-independent/);
  assert.match(identityIndependentStorageMigration, /owner_id = \(SELECT auth\.uid\(\)\)::text/);
  assert.ok(identityIndependentStorageMigration.includes("name ~* '^images/"));
  assert.match(identityIndependentStorageMigration, /m\.author_id = \(SELECT auth\.uid\(\)\)/);
  assert.match(identityIndependentStorageMigration, /private\.is_mnemonic_image_owner\(p_object_name text\)/);
  assert.match(identityIndependentStorageMigration, /SECURITY DEFINER[\s\S]*?SET search_path = ''/);
  assert.match(identityIndependentStorageMigration, /private\.is_mnemonic_image_owner\(objects\.name\)/);
  assert.match(identityIndependentStorageMigration, /public\.published_mnemonics AS m/);
  assert.doesNotMatch(identityIndependentStorageMigration, /UPDATE\s+storage\.objects/i);
  assert.match(imagePathMigrationScript, /--apply/);
  assert.match(imagePathMigrationScript, /--confirm-live-data-change/);
  assert.match(imagePathMigrationScript, /MEDHOOKS_ALLOW_LIVE_STORAGE_MUTATION !== "1"/);
  assert.match(imagePathMigrationScript, /storage\/v1\/object\/copy/);
  assert.match(imagePathMigrationScript, /storage\/v1\/object\/\$\{bucket\}/);
  assert.match(imagePathMigrationScript, /Mode: \$\{apply \? "APPLY/);
  assert.doesNotMatch(imagePathMigrationScript, /UPDATE\s+storage\.objects/i);
});


test("image-path migration script parses under the supported Node runtime", () => {
  const result = spawnSync(process.execPath, ["--check", fileURLToPath(new URL("../scripts/migrate-image-paths-to-identity-independent.mjs", import.meta.url))], {
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr || result.stdout || "Node syntax check failed.");
});
