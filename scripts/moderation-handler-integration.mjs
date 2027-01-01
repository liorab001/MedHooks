import assert from "node:assert/strict";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";

import { SYNTHETIC_OCR_PII_IMAGE } from "../tests/fixtures/synthetic-ocr-pii-image.mjs";
import { SYNTHETIC_BENIGN_TEXT_IMAGE } from "../tests/fixtures/synthetic-benign-text-image.mjs";

const SUPABASE_URL = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const MOCK_PORT = Number(process.env.MOCK_MODERATION_PORT || "8783");
const SUBMIT_URL = process.env.SUBMIT_HANDLER_URL || "http://127.0.0.1:8781";
const PATROL_URL = process.env.PATROL_HANDLER_URL || "http://127.0.0.1:8782";

for (const [name, value] of [
  ["SUPABASE_URL", SUPABASE_URL],
  ["SUPABASE_ANON_KEY", SUPABASE_ANON_KEY],
  ["SUPABASE_SERVICE_ROLE_KEY", SUPABASE_SERVICE_ROLE_KEY],
]) {
  if (!value) throw new Error(name + " is required by the local integration test.");
}
assert.ok(
  ["http://127.0.0.1:54321", "http://localhost:54321"].includes(SUPABASE_URL),
  "Refusing to run synthetic moderation tests against a non-local Supabase URL.",
);

const moderationRequests = [];
let imagePayloadAttempts = 0;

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

const moderationStub = createServer(async (request, response) => {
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
  moderationRequests.push({
    model: payload.model,
    inputCount: Array.isArray(payload.input) ? payload.input.length : 0,
    textOnly,
    hasImageMaterial,
  });

  if (!textOnly || hasImageMaterial) {
    response.writeHead(400, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ error: "only_text_inputs_are_allowed_in_this_test" }));
    return;
  }

  const results = payload.input.map(() => ({
    flagged: false,
    categories: {},
    category_scores: {},
  }));
  response.writeHead(200, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify({
    id: "modr_synthetic_local_test",
    model: "omni-moderation-latest",
    results,
  }));
});

function readJson(response, label) {
  return response.text().then((raw) => {
    let value;
    try {
      value = JSON.parse(raw);
    } catch {
      throw new Error(label + " returned non-JSON HTTP " + response.status + ".");
    }
    return value;
  });
}

function authenticatedHeaders(apiKey, accessToken = apiKey) {
  return {
    apikey: apiKey,
    Authorization: "Bearer " + accessToken,
    "Content-Type": "application/json",
  };
}

async function createSyntheticUser(label, role) {
  const suffix = randomUUID().replace(/-/g, "").slice(0, 12);
  const email = "medhooks-" + label + "-" + suffix + "@example.com";
  const password = "MedHooks-" + randomUUID() + "-local!";

  const createResponse = await fetch(SUPABASE_URL + "/auth/v1/admin/users", {
    method: "POST",
    headers: authenticatedHeaders(SUPABASE_SERVICE_ROLE_KEY),
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Synthetic " + label },
    }),
  });
  const created = await readJson(createResponse, "Synthetic Auth user creation");
  assert.ok(createResponse.ok, "Synthetic Auth user creation failed with HTTP " + createResponse.status + ".");
  const user = created.user || created;
  assert.ok(user.id, "Supabase Auth did not return a synthetic user ID.");

  if (role && role !== "member") {
    const roleResponse = await fetch(
      SUPABASE_URL + "/rest/v1/user_roles?user_id=eq." + encodeURIComponent(user.id),
      {
        method: "PATCH",
        headers: {
          ...authenticatedHeaders(SUPABASE_SERVICE_ROLE_KEY),
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          role,
          is_suspended: false,
          posting_blocked: false,
        }),
      },
    );
    const roleText = await roleResponse.text();
    assert.ok(roleResponse.ok, "Synthetic moderator role setup failed with HTTP " + roleResponse.status + ": " + roleText);
  }

  const loginResponse = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=password", {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });
  const session = await readJson(loginResponse, "Synthetic Auth login");
  assert.ok(loginResponse.ok, "Synthetic Auth login failed with HTTP " + loginResponse.status + ".");
  assert.ok(session.access_token, "Supabase Auth did not return a session access token.");

  const browserSession = {
    ...session,
    // GoTrue's raw token response omits expires_at in some versions. Supabase JS
    // normally adds it before persisting a browser session.
    expires_at: Number(session.expires_at) ||
      Math.floor(Date.now() / 1000) + Number(session.expires_in || 3600),
  };
  return { id: user.id, accessToken: session.access_token, authSession: browserSession };
}

