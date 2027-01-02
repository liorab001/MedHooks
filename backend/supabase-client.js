// MedHooks cloud adapter for the existing classic-script prototype.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { getImagePreviewSignedUrlTtlSeconds } from './image-preview-policy.mjs';

const config = window.MEDHOOKS_SUPABASE_CONFIG || {};
const supabaseUrl = String(config.url || '').trim();
const supabaseKey = String(config.anonKey || config.publishableKey || '').trim();
const googleClientId = String(config.googleClientId || '').trim();
const configured = Boolean(supabaseUrl && supabaseKey);
const client = configured ? createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
}) : null;

function assertConfigured() {
  if (!client) throw new Error('MedHooks cloud is not configured.');
}
function unwrap(result) {
  if (result.error) throw result.error;
  return result.data;
}
async function readableFunctionError(error, fallback = 'The server could not complete this request.') {
  if (error?.context && typeof error.context.clone === 'function') {
    try {
      const payload = await error.context.clone().json();
      if (typeof payload?.error === 'string' && payload.error.trim()) {
        return new Error(payload.error.trim());
      }
      if (typeof payload?.message === 'string' && payload.message.trim()) {
        return new Error(payload.message.trim());
      }
    } catch {
      // The response body may not be JSON; fall back to the SDK error.
    }
  }
  return error instanceof Error ? error : new Error(fallback);
}
function mapStatus(status) {
  if (status === 'pending_review') return 'pending';
  if (status === 'hidden') return 'flagged';
  return status;
}
function authorName(profile) {
  if (!profile) return 'MedHooks member';
  if (profile.handle) return String(profile.handle).startsWith('@') ? profile.handle : '@' + profile.handle;
  return profile.display_name || 'MedHooks member';
}
async function mapMnemonic(row, votedIds, voteCounts, moderatorView = false, includeImageData = true) {
  const rawStatus = row.status || 'published';
  let imageData = null;
  if (row.image_path && includeImageData) {
    const signed = await client.storage.from('medhooks-images').createSignedUrl(
      row.image_path,
      getImagePreviewSignedUrlTtlSeconds(rawStatus)
    );
    if (!signed.error) imageData = signed.data?.signedUrl || null;
  }
  const voteCount = Number(voteCounts.get(row.id)) || 0;
  return {
    id: row.id,
    authorId: row.author_id,
    title: row.title,
    hook: row.hook,
    explanation: row.explanation,
    tags: Array.isArray(row.tags) ? row.tags : [],
    author: moderatorView ? (row.author_id ? authorName(row.profiles) : 'Anonymous') : (row.author || (row.is_anonymous ? 'Anonymous' : authorName(row.profiles))),
    isAnonymous: Boolean(row.is_anonymous),
    isDemo: Boolean(row.is_demo),
    // Published view intentionally omits the internal moderation status column.
    status: mapStatus(rawStatus),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at,
    licenseAcceptedAt: row.license_accepted_at || null,
    legacyRightsReconfirmedAt: row.legacy_rights_reconfirmed_at || null,
    upvotes: voteCount,
    upvoted: votedIds.has(row.id),
    imageId: row.image_path || null,
    imageData,
    imageName: null,
    imageMimeType: null,
    aiModerationFlagged: Boolean(row.ai_moderation_flagged),
    aiModerationCategories: row.ai_moderation_categories && typeof row.ai_moderation_categories === 'object'
      ? row.ai_moderation_categories
      : {},
    humanSignalDispositions: Array.isArray(row.human_signal_dispositions) ? row.human_signal_dispositions : [],
    copyrightRiskFlagged: Boolean(row.copyright_risk_flagged),
    copyrightRiskReason: row.copyright_risk_reason || null,
    moderationReviewedAt: row.moderation_reviewed_at || null,
    moderatorFlagged: Boolean(row.moderator_flagged),
    moderatorFlagReason: row.moderator_flag_reason || null,
    moderatorFlaggedAt: row.moderator_flagged_at || null,
    savesCount: 0,
    sharesCount: 0,
    ankiExportsCount: 0
  };
}
async function mapModeratorRows(rows, { includeImageData = true } = {}) {
  const postIds = [...new Set((rows || []).map(row => row?.id).filter(Boolean))];
  const dispositionsByPost = new Map();
  for (let start = 0; start < postIds.length; start += 50) {
    const idBatch = postIds.slice(start, start + 50);
    for (let offset = 0; ; offset += 500) {
      const page = unwrap(await client.from('moderation_signal_dispositions')
        .select('id,mnemonic_id,content_fingerprint,engine_version,module_id,policy_version,signal_category,disposition,reason,actor_id,created_at,updated_at')
        .in('mnemonic_id', idBatch)
        .order('updated_at', { ascending: false })
        .range(offset, offset + 499)) || [];
      for (const disposition of page) {
        if (!dispositionsByPost.has(disposition.mnemonic_id)) dispositionsByPost.set(disposition.mnemonic_id, []);
        dispositionsByPost.get(disposition.mnemonic_id).push(disposition);
      }
      if (page.length < 500) break;
    }
  }
  return Promise.all((rows || []).map(row => mapMnemonic({
    ...row,
    human_signal_dispositions: dispositionsByPost.get(row.id) || []
  }, new Set(), new Map(), true, includeImageData)));
}
async function getIdentity() {
  assertConfigured();
  const userResult = await client.auth.getUser();
  if (userResult.error && userResult.error.name !== 'AuthSessionMissingError') throw userResult.error;
  const user = userResult.data?.user || null;
  if (!user) return { user: null, profile: null, role: null };
  const results = await Promise.all([
    client.from('profiles').select('id,display_name,handle').eq('id', user.id).maybeSingle(),
    client.from('user_roles').select('role,is_suspended,posting_blocked').eq('user_id', user.id).maybeSingle()
  ]);
  return { user, profile: unwrap(results[0]), role: unwrap(results[1]) };
}
async function fetchMnemonics() {
  assertConfigured();
  const identity = await getIdentity();
  // Public browsing uses a view that exposes only published content and
  // intentionally omits internal author IDs, including for anonymous posts.
  const publishedRows = unwrap(await client.from('published_mnemonics')
    .select('id,is_anonymous,author,title,hook,explanation,tags,image_path,created_at,updated_at,published_at,is_demo')
    .order('created_at', { ascending: false })
    .limit(250)) || [];

  let pendingRows = [];
  let ownPublishedRows = [];
  if (identity.user) {
    // Fetch the signed-in member's own published rows from the protected base table.
    // This restores owner-only controls without exposing author IDs through the public view.
    ownPublishedRows = unwrap(await client.from('mnemonics')
      .select('id,author_id,is_anonymous,title,hook,explanation,tags,image_path,status,created_at,updated_at,published_at,is_demo,license_accepted_at,legacy_rights_reconfirmed_at,profiles!mnemonics_author_id_fkey(display_name,handle)')
      .eq('author_id', identity.user.id)
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(250)) || [];

    // Authors can read only their own pending submissions through base-table RLS.
    pendingRows = unwrap(await client.from('mnemonics')
      .select('id,author_id,is_anonymous,title,hook,explanation,tags,image_path,status,created_at,updated_at,published_at,is_demo,license_accepted_at,legacy_rights_reconfirmed_at,profiles!mnemonics_author_id_fkey(display_name,handle)')
      .eq('author_id', identity.user.id)
      .eq('status', 'pending_review')
      .order('created_at', { ascending: false })
      .limit(100)) || [];
  }

  let moderatorPublishedRows = [];
  if (identity.user && ['moderator', 'admin'].includes(identity.role?.role) && !identity.role?.is_suspended) {
    // The safe public projection deliberately masks anonymous identities.
    // Moderators may use the protected base-table query to see the real uploader.
    moderatorPublishedRows = unwrap(await client.from('mnemonics')
      .select('id,author_id,is_anonymous,title,hook,explanation,tags,image_path,status,copyright_risk_flagged,copyright_risk_reason,moderator_flagged,moderator_flag_reason,moderator_flagged_at,created_at,updated_at,published_at,is_demo,profiles!mnemonics_author_id_fkey(display_name,handle)')
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(250)) || [];
  }
  const visiblePublishedRows = moderatorPublishedRows.length ? moderatorPublishedRows : publishedRows;
  const ownerRowIds = new Set([...pendingRows, ...ownPublishedRows].map(row => row.id));
  const dedupedPublishedRows = visiblePublishedRows.filter(row => !ownerRowIds.has(row.id));
  const rows = [...pendingRows, ...ownPublishedRows, ...dedupedPublishedRows]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 250);
  const countRows = unwrap(await client.from('published_vote_counts').select('mnemonic_id,vote_count')) || [];
  const voteCounts = new Map(countRows.map(row => [row.mnemonic_id, Number(row.vote_count) || 0]));
  let votedIds = new Set();
  if (identity.user) {
    // RLS exposes only this signed-in member's own vote identifiers.
    const voteRows = unwrap(await client.from('votes').select('mnemonic_id').eq('user_id', identity.user.id)) || [];
    votedIds = new Set(voteRows.map(row => row.mnemonic_id));
  }
  const moderatorView = identity.user && ['moderator', 'admin'].includes(identity.role?.role) && !identity.role?.is_suspended;
  return Promise.all(rows.map(row => mapMnemonic(row, votedIds, voteCounts, moderatorView)));
}
async function sanitizeImageForUpload(file) {
  const allowed = new Set(['image/png', 'image/jpeg', 'image/webp']);
  if (!allowed.has(file.type)) throw new Error('Please use a PNG, JPEG, or WebP image.');
  if (file.size > 5 * 1024 * 1024) throw new Error('Images must be 5 MB or smaller.');

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = 'async';
    image.src = objectUrl;
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('The selected image could not be decoded.'));
    });

    const width = Number(image.naturalWidth) || 0;
    const height = Number(image.naturalHeight) || 0;
    if (!width || !height || width * height > 40_000_000) {
      throw new Error('This image is too large to process safely. Please resize it and try again.');
    }

    const scale = Math.min(1, 2400 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d', { alpha: true });
    if (!context) throw new Error('Image processing is unavailable in this browser.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(result => result ? resolve(result) : reject(new Error('Could not sanitize the selected image.')), 'image/webp', 0.88);
    });
    if (blob.size > 5 * 1024 * 1024) throw new Error('The processed image is still larger than 5 MB.');
    return new File([blob], 'medhooks-image.webp', { type: 'image/webp', lastModified: Date.now() });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function uploadImage(file) {
  if (!file) return null;
  const sanitizedFile = await sanitizeImageForUpload(file);
  // Identity-independent keys prevent anonymous image paths from exposing Auth UUIDs.
  const path = 'images/' + crypto.randomUUID() + '.webp';
  const result = await client.storage.from('medhooks-images').upload(path, sanitizedFile, {
    cacheControl: '3600',
    upsert: false,
    contentType: 'image/webp'
  });
  if (result.error) throw result.error;
  return path;
}
async function removeImage(path) {
  if (!path) return;
  const result = await client.storage.from('medhooks-images').remove([path]);
  if (result.error) console.warn('Could not remove replaced MedHooks image:', result.error.message);
}
async function saveMnemonic(payload, user, onStage) {
  assertConfigured();
  if (!user?.id) throw new Error('Sign in with Google before submitting a mnemonic.');
  if (payload.licenseAccepted !== true) throw new Error('Please confirm the CC BY-SA 4.0 contribution licence before submitting.');
  let oldImagePath = null;
  let newImagePath = null;
  const editingId = payload.editingPostId || null;
  const reportStage = (stage) => {
    try { if (typeof onStage === 'function') onStage(stage); }
    catch (stageError) { console.warn('Could not update MedHooks submission status:',stageError); }
  };
  if (editingId) {
    const existing = unwrap(await client.from('mnemonics')
      .select('id,image_path,status')
      .eq('id', editingId)
      .eq('author_id', user.id)
      .maybeSingle());
    if (!existing || !['pending_review', 'published'].includes(existing.status)) {
      throw new Error('Only your own active submissions can be edited.');
    }
    oldImagePath = existing.image_path || null;
  }
  try {
    if (payload.imageFile) {
      reportStage('uploading-image');
      newImagePath = await uploadImage(payload.imageFile);
    }
    reportStage('server-review');
    const { data, error } = await client.functions.invoke('submit-mnemonic', {
      body: {
        editingId,
        title: String(payload.title || '').trim(),
        hook: String(payload.hook || '').trim(),
        explanation: String(payload.explanation || '').trim(),
        tags: Array.isArray(payload.tags) ? payload.tags : [],
        isAnonymous: Boolean(payload.isAnonymous),
        imagePath: newImagePath || undefined,
        removeImage: Boolean(payload.removeImage),
        licenseAccepted: true
      }
    });
    if (error || !data || data.error) throw error || new Error(data?.error || 'Submission failed');
    reportStage('saved');
    return {
      id: data.id,
      status: data.status,
      aiModerationFlagged: Boolean(data.aiModerationFlagged),
      copyrightRiskFlagged: Boolean(data.copyrightRiskFlagged),
      note: typeof data.note === 'string' ? data.note : null
    };
  } catch (error) {
    const readableError = await readableFunctionError(error, 'Could not submit this mnemonic.');
    if (newImagePath) await removeImage(newImagePath);
    throw readableError;
  }
}
async function toggleVote(mnemonicId, currentlyVoted, user) {
  assertConfigured();
  if (!user?.id) throw new Error('Sign in with Google to vote.');
  if (currentlyVoted) {
    unwrap(await client.from('votes').delete().eq('user_id', user.id).eq('mnemonic_id', mnemonicId));
  } else {
    unwrap(await client.from('votes').insert({ user_id: user.id, mnemonic_id: mnemonicId }));
  }
}
async function createReport(payload, user) {
  assertConfigured();
  const reportModal = document.getElementById('reportModal');
  const openedAt = Number(reportModal?.dataset.openedAt || 0);
  const formElapsedMs = openedAt ? Math.max(0, Date.now() - openedAt) : 0;
  const { data, error } = await client.functions.invoke('submit-report', {
    body: {
      postReference: String(payload.postReference || '').trim(),
      reason: String(payload.reason || ''),
      explanation: String(payload.explanation || '').trim(),
      reporterName: String(payload.reporterName || '').trim(),
      reporterEmail: String(payload.reporterEmail || '').trim(),
      goodFaithConfirmed: Boolean(payload.goodFaithConfirmed),
      copyrightReporterRole: String(payload.copyrightReporterRole || '').trim(),
      copyrightWorkDescription: String(payload.copyrightWorkDescription || '').trim(),
      copyrightChallengedMaterial: String(payload.copyrightChallengedMaterial || '').trim(),
      copyrightAuthorityConfirmed: Boolean(payload.copyrightAuthorityConfirmed),
      website: String(payload.website || ''),
      turnstileToken: String(payload.turnstileToken || ''),
      recoveryCode: String(payload.recoveryCode || '').trim(),
      formElapsedMs
    }
  });
  if (error || !data || data.error) throw error || new Error(data?.error || 'Could not submit report.');
  return data;
}
async function getModeratorQueue() {
  assertConfigured();
  const identity = await getIdentity();
  if (!identity.user || !['moderator', 'admin'].includes(identity.role?.role) || identity.role?.is_suspended) {
    throw new Error('Moderator access is required.');
  }
  const results = await Promise.all([
    client.from('mnemonics')
      .select('id,author_id,is_anonymous,title,hook,explanation,tags,image_path,status,ai_moderation_flagged,ai_moderation_categories,copyright_risk_flagged,copyright_risk_reason,moderator_flagged,moderator_flag_reason,moderator_flagged_at,moderation_reviewed_at,created_at,updated_at,published_at,profiles!mnemonics_author_id_fkey(display_name,handle)')
      .eq('status', 'pending_review').order('created_at', { ascending: true }).limit(100),
    client.from('reports')
      .select('id,mnemonic_id,post_reference,reason_code,explanation,reporter_name,reporter_email,reporter_user_id,status,created_at,mnemonics(id,title,hook,explanation,tags,status,image_path,is_anonymous,author_id)')
      .eq('status', 'pending').order('created_at', { ascending: true }).limit(100)
  ]);
  const pendingRows = unwrap(results[0]) || [];
  return {
    pending: await mapModeratorRows(pendingRows),
    reports: unwrap(results[1]) || []
  };
}

