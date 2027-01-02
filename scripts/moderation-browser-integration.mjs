import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { runMemberBrowserSubmission } from "./moderation-browser-member-journey.mjs";

const statePath = process.argv[2];
if (!statePath) throw new Error("Pass the ephemeral browser-state JSON path.");
const state = JSON.parse(readFileSync(statePath, "utf8"));

for (const key of ["supabaseUrl", "anonKey", "serviceRoleKey", "moderatorSession", "positivePostId", "positivePostTitle", "contentFingerprint", "engineVersion", "positiveSignal", "approvalMemberId", "approvalMemberSession", "reportId", "reportPostId"]) {
  if (!state[key]) throw new Error("Browser acceptance state is missing " + key + ".");
}
assert.match(state.supabaseUrl, /^http:\/\/127\.0\.0\.1:54321$/,
  "Browser acceptance must use the disposable local Supabase stack.");

function serviceHeaders(extra = {}) {
  return {
    apikey: state.serviceRoleKey,
    Authorization: "Bearer " + state.serviceRoleKey,
    "Content-Type": "application/json",
    ...extra,
  };
}

async function rest(path, options = {}) {
  const response = await fetch(state.supabaseUrl + "/rest/v1/" + path, {
    ...options,
    headers: serviceHeaders(options.headers || {}),
  });
  const body = await response.text();
  let payload = null;
  try { payload = body ? JSON.parse(body) : null; } catch {}
  if (!response.ok) {
    throw new Error("Local PostgREST " + (options.method || "GET") + " " + path +
      " failed with HTTP " + response.status + ": " + body.slice(0, 1000));
  }
  return payload;
}

const signalScope = [
  ["mnemonic_id", state.positivePostId],
  ["content_fingerprint", state.contentFingerprint],
  ["engine_version", state.engineVersion],
  ["module_id", state.positiveSignal.module_id],
  ["policy_version", state.positiveSignal.policy_version],
  ["signal_category", state.positiveSignal.category],
].map(([key, value]) => key + "=eq." + encodeURIComponent(value)).join("&");

async function waitFor(check, label, timeoutMs = 12000) {
  const end = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < end) {
    try {
      const value = await check();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Timed out waiting for " + label + (lastError ? ": " + lastError.message : ""));
}

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
const pageErrors = [];
const consoleErrors = [];
const failedRequests = [];
const httpErrorResponses = [];
page.on("response", (response) => {
  if (response.status() >= 400) {
    httpErrorResponses.push({
      status: response.status(),
      method: response.request().method(),
      url: response.url(),
    });
  }
});
page.on("pageerror", (error) => pageErrors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text());
});
page.on("requestfailed", (request) => failedRequests.push({
  url: request.url(),
  error: request.failure()?.errorText || "unknown",
}));

