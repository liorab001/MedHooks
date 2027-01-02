import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import richTextUtils from '../rich-text-utils.js';
const { sanitizeRichHtml } = richTextUtils;

const html = readFileSync(new URL('../MedHooks - Community Mnemonics Hub Prototype.html', import.meta.url), 'utf8');

test('moderator badge counts pending submissions separately from pending community reports', () => {
  assert.match(html, /let cloudPendingSubmissions = \[\]/);
  const updater = html.slice(html.indexOf('function updateBadges'), html.indexOf('// Moderator Queue'));
  assert.match(updater, /const reportCount = cloudMode \? cloudReports\.length : state\.reports\.length/);
  assert.match(updater, /cloudPendingSubmissions\.length/);
  assert.match(updater, /state\.mnemonics\.filter\(post => \['pending', 'pending_review'\]\.includes\(post\.status\)\)/);
  assert.match(updater, /modReportsCount/);

  const queueLoader = html.slice(html.indexOf('async function renderCloudModeratorQueue'), html.indexOf('function switchModTab'));
  assert.match(queueLoader, /cloudPendingSubmissions = Array\.isArray\(queue\.pending\) \? queue\.pending : \[\]/);
  assert.match(queueLoader, /Pending submissions/);
  assert.match(html, /Pending submissions awaiting moderator review/);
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

test('moderator badge uses exact pending counts and refreshes during an active session', () => {
  const cloud = readFileSync(new URL('../backend/supabase-client.js', import.meta.url), 'utf8');
  assert.match(cloud, /async function getModeratorQueueCounts\\(\\)/);
  assert.match(cloud, /\\.select\\('id', \\{ count: 'exact', head: true \\}\\)[\\s\\S]*?\\.in\\('status', \\['pending_review', 'pending'\\]\\)/);
  assert.match(cloud, /\\.eq\\('status', 'pending'\\)/);
  assert.match(cloud, /getModeratorQueueCounts,/);

  assert.match(html, /let cloudPendingSubmissionCount = null/);
  assert.match(html, /let cloudPendingReportCount = null/);
  assert.match(html, /async function refreshCloudModeratorBadgeCounts\\(\\)/);
  assert.match(html, /cloudPendingSubmissionCount = Math\\.max\\(0, Number\\(counts\\?\\.pendingSubmissions\\) \\|\\| 0\\)/);
  assert.match(html, /cloudPendingReportCount = Math\\.max\\(0, Number\\(counts\\?\\.pendingReports\\) \\|\\| 0\\)/);
  assert.match(html, /window\\.setInterval\\([\\s\\S]*?30000\\)/);
  assert.match(html, /window\\.addEventListener\\('focus'/);
  assert.match(html, /document\\.addEventListener\\('visibilitychange'/);
  assert.match(html, /stopModeratorBadgeRefresh\\(\\)/);
  assert.match(html, /cloudUser\\?\\.id !== requestingUserId/);
});
