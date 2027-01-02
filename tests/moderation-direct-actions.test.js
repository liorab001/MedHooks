import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20261231233354_moderator_direct_actions_and_atomic_audit.sql', import.meta.url), 'utf8');
const strikeMigration = readFileSync(new URL('../supabase/migrations/20270101001314_add_audited_manual_contributor_strikes.sql', import.meta.url), 'utf8');
const signalDispositionMigration = readFileSync(new URL('../supabase/migrations/20270101030000_moderation_signal_dispositions.sql', import.meta.url), 'utf8');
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
  assert.match(migration, /update public\.mnemonics[\s\S]*?insert into public\.moderation_actions/i);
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
  assert.match(html, /renderModeratorPostActions\(m, 'card'\)/);
  assert.match(html, /Flagged during moderator browsing patrol for later review/);
  assert.match(html, /Added to the top of Manage posts/);
  const quickFlag = html.slice(html.indexOf('async function cloudQuickFlagPost'), html.indexOf('async function cloudOpenReportedPost'));
  assert.match(quickFlag, /moderateMnemonic\(id, 'flag',[\s\S]*?, null\)/);
  assert.doesNotMatch(quickFlag, /(?:await\s+)?(?:refreshCloudContent|renderBrowse|switchTab)\s*\(/);
  const managedRenderer = html.slice(html.indexOf('function renderCloudModeratorContentResults'), html.indexOf('async function renderCloudModeratorContent'));
  assert.match(managedRenderer, /Number\(Boolean\(b\.moderatorFlagged\)\) - Number\(Boolean\(a\.moderatorFlagged\)\)/);
});

test('Manage posts exposes computed review signals and incomplete screening as searchable triage filters', () => {
  assert.match(html, /<option value="review_signals">Automated review signals<\/option>/);
  assert.match(html, /<option value="screening_incomplete">All failed \/ incomplete checks<\/option>/);

  const helpers = html.slice(html.indexOf('function getPostPolicyScreening'), html.indexOf('function renderCloudModeratorContentResults'));
  assert.match(helpers, /policy_screening/);
  assert.match(helpers, /policy\.review_required/);
  assert.match(helpers, /\['failed', 'incomplete'\]/);
  assert.match(helpers, /signal\?\.priority/);

  const managedRenderer = html.slice(html.indexOf('function renderCloudModeratorContentResults'), html.indexOf('async function renderCloudModeratorContent'));
  assert.match(managedRenderer, /status === 'review_signals'/);
  assert.match(managedRenderer, /status === 'screening_incomplete'/);
  assert.match(managedRenderer, /signal\.module_id, signal\.category, signal\.priority/);
  assert.match(managedRenderer, /Number\(hasPostAutomatedReviewSignal\(b\)\) - Number\(hasPostAutomatedReviewSignal\(a\)\)/);
  assert.match(managedRenderer, /Automated review/);
  assert.match(managedRenderer, /Screening follow-up/);
});


