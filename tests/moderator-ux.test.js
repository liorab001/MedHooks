import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import richTextUtils from '../rich-text-utils.js';
const { sanitizeRichHtml } = richTextUtils;

const html = readFileSync(new URL('../MedHooks - Community Mnemonics Hub Prototype.html', import.meta.url), 'utf8');

test('moderator badge shows total outstanding work while Reports retains its own count', () => {
  assert.match(html, /let cloudPendingSubmissions = \[\]/);
  const updater = html.slice(html.indexOf('function updateBadges'), html.indexOf('// Moderator Queue'));
  assert.match(updater, /const reportCount = cloudMode[\s\S]*?cloudPendingReportCount[\s\S]*?: state\.reports\.length/);
  assert.match(updater, /cloudOutstandingWorkCount/);
  assert.match(updater, /state\.reports\.length/);
  assert.match(updater, /state\.mnemonics\.filter\(post => \['pending', 'pending_review'\]\.includes\(post\.status\)\)/);
  assert.match(updater, /modReportsCount/);

  const queueLoader = html.slice(html.indexOf('async function renderCloudModeratorQueue'), html.indexOf('function switchModTab'));
  assert.match(queueLoader, /cloudPendingSubmissions = Array\.isArray\(queue\.pending\) \? queue\.pending : \[\]/);
  assert.match(queueLoader, /Pending submissions/);
  assert.match(html, /Outstanding moderator work/);
});