function moderatorPostHasOpenAutomatedSignal(post) {
  const policy = post?.aiModerationCategories?.policy_screening && typeof post.aiModerationCategories.policy_screening === 'object'
    ? post.aiModerationCategories.policy_screening : {};
  const signals = Array.isArray(policy.signals) ? policy.signals : [];
  if (signals.length) {
    const dispositions = Array.isArray(post.humanSignalDispositions) ? post.humanSignalDispositions : [];
    const openSignals = signals.filter(signal => !dispositions.some(item =>
      item.content_fingerprint === policy.content_fingerprint &&
      item.engine_version === policy.engine_version &&
      item.module_id === signal?.module_id &&
      item.policy_version === signal?.policy_version &&
      item.signal_category === signal?.category &&
      ['false_positive', 'corrected'].includes(item.disposition)
    ));
    return Boolean(openSignals.length || post.copyrightRiskFlagged);
  }
  return Boolean(post.aiModerationFlagged || post.copyrightRiskFlagged || policy.review_required);
}
function moderatorPostNeedsScreeningFollowUp(post) {
  const policy = post?.aiModerationCategories?.policy_screening && typeof post.aiModerationCategories.policy_screening === 'object'
    ? post.aiModerationCategories.policy_screening : {};
  const modules = policy.modules && typeof policy.modules === 'object' ? Object.values(policy.modules) : [];
  return modules.some(module => ['failed', 'incomplete'].includes(module?.status)) &&
    !moderatorPostHasOpenAutomatedSignal(post);
}
async function getModeratorQueueCounts() {
  assertConfigured();
  const identity = await getIdentity();
  if (!identity.user || !['moderator', 'admin'].includes(identity.role?.role) || identity.role?.is_suspended) {
    throw new Error('Moderator access is required.');
  }

  // Load all moderator-relevant posts in pages: a fixed-size sample would make the
  // global badge silently undercount once the library grows beyond that sample.
  const rawPosts = [];
  for (let offset = 0; ; offset += 500) {
    const page = unwrap(await client.from('mnemonics')
      .select('id,author_id,is_anonymous,title,hook,explanation,tags,image_path,status,ai_moderation_flagged,ai_moderation_categories,copyright_risk_flagged,copyright_risk_reason,moderator_flagged,moderator_flag_reason,moderator_flagged_at,moderation_reviewed_at,created_at,updated_at,published_at')
      .order('updated_at', { ascending: false })
      .range(offset, offset + 499)) || [];
    rawPosts.push(...page);
    if (page.length < 500) break;
  }
  const posts = await mapModeratorRows(rawPosts, { includeImageData: false });
  const pendingSubmissions = posts.filter(post => post.status === 'pending').length;
  const postWorkIds = new Set();
  for (const post of posts) {
    if (post.status === 'pending' || moderatorPostHasOpenAutomatedSignal(post) || moderatorPostNeedsScreeningFollowUp(post)) {
      postWorkIds.add(post.id);
    }
  }

  const rawReports = [];
  for (let offset = 0; ; offset += 500) {
    const page = unwrap(await client.from('reports')
      .select('id,mnemonic_id,status')
      .eq('status', 'pending')
      .order('created_at', { ascending: true })
      .range(offset, offset + 499)) || [];
    rawReports.push(...page);
    if (page.length < 500) break;
  }
  const reportTargets = new Set();
  for (const report of rawReports) {
    // A report about a post already counted as moderator work does not inflate
    // the badge. Multiple reports about the same post also count as one item.
    if (report.mnemonic_id) reportTargets.add(report.mnemonic_id);
    else reportTargets.add('report:' + report.id);
  }
  const outstandingTargets = new Set([...postWorkIds, ...reportTargets]);
  const screeningFollowUps = posts.filter(moderatorPostNeedsScreeningFollowUp).length;
  const automatedReviews = posts.filter(moderatorPostHasOpenAutomatedSignal).length;
  return {
    pendingSubmissions,
    screeningFollowUps,
    automatedReviews,
    pendingReports: rawReports.length,
    totalOutstanding: outstandingTargets.size
  };
}
async function getModeratorMnemonic(id) {
  assertConfigured();
  if (!id) throw new Error('A post ID is required.');
  const identity = await getIdentity();
  if (!identity.user || !['moderator', 'admin'].includes(identity.role?.role) || identity.role?.is_suspended) {
    throw new Error('Moderator access is required.');
  }
  const row = unwrap(await client.from('mnemonics')
    .select('id,author_id,is_anonymous,title,hook,explanation,tags,image_path,status,ai_moderation_flagged,ai_moderation_categories,copyright_risk_flagged,copyright_risk_reason,moderator_flagged,moderator_flag_reason,moderator_flagged_at,moderation_reviewed_at,created_at,updated_at,published_at,profiles!mnemonics_author_id_fkey(display_name,handle)')
    .eq('id', id)
    .maybeSingle());
  if (!row) throw new Error('The reported post no longer exists.');
  return (await mapModeratorRows([row]))[0];
}
async function getModeratorLibrary() {
  assertConfigured();
  const identity = await getIdentity();
  if (!identity.user || !['moderator', 'admin'].includes(identity.role?.role) || identity.role?.is_suspended) {
    throw new Error('Moderator access is required.');
  }
  const rows = unwrap(await client.from('mnemonics')
    .select('id,author_id,is_anonymous,title,hook,explanation,tags,image_path,status,ai_moderation_flagged,ai_moderation_categories,copyright_risk_flagged,copyright_risk_reason,moderator_flagged,moderator_flag_reason,moderator_flagged_at,moderator_flagged_by,moderation_reviewed_at,created_at,updated_at,published_at,profiles!mnemonics_author_id_fkey(display_name,handle)')
    .order('updated_at', { ascending: false })
    .limit(250)) || [];
  return mapModeratorRows(rows);
}
async function getModeratorAuditLog() {
  assertConfigured();
  const identity = await getIdentity();
  if (!identity.user || !['moderator', 'admin'].includes(identity.role?.role) || identity.role?.is_suspended) {
    throw new Error('Moderator access is required.');
  }
  return unwrap(await client.from('moderation_actions')
    .select('id,mnemonic_id,report_id,actor_id,target_user_id,action_type,reason,before_state,after_state,created_at,profiles!moderation_actions_actor_id_fkey(display_name,handle),target_profile:profiles!moderation_actions_target_user_id_fkey(display_name,handle),mnemonics!moderation_actions_mnemonic_id_fkey(title)')
    .order('created_at', { ascending: false })
    .limit(100)) || [];
}
async function issueMemberStrike(targetUserId, mnemonicId, reason, user) {
  assertConfigured();
  if (!user?.id || !targetUserId || !mnemonicId || targetUserId === user.id) {
    throw new Error('A different, linked contributor account and source post are required.');
  }
  const cleanReason = typeof reason === 'string' ? reason.trim() : '';
  if (cleanReason.length < 8 || cleanReason.length > 1000) {
    throw new Error('Enter a moderation reason between 8 and 1000 characters.');
  }
  return unwrap(await client.rpc('issue_member_strike_with_audit', {
    p_target_user_id: targetUserId, p_mnemonic_id: mnemonicId, p_reason: cleanReason
  }));
}
async function moderateMnemonic(id, action, reason, user, reportId = null) {
  assertConfigured();
  if (!user?.id || !['publish', 'hide', 'remove', 'flag', 'unflag', 'clear_copyright_risk'].includes(action)) {
    throw new Error('Invalid moderation action.');
  }
  const cleanReason = typeof reason === 'string' ? reason.trim() : '';
  if (cleanReason.length < 8 || cleanReason.length > 1000) {
    throw new Error('Enter a moderation reason between 8 and 1000 characters.');
  }
  return unwrap(await client.rpc('moderate_mnemonic_with_audit', {
    p_mnemonic_id: id,
    p_action: action,
    p_reason: cleanReason,
    p_report_id: reportId
  }));
}
async function resolveReport(id, status, reason, user) {
  assertConfigured();
  if (!user?.id || !['dismissed', 'action_taken', 'duplicate'].includes(status)) throw new Error('Invalid report resolution.');
  const cleanReason = typeof reason === 'string' ? reason.trim() : '';
  if (cleanReason.length < 8 || cleanReason.length > 1000) {
    throw new Error('Enter a resolution rationale between 8 and 1000 characters.');
  }
  return unwrap(await client.rpc('resolve_report_with_audit', {
    p_report_id: id,
    p_status: status,
    p_reason: cleanReason
  }));
}
async function recordModerationSignalDisposition(mnemonicId, scope, disposition, reason, user) {
  assertConfigured();
  if (!user?.id || !mnemonicId || !scope || typeof scope !== 'object') {
    throw new Error('Moderator sign-in and an exact screening signal are required.');
  }
  const cleanReason = typeof reason === 'string' ? reason.trim() : '';
  if (cleanReason.length < 8 || cleanReason.length > 1000) {
    throw new Error('Enter a human review rationale between 8 and 1000 characters.');
  }
  const allowedDispositions = ['confirmed_concern', 'false_positive', 'corrected', 'needs_follow_up'];
  if (!allowedDispositions.includes(disposition)) throw new Error('Choose a valid human review outcome.');
  const requiredScope = ['contentFingerprint', 'engineVersion', 'moduleId', 'policyVersion', 'signalCategory'];
  if (requiredScope.some(key => typeof scope[key] !== 'string' || !scope[key].trim())) {
    throw new Error('The screening fingerprint and policy versions are incomplete. Refresh the moderator queue.');
  }
  return unwrap(await client.rpc('record_moderation_signal_disposition', {
    p_mnemonic_id: mnemonicId,
    p_content_fingerprint: scope.contentFingerprint,
    p_engine_version: scope.engineVersion,
    p_module_id: scope.moduleId,
    p_policy_version: scope.policyVersion,
    p_signal_category: scope.signalCategory,
    p_disposition: disposition,
    p_reason: cleanReason
  }));
}
async function runPatrol(user, options = {}) {
  assertConfigured();
  if (!user?.id) throw new Error('Moderator sign-in required.');
  const body = {};
  if (Array.isArray(options.postIds)) body.postIds = options.postIds;
  if (Number.isInteger(options.limit)) body.limit = options.limit;
  const { data, error } = await client.functions.invoke('mnemonic-patrol', { body });
  if (error || !data || data.error) throw error || new Error(data?.error || 'AI patrol failed');
  return data;
}
async function deleteMnemonic(id, user) {
  assertConfigured();
  if (!user?.id || !id) throw new Error('Sign in before deleting a mnemonic.');
  const { data, error } = await client.functions.invoke('delete-mnemonic', { body: { id } });
  if (error || !data || data.error) throw error || new Error(data?.error || 'Delete failed');
  return data;
}
async function getAccountDeletionPreview() {
  assertConfigured();
  const identity = await getIdentity();
  if (!identity.user?.id) throw new Error('Sign in before reviewing account deletion.');
  const { count, error } = await client.from('mnemonics')
    .select('id', { count: 'exact', head: true })
    .eq('author_id', identity.user.id)
    .eq('status', 'published');
  if (error) throw error;
  return { publishedPosts: Number(count || 0) };
}
async function sendWelcomeEmailIfNew(user) {
  assertConfigured();
  if (!user?.id || !user?.created_at) return { skipped: true };
  const ageMs = Date.now() - Date.parse(user.created_at);
  if (!Number.isFinite(ageMs) || ageMs < -5 * 60 * 1000 || ageMs > 30 * 60 * 1000) return { skipped: true };
  const { data, error } = await client.functions.invoke('send-welcome-email', { body: {} });
  if (error || data?.error) throw error || new Error(data.error);
  return data;
}
async function deleteAccount(options = {}) {
  assertConfigured();
  const identity = await getIdentity();
  if (!identity.user?.id) throw new Error('Sign in before deleting your account.');
  const { data, error } = await client.functions.invoke('delete-account', {
    body: {
      confirmDelete: true,
      keepPublishedPosts: options.keepPublishedPosts === true
    }
  });
  if (error || !data || data.error) {
    const readable = await readableFunctionError(error || new Error(data?.error || 'Account deletion failed.'), 'Could not delete this account.');
    if (data?.recoveryCode) readable.recoveryCode = data.recoveryCode;
    if (data?.recoveryEmailSent === true) readable.recoveryEmailSent = true;
    throw readable;
  }
  try { await client.auth.signOut({ scope: 'local' }); } catch { /* Auth user is already deleted; local cleanup is best effort. */ }
  return data;
}
let gisScriptPromise = null;
function loadGoogleIdentityScript() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  if (gisScriptPromise) return gisScriptPromise;
  gisScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.accounts?.id) resolve(window.google.accounts.id);
      else {
        gisScriptPromise = null;
        reject(new Error('Google Identity Services did not initialize.'));
      }
    };
    script.onerror = () => {
      gisScriptPromise = null;
      reject(new Error('Could not load Google Sign-In script.'));
    };
    document.head.appendChild(script);
  });
  return gisScriptPromise;
}