try {
  await page.route("**/*", async (route) => {
    const raw = route.request().url();
    let url;
    try { url = new URL(raw); } catch { await route.abort(); return; }
    const local = url.protocol === "http:" &&
      ["127.0.0.1", "localhost"].includes(url.hostname) &&
      ["8000", "54321"].includes(url.port);
    const staticDependency = url.protocol === "https:" && (
      url.hostname === "esm.sh" ||
      url.hostname === "cdn.tailwindcss.com" ||
      url.hostname === "fonts.googleapis.com" ||
      url.hostname === "fonts.gstatic.com"
    );
    if (local || staticDependency) {
      await route.continue();
    } else {
      await route.abort("blockedbyclient");
    }
  });

  const storageKey = "sb-" + new URL(state.supabaseUrl).hostname.split(".")[0] + "-auth-token";
  await page.addInitScript(({ key, session }) => {
    localStorage.setItem(key, JSON.stringify(session));
    localStorage.setItem("medhooks_hide_welcome", "1");
  }, { key: storageKey, session: state.moderatorSession });

  await page.goto(
    "http://127.0.0.1:8000/MedHooks%20-%20Community%20Mnemonics%20Hub%20Prototype.html",
    { waitUntil: "domcontentloaded", timeout: 60000 },
  );

  await page.locator("#cloudAuthStatus").waitFor({ state: "visible", timeout: 15000 });
  const authDiagnostics = await page.evaluate(async () => {
    const sessionRaw = localStorage.getItem("sb-127-auth-token");
    let storedSession = null;
    try { storedSession = sessionRaw ? JSON.parse(sessionRaw) : null; } catch {}
    let identity = null;
    let identityError = null;
    try {
      identity = await window.MedHooksCloud?.getIdentity?.();
    } catch (error) {
      identityError = error?.message || String(error);
    }
    return {
      configUrl: window.MEDHOOKS_SUPABASE_CONFIG?.url || null,
      cloudConfigured: window.MedHooksCloud?.isConfigured === true,
      authStorageKeys: Object.keys(localStorage).filter((key) => key.includes("auth-token")),
      sessionPresent: Boolean(storedSession?.access_token),
      sessionExpiresAt: storedSession?.expires_at || null,
      sessionUserId: storedSession?.user?.id || null,
      identityUserId: identity?.user?.id || null,
      identityRole: identity?.role?.role || null,
      authStatus: document.getElementById("cloudAuthStatus")?.innerText || null,
      identityError,
    };
  });
  assert.equal(authDiagnostics.cloudConfigured, true,
    "The local browser app did not load its disposable Supabase config: " + JSON.stringify(authDiagnostics));
  assert.equal(authDiagnostics.sessionUserId, state.moderatorId,
    "The injected moderator session was not retained: " + JSON.stringify(authDiagnostics));
  assert.equal(authDiagnostics.identityUserId, state.moderatorId,
    "Supabase browser auth did not restore the synthetic moderator session: " + JSON.stringify(authDiagnostics));
  assert.ok(["moderator", "admin"].includes(authDiagnostics.identityRole),
    "The browser identity did not receive the moderator role: " + JSON.stringify(authDiagnostics));
  // getIdentity() above independently proves the injected session and role.
  // The app refreshes its own cloudUser/profile asynchronously after initial boot;
  // wait for the visible auth label to catch up instead of sampling "Community
  // library" during that legitimate transition.
  await waitFor(async () =>
    /Synthetic moderator/i.test(await page.locator("#cloudAuthStatus").innerText()),
  "the app header to finish reflecting the authenticated synthetic moderator");
  await page.locator("#modNavBtn").waitFor({ state: "visible", timeout: 15000 });

  const headerModeratorTab = page.locator("#headerInlineNav .mod-nav-btn");
  await headerModeratorTab.waitFor({ state: "visible", timeout: 15000 });
  await headerModeratorTab.click();
  await page.locator("#view-moderator").waitFor({ state: "visible" });
  await page.locator("#modTabContent").click();

  const results = page.locator("#moderatorContentResults");
  await waitFor(async () => (await results.innerText()).includes(state.positivePostTitle),
    "the submitted image post in Manage posts");
  const findPostCard = () => results.locator("article").filter({ hasText: state.positivePostTitle }).first();
  let postCard = findPostCard();
  await postCard.waitFor({ state: "visible" });
  assert.match(await postCard.innerText(), /Computed screening\s*[·-]\s*human review/i,
    "Manage posts must show the computed screening signal section.");
  assert.match(await postCard.innerText(), /Evidence:/i,
    "The moderator must be able to inspect redacted signal evidence.");

  const preview = postCard.locator('img[alt="Attached image for moderator inspection"]');
  await preview.waitFor({ state: "visible" });
  const previewDetails = await preview.evaluate((img) => ({
    src: img.currentSrc || img.src,
    naturalWidth: img.naturalWidth,
    naturalHeight: img.naturalHeight,
  }));
  assert.match(previewDetails.src, /^http:\/\/127\.0\.0\.1:8000\/storage\/v1\/object\/sign\//,
    "The browser preview must use a signed local Storage URL.");
  assert.ok(previewDetails.naturalWidth > 0 && previewDetails.naturalHeight > 0,
    "The moderator browser did not render the private image preview.");

  const outcomes = [
    ["needs_follow_up", "Needs follow-up"],
    ["confirmed_concern", "Confirmed concern"],
    ["false_positive", "False positive"],
    ["corrected", "Corrected"],
  ];

  for (const [value, label] of outcomes) {
    postCard = findPostCard();
    const outcomeButton = postCard.getByRole("button", { name: /^(Record|Update) outcome$/ }).first();
    await outcomeButton.waitFor({ state: "visible" });
    const toastLocator = page.locator("#toastMessage");
    const toastBefore = await toastLocator.innerText().catch(() => "");
    const rationale = "Synthetic browser review rationale for " + value + ".";
    // Use deterministic prompt responses in this disposable Playwright page.
    // The real Manage posts button, UI handler, validation, RPC and rerender still run.
    await page.evaluate(({ values }) => {
      window.__medhooksTestPromptCalls = [];
      let index = 0;
      window.prompt = (message) => {
        window.__medhooksTestPromptCalls.push(String(message));
        const response = values[index];
        index += 1;
        return response === undefined ? null : response;
      };
    }, { values: [value, rationale] });
    await outcomeButton.click();
    const promptMessages = await page.evaluate(() => window.__medhooksTestPromptCalls || []);

    const outcomeResult = await waitFor(async () => {
      const allPostDispositions = await rest(
        "moderation_signal_dispositions?mnemonic_id=eq." +
          encodeURIComponent(state.positivePostId) +
          "&select=disposition,content_fingerprint,engine_version,module_id,policy_version,signal_category,actor_id,reason",
      );
      const matching = allPostDispositions.filter((item) =>
        item.content_fingerprint === state.contentFingerprint &&
        item.engine_version === state.engineVersion &&
        item.module_id === state.positiveSignal.module_id &&
        item.policy_version === state.positiveSignal.policy_version &&
        item.signal_category === state.positiveSignal.category
      );
      const toastText = await toastLocator.innerText().catch(() => "");
      const currentOutcome = matching.find((item) =>
        item.disposition === value && item.reason === rationale
      );
      if (currentOutcome) {
        return { dispositions: [currentOutcome], allPostDispositions, toastText };
      }
      if (toastText && toastText !== toastBefore) {
        return { dispositions: matching, allPostDispositions, toastText, rejected: true };
      }
      return null;
    }, "the " + label + " disposition write or a new moderator toast").catch(async (error) => {
      const allPostDispositions = await rest(
        "moderation_signal_dispositions?mnemonic_id=eq." +
          encodeURIComponent(state.positivePostId) + "&select=*",
      ).catch((readError) => [{ diagnostic_read_error: readError.message }]);
      const toastText = await toastLocator.innerText().catch(() => "");
      throw new Error(
        "Timed out waiting for the " + label + " disposition. " +
        "Outcome=" + value +
        "; promptMessages=" + JSON.stringify(promptMessages) +
        
        "; toastBefore=" + toastBefore +
        "; toastAfter=" + toastText +
        "; postDispositions=" + JSON.stringify(allPostDispositions) +
        "; card=" + (await findPostCard().innerText().catch(() => "<card unavailable>")) +
        "; pageErrors=" + JSON.stringify(pageErrors) +
        "; consoleErrors=" + JSON.stringify(consoleErrors) +
        "; failedRequests=" + JSON.stringify(failedRequests) +
        "; original=" + error.message
      );
    });

    assert.equal(promptMessages.length, 2, "Each signal outcome must collect both choice and rationale.");
    assert.match(promptMessages[0], /^Choose a human review outcome:/);
    assert.match(promptMessages[1], /Why is this the appropriate outcome/);
    assert.equal(outcomeResult.dispositions.length, 1,
      "The exact signal disposition should be persisted. Outcome=" + value +
      "; toast=" + outcomeResult.toastText +
      "; rejected=" + Boolean(outcomeResult.rejected) +
      "; allRows=" + JSON.stringify(outcomeResult.allPostDispositions));
    const dispositions = outcomeResult.dispositions;
    assert.equal(dispositions[0].disposition, value);
    assert.equal(dispositions[0].actor_id, state.moderatorId);
    assert.match(dispositions[0].reason, /Synthetic browser review rationale/);
    await waitFor(async () => (await findPostCard().innerText()).includes("Human outcome: " + label),
      "the " + label + " human signal UI refresh; toast=" + outcomeResult.toastText);
    assert.equal(dispositions.length, 1, "The exact signal disposition should be upserted, not duplicated.");
    assert.equal(dispositions[0].disposition, value);
    assert.equal(dispositions[0].actor_id, state.moderatorId);
    assert.match(dispositions[0].reason, /Synthetic browser review rationale/);
  }

  let postRows = await rest(
    "mnemonics?id=eq." + encodeURIComponent(state.positivePostId) + "&select=id,status,ai_moderation_categories",
  );
  assert.equal(postRows.length, 1);
  assert.equal(postRows[0].status, "pending_review",
    "Recording a human signal outcome must not itself publish, hide or remove the post.");
  let finalDisposition = await rest(
    "moderation_signal_dispositions?" + signalScope + "&select=disposition,content_fingerprint,actor_id",
  );
  assert.equal(finalDisposition[0].disposition, "corrected");

  const categories = postRows[0].ai_moderation_categories;
  const oldFingerprint = categories?.policy_screening?.content_fingerprint;
  assert.match(oldFingerprint || "", /^sha256:[0-9a-f]{64}$/);
  categories.policy_screening.content_fingerprint =
    "sha256:" + (oldFingerprint.endsWith("f") ? "e" : "f").repeat(64);
  await rest("mnemonics?id=eq." + encodeURIComponent(state.positivePostId), {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ ai_moderation_categories: categories }),
  });

  postCard = findPostCard();
  const staleRationale = "Synthetic stale-signal rejection verification.";
  await page.evaluate(({ values }) => {
    window.__medhooksTestPromptCalls = [];
    let index = 0;
    window.prompt = (message) => {
      window.__medhooksTestPromptCalls.push(String(message));
      const response = values[index];
      index += 1;
      return response === undefined ? null : response;
    };
  }, { values: ["confirmed_concern", staleRationale] });
  await postCard.getByRole("button", { name: "Update outcome" }).first().click();
  const stalePromptMessages = await page.evaluate(() => window.__medhooksTestPromptCalls || []);
  await waitFor(async () => {
    const text = await page.locator("#toastMessage").innerText();
    return /Screening changed; refresh the moderator queue/i.test(text);
  }, "the stale-signal rejection toast");
  // A stale RPC is expected to return HTTP 500/SQLSTATE 40001. The rejection
  // is asserted above; whitelist only that browser-generated resource message.
  const expectedStaleRequestConsoleErrors = consoleErrors.splice(0);
  assert.deepEqual(
    expectedStaleRequestConsoleErrors,
    ["Failed to load resource: the server responded with a status of 500 (Internal Server Error)"],
    "Only the deliberately stale signal RPC may produce an HTTP 500 browser console message. " +
      "HTTP error responses observed: " + JSON.stringify(httpErrorResponses),
  );
  assert.equal(stalePromptMessages.length, 2);
  assert.match(stalePromptMessages[0], /^Choose a human review outcome:/);
  assert.match(stalePromptMessages[1], /Why is this the appropriate outcome/);

  const stillCorrected = await rest(
    "moderation_signal_dispositions?mnemonic_id=eq." + encodeURIComponent(state.positivePostId) +
    "&select=disposition,content_fingerprint",
  );
  assert.equal(stillCorrected[0].disposition, "corrected",
    "A stale signal must not overwrite the previously recorded human disposition.");
  assert.equal(stillCorrected[0].content_fingerprint, oldFingerprint);

  postCard = findPostCard();
  await postCard.getByRole("button", { name: "Hide" }).click();
  await page.locator("#moderationActionModal").waitFor({ state: "visible" });
  await page.locator("#moderationActionReason").fill(
    "Synthetic browser review keeps this positive image signal private pending follow-up.",
  );
  await page.locator("#moderationActionConfirm").click();

  postRows = await waitFor(async () => {
    const rows = await rest(
      "mnemonics?id=eq." + encodeURIComponent(state.positivePostId) + "&select=status",
    );
    return rows[0]?.status === "hidden" ? rows : null;
  }, "the audited Manage posts Hide action");
  assert.equal(postRows[0].status, "hidden");

  const hideActions = await rest(
    "moderation_actions?mnemonic_id=eq." + encodeURIComponent(state.positivePostId) +
    "&action_type=eq.mnemonic_hide&select=actor_id,report_id,reason,before_state,after_state",
  );
  assert.equal(hideActions.length, 1);
  assert.equal(hideActions[0].actor_id, state.moderatorId);
  assert.equal(hideActions[0].report_id, null,
    "A direct post visibility action must not silently resolve or claim the report.");
  assert.equal(hideActions[0].before_state.status, "pending_review");
  assert.equal(hideActions[0].after_state.status, "hidden");

  postCard = findPostCard();
  await postCard.getByRole("button", { name: "Remove" }).click();
  await page.locator("#moderationActionModal").waitFor({ state: "visible" });
  await page.locator("#moderationActionReason").fill(
    "Synthetic browser review removes the hidden image post after human inspection.",
  );
  await page.locator("#moderationActionConfirm").click();

  const removedPostRows = await waitFor(async () => {
    const rows = await rest(
      "mnemonics?id=eq." + encodeURIComponent(state.positivePostId) + "&select=status",
    );
    return rows[0]?.status === "removed" ? rows : null;
  }, "the audited Manage posts Remove action");
  assert.equal(removedPostRows[0].status, "removed");
  const removeActions = await rest(
    "moderation_actions?mnemonic_id=eq." + encodeURIComponent(state.positivePostId) +
    "&action_type=eq.mnemonic_remove&select=actor_id,report_id,reason,before_state,after_state",
  );
  assert.equal(removeActions.length, 1);
  assert.equal(removeActions[0].actor_id, state.moderatorId);
  assert.equal(removeActions[0].report_id, null,
    "A direct post removal must not create or resolve a community report.");
  assert.match(removeActions[0].reason, /Synthetic browser review removes the hidden image post/);
  assert.equal(removeActions[0].before_state.status, "hidden");
  assert.equal(removeActions[0].after_state.status, "removed");

  // This post is created in a separate ordinary-member browser context by
  // selecting a synthetic image in the actual contributor form.
  const memberBrowserSubmission = await runMemberBrowserSubmission({ browser, state, rest, waitFor });
  const approvalPost = memberBrowserSubmission.post;
  const memberBrowserTitle = approvalPost.title;
  await page.locator("#modTabContent").click();
  await waitFor(async () => (await results.innerText()).includes(memberBrowserTitle),
    "the real member-browser image post in Manage posts");
  const approvalCard = results.locator("article").filter({ hasText: memberBrowserTitle }).first();
  await approvalCard.waitFor({ state: "visible" });
  const approvalBefore = await rest(
    "mnemonics?id=eq." + encodeURIComponent(approvalPost.id) +
    "&select=id,status,moderation_reviewed_by,image_path",
  );
  assert.equal(approvalBefore.length, 1);
  assert.equal(approvalBefore[0].status, "pending_review",
    "A member-browser image must still be pending before the moderator acts.");
  const memberPreview = approvalCard.locator('img[alt="Attached image for moderator inspection"]');
  await memberPreview.waitFor({ state: "visible" });
  const memberPreviewInfo = await memberPreview.evaluate((img) => ({
    src: img.currentSrc || img.src,
    width: img.naturalWidth,
    height: img.naturalHeight,
  }));
  assert.match(memberPreviewInfo.src, /^http:\/\/127\.0\.0\.1:8000\/storage\/v1\/object\/sign\//);
  assert.ok(memberPreviewInfo.width > 0 && memberPreviewInfo.height > 0,
    "The moderator must inspect the exact image uploaded through the member browser.");
  const approvalStoragePath = approvalPost.image_path.split("/").map(encodeURIComponent).join("/");
  const privateApprovalRead = await fetch(
    state.supabaseUrl + "/storage/v1/object/authenticated/medhooks-images/" + approvalStoragePath,
    { headers: { apikey: state.anonKey, Authorization: "Bearer " + state.anonKey } },
  );
  assert.ok(!privateApprovalRead.ok,
    "The image must not be readable by the anonymous published-reader before audited approval.");

  await approvalCard.getByRole("button", { name: "Approve & publish" }).click();
  await page.locator("#moderationActionModal").waitFor({ state: "visible" });
  await page.locator("#moderationActionReason").fill(
    "Synthetic browser moderator approval after inspecting the private image preview.",
  );
  await page.locator("#moderationActionConfirm").click();

  const approvedByBrowser = await waitFor(async () => {
    const rows = await rest(
      "mnemonics?id=eq." + encodeURIComponent(approvalPost.id) +
      "&select=id,status,moderation_reviewed_by,image_path",
    );
    return rows[0]?.status === "published" && rows[0]?.moderation_reviewed_by === state.moderatorId
      ? rows
      : null;
  }, "the audited Manage posts Approve & publish action");
  assert.equal(approvedByBrowser[0].status, "published");
  assert.equal(approvedByBrowser[0].moderation_reviewed_by, state.moderatorId);
  const browserPublishAudit = await rest(
    "moderation_actions?mnemonic_id=eq." + encodeURIComponent(approvalPost.id) +
    "&action_type=eq.mnemonic_publish&select=actor_id,report_id,reason,before_state,after_state",
  );
  assert.equal(browserPublishAudit.length, 1);
  assert.equal(browserPublishAudit[0].actor_id, state.moderatorId);
  assert.equal(browserPublishAudit[0].report_id, null);
  assert.match(browserPublishAudit[0].reason, /Synthetic browser moderator approval/);
  assert.equal(browserPublishAudit[0].before_state.status, "pending_review");
  assert.equal(browserPublishAudit[0].after_state.status, "published");

  const publicApprovalRead = await fetch(
    state.supabaseUrl + "/storage/v1/object/authenticated/medhooks-images/" + approvalStoragePath,
    { headers: { apikey: state.anonKey, Authorization: "Bearer " + state.anonKey } },
  );
  assert.ok(publicApprovalRead.ok,
    "A published-reader must be able to read the image only after audited human approval.");
  const publicApprovalBytes = Buffer.from(await publicApprovalRead.arrayBuffer());
  assert.ok(publicApprovalBytes.length > 32,
    "The browser-approved image object returned no usable bytes.");

  await page.locator("#modTabReports").click();
  const reportPanel = page.locator("#modPanelReports");
  await waitFor(async () =>
    (await reportPanel.innerText()).includes("Synthetic-only browser acceptance report"),
  "the synthetic pending report in the human queue");

  const reportCard = reportPanel.locator("article").filter({ hasText: "Synthetic-only browser acceptance report" }).first();
  const reportRationale = "Synthetic browser report disposition is separate from the post visibility action.";
  await page.evaluate(({ values }) => {
    window.__medhooksTestPromptCalls = [];
    let index = 0;
    window.prompt = (message) => {
      window.__medhooksTestPromptCalls.push(String(message));
      const response = values[index];
      index += 1;
      return response === undefined ? null : response;
    };
  }, { values: [reportRationale] });
  await reportCard.getByRole("button", { name: "Dismiss report" }).click();
  const reportPromptMessages = await page.evaluate(() => window.__medhooksTestPromptCalls || []);
  await waitFor(async () => {
    const rows = await rest(
      "reports?id=eq." + encodeURIComponent(state.reportId) +
      "&select=id,status,reporter_name,reporter_email,reporter_user_id,explanation",
    );
    return rows[0]?.status === "dismissed" ? rows : null;
  }, "the report resolution and contact erasure");
  assert.equal(reportPromptMessages.length, 1);
  assert.match(reportPromptMessages[0], /Why are you dismissing this report/);

  const resolvedReports = await rest(
    "reports?id=eq." + encodeURIComponent(state.reportId) +
    "&select=id,status,reporter_name,reporter_email,reporter_user_id,explanation",
  );
  assert.equal(resolvedReports.length, 1);
  assert.equal(resolvedReports[0].status, "dismissed");
  assert.equal(resolvedReports[0].reporter_name, null);
  assert.equal(resolvedReports[0].reporter_email, null);
  assert.equal(resolvedReports[0].reporter_user_id, null);
  assert.match(resolvedReports[0].explanation, /erased after report resolution/i);

  const reportActions = await rest(
    "moderation_actions?report_id=eq." + encodeURIComponent(state.reportId) +
    "&select=actor_id,action_type,mnemonic_id,reason,before_state,after_state",
  );
  assert.equal(reportActions.length, 1);
  assert.equal(reportActions[0].actor_id, state.moderatorId);
  assert.equal(reportActions[0].action_type, "report_dismissed");
  assert.equal(reportActions[0].mnemonic_id, state.reportPostId);
  assert.equal(reportActions[0].before_state.status, "pending");
  assert.equal(reportActions[0].after_state.status, "dismissed");

  const finalPost = await rest(
    "mnemonics?id=eq." + encodeURIComponent(state.positivePostId) + "&select=status",
  );
  assert.equal(finalPost[0].status, "removed",
    "Resolving the separate report must not reverse the independent human post removal decision.");
  const reportPost = await rest(
    "mnemonics?id=eq." + encodeURIComponent(state.reportPostId) + "&select=status",
  );
  assert.equal(reportPost[0].status, "published",
    "Dismissing a report must not alter visibility of its separate clean text-only post.");
  finalDisposition = await rest(
    "moderation_signal_dispositions?" + signalScope + "&select=disposition,actor_id",
  );
  assert.equal(finalDisposition[0].disposition, "corrected",
    "Report resolution must not alter the separate computed-signal disposition.");
  assert.equal(finalDisposition[0].actor_id, state.moderatorId);
  const memberPostAfterReport = await rest(
    "mnemonics?id=eq." + encodeURIComponent(approvalPost.id) + "&select=status,moderation_reviewed_by",
  );
  assert.equal(memberPostAfterReport[0].status, "published",
    "Report resolution must not reverse the separate member-browser image approval.");
  assert.equal(memberPostAfterReport[0].moderation_reviewed_by, state.moderatorId);

  assert.deepEqual(pageErrors, [], "The moderator browser journey should not produce uncaught page errors.");
  assert.deepEqual(consoleErrors, [], "The moderator browser journey should not emit browser console errors.");
  assert.deepEqual(failedRequests, [], "The moderator browser journey should not have failed network requests.");

  console.log(
    "[moderation-browser-integration] passed: authenticated moderator session, Manage posts computed signal and private preview, " +
    "all four human outcomes, stale-signal rejection, audited hide/remove, real member-browser file picker and submit, " +
    "moderator approval/private-to-public image access, separate report dismissal and contact erasure, and independent post/signal/report states.",
  );
} finally {
  await browser.close();
}