async function uploadImage(user, bytes, extension = "png") {
  const path = user.id + "/" + randomUUID() + "." + extension;
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(
    SUPABASE_URL + "/storage/v1/object/medhooks-images/" + encodedPath,
    {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + user.accessToken,
        "Content-Type": "image/png",
        "x-upsert": "false",
      },
      body: bytes,
    },
  );
  const raw = await response.text();
  assert.ok(response.ok, "Authenticated synthetic image upload failed with HTTP " + response.status + ": " + raw);
  return path;
}

function storageObjectUrl(path, mode = "authenticated") {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  return SUPABASE_URL + "/storage/v1/object/" + mode + "/medhooks-images/" + encodedPath;
}

async function fetchStorageObject(path, accessToken) {
  return fetch(storageObjectUrl(path), {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + accessToken },
  });
}

async function assertStorageDenied(path, accessToken, label) {
  const response = await fetchStorageObject(path, accessToken);
  await response.arrayBuffer();
  assert.ok(!response.ok, label + " unexpectedly read a private pending image (HTTP " + response.status + ").");
}

async function assertModeratorSignedPreview(path, moderator) {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(SUPABASE_URL + "/storage/v1/object/sign/medhooks-images/" + encodedPath, {
    method: "POST",
    headers: authenticatedHeaders(SUPABASE_ANON_KEY, moderator.accessToken),
    body: JSON.stringify({ expiresIn: 300 }),
  });
  const result = await readJson(response, "Moderator signed image preview");
  assert.ok(response.ok, "Moderator could not create a signed preview (HTTP " + response.status + ").");
  assert.equal(typeof result.signedURL, "string", "Storage did not return a signed URL.");
  const signedUrl = /^https?:\/\//i.test(result.signedURL)
    ? result.signedURL
    : SUPABASE_URL + "/storage/v1" + (result.signedURL.startsWith("/") ? result.signedURL : "/" + result.signedURL);
  const token = new URL(signedUrl).searchParams.get("token");
  assert.ok(token, "Signed preview URL did not contain a token.");
  const parts = token.split(".");
  assert.equal(parts.length, 3, "Storage signed preview token is not a JWT.");
  const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  const expiresIn = Number(claims.exp) - Math.floor(Date.now() / 1000);
  assert.ok(Number.isInteger(Number(claims.exp)) && expiresIn >= 290 && expiresIn <= 310,
    "Private moderator preview must expire after 300 seconds.");
  const imageResponse = await fetch(signedUrl);
  assert.ok(imageResponse.ok, "The moderator signed preview could not fetch the private image.");
  assert.match(imageResponse.headers.get("content-type") || "", /^image\/png/i);
  const bytes = Buffer.from(await imageResponse.arrayBuffer());
  assert.ok(bytes.length > 32, "Signed preview returned an empty or truncated image.");
  return { ttlSeconds: expiresIn, bytes: bytes.length };
}

