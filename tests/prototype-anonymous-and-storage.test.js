const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");

const html = readFileSync(
  path.join(__dirname, "..", "MedHooks - Community Mnemonics Hub Prototype.html"),
  "utf8"
);
const start = html.lastIndexOf("<script>");
const end = html.lastIndexOf("</script>");
assert.ok(start >= 0 && end > start);
const script = html.slice(start + "<script>".length, end);

test("prototype inline JavaScript parses after anonymous posting and storage updates", () => {
  assert.doesNotThrow(() => new Function(script));
});

test("submission form provides anonymous posting option with moderator visibility notice", () => {
  assert.match(html, /id="postAnonymously"/);
  assert.match(html, /id="anonymousModerationNotice"/);
  assert.match(html, /moderators still have access to see which account uploaded the post/i);
});

test("browse hides anonymous author identity publicly while showing moderator-only attribution", () => {
  assert.match(script, /m\.isAnonymous/);
  assert.match(script, />Anonymous<\/span>/);
  assert.match(script, /state\.role === 'moderator'/);
  assert.match(script, /Mod view: \$\{escapeHtml\(m\.author\)\}/);
});

test("moderator queue displays actual uploader for anonymous posts", () => {
  assert.match(script, /Posted Anonymously/);
  assert.match(script, /Actual uploader \(visible to moderators only\):/);
});

test("prototype wires IndexedDB persistence for state and uploaded media with backup controls", () => {
  assert.match(html, /<script src="\.\/storage-utils\.js"><\/script>/);
  assert.match(html, /id="storageModal"/);
  assert.match(html, /handleExportBackup\(\)/);
  assert.match(html, /handleImportBackup\(event\)/);
  assert.match(html, /handleResetLocalData\(\)/);
  assert.match(script, /storageClient\.saveMedia\(/);
  assert.match(script, /await persistAppState\(\)/);
  assert.match(script, /await hydrateAppState\(\)/);
});

test("prototype uses MedHooks logo assets for header, welcome gate, and favicon", () => {
  const { existsSync } = require("node:fs");
  const root = path.join(__dirname, "..");
  assert.ok(existsSync(path.join(root, "assets", "medhooks-logo-horizontal.png")));
  assert.ok(existsSync(path.join(root, "assets", "medhooks-logo-stacked.png")));
  assert.ok(existsSync(path.join(root, "assets", "medhooks-icon.png")));
  assert.ok(existsSync(path.join(root, "assets", "medhooks-app-icon.jpg")));

  assert.match(html, /href="\.\/assets\/medhooks-icon\.png"/);
  assert.match(html, /href="\.\/assets\/medhooks-app-icon\.jpg"/);
  assert.match(html, /src="\.\/assets\/medhooks-logo-horizontal\.png"/);
  assert.match(html, /src="\.\/assets\/medhooks-logo-stacked\.png"/);
  assert.doesNotMatch(script, /medhooks-icon\.png|medhooks-logo-/);
});

test("report form exposes standard autofill attributes for browser email and name suggestions", () => {
  assert.match(html, /<form id="reportForm" autocomplete="on"/);
  assert.match(html, /id="reporterName" name="name"[^>]*autocomplete="name"/);
  assert.match(html, /id="reportEmail" name="email" type="email" required autocomplete="email" inputmode="email"/);
});

test("users can edit their own mnemonics including anonymous and pending posts", () => {
  assert.match(html, /id="submitViewTitle"/);
  assert.match(html, /id="editingPostBadge"/);
  assert.match(html, /onclick="cancelMnemonicForm\(\)"/);
  assert.match(script, /function openEditPost\(postId, returnTab = 'browse'\)/);
  assert.match(script, /if \(post\.author !== author\)/);
  assert.match(script, /function resetMnemonicFormMode\(\)/);
  assert.match(script, /const isOwner = m\.author === currentAuthor;/);
  assert.match(script, /openEditPost\(\$\{htmlJsArg\(m\.id\)\}, 'browse'\)/);
  assert.match(script, /openEditPost\(\$\{htmlJsArg\(post\.id\)\}, 'profile'\)/);
  assert.match(script, /post\.updatedAt = new Date\(\)\.toISOString\(\)/);
});

test("moderators can view full reported posts, mark inaccurate words, explain issues, and set an edit window", () => {
  assert.match(script, /function toggleModeratorFullPost\(caseId\)/);
  assert.match(script, /View full post/);
  assert.match(script, /function toggleModeratorMarkerMode\(caseId\)/);
  assert.match(script, /function markSelectedTextForPost\(postId\)/);
  assert.match(script, /function saveInaccuracyFlag\(caseId\)/);
  assert.match(script, /function clearInaccuracyFlag\(caseId\)/);
  assert.match(script, /7 days \(1 week\)/);
  assert.match(script, /student organization portal/i);
  assert.match(script, /post\.inaccuracyFlag\.studentRevisedAt = post\.updatedAt/);
  assert.match(html, /id="editInaccuracyBanner"/);
});

test("prototype includes dark mode, dark logo assets, collapsible search hero, and dominant tag coloring", () => {
  const { existsSync } = require("node:fs");
  const root = path.join(__dirname, "..");
  assert.ok(existsSync(path.join(root, "assets", "medhooks-logo-horizontal-dark.png")));
  assert.ok(existsSync(path.join(root, "assets", "medhooks-logo-stacked-dark.png")));

  assert.match(html, /darkMode:\s*'class'/);
  assert.match(html, /id="themeToggleBtn"/);
  assert.match(script, /function toggleTheme\(\)/);

  assert.match(html, /id="searchHeroCollapse"/);
  assert.match(html, /id="headerBrandSlot"/);
  assert.match(html, /id="headerSearchBtn"/);
  assert.match(script, /function updateScrollChrome\(\)/);
  assert.match(script, /function scrollToAndFocusSearch\(\)/);

  assert.match(html, /<script src="\.\/tag-colors\.js"><\/script>/);
  assert.match(script, /getPostColorFamily\(m\.tags, tagCounts, normalizeTagKey\)/);
  assert.match(script, /getPrimaryTagForPost\(m\.tags, tagCounts, normalizeTagKey\)/);
});

test("prototype supports centered Post-it mnemonic modal and rich link share preview", () => {
  assert.match(html, /property="og:image" content="\.\/assets\/medhooks-app-icon\.jpg"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.match(html, /id="mnemonicDetailModal"/);
  assert.match(html, /id="shareModal"/);
  assert.match(html, /@keyframes postitLiftIn/);
  assert.match(html, /@keyframes postitLiftOut/);

  assert.match(script, /function handleCardClick\(event, postId\)/);
  assert.match(script, /function openMnemonicModal\(postId, sourceEl = null\)/);
  assert.match(script, /function closeMnemonicModal\(\)/);
  assert.match(script, /function openShareModal\(postId\)/);
  assert.match(script, /function buildShareUrl\(postId\)/);
  assert.match(script, /function buildShareMessage\(post\)/);
  assert.match(script, /function openPostFromHash\(\)/);
  assert.match(script, /student organization portal/i);
});