test('direct moderation actions open with an editable, action-specific audit-reason suggestion', () => {
  assert.match(html, /function getModerationActionReasonSuggestion\(action, post, classification = 'general'\)/);
  assert.match(html, /Reviewed by moderator; approved for publication\./);
  assert.match(html, /Reviewed by moderator; not approved for publication\./);
  assert.match(html, /Reviewed by moderator; removed under community policy\./);
  assert.match(html, /getModerationActionReasonSuggestion\([\s\S]*?classificationSelect\?\.value/);
  assert.match(html, /A suggested audit note is prefilled; edit when needed/);
  assert.match(html, /rawReason\.length < 8 \|\| rawReason\.length > 1000/);
});

test('legacy entity-encoded rich markup is decoded once and sanitized before rendering', () => {
  const start = html.indexOf('function renderRichValue(value, flaggedTerms)');
  const end = html.indexOf('function richToPlainText(value)', start);
  assert.ok(start >= 0 && end > start, 'renderRichValue function should be present');
  const source = html.slice(start, end);

  const decodeHtmlEntities = (value) => String(value)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
  const renderHighlightedText = value => String(value);
  const render = new Function(
    'sanitizeRichHtml',
    'decodeHtmlEntities',
    'renderHighlightedText',
    'document',
    source + '; return renderRichValue;'
  )(sanitizeRichHtml, decodeHtmlEntities, renderHighlightedText, undefined);

  const rendered = render('&quot;Stan Malot, hospital patient&quot;&lt;br /&gt;', []);
  assert.equal(rendered, '"Stan Malot, hospital patient"<br />');
  const unsafe = render('&lt;img src=x onerror=alert(1)&gt;Visible text', []);
  assert.equal(unsafe, 'Visible text');
  assert.doesNotMatch(unsafe, /onerror|<img/i);
});

test('dark mode loader keeps the dark backdrop but turns navy SVG artwork white', () => {
  assert.match(html, /html\.dark \.mh-loading-overlay\{background:rgba\(15,23,42,\.985\)/);
  assert.match(html, /html\.dark \.mh-loader-scene \[fill="#0A2A43"\]\{fill:#f8fafc !important\}/);
  assert.match(html, /html\.dark \.mh-loader-scene \[stroke="#0A2A43"\]\{stroke:#f8fafc !important\}/);
  assert.match(html, /html\.dark \.mh-loader-wordmark\{fill:#f8fafc\}/);
});

test('moderator badge counts deduplicated work categories and refreshes during an active session', () => {
  const cloud = readFileSync(new URL('../backend/supabase-client.js', import.meta.url), 'utf8');
  assert.ok(cloud.includes('async function getModeratorQueueCounts()'));
  assert.ok(cloud.includes(".range(offset, offset + 499)"));
  assert.ok(cloud.includes('moderatorPostHasOpenAutomatedSignal'));
  assert.ok(cloud.includes('moderatorPostNeedsScreeningFollowUp'));
  assert.ok(cloud.includes('const outstandingTargets = new Set([...postWorkIds, ...reportTargets])'));
  assert.ok(cloud.includes('totalOutstanding: outstandingTargets.size'));
  assert.ok(cloud.includes('getModeratorQueueCounts,'));

  assert.ok(html.includes('let cloudOutstandingWorkCount = null'));
  assert.ok(html.includes('let cloudPendingReportCount = null'));
  assert.ok(html.includes('async function refreshCloudModeratorBadgeCounts()'));
  assert.ok(html.includes('counts?.totalOutstanding'));
  assert.ok(html.includes('counts?.pendingReports'));
  assert.ok(html.includes('window.setInterval('));
  assert.ok(html.includes("window.addEventListener('focus'"));
  assert.ok(html.includes("document.addEventListener('visibilitychange'"));
  assert.ok(html.includes('stopModeratorBadgeRefresh()'));
  assert.ok(html.includes('cloudUser?.id !== requestingUserId'));
});

test('moderator mnemonic queries use only the live mnemonic_status enum values', () => {
  const cloud = readFileSync(new URL('../backend/supabase-client.js', import.meta.url), 'utf8');
  const queue = cloud.slice(cloud.indexOf('async function getModeratorQueue()'), cloud.indexOf('async function getModeratorQueueCounts()'));
  const counts = cloud.slice(cloud.indexOf('async function getModeratorQueueCounts()'), cloud.indexOf('async function getModeratorMnemonic('));
  assert.match(queue, /\.eq\('status', 'pending_review'\)/);
  assert.ok(counts.includes(".select('id,status,ai_moderation_flagged"));
  assert.doesNotMatch(queue, /\.in\('status', \['pending_review', 'pending'\]\)/);
  assert.doesNotMatch(counts, /\.in\('status', \['pending_review', 'pending'\]\)/);
  assert.match(queue, /\.eq\('status', 'pending'\)/); // report_status enum remains distinct and valid
  assert.match(html, /id="runModeratorScreeningPatrol"[^>]*class="mh-moderator-patrol-btn/);
});


test('moderator queue action buttons have explicit high-contrast styling independent of Tailwind utilities', () => {
  assert.match(html, /id="runModeratorScreeningPatrol"[^>]*class="mh-moderator-patrol-btn/);
  assert.match(html, /\.mh-moderator-patrol-btn\s*\{[\s\S]*?background-color:\s*#5eead4 !important;[\s\S]*?color:\s*#042f2e !important;/);
  assert.match(html, /\.mh-moderator-patrol-btn:hover\s*\{[\s\S]*?background-color:\s*#99f6e4 !important;/);
  assert.match(html, /class="mh-screening-follow-up-copy/);
  assert.match(html, /\.mh-screening-follow-up-copy\s*\{\s*color:\s*#fde68a !important;/);
  assert.match(html, /class="mh-screening-follow-up-review-btn/);
  assert.match(html, /\.mh-screening-follow-up-review-btn\s*\{[\s\S]*?background-color:\s*#fbbf24 !important;[\s\S]*?color:\s*#1c1917 !important;/);
  assert.match(html, /\.mh-moderator-patrol-btn:focus-visible[\s\S]*?outline:\s*3px solid #f8fafc !important;/);
});


test('moderator workload badge forces high-contrast numerals in dark mode', () => {
  assert.ok(html.includes('html.dark .mod-pending-badge,'));
  assert.ok(html.includes('html.dark #pendingBadge {'));
  assert.ok(html.includes('background-color: #fbbf24 !important;'));
  assert.ok(html.includes('color: #111827 !important;'));
  assert.ok(html.includes('-webkit-text-fill-color: #111827 !important;'));
  assert.ok(html.includes('font-weight: 800 !important;'));
  assert.ok(html.includes('title="Outstanding moderator work" aria-label="Outstanding moderator work"'));
});