async function submitMnemonic(member, label, imagePath = null) {
  const suffix = randomUUID().slice(0, 8);
  const body = {
    title: "Synthetic " + label + " handler test " + suffix,
    hook: "Synthetic-only integration content for moderator review.",
    explanation: "Generated test content; no real patient or contributor data is included.",
    tags: ["synthetic", "integration"],
    isAnonymous: false,
    licenseAccepted: true,
  };
  if (imagePath) body.imagePath = imagePath;

  const response = await fetch(SUBMIT_URL, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + member.accessToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const result = await readJson(response, "submit-mnemonic " + label);
  return { response, result, title: body.title };
}

async function loadPost(id) {
  const url = new URL("/rest/v1/mnemonics", SUPABASE_URL);
  url.searchParams.set("id", "eq." + id);
  url.searchParams.set(
    "select",
    "id,status,published_at,image_path,moderation_reviewed_at,moderation_reviewed_by,ai_moderation_categories",
  );
  const response = await fetch(url, {
    headers: authenticatedHeaders(SUPABASE_SERVICE_ROLE_KEY),
  });
  const rows = await readJson(response, "Synthetic mnemonic read-back");
  assert.ok(response.ok && Array.isArray(rows) && rows.length === 1,
    "Could not read back the synthetic mnemonic from local Postgres.");
  return rows[0];
}

async function createSyntheticReport(postId) {
  const reportPayload = {
    mnemonic_id: postId,
    post_reference: "synthetic-browser-acceptance:" + postId,
    reason_code: "Community concern",
    explanation: "Synthetic-only browser acceptance report on a separate clean text-only post. No real person or production content is involved.",
    reporter_name: "Synthetic browser reporter",
    reporter_email: "medhooks-browser-report@example.invalid",
    reporter_user_id: null,
    good_faith_confirmed: true,
    status: "pending",
  };
  const response = await fetch(SUPABASE_URL + "/rest/v1/reports", {
    method: "POST",
    headers: {
      ...authenticatedHeaders(SUPABASE_SERVICE_ROLE_KEY),
      Prefer: "return=representation",
    },
    body: JSON.stringify(reportPayload),
  });
  const result = await readJson(response, "Synthetic browser acceptance report creation");
  assert.ok(response.ok && Array.isArray(result) && result.length === 1,
    "Could not create the synthetic pending report for browser acceptance.");
  return result[0];
}

async function loadActions(id, actionType) {
  const url = new URL("/rest/v1/moderation_actions", SUPABASE_URL);
  url.searchParams.set("mnemonic_id", "eq." + id);
  url.searchParams.set("action_type", "eq." + actionType);
  url.searchParams.set("select", "id,actor_id,action_type,before_state,after_state");
  const response = await fetch(url, {
    headers: authenticatedHeaders(SUPABASE_SERVICE_ROLE_KEY),
  });
  const rows = await readJson(response, "Synthetic moderation audit read-back");
  assert.ok(response.ok && Array.isArray(rows), "Could not read back synthetic moderation audit rows.");
  return rows;
}

function modulesFor(post) {
  const modules = post.ai_moderation_categories?.policy_screening?.modules;
  assert.ok(modules && typeof modules === "object", "The persisted shared moderation envelope is missing.");
  return modules;
}

function assertNoRawImageData(post) {
  const categories = post.ai_moderation_categories || {};
  const ocr = categories.image_ocr_screening || {};
  const visual = categories.image_visual_pii || {};
  const perceptual = categories.image_perceptual_fingerprint || {};

  assert.equal(ocr.raw_text_retained, false, "Raw OCR text must never be persisted.");
  assert.equal(perceptual.raw_pixels_retained, false, "Raw image pixels must never be persisted.");
  assert.equal(visual.raw_payload_retained, false, "Decoded QR/barcode payloads must never be persisted.");
  assert.equal(visual.raw_face_data_retained, false, "Raw face data must never be persisted.");
  assert.ok(!JSON.stringify(categories).includes("MEDHOOKS TEST"),
    "Recognized OCR text must not be present in persisted moderation metadata.");
}

async function publishSyntheticImageForPatrol(moderator, postId) {
  const response = await fetch(SUPABASE_URL + "/rest/v1/rpc/moderate_mnemonic_with_audit", {
    method: "POST",
    headers: authenticatedHeaders(SUPABASE_ANON_KEY, moderator.accessToken),
    body: JSON.stringify({
      p_mnemonic_id: postId,
      p_action: "publish",
      p_reason: "Synthetic local integration approval after manual test-fixture review.",
      p_report_id: null,
    }),
  });
  const result = await readJson(response, "Audited synthetic moderator approval");
  assert.ok(response.ok, "Audited synthetic moderator approval failed with HTTP " + response.status + ".");
  assert.equal(result.status, "published", "The authenticated moderator RPC did not publish the synthetic post.");
}

async function requestPatrol(moderator, postId) {
  const response = await fetch(PATROL_URL, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + moderator.accessToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ postIds: [postId], limit: 1 }),
  });
  const result = await readJson(response, "mnemonic-patrol HTTP handler");
  return { response, result };
}

async function patrolSyntheticImage(moderator, postId) {
  const { response, result } = await requestPatrol(moderator, postId);
  assert.ok(response.ok, "mnemonic-patrol failed with HTTP " + response.status + ".");
  return result;
}

