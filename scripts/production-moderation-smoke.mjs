import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

import { SYNTHETIC_OCR_PII_IMAGE } from "../tests/fixtures/synthetic-ocr-pii-image.mjs";
import { SYNTHETIC_BENIGN_TEXT_IMAGE } from "../tests/fixtures/synthetic-benign-text-image.mjs";

const EXPECTED_SUPABASE_URL = "https://nyfmtjewncporixcowcf.supabase.co";
const config = readFileSync(new URL("../backend/supabase-config.js", import.meta.url), "utf8");
const configuredUrl = config.match(/url:\s*['"]([^'"]+)['"]/)?.[1] || "";
const anonKey = config.match(/anonKey:\s*['"]([^'"]+)['"]/)?.[1] || "";
const supabaseUrl = String(process.env.SUPABASE_URL || configuredUrl).replace(/\/+$/, "");
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

if (process.env.MEDHOOKS_PRODUCTION_SMOKE_APPROVED !== "true") {
  throw new Error("Production smoke requires the explicit owner-approved workflow flag.");
}
if (process.env.GITHUB_REF !== "refs/heads/Solo") {
  throw new Error("Production smoke is restricted to the Solo branch.");
}
if (supabaseUrl !== EXPECTED_SUPABASE_URL || configuredUrl !== EXPECTED_SUPABASE_URL) {
  throw new Error("Refusing to run against an unexpected Supabase project.");
}
if (!anonKey || !serviceRoleKey) {
  throw new Error("The public anon key and SUPABASE_SERVICE_ROLE_KEY are required.");
}

const createdUserIds = [];
const createdPostIds = [];
const createdReportIds = [];
const createdStoragePaths = [];
const createdOutboxPostIds = [];

function headers(token, apiKey = anonKey, extra = {}) {
  return {
    apikey: apiKey,
    Authorization: "Bearer " + token,
    "Content-Type": "application/json",
    ...extra,
  };
}

async function responseJson(response, label) {
  const raw = await response.text();
  let value = null;
  try { value = raw ? JSON.parse(raw) : null; } catch {
    throw new Error(label + " returned non-JSON HTTP " + response.status + ".");
  }
  if (!response.ok) {
    throw new Error(label + " failed with HTTP " + response.status + ": " +
      String(value?.message || value?.error_description || value?.error || "request_failed").slice(0, 240));
  }
  return value;
}

async function createSyntheticUser(label, role = "member") {
  const suffix = randomUUID().replace(/-/g, "").slice(0, 16);
  const email = "medhooks-prod-smoke-" + label + "-" + suffix + "@example.invalid";
  const password = "MhSmoke-" + randomUUID() + "-Aa9!";

  const created = await responseJson(await fetch(supabaseUrl + "/auth/v1/admin/users", {
    method: "POST",
    headers: headers(serviceRoleKey, serviceRoleKey),
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Synthetic MedHooks production smoke " + label },
    }),
  }), "Synthetic " + label + " Auth user creation");
  const user = created.user || created;
  assert.ok(user.id, "Supabase Auth did not return a synthetic user ID.");
  createdUserIds.push(user.id);

  if (role !== "member") {
    await responseJson(await fetch(
      supabaseUrl + "/rest/v1/user_roles?user_id=eq." + encodeURIComponent(user.id),
      {
        method: "PATCH",
        headers: headers(serviceRoleKey, serviceRoleKey, { Prefer: "return=minimal" }),
        body: JSON.stringify({ role, is_suspended: false, posting_blocked: false }),
      },
    ), "Synthetic moderator role assignment");

    const roleRows = await responseJson(await fetch(
      supabaseUrl + "/rest/v1/user_roles?user_id=eq." + encodeURIComponent(user.id) + "&select=user_id,role,is_suspended,posting_blocked",
      { headers: headers(serviceRoleKey, serviceRoleKey) },
    ), "Synthetic moderator role verification");
    assert.equal(roleRows.length, 1, "Synthetic moderator role row was not created.");
    assert.equal(roleRows[0].role, "moderator", "Synthetic moderator role was not assigned.");
    assert.equal(roleRows[0].is_suspended, false);
    assert.equal(roleRows[0].posting_blocked, false);
  }

  const session = await responseJson(await fetch(supabaseUrl + "/auth/v1/token?grant_type=password", {
    method: "POST",
    headers: { apikey: anonKey, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  }), "Synthetic " + label + " Auth login");
  assert.ok(session.access_token, "Supabase Auth did not return a synthetic session.");
  assert.equal(session.user?.id, user.id, "Synthetic login returned a different user.");
  return { id: user.id, accessToken: session.access_token };
}