async function generateGoogleNoncePair() {
  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  const rawNonce = Array.from(randomBytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawNonce));
  const hashedNonce = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return { rawNonce, hashedNonce };
}

async function renderGoogleSignInButton(container, handlers = {}) {
  assertConfigured();
  if (!googleClientId) throw new Error('Google Web Client ID is not configured.');
  if (!container) throw new Error('Missing Google Sign-In button container.');
  const googleId = await loadGoogleIdentityScript();
  const { rawNonce, hashedNonce } = await generateGoogleNoncePair();
  googleId.initialize({
    client_id: googleClientId,
    ux_mode: 'popup',
    context: 'signin',
    use_fedcm_for_prompt: true,
    itp_support: true,
    nonce: hashedNonce,
    callback: async (response) => {
      try {
        if (!response?.credential) throw new Error('No credential returned from Google.');
        const result = await client.auth.signInWithIdToken({
          provider: 'google',
          token: response.credential,
          nonce: rawNonce
        });
        if (result.error) throw result.error;
        if (typeof handlers.onSuccess === 'function') handlers.onSuccess(result.data);
      } catch (err) {
        if (typeof handlers.onError === 'function') handlers.onError(err);
      }
    }
  });
  container.innerHTML = '';
  const isDark = document.documentElement.classList.contains('dark');
  googleId.renderButton(container, {
    type: 'standard',
    theme: isDark ? 'filled_black' : 'outline',
    size: 'large',
    text: 'continue_with',
    shape: 'pill',
    logo_alignment: 'left',
    width: 280
  });
}

