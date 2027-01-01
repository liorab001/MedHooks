import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const html = readFileSync(
  new URL("../MedHooks - Community Mnemonics Hub Prototype.html", import.meta.url),
  "utf8",
);
const browserJourney = readFileSync(
  new URL("../scripts/moderation-browser-integration.mjs", import.meta.url),
  "utf8",
);
const handlerHarness = readFileSync(
  new URL("../scripts/moderation-handler-integration.mjs", import.meta.url),
  "utf8",
);

test("moderator image preview allows HTTPS and loopback-only HTTP test URLs", () => {
  assert.ok(html.includes("/^https:\\/\\//i.test(post.imageData)"));
  assert.ok(html.includes("^http:\\/\\/(?:127\\.0\\.0\\.1|localhost|\\[::1\\])"));
});

test("browser acceptance performs direct Hide in Manage posts, then resolves the separate report", () => {
  const hideAction = browserJourney.indexOf('getByRole("button", { name: "Hide" })');
  const reportsTab = browserJourney.indexOf('page.locator("#modTabReports").click()');
  assert.ok(hideAction >= 0, "The browser journey must exercise the direct Manage posts Hide action.");
  assert.ok(reportsTab > hideAction, "The direct Hide action must occur before switching to Reports.");
  assert.ok(!browserJourney.includes('getByRole("button", { name: "Keep hidden" })'),
    "Keep hidden belongs to the Reports queue and is not a Manage posts library action.");
});

test("browser acceptance supplies two deterministic moderator prompt responses", () => {
  assert.ok(browserJourney.includes("window.__medhooksTestPromptCalls"));
  assert.ok(browserJourney.includes("values: [value, rationale]"));
  assert.ok(browserJourney.includes("The real Manage posts button, UI handler, validation, RPC and rerender still run"));
});

test("browser acceptance waits for the current signal outcome rather than an older scoped row", () => {
  assert.ok(browserJourney.includes("item.disposition === value && item.reason === rationale"));
  assert.ok(browserJourney.includes('values: ["confirmed_concern", staleRationale]'));
  assert.ok(browserJourney.includes("values: [reportRationale]"));
});


test('browser acceptance approves a pending image through audited Manage posts action', () => {
  assert.ok(browserJourney.includes("state.approvalPostId"));
  assert.ok(browserJourney.includes('getByRole("button", { name: "Approve & publish" })'));
  assert.ok(browserJourney.includes("action_type=eq.mnemonic_publish"));
  assert.ok(browserJourney.includes("/storage/v1/object/authenticated/medhooks-images/"));
  assert.ok(browserJourney.includes("privateApprovalRead.ok"));
  assert.ok(browserJourney.includes("publicApprovalRead.ok"));
});

test('browser approval fixture uses its own synthetic member instead of bypassing submission throttling', () => {
  assert.ok(handlerHarness.includes('createSyntheticUser("approval-member", "member")'));
  assert.ok(handlerHarness.includes('uploadImage(approvalMember, benignBytes)'));
  assert.ok(handlerHarness.includes('submitMnemonic(approvalMember, "browser-approve-image", browserApprovalPath)'));
});


test('browser acceptance explicitly whitelists only the expected stale-signal HTTP 500', () => {
  assert.ok(browserJourney.includes('expectedStaleRequestConsoleErrors'));
  assert.ok(browserJourney.includes('Only the deliberately stale signal RPC may produce an HTTP 500 browser console message.'));
});


test('browser acceptance exercises audited Remove after Hide and preserves report independence', () => {
  const hideClick = browserJourney.indexOf('getByRole("button", { name: "Hide" })');
  const removeClick = browserJourney.indexOf('getByRole("button", { name: "Remove" })', hideClick);
  const approvalStep = browserJourney.indexOf('getByRole("button", { name: "Approve & publish" })');
  const reportStep = browserJourney.indexOf('page.locator("#modTabReports").click()');
  assert.ok(hideClick >= 0);
  assert.ok(removeClick > hideClick);
  assert.ok(approvalStep > removeClick);
  assert.ok(reportStep > approvalStep);
  assert.ok(browserJourney.includes("action_type=eq.mnemonic_remove"));
  assert.ok(browserJourney.includes("removeActions[0].report_id, null"));
  assert.ok(browserJourney.includes('removeActions[0].before_state.status, "hidden"'));
  assert.ok(browserJourney.includes('removeActions[0].after_state.status, "removed"'));
  assert.ok(browserJourney.includes('finalPost[0].status, "removed"'));
});
