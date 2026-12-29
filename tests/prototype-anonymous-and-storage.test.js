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