async function signInWithGoogleRedirect() {
  assertConfigured();
  const redirectTo = window.location.origin + window.location.pathname;
  const result = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, queryParams: { prompt: 'select_account' } }
  });
  if (result.error) throw result.error;
  return result.data;
}

const signInWithGoogle = signInWithGoogleRedirect;

async function signOut() {
  assertConfigured();
  if (window.google?.accounts?.id?.disableAutoSelect) {
    window.google.accounts.id.disableAutoSelect();
  }
  unwrap(await client.auth.signOut());
}
function onAuthStateChange(callback) {
  assertConfigured();
  const { data } = client.auth.onAuthStateChange((event, session) => callback(event, session?.user || null));
  return () => data.subscription.unsubscribe();
}

const api = Object.freeze({
  isConfigured: configured, hasGoogleClientId: Boolean(googleClientId),
  getIdentity, fetchMnemonics, saveMnemonic, deleteMnemonic, getAccountDeletionPreview, deleteAccount, sendWelcomeEmailIfNew, runPatrol, toggleVote,
  createReport, getModeratorQueue, getModeratorQueueCounts, getModeratorMnemonic, getModeratorLibrary, getModeratorAuditLog, moderateMnemonic, issueMemberStrike, resolveReport, recordModerationSignalDisposition,
  renderGoogleSignInButton, signInWithGoogleRedirect, signInWithGoogle, signOut, onAuthStateChange
});
window.MedHooksCloud = api;
window.MedHooksCloudReady = Promise.resolve(api);