async function uploadImage(member, fixture, label) {
  const path = member.id + "/" + randomUUID() + ".png";
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  const bytes = Buffer.from(fixture.base64, "base64");
  assert.ok(bytes.length > 32, label + " synthetic fixture is empty.");
  const response = await fetch(supabaseUrl + "/storage/v1/object/medhooks-images/" + encoded, {
    method: "POST",
    headers: {
      apikey: anonKey,
      Authorization: "Bearer " + member.accessToken,
      "Content-Type": "image/png",
      "x-upsert": "false",
    },
    body: bytes,
  });
  await responseJson(response, label + " authenticated private image upload");
  createdStoragePaths.push(path);
  return { path, bytes };
}

async function submitImage(member, label, imagePath) {
  const response = await fetch(supabaseUrl + "/functions/v1/submit-mnemonic", {
    method: "POST",
    headers: headers(member.accessToken),
    body: JSON.stringify({
      title: "Synthetic production smoke — " + label + " — " + randomUUID().slice(0, 8),
      hook: "Original synthetic content used only to verify the human moderation workflow.",
      explanation: "This submission contains synthetic test material only; it is not real patient or contributor content.",
      tags: ["synthetic", "production-smoke"],
      isAnonymous: false,
      licenseAccepted: true,
      imagePath,
    }),
  });
  const result = await responseJson(response, "Production submit-mnemonic " + label);
  assert.ok(result.id, "submit-mnemonic did not return the synthetic post ID.");
  createdPostIds.push(result.id);
  assert.equal(result.status, "pending_review", label + " image submission must remain pending.");
  return result;
}

async function loadPost(id) {
  const rows = await responseJson(await fetch(
    supabaseUrl + "/rest/v1/mnemonics?id=eq." + encodeURIComponent(id) +
      "&select=id,author_id,status,published_at,image_path,moderation_reviewed_by,moderation_reviewed_at,ai_moderation_categories",
    { headers: headers(serviceRoleKey, serviceRoleKey) },
  ), "Synthetic post read-back");
  assert.equal(rows.length, 1, "Synthetic post was not found.");
  return rows[0];
}

function objectUrl(path, mode = "authenticated") {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return supabaseUrl + "/storage/v1/object/" + mode + "/medhooks-images/" + encoded;
}

async function assertStorageDenied(path, token, label) {
  const response = await fetch(objectUrl(path), { headers: headers(token) });
  await response.arrayBuffer();
  assert.ok(!response.ok, label + " unexpectedly read a pending private image.");
}

async function assertModeratorPreview(path, moderator) {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  const result = await responseJson(await fetch(
    supabaseUrl + "/storage/v1/object/sign/medhooks-images/" + encoded,
    {
      method: "POST",
      headers: headers(moderator.accessToken),
      body: JSON.stringify({ expiresIn: 300 }),
    },
  ), "Moderator signed image preview");
  assert.equal(typeof result.signedURL, "string", "Storage did not return a signed preview URL.");
  const signedUrl = /^https?:\\/\\//i.test(result.signedURL)
    ? result.signedURL
    : supabaseUrl + "/storage/v1" + (result.signedURL.startsWith("/") ? result.signedURL : "/" + result.signedURL);
  const token = new URL(signedUrl).searchParams.get("token");
  assert.ok(token, "Signed preview URL did not contain a token.");
  const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
  const ttl = Number(claims.exp) - Math.floor(Date.now() / 1000);
  assert.ok(ttl >= 290 && ttl <= 310, "Moderator preview must expire after 300 seconds.");
  const image = await fetch(signedUrl);
  assert.ok(image.ok, "Moderator could not fetch the signed private preview.");
  assert.match(image.headers.get("content-type") || "", /^image\/png/i);
  const bytes = Buffer.from(await image.arrayBuffer());
  assert.ok(bytes.length > 32, "Moderator preview returned an empty image.");
}

async function callRpc(name, args, moderator) {
  return responseJson(await fetch(supabaseUrl + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: headers(moderator.accessToken),
    body: JSON.stringify(args),
  }), "Production RPC " + name);
}

