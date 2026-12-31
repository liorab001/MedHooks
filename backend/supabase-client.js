// MedHooks cloud adapter for the existing classic-script prototype.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const config = window.MEDHOOKS_SUPABASE_CONFIG || {};
const supabaseUrl = String(config.url || '').trim();
const supabaseKey = String(config.anonKey || config.publishableKey || '').trim();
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
async function mapMnemonic(row, votedIds, voteCounts) {
  let imageData = null;
  if (row.image_path) {
    const signed = await client.storage.from('medhooks-images').createSignedUrl(row.image_path, 3600);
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
    author: row.author || (row.is_anonymous ? 'Anonymous' : authorName(row.profiles)),
    isAnonymous: Boolean(row.is_anonymous),
    status: mapStatus(row.status),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at,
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
    savesCount: 0,
    sharesCount: 0,
    ankiExportsCount: 0
  };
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
  const publishedRows = unwrap(await client.from('public_mnemonics')
    .select('id,is_anonymous,author,title,hook,explanation,tags,image_path,status,created_at,updated_at,published_at')
    .order('created_at', { ascending: false })
    .limit(250)) || [];

  let pendingRows = [];
  if (identity.user) {
    // Authors can read only their own pending submissions through base-table RLS.
    pendingRows = unwrap(await client.from('mnemonics')
      .select('id,author_id,is_anonymous,title,hook,explanation,tags,image_path,status,created_at,updated_at,published_at,profiles!mnemonics_author_id_fkey(display_name,handle)')
      .eq('author_id', identity.user.id)
      .eq('status', 'pending_review')
      .order('created_at', { ascending: false })
      .limit(100)) || [];
  }

  const rows = [...pendingRows, ...publishedRows]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 250);
  const countRows = unwrap(await client.rpc('get_public_vote_counts')) || [];
  const voteCounts = new Map(countRows.map(row => [row.mnemonic_id, Number(row.vote_count) || 0]));
  let votedIds = new Set();
  if (identity.user) {
    // RLS exposes only this signed-in member's own vote identifiers.
    const voteRows = unwrap(await client.from('votes').select('mnemonic_id').eq('user_id', identity.user.id)) || [];
    votedIds = new Set(voteRows.map(row => row.mnemonic_id));
  }
  return Promise.all(rows.map(row => mapMnemonic(row, votedIds, voteCounts)));
}
async function uploadImage(file, userId) {
  if (!file) return null;
  const allowed = new Set(['image/png', 'image/jpeg', 'image/webp']);
  if (!allowed.has(file.type)) throw new Error('Please use a PNG, JPEG, or WebP image.');
  if (file.size > 5 * 1024 * 1024) throw new Error('Images must be 5 MB or smaller.');
  const extension = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1];
  const path = userId + '/' + crypto.randomUUID() + '.' + extension;
  const result = await client.storage.from('medhooks-images').upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type
  });
  if (result.error) throw result.error;
  return path;
}
async function removeImage(path) {
  if (!path) return;
  const result = await client.storage.from('medhooks-images').remove([path]);
  if (result.error) console.warn('Could not remove replaced MedHooks image:', result.error.message);
}
async function base64ImageForModeration(file) {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

async function screenMnemonicSubmission(payload, existingImagePath) {
  const text = [payload.title, payload.hook, payload.explanation]
    .map(value => String(value || '').trim())
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 3000);

  let imageBase64;
  let imageMime;
  let imageStatus = 'no_image';
  try {
    if (payload.imageFile) {
      const file = payload.imageFile;
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        imageStatus = 'unsupported_image_type';
      } else if (file.size > 3_600_000) {
        // Keep the base64 request below the Edge Function payload guard.
        imageStatus = 'skipped_size_limit';
      } else {
        imageBase64 = await base64ImageForModeration(file);
        imageMime = file.type;
        imageStatus = 'screened';
      }
    } else if (payload.removeImage) {
      imageStatus = 'no_image';
    } else if (existingImagePath) {
      imageStatus = 'existing_image_not_rescreened';
    }

    const { data, error } = await client.functions.invoke('ai-moderate', {
      body: { text, imageBase64, imageMime }
    });
    if (error || !data || data.error) throw error || new Error(data?.error || 'No moderation result');
    return {
      flagged: Boolean(data.flagged),
      metadata: {
        status: 'complete',
        model: data.model || 'omni-moderation-latest',
        categories: data.categories || {},
        image_status: imageStatus
      }
    };
  } catch (error) {
    // Screening is advisory only. Every cloud submission still enters pending_review,
    // so an unavailable provider never blocks a user or silently publishes content.
    console.warn('MedHooks AI screening unavailable; human review remains required.');
    return {
      flagged: false,
      metadata: {
        status: 'unavailable',
        reason: 'provider_unavailable',
        image_status: imageStatus
      }
    };
  }
}

