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


test("account deletion requires an explicit choice and defaults to deleting published posts", () => {
  assert.match(html, /id="profileAccountSection"/);
  assert.match(html, /id="deleteAccountModal"/);
  assert.match(html, /id="deleteAllPublishedPosts" type="checkbox" checked/);
  assert.match(html, /id="confirmAccountDeletionAck"/);
  assert.match(html, /id="confirmAccountDeletionWord"/);
  assert.match(html, /value="Contributor request to remove a post"/);
  assert.match(html, /value="Personal data, privacy, or identity concern"/);
  assert.match(script, /function openAccountDeletionModal\(\)/);
  assert.match(script, /function confirmAccountDeletion\(\)/);
  assert.match(script, /cloudApi\.getAccountDeletionPreview/);
  assert.match(script, /const deleteAllPublishedPosts = document\.getElementById\('deleteAllPublishedPosts'\)\.checked/);
  assert.match(script, /cloudApi\.deleteAccount\(\{ keepPublishedPosts: !deleteAllPublishedPosts \}\)/);
  assert.match(script, /bookmarkedIds\.clear\(\)/);
  assert.match(script, /type DELETE/);
  assert.doesNotMatch(html, /data-legacy-rights-confirm|id="confirmLegacyRights"/);
  assert.doesNotMatch(script, /selectedLegacyPostIds|confirmLegacyPostIds/);
  assert.match(html, /the licence is generally irrevocable/i);
  assert.match(html, /copies already redistributed by others/i);
});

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
  const browseStart = script.indexOf("function renderBrowse()");
  const browseEnd = script.indexOf("function showTagFeedback(");
  const browseSection = script.slice(browseStart, browseEnd);
  assert.doesNotMatch(browseSection, /medhooks-icon\.png|medhooks-logo-/);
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
  assert.match(script, /function updateScrollChrome\(/);
  assert.match(script, /function scrollToAndFocusSearch\(\)/);

  assert.match(html, /<script src="\.\/tag-colors\.js"><\/script>/);
  assert.match(script, /getPostColorFamily\(m\.tags, tagCounts, normalizeTagKey\)/);
  assert.match(script, /getPrimaryTagForPost\(m\.tags, tagCounts, normalizeTagKey\)/);
});

test("prototype supports 3D paper-fold Post-it modal, metallic tag bands, hysteresis scroll collapse, and simplified Share modal", () => {
  assert.match(html, /property="og:image" content="https:\/\/medhooks\.app\/assets\/medhooks-og-card\.png"/);
  assert.match(html, /name="twitter:card" content="summary"/);
  assert.match(html, /id="mnemonicDetailModal"/);
  assert.match(html, /id="shareModal"/);
  assert.match(html, /perspective:\s*1400px/);
  assert.match(html, /@keyframes postitLiftIn/);
  assert.match(html, /rotateX\(52deg\)/);
  assert.match(html, /@keyframes postitPaperSheen/);
  assert.match(html, /@keyframes postitLiftOut/);

  assert.match(html, /\.mh-band-teal/);
  assert.match(html, /\.mh-band-indigo/);
  assert.match(html, /\.mh-band::after/);
  assert.match(script, /mh-band mh-band-\$\{colorFamily\}/);

  assert.match(script, /cachedHeroHeight/);
  assert.match(script, /const triggerY = Math\.max\(80, cachedHeroHeight - 8\)/);
  assert.match(script, /y < triggerY - 90/);
  assert.match(html, /id="headerInlineNav"/);
  assert.match(script, /inlineNav\.classList\.toggle\('is-hidden-scrolled', compactHeader\)/);
  assert.match(script, /sidebarToggle\.classList\.toggle\('is-hidden-top', !compactHeader\)/);

  assert.match(script, /function handleCardClick\(event, postId\)/);
  assert.match(script, /function openMnemonicModal\(postId, sourceEl = null\)/);
  assert.match(script, /function closeMnemonicModal\(\)/);
  assert.match(script, /function openShareModal\(postId\)/);
  assert.match(script, /medhooks-logo-stacked\.png/);
  assert.match(script, /onerror="this\.onerror=null;this\.src='\.\/assets\/medhooks-icon\.png';"/);
  assert.match(script, />Copy link<\/span>/);
  assert.doesNotMatch(script, /Share via device/);
  assert.match(script, /function buildShareUrl\(postId\)/);
  assert.match(script, /function buildShareMessage\(post\)/);
  assert.match(script, /function openPostFromHash\(\)/);
});

