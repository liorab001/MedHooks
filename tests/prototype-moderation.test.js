const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");

const html = readFileSync(
  path.join(__dirname, "..", "MedHooks - Community Mnemonics Hub Prototype.html"),
  "utf8"
);
const inlineScriptStart = html.lastIndexOf("<script>");
const inlineScriptEnd = html.lastIndexOf("</script>");
assert.ok(inlineScriptStart >= 0 && inlineScriptEnd > inlineScriptStart);
const inlineScript = html.slice(inlineScriptStart + "<script>".length, inlineScriptEnd);

test("prototype inline JavaScript parses", () => {
  assert.doesNotThrow(() => new Function(inlineScript));
});

test("submission guidance encourages broad but relevant tags", () => {
  assert.match(html, /Add as many <strong>relevant<\/strong> tags as you can/);
  assert.match(html, /unrelated tags may be removed by moderators/i);
});

test("public reports can flag irrelevant or misleading tags", () => {
  assert.match(html, /value="Irrelevant, excessive, or misleading tags"/);
  assert.match(html, /id="tagRelevanceNotice"/);
});

test("moderators can edit tags and prepare a contributor change notice", () => {
  assert.match(inlineScript, /function saveModeratorTagChanges\(caseId\)/);
  assert.match(inlineScript, /recordAuthorNotice\(report, post, 'tag-change'/);
  assert.match(inlineScript, /Updated mnemonic tags:/);
});

test("conduct warnings are separate from copyright strikes", () => {
  assert.match(inlineScript, /function warnReportedAuthor\(caseId\)/);
  assert.match(inlineScript, /state\.authorWarnings\[post\.author\]/);
  assert.match(inlineScript, /state\.authorStrikes\[author\]/);
  assert.match(html, /Conduct Warnings/);
});

test("posting blocks are enforced in submission and can be restored", () => {
  assert.match(inlineScript, /if \(state\.blockedAuthors\[author\]\)/);
  assert.match(inlineScript, /function setReportedAuthorBlock\(caseId, shouldBlock\)/);
  assert.match(inlineScript, /function unblockAuthorPosting\(author\)/);
});