test('collapsible browse and detail moderation menus include audited contributor strikes', () => {
  assert.match(html, /function renderModeratorPostActions/);
  assert.match(html, /<details class="relative z-30"/);
  assert.match(html, /renderModeratorPostActions\(m, 'card'\)/);
  assert.match(html, /renderModeratorPostActions\(post, 'detail'\)/);
  assert.match(html, /Issue contributor strike/);
  assert.match(html, /openCloudMemberStrikeModal/);
  assert.match(html, /panel\.innerHTML = prioritized\.map\(post =>/);
  assert.match(html, /Contributor strike/);
});

test('browse-card click handler leaves the collapsed moderator menu interactive in place', () => {
  const cardClick = html.slice(html.indexOf('function handleCardClick'), html.indexOf('function renderMnemonicDetailContent'));
  assert.match(html, /<details class="relative z-30" data-moderator-post-actions/);
  assert.match(cardClick, /closest\('button, a, input, textarea, select, label, details\[data-moderator-post-actions\], summary'\)/);
  assert.match(cardClick, /openMnemonicModal\(postId, event\.currentTarget\)/);
});

test('manual contributor strikes are audited, source-post scoped, and do not auto-suspend', () => {
  assert.match(cloud, /issueMemberStrike\(targetUserId, mnemonicId, reason, user\)/);
  assert.match(cloud, /issue_member_strike_with_audit/);
  assert.match(strikeMigration, /target_user_id uuid references public\.profiles\(id\) on delete set null/);
  assert.match(strikeMigration, /security invoker set search_path = ''/);
  assert.match(strikeMigration, /private\.is_moderator\(\)/);
  assert.match(strikeMigration, /v_post_author_id is distinct from p_target_user_id/);
  assert.match(strikeMigration, /'member_strike'/);
  assert.match(strikeMigration, /grant execute on function public\.issue_member_strike_with_audit\(uuid, uuid, text\) to authenticated/);
  assert.doesNotMatch(strikeMigration, /update public\.user_roles|posting_blocked\s*=\s*true|is_suspended\s*=\s*true/i);
  assert.match(html, /No automatic posting block was applied/);
});


test('moderator action dropdown is portaled out of clipped cards and flips to stay in the viewport', () => {
  const renderer = html.slice(html.indexOf('function renderModeratorPostActions'), html.indexOf('function openCloudMemberStrikeModal'));
  assert.match(renderer, /ontoggle="handleModeratorActionsToggle\(this\)"/);
  assert.match(renderer, /moderator-actions-panel hidden/);
  assert.match(renderer, /closeModeratorActionsMenuFromElement\(this\)/);
  assert.match(html, /function handleModeratorActionsToggle\(details\)/);
  assert.match(html, /document\.body\.appendChild\(panel\)/);
  assert.match(html, /getBoundingClientRect\(\)/);
  assert.match(html, /const openBelow = below >= Math\.min\(measuredHeight, 220\) \|\| below >= above/);
  assert.match(html, /document\.addEventListener\('scroll', reposition, true\)/);
  assert.match(html, /event\.key !== 'Escape'/);
  // Keep the card clipping/rounded-corner treatment; the open panel must leave that clipping context.
  assert.match(html, /\.mh-card \{[\s\S]*?overflow: hidden/);
});

test('report disposition uses a required-rationale atomic moderator RPC and never edits post visibility', () => {
  const resolutionMigration = readFileSync(new URL('../supabase/migrations/20270101020000_atomic_reasoned_report_resolution.sql', import.meta.url), 'utf8');
  assert.match(resolutionMigration, /resolve_report_with_audit/);
  assert.match(resolutionMigration, /security invoker/i);
  assert.match(resolutionMigration, /private\.is_moderator\(\)/);
  assert.match(resolutionMigration, /char_length\(v_reason\) < 8/);
  assert.match(resolutionMigration, /char_length\(v_reason\) > 1000/);
  assert.match(resolutionMigration, /for update/i);
  assert.match(resolutionMigration, /insert into public\.moderation_actions[\s\S]*?update public\.reports/i);
  assert.match(resolutionMigration, /before_state, after_state/);
  assert.match(resolutionMigration, /report_' \|\| p_status/);
  assert.match(resolutionMigration, /revoke all on function public\.resolve_report_with_audit[\s\S]*?from public, anon/i);
  assert.match(resolutionMigration, /grant execute on function public\.resolve_report_with_audit[\s\S]*?to authenticated/i);
  assert.doesNotMatch(resolutionMigration, /update public\.mnemonics|delete from public\.mnemonics/i);

  const resolver = cloud.slice(cloud.indexOf('async function resolveReport'), cloud.indexOf('async function runPatrol'));
  assert.match(resolver, /async function resolveReport\(id, status, reason, user\)/);
  assert.match(resolver, /cleanReason\.length < 8 \|\| cleanReason\.length > 1000/);
  assert.match(resolver, /client\.rpc\('resolve_report_with_audit'/);
  assert.doesNotMatch(resolver, /client\.from\('reports'\)\.update|client\.from\('moderation_actions'\)\.insert/);
  assert.match(html, /async function cloudResolveReport\(id, status\)/);
  assert.match(html, /window\.prompt\('Why are you '/);
  assert.match(html, /cloudApi\.resolveReport\(id, status, reason, cloudUser\)/);
  assert.match(html, /Report resolution cancelled/);

  assert.match(integration, /resolve_report_with_audit/);
  assert.match(integration, /Audit-failure test left the report resolved/);
  assert.match(integration, /Non-moderator authenticated user invoked report resolution RPC/);
  assert.match(integration, /Report resolution unexpectedly changed the linked post visibility/);
});


test('computed signal dispositions are reasoned, moderator-only, and scoped to the exact screening version', () => {
  const migration = signalDispositionMigration.toLowerCase();
  assert.ok(migration.includes('create table public.moderation_signal_dispositions'));
  assert.ok(migration.includes('unique (mnemonic_id, content_fingerprint, engine_version, module_id, policy_version, signal_category)'));
  assert.ok(migration.includes("disposition in ('confirmed_concern', 'false_positive', 'corrected', 'needs_follow_up')"));
  assert.ok(migration.includes('security definer'));
  assert.ok(migration.includes('private.is_moderator()'));
  assert.ok(migration.includes('for update'));
  assert.ok(migration.includes('is distinct from p_content_fingerprint'));
  assert.ok(migration.includes('jsonb_array_elements'));
  assert.ok(migration.includes('on conflict on constraint moderation_signal_dispositions_scope_key'));
  assert.ok(migration.includes('revoke all on function public.record_moderation_signal_disposition'));
  assert.ok(migration.includes('grant execute on function public.record_moderation_signal_disposition'));
  assert.ok(!migration.includes('update public.mnemonics'));
  assert.ok(!migration.includes('delete from public.mnemonics'));

  assert.ok(cloud.includes('async function mapModeratorRows(rows, { includeImageData = true } = {})'));
  assert.ok(cloud.includes("client.from('moderation_signal_dispositions')"));
  assert.ok(cloud.includes('async function recordModerationSignalDisposition'));
  assert.ok(cloud.includes("client.rpc('record_moderation_signal_disposition'"));
  assert.ok(cloud.includes('humanSignalDispositions'));

  assert.ok(html.includes('function getPostSignalDisposition'));
  assert.ok(html.includes('function getPostOpenPolicySignals'));
  const reviewQueueHelper = html.slice(html.indexOf('function hasPostAutomatedReviewSignal'), html.indexOf('function getPostIncompletePolicyModules'));
  assert.ok(reviewQueueHelper.includes('getPostOpenPolicySignals(post).length'));
  assert.ok(reviewQueueHelper.includes('post?.copyrightRiskFlagged'));
  const signalBranch = reviewQueueHelper.slice(reviewQueueHelper.indexOf('if (signals.length)'), reviewQueueHelper.indexOf('return Boolean(post?.aiModerationFlagged'));
  assert.ok(!signalBranch.includes('policy.review_required'));
  assert.ok(html.includes('cloudRecordSignalDisposition'));
  assert.ok(html.includes('cloudApi.recordModerationSignalDisposition'));
  assert.ok(html.includes('false_positive'));
  assert.ok(html.includes('confirmed_concern'));
  assert.ok(html.includes('needs_follow_up'));
  assert.ok(html.includes('Exact screening version unavailable'));
  assert.ok(html.includes('These decisions never change post visibility'));

  assert.ok(integration.includes('record_moderation_signal_disposition'));
  assert.ok(integration.includes('Stale signal disposition was accepted'));
  assert.ok(integration.includes('changed policy version is a fresh review scope'));
  assert.ok(integration.includes('changed policy version reused an old human disposition'));
  assert.ok(integration.includes('Non-moderator authenticated user recorded a signal disposition'));
  assert.ok(integration.includes('moderation_signal_dispositions'));
});


test('Manage posts exposes audited approval for pending submissions', () => {
  const managedRenderer = html.slice(
    html.indexOf('function renderCloudModeratorContentResults'),
    html.indexOf('async function renderCloudModeratorContent'),
  );
  assert.ok(managedRenderer.includes("const approvePendingBtn = post.status === 'pending'"));
  assert.ok(managedRenderer.includes("approvePendingBtn +"));
  assert.ok(managedRenderer.includes("Approve & publish"));
  assert.ok(managedRenderer.includes("htmlJsArg(post.id) + ', \\'publish\\')"));

  const confirmAction = html.slice(
    html.indexOf('async function cloudConfirmModerationAction'),
    html.indexOf('let activeModeratorActionsMenu'),
  );
  assert.match(confirmAction, /cloudApi\.moderateMnemonic\(pending\.id, pending\.action, reason, cloudUser, pending\.reportId\)/);
});


test('moderator library status normalization keeps pending-image approval reachable', () => {
  assert.ok(cloud.includes("if (status === 'pending_review') return 'pending'"));
  const managedRenderer = html.slice(
    html.indexOf('function renderCloudModeratorContentResults'),
    html.indexOf('async function renderCloudModeratorContent'),
  );
  assert.ok(managedRenderer.includes("const approvePendingBtn = post.status === 'pending'"));
  assert.ok(managedRenderer.includes('approvePendingBtn +'));
});


test('stale computed-signal conflicts are warned rather than logged as unexpected moderator errors', () => {
  const handler = html.slice(
    html.indexOf('async function cloudRecordSignalDisposition'),
    html.indexOf('function getPostPolicyScreening'),
  );
  assert.match(handler, /error\?\.code === '40001'/);
  assert.match(handler, /console\.warn\('Rejected stale human signal outcome/);
  assert.match(handler, /console\.error\('Could not record human signal outcome/);
});


test('screening follow-up queue separates incomplete checks from unresolved positive findings', () => {
  assert.match(html, /id="modTabScreening"/);
  assert.match(html, /id="modTabAutomated"/);
  assert.match(html, /openAutomatedReviewQueue\(\)/);
  assert.match(html, /id="automatedReviewCount"/);
  assert.match(html, /openScreeningFollowUpQueue\(\)/);
  assert.match(html, /id="screeningFollowUpCount"/);
  assert.match(html, /status === 'screening_follow_up' && !needsPostScreeningFollowUp\(post\)/);
  assert.match(html, /function needsPostScreeningFollowUp\(post\)[\s\S]*?getPostIncompletePolicyModules\(post\)\.length > 0 && !hasPostAutomatedReviewSignal\(post\)/);
  assert.match(html, /Automated review/);
  assert.match(html, /Screening follow-up · /);
  assert.match(html, /const panelKey = \['screening', 'automated'\]\.includes\(t\) \? 'content' : t/);
  // A post with an open positive finding remains category 2 even if another
  // module is incomplete; category 3 is only for incomplete checks without
  // any unresolved positive finding.
  const helpers = html.slice(html.indexOf('function hasPostAutomatedReviewSignal'), html.indexOf('function getPostSignalPriority'));
  assert.match(helpers, /getPostOpenPolicySignals\(post\)\.length \|\| post\?\.copyrightRiskFlagged/);
  assert.match(helpers, /post\?\.aiModerationFlagged \|\| post\?\.copyrightRiskFlagged \|\| policy\.review_required/);
});


test('zero-work patrol reports published, current, and intentionally deferred counts without claiming all are current', () => {
  const patrol = readFileSync(new URL('../supabase/functions/mnemonic-patrol/index.ts', import.meta.url), 'utf8');
  assert.match(patrol, /deferredForManualReview: manualReviewHeld/);
  assert.match(patrol, /deferredForProviderQuota: quotaBlocked/);
  assert.match(patrol, /upToDate,/);
  assert.match(patrol, /No posts were selected for this patrol\. Some image checks are intentionally deferred/);
  assert.doesNotMatch(patrol, /upToDate: allPosts\.length/);
  assert.match(html, /deferredForManualReview/);
  assert.match(html, /deferredForProviderQuota/);
  assert.match(html, /No posts were selected\. Check the screening status before interpreting this as clearance/);
});


test('review-required posts without recorded positive signals are surfaced in the counted Category 2 queue', () => {
  assert.match(html, /function hasPostAutomatedReviewSignal\(post\)[\s\S]*?return Boolean\(post\?\.aiModerationFlagged \|\| post\?\.copyrightRiskFlagged \|\| policy\.review_required\)/);
  assert.match(html, /const automatedReviewCount = cloudModeratorPosts\.filter\(hasPostAutomatedReviewSignal\)\.length/);
  assert.ok(html.includes('async function renderCloudModeratorQueue()'));
  assert.ok(html.includes('await renderCloudModeratorContent()'));
  assert.match(html, /cloudModeratorPosts\.filter\(hasPostAutomatedReviewSignal\)\.length/);
  assert.ok(html.includes('need automated review'));
  assert.ok(html.includes('openAutomatedReviewQueue()'));
  assert.match(html, /function openAutomatedReviewQueue\(\)[\s\S]*?filter\.value = 'review_signals'/);
  assert.match(html, /\['screening', 'automated'\]\.includes\(tab\)/);
  assert.match(html, /\['reports', 'content', 'automated', 'screening', 'strikes', 'audit'\]/);
  assert.match(html, /return getPostIncompletePolicyModules\(post\)\.length > 0 && !hasPostAutomatedReviewSignal\(post\)/);
});


test('incomplete-only posts surface a visible Category 3 screening follow-up notice on moderator queue entry', () => {
  assert.match(html, /const screeningFollowUpCount = cloudModeratorPosts\.filter\(needsPostScreeningFollowUp\)\.length/);
  assert.match(html, /need screening follow-up/);
  assert.match(html, /incomplete or unavailable checks without a recorded positive finding/);
  assert.match(html, /openScreeningFollowUpQueue\(\)/);
  assert.match(html, /Review checks/);
  assert.match(html, /function openScreeningFollowUpQueue\(\)[\s\S]*?filter\.value = 'screening_follow_up'/);
  assert.match(html, /return getPostIncompletePolicyModules\(post\)\.length > 0 && !hasPostAutomatedReviewSignal\(post\)/);
});


test('moderators can retry only incomplete local image checks for published image posts', () => {
  const client = readFileSync(new URL('../backend/supabase-client.js', import.meta.url), 'utf8');
  assert.match(client, /async function runPatrol\(user, options = \{\}\)[\s\S]*?if \(Array\.isArray\(options\.postIds\)\) body\.postIds = options\.postIds/);
  assert.match(client, /client\.functions\.invoke\('mnemonic-patrol', \{ body \}\)/);
  assert.ok(html.includes('function getPostRetryableLocalImageModules(post)'));
  assert.ok(html.includes("new Set(['image_ocr', 'image_text_pii', 'image_geometry', 'image_perceptual_duplicate'])"));
  assert.doesNotMatch(html, /currentOcrRuntime/);
  assert.ok(html.includes('Saved OCR evidence predates the confidence runtime'));
  assert.match(html, /function retryPostScreening\(postId\)[\s\S]*?cloudApi\.runPatrol\(cloudUser, \{ postIds: \[postId\] \}\)/);
  assert.match(html, /post\.status === 'published' && post\.imageId/);
  assert.match(html, /Retry local checks/);
  // External image vision remains a privacy-gated, human-only outcome.
  assert.match(readFileSync(new URL('../supabase/functions/mnemonic-patrol/index.ts', import.meta.url), 'utf8'), /const EXTERNAL_IMAGE_VISION_ENABLED = false/);
});
