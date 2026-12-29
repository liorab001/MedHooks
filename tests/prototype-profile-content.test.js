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
  assert.match(script, /getAuthorSummary\(state\.mnemonics, author\)/);
  assert.match(script, /Published mnemonics/);
  assert.match(script, /Upvotes received/);
  assert.match(script, /\$\{Number\(post\.upvotes\) \|\| 0\} upvotes/);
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
