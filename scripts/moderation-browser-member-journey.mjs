import assert from "node:assert/strict";
import { createServer } from "node:http";
import { SYNTHETIC_BENIGN_TEXT_IMAGE } from "../tests/fixtures/synthetic-benign-text-image.mjs";

function containsImageMaterial(value) {
  if (typeof value === "string") return /^data:image\//i.test(value);
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some(containsImageMaterial);
  for (const [key, nested] of Object.entries(value)) {
    if (/^(image|image_url|input_image|image_data|image_base64)$/i.test(key)) return true;
    if (containsImageMaterial(nested)) return true;
  }
  return false;
}

function isTextOnlyInput(input) {
  if (!Array.isArray(input) || input.length === 0) return false;
  return input.every((item) => typeof item === "string" || (
    item !== null &&
    typeof item === "object" &&
    !Array.isArray(item) &&
    item.type === "text" &&
    typeof item.text === "string" &&
    Object.keys(item).every((key) => key === "type" || key === "text")
  ));
}

async function startModerationStub(port) {
  const requests = [];
  let imagePayloadAttempts = 0;
  const server = createServer(async (request, response) => {
    if (request.method !== "POST" || request.url !== "/v1/moderations") {
      response.writeHead(404);
      response.end();
      return;
    }
    let rawBody = "";
    for await (const chunk of request) rawBody += chunk;
    let payload;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      response.writeHead(400, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: "invalid_json" }));
      return;
    }
    const hasImageMaterial = containsImageMaterial(payload);
    const textOnly = payload.model === "omni-moderation-latest" && isTextOnlyInput(payload.input);
    if (hasImageMaterial) imagePayloadAttempts += 1;
    requests.push({ textOnly, hasImageMaterial });
    if (!textOnly || hasImageMaterial) {
      response.writeHead(400, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: "only_text_inputs_are_allowed_in_this_browser_test" }));
      return;
    }
    response.writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    response.end(JSON.stringify({
      id: "modr_synthetic_browser_test",
      model: "omni-moderation-latest",
      results: payload.input.map(() => ({ flagged: false, categories: {}, category_scores: {} })),
    }));
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  return {
    requests,
    get imagePayloadAttempts() { return imagePayloadAttempts; },
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

async function restrictBrowserEgress(route) {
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
  if (local || staticDependency) await route.continue();
  else await route.abort("blockedbyclient");
}

export async function runMemberBrowserSubmission({ browser, state, rest, waitFor }) {
  const mockPort = Number(process.env.MOCK_MODERATION_PORT || "8783");
  const moderationStub = await startModerationStub(mockPort);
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
    await page.route("**/*", restrictBrowserEgress);
    const storageKey = "sb-" + new URL(state.supabaseUrl).hostname.split(".")[0] + "-auth-token";
    await page.addInitScript(({ key, session }) => {
      localStorage.setItem(key, JSON.stringify(session));
      localStorage.setItem("medhooks_hide_welcome", "1");
    }, { key: storageKey, session: state.approvalMemberSession });
    await page.goto(
      "http://127.0.0.1:8000/MedHooks%20-%20Community%20Mnemonics%20Hub%20Prototype.html",
      { waitUntil: "domcontentloaded", timeout: 60000 },
    );
    await page.locator("#cloudAuthStatus").waitFor({ state: "visible", timeout: 15000 });
    // The lower-level adapter can validate the restored access token before
    // initializeCloudMode has populated the page's own cloudUser. Wait for the
    // actual signed-in header state because switchTab('submit') guards on that
    // application state, not just on the Supabase session in localStorage.
    await page.locator("#cloudSignOutBtn").waitFor({ state: "visible", timeout: 20000 });
    await waitFor(async () => {
      const status = (await page.locator("#cloudAuthStatus").innerText()).trim();
      return status && status !== "Community library" ? status : null;
    }, "the application to finish hydrating the ordinary-member identity");
    const identity = await page.evaluate(async () => window.MedHooksCloud?.getIdentity?.());
    assert.equal(identity?.user?.id, state.approvalMemberId,
      "The browser must restore the separate ordinary-member session.");
    assert.notEqual(identity?.role?.role, "moderator",
      "The contributor test session must not have moderator access.");
    assert.equal(await page.locator("#headerInlineNav .mod-nav-btn:visible").count(), 0,
      "An ordinary member must not see moderator navigation.");

    // Auth UI can become signed-in before initializeCloudMode finishes its
    // initial content refresh and the DOMContentLoaded handler's final
    // switchTab("browse"). Wait for the app's own cloud-connected boot marker
    // before clicking Submit, otherwise the startup browse switch can race
    // with and overwrite a valid contributor navigation click.
    await waitFor(async () => {
      const storageStatus = await page.locator("#storageStatusText").innerText().catch(() => "");
      const browseVisible = await page.locator("#view-browse").isVisible();
      const welcomeHidden = await page.locator("#welcomeGate").evaluate((element) =>
        element.classList.contains("hidden")
      ).catch(() => false);
      return /Connected to shared MedHooks cloud/i.test(storageStatus) &&
        browseVisible && welcomeHidden;
    }, "the application to finish its initial cloud boot before contributor navigation");

    const title = "Synthetic browser upload " + state.approvalMemberId.slice(0, 8);
    await page.locator('#headerInlineNav button[data-tab="submit"]').click();
    try {
      await waitFor(async () => {
        if (await page.locator("#view-submit").isVisible()) return true;
        const toast = await page.locator("#toastMessage").innerText().catch(() => "");
        if (/Sign in with Google before submitting/i.test(toast)) {
          throw new Error("Submit navigation was blocked because the app still considers the member signed out: " + toast);
        }
        return null;
      }, "the actual Submit view after member authentication");
    } catch (error) {
      const navigationDiagnostic = await page.evaluate(() => {
        const inspect = (id) => {
          const element = document.getElementById(id);
          if (!element) return { found: false };
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return {
            found: true,
            display: style.display,
            visibility: style.visibility,
            opacity: style.opacity,
            width: Math.round(rect.width),
            height: Math.round(rect.height),
            className: typeof element.className === "string" ? element.className : "",
          };
        };
        return {
          activeTab: document.querySelector("#headerInlineNav .nav-tab.is-active")?.dataset.tab || null,
          submitNav: inspect("headerInlineNav"),
          submitView: inspect("view-submit"),
          welcomeGate: inspect("welcomeGate"),
          signOutButton: inspect("cloudSignOutBtn"),
          authStatus: document.getElementById("cloudAuthStatus")?.innerText?.trim() || null,
          toast: document.getElementById("toastMessage")?.innerText?.trim() || null,
          bodyTextTail: document.body.innerText.slice(-1200),
        };
      });
      throw new Error("Member Submit navigation did not complete. Diagnostic: " +
        JSON.stringify(navigationDiagnostic) + ". Original failure: " + error.message);
    }
    await page.locator("#submitForm").waitFor({ state: "visible" });
    const editorState = await page.evaluate(() => {
      const ids = ["view-submit", "submitForm", "inputTitle", "inputHookEditor", "inputExplanationEditor"];
      return ids.map((id) => {
        const element = document.getElementById(id);
        if (!element) return { id, found: false };
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        const ancestors = [];
        for (let node = element; node && ancestors.length < 6; node = node.parentElement) {
          const computed = getComputedStyle(node);
          ancestors.push({
            tag: node.tagName,
            id: node.id || null,
            className: typeof node.className === "string" ? node.className : "",
            display: computed.display,
            visibility: computed.visibility,
            opacity: computed.opacity,
          });
        }
        return {
          id, found: true, display: style.display, visibility: style.visibility,
          opacity: style.opacity, width: rect.width, height: rect.height,
          contentEditable: element.getAttribute("contenteditable"),
          ancestors,
        };
      });
    });
    // The submit view has a short fade-in transition. Wait for the actual
    // rendered editor and its containing view to finish that transition rather
    // than sampling visibility mid-animation or forcing styles in the test.
    const editorReady = await waitFor(async () => page.evaluate(() => {
      const editor = document.getElementById("inputHookEditor");
      const view = document.getElementById("view-submit");
      if (!editor || !view) return false;
      const editorStyle = getComputedStyle(editor);
      const viewStyle = getComputedStyle(view);
      const editorRect = editor.getBoundingClientRect();
      const viewRect = view.getBoundingClientRect();
      return editor.getAttribute("contenteditable") === "true" &&
        editorStyle.display !== "none" &&
        editorStyle.visibility !== "hidden" &&
        Number(editorStyle.opacity) >= 0.99 &&
        editorRect.width > 0 && editorRect.height > 0 &&
        viewStyle.display !== "none" &&
        viewStyle.visibility !== "hidden" &&
        Number(viewStyle.opacity) >= 0.99 &&
        viewRect.width > 0 && viewRect.height > 0;
    }), "the member Submit editor to finish its fade-in and become interactive");
    assert.equal(editorReady, true);
    await page.locator("#inputTitle").fill(title);
    await page.locator("#inputHookEditor").fill(
      "Synthetic browser member upload for the invite-only moderation acceptance journey.",
    );
    await page.locator("#inputExplanationEditor").fill(
      "This generated PNG is a disposable local browser-test fixture, not user content.",
    );
    const firstTag = page.locator("#submitTagPills button").first();
    await firstTag.waitFor({ state: "visible" });
    await firstTag.click();
    await page.locator("#mediaInput").setInputFiles({
      name: "synthetic-member-browser-upload.png",
      mimeType: "image/png",
      buffer: Buffer.from(SYNTHETIC_BENIGN_TEXT_IMAGE.base64, "base64"),
    });
    await page.locator("#filePreview").waitFor({ state: "visible" });
    await page.locator("#legalCheckbox").check();
    await waitFor(async () => await page.locator("#submitMnemonicBtn").isEnabled(),
      "the member submission form to become valid");
    await page.locator("#submitMnemonicBtn").click();

    const rows = await waitFor(async () => {
      const current = await rest(
        "mnemonics?author_id=eq." + encodeURIComponent(state.approvalMemberId) +
        "&title=eq." + encodeURIComponent(title) +
        "&select=id,status,published_at,image_path",
      );
      return current.length === 1 ? current : null;
    }, "the actual member-browser image submission");
    const post = rows[0];
    assert.equal(post.status, "pending_review",
      "The real contributor form must keep an image submission pending.");
    assert.equal(post.published_at, null,
      "The real contributor form must not publish the image automatically.");
    assert.match(post.image_path || "", /^images\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/i,
      "The browser upload must use an identity-independent random object path.");
    const encodedPath = post.image_path.split("/").map(encodeURIComponent).join("/");
    const ownRead = await fetch(
      state.supabaseUrl + "/storage/v1/object/authenticated/medhooks-images/" + encodedPath,
      { headers: { apikey: state.anonKey, Authorization: "Bearer " + state.approvalMemberSession.access_token } },
    );
    assert.ok(ownRead.ok, "The contributor browser session must read its own uploaded image.");
    const anonymousRead = await fetch(
      state.supabaseUrl + "/storage/v1/object/authenticated/medhooks-images/" + encodedPath,
      { headers: { apikey: state.anonKey, Authorization: "Bearer " + state.anonKey } },
    );
    assert.ok(!anonymousRead.ok,
      "The member-browser image must remain private to anonymous visitors until moderator approval.");

    assert.equal(moderationStub.imagePayloadAttempts, 0,
      "The real browser submit path must never send image material to external text Moderations.");
    assert.equal(moderationStub.requests.length, 1,
      "The member-browser image submission should make exactly one text-only Moderations request.");
    assert.ok(moderationStub.requests.every((item) => item.textOnly && !item.hasImageMaterial));
    assert.deepEqual(pageErrors, [], "The ordinary-member browser journey should not produce page errors.");
    assert.deepEqual(consoleErrors, [], "The ordinary-member browser journey should not emit console errors. HTTP error responses: " + JSON.stringify(httpErrorResponses));
    assert.deepEqual(failedRequests, [], "The ordinary-member browser journey should not have failed requests.");
    return { post: { ...post, title }, textModerationCalls: moderationStub.requests.length };
  } finally {
    await page.close();
    await moderationStub.close();
  }
}