async function loadActions(postId, actionType) {
  const query = new URLSearchParams({
    mnemonic_id: "eq." + postId,
    action_type: "eq." + actionType,
    select: "id,actor_id,action_type,before_state,after_state,report_id",
  });
  return responseJson(await fetch(supabaseUrl + "/rest/v1/moderation_actions?" + query, {
    headers: headers(serviceRoleKey, serviceRoleKey),
  }), "Synthetic moderation audit read-back");
}

async function runSignalDispositionSmoke(member, moderator) {
  const upload = await uploadImage(member, SYNTHETIC_OCR_PII_IMAGE, "synthetic PII signal");
  const submission = await submitImage(member, "PII signal disposition", upload.path);
  const post = await loadPost(submission.id);
  assert.equal(post.status, "pending_review");
  assert.equal(post.published_at, null);

  const categories = post.ai_moderation_categories || {};
  const policy = categories.policy_screening || {};
  const signal = Array.isArray(policy.signals) ? policy.signals[0] : null;
  assert.ok(signal, "Synthetic PII image did not produce a persisted computed policy signal.");
  assert.ok(policy.content_fingerprint && policy.engine_version, "Computed signal fingerprint/version is missing.");
  assert.ok(signal.module_id && signal.policy_version && signal.category, "Computed signal scope is incomplete.");

  const saved = await callRpc("record_moderation_signal_disposition", {
    p_mnemonic_id: post.id,
    p_content_fingerprint: policy.content_fingerprint,
    p_engine_version: policy.engine_version,
    p_module_id: signal.module_id,
    p_policy_version: signal.policy_version,
    p_signal_category: signal.category,
    p_disposition: "confirmed_concern",
    p_reason: "Synthetic fixture intentionally contains a placeholder identifier for this smoke test.",
  }, moderator);
  assert.equal(saved.disposition, "confirmed_concern");
  assert.equal(saved.actor_id, moderator.id);
  assert.equal(saved.mnemonic_id, post.id);

  const lookup = new URLSearchParams({
    mnemonic_id: "eq." + post.id,
    content_fingerprint: "eq." + policy.content_fingerprint,
    engine_version: "eq." + policy.engine_version,
    module_id: "eq." + signal.module_id,
    policy_version: "eq." + signal.policy_version,
    signal_category: "eq." + signal.category,
    select: "*",
  });
  const rows = await responseJson(await fetch(
    supabaseUrl + "/rest/v1/moderation_signal_dispositions?" + lookup,
    { headers: headers(moderator.accessToken) },
  ), "Moderator signal disposition read-back");
  assert.equal(rows.length, 1, "Moderator could not read the saved signal disposition.");
  assert.equal(rows[0].actor_id, moderator.id);
  assert.equal(rows[0].reason, "Synthetic fixture intentionally contains a placeholder identifier for this smoke test.");

  const after = await loadPost(post.id);
  assert.equal(after.status, "pending_review", "Signal disposition must not change post visibility.");
  const persisted = after.ai_moderation_categories || {};
  assert.equal(persisted.image_ocr_screening?.raw_text_retained, false);
  assert.equal(persisted.image_perceptual_fingerprint?.raw_pixels_retained, false);
  assert.equal(persisted.image_visual_pii?.raw_payload_retained, false);
  assert.equal(persisted.image_visual_pii?.raw_face_data_retained, false);
  assert.ok(!JSON.stringify(persisted).includes("MEDHOOKS TEST"), "Raw synthetic OCR text was persisted.");
}