test("prototype features full-bleed search hero, scroll progress bar, bookmarks, sort toolbar, 3D Study Mode, and / shortcut", () => {
  const heroIdx = html.indexOf('id="searchHeroCollapse"');
  const mainIdx = html.indexOf("<main ");
  assert.ok(heroIdx > -1 && mainIdx > -1 && heroIdx < mainIdx, "searchHeroCollapse should sit full-bleed outside <main>");

  assert.match(html, /id="scrollProgressBar"/);
  assert.match(html, /id="browseToolbar"/);
  assert.match(html, /id="savedFilterBtn"/);
  assert.match(html, /id="savedCountBadge"/);
  assert.match(html, /data-sort="newest"/);
  assert.match(html, /data-sort="top"/);
  assert.match(html, /data-sort="az"/);
  assert.match(html, /id="studyModeModal"/);
  assert.match(html, /id="studyCardContainer"/);
  assert.match(html, /\.study-card\.is-flipped/);

  assert.match(script, /const BOOKMARKS_KEY = 'medhooks_bookmarks'/);
  assert.match(script, /function toggleBookmark\(postId\)/);
  assert.match(script, /function bookmarkButtonHtml\(postId/);
  assert.match(script, /function setBrowseSort\(mode\)/);
  assert.match(script, /function toggleSavedFilter\(\)/);
  assert.match(script, /function getFilteredBrowseList\(/);
  assert.match(script, /function openStudyMode\(\)/);
  assert.match(script, /function flipStudyCard\(\)/);
  assert.match(script, /function stepStudyCard\(delta\)/);
  assert.match(script, /function shuffleStudyDeck\(\)/);
  assert.match(script, /e\.key === '\/'/);
  assert.match(script, /progressBar\.style\.transform = `scaleX\(/);
  assert.match(html, /id="siteHeader"/);
  assert.match(html, /\.site-header\.is-scrolled/);
  assert.match(script, /header\.classList\.toggle\('is-scrolled'/);
  assert.match(html, /Created by(?:<\/span>)? <a href="https:\/\/github\.com\/liorab001"/);
  assert.match(html, /data-tab="about"/);
  assert.match(html, /id="view-about"/);
  assert.match(html, /Israeli medical student community/);
  assert.match(script, /function renderAboutStats\(\)/);
  assert.match(html, /id="sidebarToggleBtn"/);
  assert.match(html, /id="navSidebar"/);
  assert.match(html, /\.sidebar-nav-item\.is-active/);
  assert.match(script, /function toggleNavSidebar\(\)/);
  const aboutSection = html.slice(html.indexOf('id="view-about"'), html.indexOf("</main>"));
  assert.doesNotMatch(aboutSection, /Created by/);
});



test("cloud mode never persists or hydrates server-sourced content into local browser storage", () => {
  assert.match(script, /async function persistAppState\(\) \{\s*if \(cloudMode\) return \{ persisted: false, backend: 'cloud' \}/);
  assert.match(script, /async function hydrateAppState\(\) \{\s*if \(cloudMode\) return \{ snapshot: null, backend: 'cloud' \}/);
  assert.match(script, /if \(event === 'SIGNED_OUT'\) \{\s*\/\/ Moderator\/member cloud rows must not survive sign-out[\s\S]*?storageClient\.clearAll\(\)/);
  assert.match(script, /async function initializeCloudMode\(\) \{\s*cloudMode = true;[\s\S]*?await storageClient\.clearAll\(\)/);
  assert.match(script, /async function confirmAccountDeletion\(\)[\s\S]*?await cloudApi\.deleteAccount\([\s\S]*?await storageClient\.clearAll\(\)/);
});

test("cloud mode disables local demo backup, import and reset controls", () => {
  assert.match(html, /id="localStorageControls"/);
  assert.match(script, /async function openStorageModal\(\)[\s\S]*?if \(cloudMode\)[\s\S]*?controls\.classList\.add\('hidden'\)/);
  assert.match(script, /async function handleExportBackup\(\) \{\s*if \(cloudMode\)/);
  assert.match(script, /async function handleImportBackup\(e\) \{\s*if \(cloudMode\)/);
  assert.match(script, /async function handleResetLocalData\(\) \{\s*if \(cloudMode\)/);
});
