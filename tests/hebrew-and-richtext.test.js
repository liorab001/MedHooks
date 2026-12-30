const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  hasHebrew,
  detectTextDir,
  stripHtmlToText,
  sanitizeRichHtml
} = require("../rich-text-utils.js");
const { getTranslation } = require("../i18n.js");
const { buildAnkiNoteFields, normalizeAnkiTags } = require("../anki-export.js");

const html = fs.readFileSync(
  path.join(__dirname, "..", "MedHooks - Community Mnemonics Hub Prototype.html"),
  "utf8"
);

test("hasHebrew and detectTextDir accurately handle Hebrew, English, and mixed text", () => {
  assert.equal(hasHebrew("שלום עולם"), true);
  assert.equal(hasHebrew("Beta-2 agonist"), false);
  assert.equal(hasHebrew("Cushing — עודף קורטיזול"), true);
  assert.equal(detectTextDir("עודף cortisol גורם להיפרגליקמיה"), "rtl");
  assert.equal(detectTextDir("Excess ADH retains free water"), "ltr");
  assert.equal(detectTextDir("12345"), "auto");
});

test("sanitizeRichHtml preserves safe formatting and RTL dir while stripping scripts and event handlers", () => {
  const dirty = '<div dir="rtl" onclick="alert(1)"><b style="color:#0f766e">שלום</b> <script>evil()</script><span style="background-color:#fef08a;background-image:url(x)">world</span></div>';
  const clean = sanitizeRichHtml(dirty);
  assert.match(clean, /dir="rtl"/);
  assert.match(clean, /color:#0f766e/);
  assert.match(clean, /background-color:#fef08a/);
  assert.doesNotMatch(clean, /<script/i);
  assert.doesNotMatch(clean, /onclick/i);
  assert.doesNotMatch(clean, /url\(/i);
  assert.equal(stripHtmlToText(clean), "שלום world");
});

test("i18n provides complete English and Hebrew translations including Israeli community About copy", () => {
  assert.equal(getTranslation("he", "navBrowse"), "עיון במאגר");
  assert.match(getTranslation("he", "aboutIsraelBody"), /קהילת הסטודנטים לרפואה בישראל/);
  assert.equal(getTranslation("en", "navAbout"), "About");
});

test("Anki exporter preserves Hebrew tags and applies dir=rtl + right alignment on Hebrew fields", () => {
  assert.deepEqual(normalizeAnkiTags(["עברית", "cardiology"]), ["עברית", "cardiology", "medhooks"]);
  const fields = buildAnkiNoteFields({
    id: "MH-111",
    title: "התקדמות היפרקלמיה",
    hook: "קודם T מתחדד ואז P נעלם",
    explanation: "טיפול ראשוני: IV Calcium gluconate",
    tags: ["cardiology", "עברית"]
  });
  assert.match(fields.front, /dir="rtl"/);
  assert.match(fields.back, /dir="rtl"/);
  assert.match(fields.back, /text-align:right/);
  assert.match(fields.back, /color:#ffffff;/);
});

test("prototype includes fixed header height, EN/HE switcher, rich-text editors, Hebrew share support, and subtle AI demo tags", () => {
  assert.match(html, /overflow-anchor:\s*none/);
  assert.match(html, /height:\s*58px;/);
  assert.match(html, /<script src="\.\/rich-text-utils\.js"><\/script>/);
  assert.match(html, /<script src="\.\/i18n\.js"><\/script>/);
  assert.match(html, /onclick="setLanguage\('he'\)"/);
  assert.match(html, /id="inputHookEditor"/);
  assert.match(html, /id="inputExplanationEditor"/);
  assert.match(html, /function execRichCmd\(/);
  assert.match(html, /function setEditorDir\(/);
  assert.match(html, /בדקו את המנמוניקה הזו ב-MedHooks/);
  assert.match(html, /isAiGenerated:\s*true/);
  assert.match(html, /class="ai-badge"/);
});

test("Anki exports always target the unified MedHook deck and Browse shows bilingual low-results invite card", () => {
  const ankiSrc = fs.readFileSync(path.join(__dirname, "..", "anki-export.js"), "utf8");
  assert.match(ankiSrc, /const deckName = options\.deckName \|\| 'MedHook';/);
  assert.doesNotMatch(ankiSrc, /MedHooks Saved/);
  assert.doesNotMatch(ankiSrc, /MedHooks::/);
  assert.doesNotMatch(html, /deckName:\s*'MedHooks Saved'/);
  assert.match(html, /deckName:\s*'MedHook'/);
  assert.match(html, /Got a good mnemonic you’d like to share\?/);
  assert.match(html, /יש לך מנמוניקה טובה שבא לך לשתף\?/);
  assert.match(html, /function openSubmitWithActiveTags\(\)/);
});

test("RTL arrows mirror cleanly, Hebrew uses modern Heebo font, and Study Mode lives exclusively in Profile Saved deck", () => {
  assert.match(html, /family=Heebo:/);
  assert.match(html, /html\[lang="he"\][\s\S]*?'Heebo'/);
  assert.match(html, /html\[dir="rtl"\] \.rtl-flip\s*\{\s*transform:\s*scaleX\(-1\);/);
  assert.match(html, /stepStudyCard\(document\.documentElement\.dir === 'rtl' \? -1 : 1\)/);
  assert.doesNotMatch(html, /<span>← Prev<\/span>/);
  assert.doesNotMatch(html, /<span>Next →<\/span>/);
  const toolbarStart = html.indexOf('id="browseToolbar"');
  const toolbarEnd = html.indexOf('id="cardsGrid"');
  assert.doesNotMatch(html.slice(toolbarStart, toolbarEnd), /openStudyMode\(/);
  assert.match(html, /onclick="openSavedStudyDeck\(\)"/);
});

test("Submit Tags section translates to Hebrew with תגים title and English-only note", () => {
  assert.equal(getTranslation("he", "submitTagsLabel"), "תגים");
  assert.match(getTranslation("he", "submitTagsTipTitle"), /עזרו ליותר סטודנטים/);
  assert.match(getTranslation("he", "submitTagsTipBody"), /רלוונטיים/);
  assert.match(getTranslation("he", "submitTagsEnglishOnly"), /באנגלית בלבד/);
  assert.match(html, /data-i18n="submitTagsLabel"/);
  assert.match(html, /data-i18n="submitTagsHint"/);
  assert.match(html, /data-i18n="submitTagsTipTitle"/);
  assert.match(html, /data-i18n-html="submitTagsTipBody"/);
  assert.match(html, /data-i18n="submitTagsEnglishOnly"/);
  assert.match(html, /data-i18n-placeholder="submitTagsPlaceholder"/);
});

test("profile and moderator cards render rich-text hooks instead of escaped HTML", () => {
  assert.match(html, /renderRichValue\(post\.hook, flaggedTerms\)\}<\/div>\s*<\/div>\s*<div dir="\$\{detectTextDir\(post\.explanation\)\}"/);
  assert.doesNotMatch(html, /renderHighlightedText\(post\.hook, flaggedTerms\)/);
  assert.doesNotMatch(html, /renderHighlightedText\(post\.explanation, flaggedTerms\)/);
  assert.match(html, /renderRichValue\(post\.hook, inaccDraft\.markedTerms\)/);
  assert.match(html, /renderMarkerText\(post\.id, richToPlainText\(post\.hook\)/);
});

test("role select chevron is inset from the edge and mirrored in RTL", () => {
  assert.match(html, /#roleSelect \{[^}]*appearance: none;[^}]*background-position: right 0\.7rem center/);
  assert.match(html, /html\[dir="rtl"\] #roleSelect \{[^}]*background-position: left 0\.7rem center/);
});

test("syncRichEditor and renderRichValue avoid double-escaping quotes in plain text", () => {
  assert.match(html, /function decodeHtmlEntities\(str\)/);
  assert.match(html, /target\.value = decodeHtmlEntities\(clean\);/);
  assert.match(html, /const decoded = \/&\(\?:quot\|#0\*39\|apos\|amp\|lt\|gt\|nbsp\);\/i\.test\(str\) \? decodeHtmlEntities\(str\) : str;/);
});