async function runImageApprovalSmoke(member, outsider, moderator) {
  const upload = await uploadImage(member, SYNTHETIC_BENIGN_TEXT_IMAGE, "benign image approval");
  const submission = await submitImage(member, "benign image approval", upload.path);
  const post = await loadPost(submission.id);
  assert.equal(post.status, "pending_review");
  assert.equal(post.published_at, null);
  assert.notEqual(post.ai_moderation_categories?.image_status, "screened",
    "An image-bearing submission must never reach the screened publication state.");
  await assertStorageDenied(upload.path, anonKey, "Anonymous visitor");
  await assertStorageDenied(upload.path, outsider.accessToken, "Another member");
  await assertModeratorPreview(upload.path, moderator);

  const approved = await callRpc("moderate_mnemonic_with_audit", {
    p_mnemonic_id: post.id,
    p_action: "publish",
    p_reason: "Synthetic production smoke approval after moderator preview of the benign fixture.",
    p_report_id: null,
  }, moderator);
  assert.equal(approved.status, "published");
  createdOutboxPostIds.push(post.id);

  const after = await loadPost(post.id);
  assert.equal(after.status, "published");
  assert.equal(after.moderation_reviewed_by, moderator.id);
  assert.ok(after.moderation_reviewed_at, "Human approval timestamp was not persisted.");

  const audits = await loadActions(post.id, "mnemonic_publish");
  assert.equal(audits.length, 1, "Human approval must create exactly one audit row.");
  assert.equal(audits[0].actor_id, moderator.id);
  assert.equal(audits[0].before_state?.status, "pending_review");
  assert.equal(audits[0].after_state?.status, "published");

  const publicRead = await fetch(objectUrl(upload.path), { headers: headers(anonKey) });
  assert.ok(publicRead.ok, "Published-reader could not read the image after audited approval.");
  const bytes = Buffer.from(await publicRead.arrayBuffer());
  assert.ok(bytes.length > 32, "Published-reader image was empty.");
  return post.id;
}

async function runReportResolutionSmoke(postId, moderator) {
  const payload = {
    mnemonic_id: postId,
    post_reference: "synthetic-production-smoke:" + postId,
    reason_code: "Community concern",
    explanation: "Synthetic-only report created to verify atomic report resolution and contact erasure.",
    reporter_name: null,
    reporter_email: null,
    reporter_user_id: null,
    good_faith_confirmed: true,
    status: "pending",
  };
  const created = await responseJson(await fetch(supabaseUrl + "/rest/v1/reports?select=id", {
    method: "POST",
    headers: headers(serviceRoleKey, serviceRoleKey, { Prefer: "return=representation" }),
    body: JSON.stringify(payload),
  }), "Synthetic production report creation");
  assert.equal(created.length, 1, "Synthetic report was not created.");
  const reportId = created[0].id;
  createdReportIds.push(reportId);

  const result = await callRpc("resolve_report_with_audit", {
    p_report_id: reportId,
    p_status: "action_taken",
    p_reason: "Synthetic production smoke verified the moderator report resolution workflow.",
  }, moderator);
  assert.equal(result.status, "action_taken");

  const rows = await responseJson(await fetch(
    supabaseUrl + "/rest/v1/reports?id=eq." + encodeURIComponent(reportId) +
      "&select=id,status,resolved_at,reporter_name,reporter_email,reporter_user_id,explanation",
    { headers: headers(serviceRoleKey, serviceRoleKey) },
  ), "Synthetic resolved report read-back");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, "action_taken");
  assert.ok(rows[0].resolved_at);
  assert.equal(rows[0].reporter_name, null);
  assert.equal(rows[0].reporter_email, null);
  assert.equal(rows[0].reporter_user_id, null);
  assert.match(rows[0].explanation || "", /contact details and explanation erased/i);

  const audit = await responseJson(await fetch(
    supabaseUrl + "/rest/v1/moderation_actions?report_id=eq." + encodeURIComponent(reportId) +
      "&action_type=eq.report_action_taken&select=id,actor_id,action_type",
    { headers: headers(serviceRoleKey, serviceRoleKey) },
  ), "Synthetic report-resolution audit read-back");
  assert.equal(audit.length, 1);
  assert.equal(audit[0].actor_id, moderator.id);

  const outbox = await responseJson(await fetch(
    supabaseUrl + "/rest/v1/moderation_notification_outbox?report_id=eq." +
      encodeURIComponent(reportId) + "&select=id",
    { headers: headers(serviceRoleKey, serviceRoleKey) },
  ), "Synthetic report notification check");
  assert.equal(outbox.length, 0, "Null synthetic reporter email must not enqueue an email.");
  const post = await loadPost(postId);
  assert.equal(post.status, "published", "Resolving a report must not change post visibility.");
}