async function main() {
  await new Promise((resolve, reject) => {
    moderationStub.once("error", reject);
    moderationStub.listen(MOCK_PORT, "127.0.0.1", resolve);
  });

  try {
    const member = await createSyntheticUser("member", "member");
    const secondMember = await createSyntheticUser("second-member", "member");
    const moderator = await createSyntheticUser("moderator", "moderator");

    const positiveBytes = Buffer.from(SYNTHETIC_OCR_PII_IMAGE.base64, "base64");
    const positivePath = await uploadImage(member, positiveBytes);
    const ownerRead = await fetchStorageObject(positivePath, member.accessToken);
    assert.ok(ownerRead.ok, "The contributor could not read their own private image.");
    const ownerReadBytes = Buffer.from(await ownerRead.arrayBuffer());
    assert.ok(ownerReadBytes.length > 32, "The owner read returned an empty image.");
    await assertStorageDenied(positivePath, secondMember.accessToken, "A second ordinary member");
    await assertStorageDenied(positivePath, SUPABASE_ANON_KEY, "An anonymous visitor");

    const foreignUploadPath = member.id + "/" + randomUUID() + ".png";
    const encodedForeignPath = foreignUploadPath.split("/").map(encodeURIComponent).join("/");
    const foreignUpload = await fetch(
      SUPABASE_URL + "/storage/v1/object/medhooks-images/" + encodedForeignPath,
      {
        method: "POST",
        headers: {
          ...authenticatedHeaders(SUPABASE_ANON_KEY, secondMember.accessToken),
          "Content-Type": "image/png",
          "x-upsert": "false",
        },
        body: positiveBytes,
      },
    );
    assert.ok(!foreignUpload.ok,
      "A second ordinary member unexpectedly uploaded into another contributor's folder.");
    const foreignSubmit = await submitMnemonic(secondMember, "foreign-image-path", positivePath);
    assert.equal(foreignSubmit.response.status, 403,
      "The submit handler must reject another member's image object path.");
    const traversalSubmit = await submitMnemonic(secondMember, "image-path-traversal", "../" + positivePath);
    assert.equal(traversalSubmit.response.status, 403,
      "The submit handler must reject traversal-shaped image object paths.");

    const moderatorPreview = await assertModeratorSignedPreview(positivePath, moderator);
    const positiveSubmit = await submitMnemonic(member, "positive-image", positivePath);
    assert.equal(positiveSubmit.response.status, 200, "Positive image submission was not accepted for review.");
    assert.equal(positiveSubmit.result.status, "pending_review", "PII-positive image submission must remain private/pending.");
    const positivePost = await loadPost(positiveSubmit.result.id);
    assert.equal(positivePost.status, "pending_review");
    assert.equal(positivePost.published_at, null);
    const positiveModules = modulesFor(positivePost);
    assert.equal(positiveModules.image_text_pii.status, "complete",
      "A positive local OCR finding must be represented as a completed policy module.");
    assert.ok(positiveModules.image_text_pii.signals.length > 0,
      "A positive local OCR finding must create a redacted human-review signal.");
    assert.equal(positivePost.ai_moderation_categories.image_status, "pii_detected_local");
    assertNoRawImageData(positivePost);

    // Explicit targeted retry is not a way to bypass the human publication gate.
    const pendingRetry = await requestPatrol(moderator, positivePost.id);
    assert.equal(pendingRetry.response.status, 404,
      "A targeted image retry must refuse a post that is still pending human approval.");
    assert.match(String(pendingRetry.result.error || ""), /not currently published/i);
    const positiveAfterRejectedRetry = await loadPost(positivePost.id);
    assert.equal(positiveAfterRejectedRetry.status, "pending_review");
    assert.equal(positiveAfterRejectedRetry.published_at, null,
      "A rejected pending-image retry must not change publication state.");
    const rejectedRetryAudit = await loadActions(positivePost.id, "image_privacy_retry_requested");
    assert.equal(rejectedRetryAudit.length, 0,
      "A pending-image retry rejected before patrol must not create a retry audit event.");

    const benignBytes = Buffer.from(SYNTHETIC_BENIGN_TEXT_IMAGE.base64, "base64");
    const benignPath = await uploadImage(member, benignBytes);
    const benignSubmit = await submitMnemonic(member, "benign-image", benignPath);
    assert.equal(benignSubmit.response.status, 200, "Benign image submission was not accepted for review.");
    assert.equal(benignSubmit.result.status, "pending_review",
      "A non-PII image must still remain pending while image privacy screening cannot clear.");
    const benignPost = await loadPost(benignSubmit.result.id);
    const benignModules = modulesFor(benignPost);
    assert.equal(benignPost.status, "pending_review");
    assert.equal(benignModules.image_ocr.status, "complete",
      "The neutral synthetic text fixture should exercise successful local OCR extraction.");
    assert.equal(benignModules.image_text_pii.status, "incomplete",
      "A clean OCR result without confidence must remain incomplete, not be treated as clearance.");
    assert.equal(benignModules.image_text_pii.signals.length, 0,
      "The neutral synthetic text fixture must not create a positive PII signal.");
    assertNoRawImageData(benignPost);

    const truncatedBytes = benignBytes.subarray(0, 24);
    const incompletePath = await uploadImage(member, truncatedBytes);
    const incompleteSubmit = await submitMnemonic(member, "incomplete-image", incompletePath);
    assert.equal(incompleteSubmit.response.status, 200, "A decodable-header/incomplete image must be held for review.");
    assert.equal(incompleteSubmit.result.status, "pending_review");
    const incompletePost = await loadPost(incompleteSubmit.result.id);
    const incompleteModules = modulesFor(incompletePost);
    assert.equal(incompletePost.status, "pending_review");
    assert.equal(incompleteModules.image_ocr.status, "incomplete",
      "A truncated image must persist an explicit incomplete OCR state.");
    assert.equal(incompleteModules.image_text_pii.status, "incomplete",
      "A failed OCR extraction must never be represented as a clear PII check.");
    assert.equal(incompleteModules.image_content.status, "incomplete");
    assertNoRawImageData(incompletePost);

    const unsupportedPath = await uploadImage(member, Buffer.from("GIF89a", "ascii"));
    const unsupportedSubmit = await submitMnemonic(member, "unsupported-image", unsupportedPath);
    assert.equal(unsupportedSubmit.response.status, 400,
      "Unsupported image signatures must be rejected before creating a mnemonic.");
    assert.match(String(unsupportedSubmit.result.error || ""), /not a valid PNG, JPEG or WebP/i);

    const textOnlySubmit = await submitMnemonic(member, "text-only-regression");
    assert.equal(textOnlySubmit.response.status, 200, "Text-only regression submission failed.");
    assert.equal(textOnlySubmit.result.status, "published",
      "A clean text-only submission should retain the existing automatic-publication path.");
    const textOnlyPost = await loadPost(textOnlySubmit.result.id);
    assert.equal(textOnlyPost.status, "published");
    assert.equal(textOnlyPost.image_path, null);
    assert.equal(modulesFor(textOnlyPost).image_ocr.status, "not_applicable");
    assert.equal(modulesFor(textOnlyPost).image_content.status, "not_applicable");

    // Exercise the real audited human-approval RPC only on the neutral synthetic
    // image, then invoke the actual patrol handler against that now-published post.
    await publishSyntheticImageForPatrol(moderator, benignPost.id);
    const approvedPost = await loadPost(benignPost.id);
    assert.equal(approvedPost.status, "published");
    assert.equal(approvedPost.moderation_reviewed_by, moderator.id);
    const anonymousPublishedRead = await fetchStorageObject(benignPath, SUPABASE_ANON_KEY);
    assert.ok(anonymousPublishedRead.ok,
      "An anonymous published-reader must be able to read an image after audited approval.");
    const publicImageBytes = Buffer.from(await anonymousPublishedRead.arrayBuffer());
    assert.ok(publicImageBytes.length > 32, "Published-reader image access returned no image bytes.");
    const publishAudit = await loadActions(benignPost.id, "mnemonic_publish");
    assert.equal(publishAudit.length, 1, "The human approval must have one audit row.");
    assert.equal(publishAudit[0].actor_id, moderator.id);
    assert.equal(publishAudit[0].before_state.status, "pending_review");
    assert.equal(publishAudit[0].after_state.status, "published");

    const patrol = await patrolSyntheticImage(moderator, benignPost.id);
    assert.equal(patrol.checked, 1, "Targeted patrol must process the approved synthetic image.");
    assert.equal(patrol.updated, 1, "Targeted patrol must persist its local screening result.");
    assert.equal(patrol.imageVisionCalls, 0, "The local-first image MVP must not call external image vision.");
    const afterPatrol = await loadPost(benignPost.id);
    assert.equal(afterPatrol.status, "published", "Patrol must not silently change human publication state.");
    assert.equal(afterPatrol.ai_moderation_categories.image_content_screening.status, "incomplete",
      "The external image-vision module must remain explicitly incomplete.");
    assert.equal(afterPatrol.ai_moderation_categories.image_content_screening.blocked_by_privacy_gate, true);
    const retryState = afterPatrol.ai_moderation_categories.image_content_screening.retry_state;
    assert.equal(typeof retryState, "string");
    assert.ok(retryState.length > 0,
      "A targeted retry must preserve an explicit manual-review retry state; no-match is not clearance.");
    const retryAudit = await loadActions(benignPost.id, "image_privacy_retry_requested");
    assert.equal(retryAudit.length, 1, "The allowed targeted image retry must create exactly one audit row.");
    assert.equal(retryAudit[0].actor_id, moderator.id);
    assert.equal(retryAudit[0].after_state.retry_kind, "targeted");
    assert.ok(typeof retryAudit[0].after_state.retry_requested_at === "string");
    assertNoRawImageData(afterPatrol);

    let browserApproval = null;
    if (process.env.MODERATION_BROWSER_STATE_FILE) {
      // The primary synthetic member already used its five-attempt/minute
      // quota for the handler cases above. Use a distinct synthetic account
      // for the sixth browser-only fixture rather than weakening the throttle.
      const approvalMember = await createSyntheticUser("approval-member", "member");
      const browserApprovalPath = await uploadImage(approvalMember, benignBytes);
      const browserApprovalSubmit = await submitMnemonic(approvalMember, "browser-approve-image", browserApprovalPath);
      assert.equal(browserApprovalSubmit.response.status, 200,
        "The browser approval fixture must be accepted as a normal image submission.");
      assert.equal(browserApprovalSubmit.result.status, "pending_review",
        "The browser approval fixture must remain private/pending before moderator action.");
      const browserApprovalPost = await loadPost(browserApprovalSubmit.result.id);
      assert.equal(browserApprovalPost.status, "pending_review");
      assert.equal(browserApprovalPost.published_at, null);
      await assertStorageDenied(
        browserApprovalPath,
        SUPABASE_ANON_KEY,
        "An anonymous visitor before browser-mediated approval",
      );
      browserApproval = {
        id: browserApprovalPost.id,
        title: browserApprovalSubmit.title,
        imagePath: browserApprovalPath,
      };
    }

    assert.equal(imagePayloadAttempts, 0, "The loopback Moderations stub must never receive image payloads.");
    assert.equal(moderationRequests.length, process.env.MODERATION_BROWSER_STATE_FILE ? 6 : 5,
      "Expected text-only moderation calls for accepted submissions and one patrol run.");
    assert.ok(moderatorPreview.ttlSeconds >= 295 && moderatorPreview.ttlSeconds <= 305);
    assert.ok(moderationRequests.every((item) =>
      item.model === "omni-moderation-latest" && item.textOnly && !item.hasImageMaterial
    ), "Every external-moderation-shaped request must contain text inputs only.");

    if (process.env.MODERATION_BROWSER_STATE_FILE) {
      const report = await createSyntheticReport(textOnlyPost.id);
      const browserState = {
        supabaseUrl: SUPABASE_URL,
        anonKey: SUPABASE_ANON_KEY,
        serviceRoleKey: SUPABASE_SERVICE_ROLE_KEY,
        memberId: member.id,
        memberSession: member.authSession,
        moderatorId: moderator.id,
        moderatorSession: moderator.authSession,
        positivePostId: positivePost.id,
        positivePostTitle: positiveSubmit.title,
        positiveImagePath: positivePath,
        contentFingerprint: positivePost.ai_moderation_categories?.policy_screening?.content_fingerprint,
        engineVersion: positivePost.ai_moderation_categories?.policy_screening?.engine_version,
        positiveSignal: positivePost.ai_moderation_categories?.policy_screening?.signals?.[0] || null,
        approvalPostId: browserApproval.id,
        approvalPostTitle: browserApproval.title,
        approvalImagePath: browserApproval.imagePath,
        reportId: report.id,
        reportPostId: textOnlyPost.id,
        reportPostTitle: textOnlySubmit.title,
      };
      writeFileSync(
        process.env.MODERATION_BROWSER_STATE_FILE,
        JSON.stringify(browserState),
        { encoding: "utf8", mode: 0o600 },
      );
    }

    console.log(
      "[moderation-handler-integration] passed: actual submit/patrol HTTP handlers, positive/benign/incomplete image submissions, " +
      "unsupported image rejection, text-only publication regression, pending browser-approval fixture when enabled, private Storage owner/member/anonymous authorization, " +
      "300-second moderator signed-preview fetch, audited human approval, published-reader access, targeted patrol persistence, " +
      "pending-image retry refusal, audited targeted retry state, and zero image payloads to the loopback Moderations stub.",
    );
  } finally {
    await new Promise((resolve) => moderationStub.close(resolve));
  }
}

main().catch((error) => {
  process.stderr.write("[moderation-handler-integration] failed: " +
    (error instanceof Error ? error.message : "unknown error") + "\n");
  process.exitCode = 1;
});
