import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const html = readFileSync(
  new URL("../MedHooks - Community Mnemonics Hub Prototype.html", import.meta.url),
  "utf8",
);
const start = html.indexOf("function exportPostScreeningReport(postId)");
const end = html.indexOf("function renderCopyrightScreeningMarkup(post)", start);
const exporter = html.slice(start, end);

test("screening report export is available for every post in Manage posts", () => {
  assert.ok(start >= 0, "The report exporter must exist.");
  assert.ok(end > start, "The exporter must be defined before the screening renderer.");
  assert.match(html, /Export screening report/);
  assert.match(html, /exportPostScreeningReport\(' \+ htmlJsArg\(post\.id\)/);
  assert.match(html, /exportPostScreeningReport\(postId\)/);
  const manageStart = html.indexOf("function renderCloudModeratorContentResults()");
  const manageEnd = html.indexOf("async function renderCloudModeratorContent()", manageStart);
  const manageCards = html.slice(manageStart, manageEnd);
  assert.ok(manageStart >= 0 && manageEnd > manageStart);
  assert.match(manageCards, /Export screening report/);
  assert.match(manageCards, /renderCopyrightScreeningMarkup\(post\)/);
});

test("screening report export requires an active moderator or admin session", () => {
  assert.match(exporter, /!cloudUser/);
  assert.match(exporter, /\['moderator', 'admin'\]\.includes\(cloudRole\?\.role\)/);
  assert.match(exporter, /cloudRole\?\.is_suspended/);
  assert.match(exporter, /Active moderator access is required/);
});

test("screening report includes computed module states and image screening coverage", () => {
  for (const field of [
    "policy.modules",
    "policy.engine_version",
    "policy.screening_version",
    "imageOcr.extraction_status",
    "textPii.status",
    "nonTextPii.status",
    "nonTextPii.detectors?.qr_code",
    "nonTextPii.detectors?.face_detection",
    "nonTextPii.detectors?.barcode_detection",
    "imageContent.status",
    "imagePerceptual.status",
    "imageMetadata.status",
    "policy.review_required",
  ]) {
    assert.ok(exporter.includes(field), `Missing screening field: ${field}`);
  }
});

test("screening report contains redacted signal evidence and explicit limitations", () => {
  assert.match(exporter, /signal\.explanation/);
  assert.match(exporter, /signal\.evidence/);
  assert.match(exporter, /signal\.uncertainty/);
  assert.match(exporter, /zero-signal or no-match result is not proof/);
  assert.match(exporter, /Incomplete, unavailable, not-configured, and not-applicable checks are not successful clearance/);
  assert.match(exporter, /Raw OCR text, image bytes, signed preview URLs, contributor identity, reporter details, account identifiers and secrets are intentionally excluded/);
});

test("screening report is escaped standalone HTML downloaded locally without external services", () => {
  assert.match(exporter, /const esc = value => escapeHtml/);
  assert.match(exporter, /<!doctype html>/);
  assert.match(exporter, /new Blob\(\[reportHtml\], \{ type: 'text\/html;charset=utf-8' \}\)/);
  assert.match(exporter, /URL\.createObjectURL\(blob\)/);
  assert.match(exporter, /link\.download = 'medhooks-screening-/);
  assert.match(exporter, /URL\.revokeObjectURL\(url\)/);
  assert.doesNotMatch(exporter, /fetch\s*\(|cloudApi\./);
});

test("export does not serialize post bodies, author identity, image payloads or signed preview URLs", () => {
  assert.doesNotMatch(exporter, /post\.(?:author|description|hook|imageData)\b/);
  assert.doesNotMatch(exporter, /signedUrl|signedURL|reporterEmail|reporter_email|auth\.uid/);
  assert.match(exporter, /post\.title/);
  assert.match(exporter, /post\.id/);
});

test("report generation never reads the inline image payload", () => {
  assert.doesNotMatch(exporter, /post\.imageData\b/);
  assert.doesNotMatch(exporter, /post\.(?:author|description|hook)\b/);
});


test("screening report summarizes coverage conservatively and separates positive findings", () => {
  assert.match(exporter, /coverageCounts = \{ complete: 0, incomplete: 0, notConfigured: 0, notApplicable: 0 \}/);
  assert.match(exporter, /\['complete', 'completed', 'success', 'passed', 'no_match'\]/);
  assert.match(exporter, /\['not_configured', 'disabled', 'unconfigured'\]/);
  assert.match(exporter, /\['not_applicable', 'skipped'\]/);
  assert.match(exporter, /else coverageCounts\.incomplete\+\+/);
  assert.match(exporter, /Overall screening coverage/);
  assert.match(exporter, /Positive findings/);
  assert.match(exporter, /Positive findings are shown separately/);
  assert.match(exporter, /Coverage cannot be calculated from this report/);
});


test("screening report summarizes coverage conservatively and separates positive findings", () => {
  assert.match(exporter, /coverageCounts = \{ complete: 0, incomplete: 0, notConfigured: 0, notApplicable: 0 \}/);
  assert.match(exporter, /\['complete', 'completed', 'success', 'passed', 'no_match'\]/);
  assert.match(exporter, /\['not_configured', 'disabled', 'unconfigured'\]/);
  assert.match(exporter, /\['not_applicable', 'skipped'\]/);
  assert.match(exporter, /else coverageCounts\.incomplete\+\+/);
  assert.match(exporter, /Overall screening coverage/);
  assert.match(exporter, /Positive findings/);
  assert.match(exporter, /Positive findings are shown separately/);
  assert.match(exporter, /Coverage cannot be calculated from this report/);
});
