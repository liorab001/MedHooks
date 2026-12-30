const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  normalizeAnkiTags,
  extFromMime,
  dataUrlToBytes,
  resolvePostMedia,
  buildAnkiNoteFields,
  buildAnkiTxtExport,
  buildZipArchive,
  crc32
} = require("../anki-export.js");

const html = fs.readFileSync(
  path.join(__dirname, "..", "MedHooks - Community Mnemonics Hub Prototype.html"),
  "utf8"
);

test("normalizeAnkiTags cleans hashes, whitespace, duplicates, and appends medhooks", () => {
  const tags = normalizeAnkiTags(["#Cardiology", "beta blocker", "cardiology", "  ANS  ", ""]);
  assert.deepEqual(tags, ["cardiology", "beta_blocker", "ans", "medhooks"]);
});

test("buildAnkiNoteFields safely escapes content and includes optional media filename", () => {
  const fields = buildAnkiNoteFields(
    {
      id: "MH-108",
      title: "SIADH <Core>",
      hook: "Soaked Inside & out",
      explanation: "Low serum Na+",
      tags: ["renal", "endocrine"]
    },
    { mediaFilename: "medhooks-mh-108.png" }
  );
  assert.match(fields.front, /SIADH &lt;Core&gt;/);
  assert.match(fields.back, /Soaked Inside &amp; out/);
  assert.match(fields.back, /color:#ffffff;[^>]*>Low serum Na\+/);
  assert.match(fields.back, /<img src="medhooks-mh-108\.png"/);
  assert.deepEqual(fields.tags, ["renal", "endocrine", "medhooks"]);
});

test("buildAnkiTxtExport emits Anki modern tab-separated import headers and tags column", () => {
  const txt = buildAnkiTxtExport([
    { id: "MH-101", title: "Beta-2", hook: "2 big relaxations", explanation: "Airways & arteries", tags: ["ans", "pharmacology"] }
  ]);
  const lines = txt.trim().split("\n");
  assert.equal(lines[0], "#separator:tab");
  assert.equal(lines[1], "#html:true");
  assert.equal(lines[2], "#tags column:3");
  const cols = lines[3].split("\t");
  assert.equal(cols.length, 3);
  assert.equal(cols[2], "ans pharmacology medhooks");
});

test("buildZipArchive creates a valid STORE ZIP archive with matching CRC32 and EOCD", () => {
  const data = new TextEncoder().encode("hello anki");
  const zip = buildZipArchive([{ name: "media", data }]);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  assert.equal(view.getUint32(0, true), 0x04034b50, "local file header signature");
  assert.equal(view.getUint32(14, true), crc32(data), "CRC32 matches payload");
  assert.equal(view.getUint32(zip.length - 22, true), 0x06054b50, "EOCD signature");
});

test("prototype wires Anki export, restores detail modal Save button, adds Profile Saved deck, and fixes dark header buttons", () => {
  assert.match(html, /<script src="\.\/anki-export\.js"><\/script>/);
  assert.match(html, /html\.dark \.site-header #headerSearchBtn,/);
  assert.match(html, /html\.dark \.site-header #themeToggleBtn,/);
  assert.match(html, /html\.dark \.site-header #roleSelect/);

  const detailStart = html.indexOf("function renderMnemonicDetailContent(post)");
  const detailEnd = html.indexOf("function openMnemonicModal(");
  const detailSlice = html.slice(detailStart, detailEnd);
  assert.match(detailSlice, /bookmarkButtonHtml\(post\.id, false\)/);
  assert.match(detailSlice, /exportPostToAnki\(/);

  assert.match(html, /id="profileSavedSection"/);
  assert.match(html, /id="profileSavedPosts"/);
  assert.match(html, /onclick="exportSavedDeckToAnki\(\)"/);
  assert.match(html, /onclick="openSavedStudyDeck\(\)"/);
  assert.match(html, /async function resolveAnkiMedia\(post\)/);
  assert.match(html, /resolveMedia: resolveAnkiMedia/);
});

test("extFromMime and dataUrlToBytes handle PNG, JPEG, WebP, GIF and reject SVG", () => {
  assert.equal(extFromMime("image/png"), "png");
  assert.equal(extFromMime("image/jpeg"), "jpg");
  assert.equal(extFromMime("image/webp"), "webp");
  assert.equal(extFromMime("image/gif"), "gif");
  assert.equal(extFromMime("image/svg+xml"), null);

  const gif = dataUrlToBytes("data:image/gif;base64,R0lGODlhAQABAAAAACw=");
  assert.ok(gif && gif.ext === "gif" && gif.bytes.length > 0);
  assert.equal(dataUrlToBytes("data:image/svg+xml;base64,PHN2Zz4="), null);
});

test("resolvePostMedia resolves direct data URLs and IndexedDB Blob records via resolveMedia", async () => {
  const fromData = await resolvePostMedia({
    imageData: "data:image/png;base64,iVBORw0KGgo="
  });
  assert.equal(fromData.ext, "png");
  assert.ok(fromData.bytes instanceof Uint8Array && fromData.bytes.length > 0);

  const fakeBlob = new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" });
  const fromResolver = await resolvePostMedia(
    { id: "MH-200", imageId: "media-mh-200", imageData: "blob:http://localhost/fake" },
    { resolveMedia: async () => fakeBlob }
  );
  assert.equal(fromResolver.ext, "png");
  assert.deepEqual(Array.from(fromResolver.bytes), [137, 80, 78, 71]);
});

test("buildAnkiNoteFields preserves sanitized rich text colors instead of escaping HTML tags", () => {
  const fields = buildAnkiNoteFields({
    id: "MH-101",
    title: "Beta-2 Receptor Actions",
    hook: '“β2 gives 2 big relaxations: Airways &amp; Arteries (+ <span style="color:#e11d48">Uterus</span>)”<script>evil()</script>',
    explanation: '<b>Gs-coupled</b> <span style="color:#2563eb">↑cAMP</span>',
    tags: ["pharmacology"]
  });
  assert.match(fields.back, /<span style="color:#e11d48">Uterus<\/span>/);
  assert.doesNotMatch(fields.back, /&lt;span/);
  assert.doesNotMatch(fields.back, /<script/i);
  assert.match(fields.back, /<b>Gs-coupled<\/b>/);
  assert.match(fields.back, /<span style="color:#2563eb">↑cAMP<\/span>/);
});

test("buildAnkiNoteFields does not double-escape leftover HTML entities in plain-text hooks", () => {
  const fields = buildAnkiNoteFields({
    id: "MH-110",
    title: "Prevotella spp.",
    hook: "&quot;Prepare to Vote!&quot;",
    explanation: "Normal flora &amp; lung abscess",
    tags: ["microbiology"]
  });
  assert.match(fields.back, /&quot;Prepare to Vote!&quot;/);
  assert.doesNotMatch(fields.back, /&amp;quot;/);
  assert.match(fields.back, /Normal flora &amp; lung abscess/);
  assert.doesNotMatch(fields.back, /&amp;amp;/);
});
