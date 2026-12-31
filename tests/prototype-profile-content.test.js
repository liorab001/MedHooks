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
const script = html.slice(start + "<script>".length, end);

test("prototype inline JavaScript parses after profile and content-policy updates", () => {
  assert.doesNotThrow(() => new Function(script));
});

test("profiles are reachable from navigation and contributor names", () => {
  assert.match(html, /data-tab="profile" onclick="openProfile\(getCurrentDemoAuthor\(\)\)(?:; closeNavSidebar\(\);)?"/);
  assert.match(html, /id="view-profile"/);
  assert.match(script, /function openProfile\(author\)/);
  assert.match(script, /function renderProfile\(\)/);
  assert.match(script, /openProfile\(\$\{htmlJsArg\(m\.author\)\}\)/);
});

test("profile summaries display post counts and received upvotes", () => {
  assert.match(script, /getAuthorSummary\(state\.mnemonics, author, cloudMode && cloudUser \? cloudUser\.id : null\)/);
  assert.match(script, /t\('statPublishedLabel'\)/);
  assert.match(script, /t\('statUpvotesLabel'\)/);
  assert.match(script, /\$\{Number\(post\.upvotes\) \|\| 0\} upvotes/);
});

test("profile and card modal track and display saved, shared, and Anki export counts", () => {
  const { getAuthorSummary } = require("../profile-utils.js");
  const summary = getAuthorSummary([
    { id: "1", author: "@a", status: "published", upvotes: 5, savesCount: 10, sharesCount: 3, ankiExportsCount: 4 },
    { id: "2", author: "@a", status: "published", upvotes: 2, savesCount: 5, sharesCount: 1, ankiExportsCount: 2 },
    { id: "3", author: "@a", status: "pending", upvotes: 9, savesCount: 99, sharesCount: 99, ankiExportsCount: 99 }
  ], "@a");
  assert.equal(summary.totalSaves, 15);
  assert.equal(summary.totalShares, 4);
  assert.equal(summary.totalAnkiExports, 6);
  assert.equal(summary.totalExports, 10);

  assert.match(script, /function renderEngagementStripHtml\(post\)/);
  assert.match(script, /post\.savesCount =/);
  assert.match(script, /recordPostEngagement\(postId, 'sharesCount', 1\)/);
  assert.match(script, /post\.ankiExportsCount = getPostEngagementCount\(post, 'ankiExportsCount'\) \+ 1/);
  assert.match(script, /t\('statSavedLabel'\)/);
  assert.match(script, /t\('statSharedLabel'\)/);
  assert.match(script, /t\('statAnkiLabel'\)/);
});

test("pending and removed posts are excluded from public browse results", () => {
  assert.match(script, /m\.status !== 'pending' && m\.status !== 'removed'/);
});

test("inappropriate language is reportable and flagged submissions require moderator review", () => {
  assert.match(html, /value="Inappropriate or offensive language\/content"/);
  assert.match(html, /id="inappropriateContentNotice"/);
  assert.match(script, /findPotentiallyInappropriateTerms\(\[payload\.title, payload\.hook, payload\.explanation\]/);
  assert.match(script, /status: requiresReview \? 'pending' : 'published'/);
  assert.match(script, /r\.automated \? /);
  assert.match(script, /Approved flagged mnemonic and published/);
});

test("flagged posts stay hidden until fixed and moderator clears flag, with high-contrast dark mode marks", () => {
  assert.match(html, /html\.dark mark\.inaccuracy-mark/);
  assert.match(html, /background-color:\s*#facc15;\s*color:\s*#0f172a;/);
  assert.match(script, /class="inaccuracy-mark rounded bg-amber-200\/95/);
  assert.match(script, /class="inaccuracy-chip px-2 py-0\.5 rounded bg-amber-200\/90/);

  const { getAuthorSummary } = require("../profile-utils.js");
  const summary = getAuthorSummary([
    { id: "1", author: "@a", status: "published", upvotes: 5 },
    { id: "2", author: "@a", status: "flagged", upvotes: 3, inaccuracyFlag: { active: true } }
  ], "@a");
  assert.equal(summary.postCount, 1);
  assert.equal(summary.pendingReviewCount, 1);

  assert.match(script, /post\.status = 'flagged';/);
  assert.match(script, /m\.status !== 'pending' && m\.status !== 'removed' && m\.status !== 'flagged'/);
  assert.match(script, /revisionNotice:\s*true/);
  assert.match(script, /Clear flag &amp; republish/);
  assert.match(script, /post\.status === 'flagged'\) \{\s*post\.status = 'published';/);
});

test("saved toast includes a clickable link to jump directly to the user's saved list", () => {
  assert.match(html, /id="toastAction"/);
  assert.match(html, /function showToast\(msg, action = null\)/);
  assert.match(html, /function openSavedList\(\)/);
  assert.match(html, /showToast\(t\('toastSavedToDeck'\), \{ label: t\('toastViewSaved'\), onClick: openSavedList \}\);/);
  assert.match(html, /profileSavedSection/);
});

test("mobile portrait reinforcement prevents header overlaps, limits hero tags, and hardens iOS images", () => {
  assert.match(html, /@media \(max-width: 767px\)[\s\S]*?#headerInlineNav\s*\{\s*display:\s*none\s*!important;/);
  assert.match(html, /@media \(max-width: 639px\)[\s\S]*?#headerBrandSlot\s*\{\s*display:\s*none\s*!important;/);
  assert.match(html, /const INITIAL_VISIBLE_TAGS = 8;/);
  assert.match(html, /function toggleShowAllFilterTags\(\)/);
  assert.match(html, /\.post-diagram-img\s*\{[\s\S]*?flex-shrink:\s*0;/);
  assert.match(html, /if \(record\.dataUrl\)\s*\{\s*post\.imageData = record\.dataUrl;/);
});

test("study mode uses CSS grid stacking so back-face diagrams never clip", () => {
  assert.match(html, /\.study-card\s*\{[\s\S]*?display:\s*grid;/);
  assert.match(html, /\.study-face\s*\{[\s\S]*?grid-area:\s*1\s*\/\s*1;/);
  assert.doesNotMatch(html, /\.study-back\s*\{[^}]*position:\s*absolute;/);
});