async function cleanup() {
  const failures = [];
  for (const postId of createdOutboxPostIds) {
    try {
      const rows = await responseJson(await fetch(
        supabaseUrl + "/rest/v1/moderation_notification_outbox?mnemonic_id=eq." +
          encodeURIComponent(postId) + "&select=id,status,recipient_email",
        { headers: headers(serviceRoleKey, serviceRoleKey) },
      ), "Synthetic contributor notification cleanup lookup");
      for (const row of rows) {
        if (row.recipient_email && !row.recipient_email.endsWith("@example.invalid")) {
          failures.push("unexpected-notification-recipient:" + row.id);
          continue;
        }
        const patch = {
          recipient_email: null,
          locked_until: null,
          ...(row.status === "pending" || row.status === "processing"
            ? { status: "failed", last_error_code: "synthetic_smoke_cleanup" }
            : {}),
        };
        const r = await fetch(
          supabaseUrl + "/rest/v1/moderation_notification_outbox?id=eq." + encodeURIComponent(row.id),
          {
            method: "PATCH",
            headers: headers(serviceRoleKey, serviceRoleKey, { Prefer: "return=minimal" }),
            body: JSON.stringify(patch),
          },
        );
        if (!r.ok) failures.push("outbox-recipient:" + row.id);
      }
    } catch { failures.push("outbox:" + postId); }
  }
  for (const id of createdReportIds) {
    try {
      const r = await fetch(supabaseUrl + "/rest/v1/reports?id=eq." + encodeURIComponent(id), {
        method: "DELETE", headers: headers(serviceRoleKey, serviceRoleKey, { Prefer: "return=minimal" }),
      });
      if (!r.ok) failures.push("report:" + id);
    } catch { failures.push("report:" + id); }
  }
  for (const id of createdPostIds) {
    try {
      const r = await fetch(supabaseUrl + "/rest/v1/mnemonics?id=eq." + encodeURIComponent(id), {
        method: "DELETE", headers: headers(serviceRoleKey, serviceRoleKey, { Prefer: "return=minimal" }),
      });
      if (!r.ok) failures.push("post:" + id);
    } catch { failures.push("post:" + id); }
  }
  for (const id of createdOutboxPostIds) {
    try {
      const r = await fetch(supabaseUrl + "/rest/v1/moderation_notification_outbox?mnemonic_id=eq." + encodeURIComponent(id), {
        method: "DELETE", headers: headers(serviceRoleKey, serviceRoleKey, { Prefer: "return=minimal" }),
      });
      if (!r.ok) failures.push("outbox:" + id);
    } catch { failures.push("outbox:" + id); }
  }
  for (const path of createdStoragePaths) {
    try {
      const r = await fetch(supabaseUrl + "/storage/v1/object/medhooks-images", {
        method: "DELETE",
        headers: headers(serviceRoleKey, serviceRoleKey),
        body: JSON.stringify({ prefixes: [path] }),
      });
      if (!r.ok) failures.push("storage:" + path);
    } catch { failures.push("storage:" + path); }
  }
  for (const id of createdUserIds.reverse()) {
    try {
      const r = await fetch(supabaseUrl + "/auth/v1/admin/users/" + encodeURIComponent(id), {
        method: "DELETE", headers: headers(serviceRoleKey, serviceRoleKey),
      });
      if (!r.ok) failures.push("auth-user:" + id);
    } catch { failures.push("auth-user:" + id); }
  }
  if (failures.length) {
    throw new Error("Synthetic smoke cleanup incomplete; manual cleanup identifiers: " + failures.join(", "));
  }
}

async function main() {
  let smokeError = null;
  try {
    const member = await createSyntheticUser("member");
    const outsider = await createSyntheticUser("outsider");
    const moderator = await createSyntheticUser("moderator", "moderator");

    await runSignalDispositionSmoke(member, moderator);
    const approvedPostId = await runImageApprovalSmoke(member, outsider, moderator);
    await runReportResolutionSmoke(approvedPostId, moderator);

    console.log("[medhooks-production-smoke] passed: synthetic Auth identities, private member upload, pending image hold, anonymous/cross-member denial, signed moderator preview, exact signal disposition, audited image approval, published-reader access, atomic report resolution, reporter-contact erasure, and no notification to a synthetic reporter.");
  } catch (error) {
    smokeError = error;
  }

  try {
    await cleanup();
  } catch (cleanupError) {
    const message = cleanupError instanceof Error ? cleanupError.message : "unknown cleanup error";
    if (smokeError) {
      throw new Error((smokeError instanceof Error ? smokeError.message : "smoke_failed") + "; " + message);
    }
    throw cleanupError;
  }

  if (smokeError) throw smokeError;
}

main().catch((error) => {
  process.stderr.write("[medhooks-production-smoke] failed: " +
    (error instanceof Error ? error.message : "unknown error") + "\n");
  process.exitCode = 1;
});