async function saveMnemonic(payload, user) {
  assertConfigured();
  if (!user?.id) throw new Error('Sign in with Google before submitting a mnemonic.');
  let oldImagePath = null;
  let newImagePath = null;
  const editingId = payload.editingPostId || null;
  if (editingId) {
    const existing = unwrap(await client.from('mnemonics')
      .select('id,image_path,status')
      .eq('id', editingId)
      .eq('author_id', user.id)
      .maybeSingle());
    if (!existing || existing.status !== 'pending_review') {
      throw new Error('Only your submissions awaiting review can be edited.');
    }
    oldImagePath = existing.image_path || null;
  }
  try {
    if (payload.imageFile) newImagePath = await uploadImage(payload.imageFile, user.id);
    const screening = await screenMnemonicSubmission(payload, oldImagePath);
    const values = {
      title: String(payload.title || '').trim(),
      hook: String(payload.hook || '').trim(),
      explanation: String(payload.explanation || '').trim(),
      tags: Array.isArray(payload.tags) ? payload.tags : [],
      is_anonymous: Boolean(payload.isAnonymous),
      image_path: newImagePath || (payload.removeImage ? null : oldImagePath),
      content_license: 'CC-BY-SA-4.0',
      ai_moderation_flagged: screening.flagged,
      ai_moderation_categories: screening.metadata
    };
    if (editingId) {
      const updated = unwrap(await client.from('mnemonics')
        .update(values)
        .eq('id', editingId)
        .eq('author_id', user.id)
        .eq('status', 'pending_review')
        .select('id')
        .single());
      if (newImagePath || payload.removeImage) await removeImage(oldImagePath);
      return updated;
    }
    return unwrap(await client.from('mnemonics')
      .insert({ ...values, author_id: user.id, status: 'pending_review' })
      .select('id')
      .single());
  } catch (error) {
    if (newImagePath) await removeImage(newImagePath);
    throw error;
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
  const inputRef = String(payload.postReference || '').trim();
  const uuidMatch = inputRef.match(/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i);
  unwrap(await client.from('reports').insert({
    mnemonic_id: uuidMatch ? uuidMatch[0] : null,
    post_reference: inputRef,
    reason_code: String(payload.reason || 'other').slice(0, 80),
    explanation: String(payload.explanation || '').trim(),
    reporter_name: String(payload.reporterName || '').trim(),
    reporter_email: String(payload.reporterEmail || '').trim(),
    reporter_user_id: user?.id || null,
    good_faith_confirmed: true
  }));
}
async function getModeratorQueue() {
  assertConfigured();
  const identity = await getIdentity();
  if (!identity.user || !['moderator', 'admin'].includes(identity.role?.role) || identity.role?.is_suspended) {
    throw new Error('Moderator access is required.');
  }
  const results = await Promise.all([
    client.from('mnemonics')
      .select('id,author_id,is_anonymous,title,hook,explanation,tags,image_path,status,ai_moderation_flagged,ai_moderation_categories,created_at,updated_at,published_at,profiles!mnemonics_author_id_fkey(display_name,handle),votes(count)')
      .eq('status', 'pending_review').order('created_at', { ascending: true }).limit(100),
    client.from('reports')
      .select('id,mnemonic_id,post_reference,reason_code,explanation,reporter_name,reporter_email,reporter_user_id,status,created_at')
      .eq('status', 'pending').order('created_at', { ascending: true }).limit(100)
  ]);
  const pendingRows = unwrap(results[0]) || [];
  return {
    pending: await Promise.all(pendingRows.map(row => mapMnemonic(row, new Set()))),
    reports: unwrap(results[1]) || []
  };
}
async function moderateMnemonic(id, status, user) {
  assertConfigured();
  if (!user?.id || !['published', 'hidden', 'removed'].includes(status)) throw new Error('Invalid moderation action.');
  const current = unwrap(await client.from('mnemonics').select('id,status,title').eq('id', id).maybeSingle());
  if (!current) throw new Error('Mnemonic not found or access denied.');
  const updated = unwrap(await client.from('mnemonics').update({
    status,
    published_at: status === 'published' ? new Date().toISOString() : null,
    removed_at: status === 'removed' ? new Date().toISOString() : null,
    moderation_reviewed_at: new Date().toISOString(),
    moderation_reviewed_by: user.id
  }).eq('id', id).select('id,status').single());
  unwrap(await client.from('moderation_actions').insert({
    mnemonic_id: id,
    actor_id: user.id,
    action_type: 'mnemonic_' + status,
    reason: 'Moderator review'
  }));
  return updated;
}
async function resolveReport(id, status, user) {
  assertConfigured();
  if (!user?.id || !['dismissed', 'action_taken', 'duplicate'].includes(status)) throw new Error('Invalid report resolution.');
  const report = unwrap(await client.from('reports').select('id,mnemonic_id,status').eq('id', id).maybeSingle());
  if (!report) throw new Error('Report not found or access denied.');
  const updated = unwrap(await client.from('reports').update({
    status, resolved_at: new Date().toISOString()
  }).eq('id', id).select('id,status').single());
  unwrap(await client.from('moderation_actions').insert({
    mnemonic_id: report.mnemonic_id,
    report_id: id,
    actor_id: user.id,
    action_type: 'report_' + status,
    reason: 'Moderator report resolution'
  }));
  return updated;
}
async function signInWithGoogle() {
  assertConfigured();
  const redirectTo = window.location.origin + window.location.pathname;
  const result = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, queryParams: { prompt: 'select_account' } }
  });
  if (result.error) throw result.error;
  return result.data;
}
async function signOut() {
  assertConfigured();
  unwrap(await client.auth.signOut());
}
function onAuthStateChange(callback) {
  assertConfigured();
  const { data } = client.auth.onAuthStateChange((event, session) => callback(event, session?.user || null));
  return () => data.subscription.unsubscribe();
}

const api = Object.freeze({
  isConfigured: configured, getIdentity, fetchMnemonics, saveMnemonic, toggleVote,
  createReport, getModeratorQueue, moderateMnemonic, resolveReport,
  signInWithGoogle, signOut, onAuthStateChange
});
window.MedHooksCloud = api;
window.MedHooksCloudReady = Promise.resolve(api);
