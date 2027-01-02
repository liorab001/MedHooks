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
const createdStoragePaths = [];
let syntheticMemberId = null;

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

async function createSyntheticUser(label) {
  const suffix = randomUUID().replace(/-/g, "").slice(0, 16);
  const email = "medhooks-prod-smoke-" + label + "-" + suffix + "@example.invalid";
  const created = await responseJson(await fetch(supabaseUrl + "/auth/v1/admin/users", {
    method: "POST",
    headers: headers(serviceRoleKey, serviceRoleKey),
    body: JSON.stringify({
      email,
      email_confirm: true,
      user_metadata: { full_name: "Synthetic MedHooks production smoke " + label },
    }),
  }), "Synthetic " + label + " Auth user creation");
  const user = created.user || created;
  assert.ok(user.id, "Supabase Auth did not return a synthetic user ID.");
  createdUserIds.push(user.id);

  // MedHooks production Auth deliberately disables email/password login and uses
  // federated sign-in for members. Admin generate_link creates a one-time magic-link
  // token without sending an email; verifying it gives this synthetic user a real
  // JWT so production RLS/Edge Function checks run under the actual authenticated role.
  const generated = await responseJson(await fetch(supabaseUrl + "/auth/v1/admin/generate_link", {
    method: "POST",
    headers: headers(serviceRoleKey, serviceRoleKey),
    body: JSON.stringify({ type: "magiclink", email }),
  }), "Synthetic " + label + " Auth magic-link generation");
  const tokenHash = generated.properties?.hashed_token || generated.hashed_token;
  assert.ok(tokenHash, "Supabase Auth did not return a synthetic magic-link token hash.");
  const session = await responseJson(await fetch(supabaseUrl + "/auth/v1/verify", {
    method: "POST",
    headers: { apikey: anonKey, "Content-Type": "application/json" },
    body: JSON.stringify({ token_hash: tokenHash, type: "magiclink" }),
  }), "Synthetic " + label + " Auth magic-link verification");
  assert.ok(session.access_token, "Supabase Auth did not return a synthetic session.");
  assert.equal(session.user?.id, user.id, "Synthetic login returned a different user.");
  return { id: user.id, accessToken: session.access_token };
}

async function usePreprovisionedSyntheticModerator() {
  const id = process.env.MEDHOOKS_SYNTHETIC_MODERATOR_ID || "";
  const email = process.env.MEDHOOKS_SYNTHETIC_MODERATOR_EMAIL || "";
  assert.ok(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id),
    "A pre-provisioned synthetic moderator ID is required.");
  assert.ok(email.startsWith("medhooks-prod-smoke-") && email.endsWith("@example.invalid"),
    "The synthetic moderator email must use the reserved smoke address.");

  const lookup = await responseJson(await fetch(
    supabaseUrl + "/auth/v1/admin/users/" + encodeURIComponent(id),
    { headers: headers(serviceRoleKey, serviceRoleKey) },
  ), "Synthetic moderator Auth user lookup");
  const user = lookup.user || lookup;
  assert.equal(user.id, id, "The pre-provisioned synthetic moderator ID does not match.");
  assert.equal(user.email, email, "The pre-provisioned synthetic moderator email does not match.");

  // Role provisioning is intentionally performed by the project owner through
  // the documented SQL-editor path. Never try to bypass protected user_roles grants
  // using the service-role REST API from this smoke workflow.
  createdUserIds.push(id);
  const generated = await responseJson(await fetch(supabaseUrl + "/auth/v1/admin/generate_link", {
    method: "POST",
    headers: headers(serviceRoleKey, serviceRoleKey),
    body: JSON.stringify({ type: "magiclink", email }),
  }), "Synthetic moderator Auth magic-link generation");
  const tokenHash = generated.properties?.hashed_token || generated.hashed_token;
  assert.ok(tokenHash, "Supabase Auth did not return a synthetic moderator magic-link token hash.");
  const session = await responseJson(await fetch(supabaseUrl + "/auth/v1/verify", {
    method: "POST",
    headers: { apikey: anonKey, "Content-Type": "application/json" },
    body: JSON.stringify({ token_hash: tokenHash, type: "magiclink" }),
  }), "Synthetic moderator Auth magic-link verification");
  assert.ok(session.access_token, "Supabase Auth did not return a synthetic moderator session.");
  assert.equal(session.user?.id, id, "Synthetic moderator login returned a different user.");
  return { id, accessToken: session.access_token };
}

async function uploadImage(member, fixture, label) {
  const path = "images/" + randomUUID() + ".png";
  assert.ok(!path.includes(member.id), "Production smoke image paths must not contain contributor Auth UUIDs.");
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
  const signedUrl = result.signedURL.startsWith("http://") || result.signedURL.startsWith("https://")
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

async function runReportRpcAvailabilitySmoke(moderator) {
  const response = await fetch(supabaseUrl + "/rest/v1/rpc/resolve_report_with_audit", {
    method: "POST",
    headers: headers(moderator.accessToken),
    body: JSON.stringify({
      p_report_id: randomUUID(),
      p_status: "action_taken",
      p_reason: "Synthetic non-mutating RPC availability check.",
    }),
  });
  const raw = await response.text();
  let result = null;
  try { result = raw ? JSON.parse(raw) : null; } catch {}
  assert.equal(response.ok, false, "A random non-existent report must not resolve.");
  assert.equal(result?.code, "P0002",
    "The production report-resolution RPC should execute and return not-found for a synthetic random ID.");
}

async function cleanupStaleSyntheticUser(id, failures) {
  try {
    const lookupResponse = await fetch(
      supabaseUrl + "/auth/v1/admin/users/" + encodeURIComponent(id),
      { headers: headers(serviceRoleKey, serviceRoleKey) },
    );
    if (lookupResponse.status === 404) return;
    const lookup = await responseJson(lookupResponse, "Stale synthetic Auth user lookup");
    const user = lookup.user || lookup;
    assert.equal(user.id, id, "Stale synthetic cleanup ID mismatch.");
    assert.ok(
      typeof user.email === "string" &&
      user.email.startsWith("medhooks-prod-smoke-") &&
      user.email.endsWith("@example.invalid"),
      "Stale cleanup is restricted to reserved synthetic smoke accounts.",
    );

    const objects = await responseJson(await fetch(
      supabaseUrl + "/storage/v1/object/list/medhooks-images",
      {
        method: "POST",
        headers: headers(serviceRoleKey, serviceRoleKey),
        body: JSON.stringify({
          prefix: id,
          limit: 100,
          offset: 0,
          sortBy: { column: "name", order: "asc" },
        }),
      },
    ), "Stale synthetic Storage listing");
    for (const object of objects) {
      if (!object?.name) continue;
      const path = id + "/" + object.name;
      await responseJson(await fetch(supabaseUrl + "/storage/v1/object/medhooks-images", {
        method: "DELETE",
        headers: headers(serviceRoleKey, serviceRoleKey),
        body: JSON.stringify({ prefixes: [path] }),
      }), "Stale synthetic Storage deletion");
    }

    const posts = await responseJson(await fetch(
      supabaseUrl + "/rest/v1/mnemonics?author_id=eq." + encodeURIComponent(id) + "&select=id",
      { headers: headers(serviceRoleKey, serviceRoleKey) },
    ), "Stale synthetic authored-post listing");
    for (const post of posts) {
      await responseJson(await fetch(
        supabaseUrl + "/rest/v1/mnemonics?id=eq." + encodeURIComponent(post.id),
        {
          method: "PATCH",
          headers: headers(serviceRoleKey, serviceRoleKey, { Prefer: "return=minimal" }),
          body: JSON.stringify({ license_accepted_at: null, legacy_rights_reconfirmed_at: null }),
        },
      ), "Stale synthetic rights-marker reset");
    }

    const prepared = await responseJson(await fetch(supabaseUrl + "/rest/v1/rpc/prepare_medhooks_account_deletion", {
      method: "POST",
      headers: headers(serviceRoleKey, serviceRoleKey),
      body: JSON.stringify({ p_user_id: id, p_keep_post_ids: [], p_confirm_legacy_post_ids: [] }),
    }), "Stale synthetic account-deletion preparation");
    assert.equal(Number(prepared.retained_published_posts || 0), 0);
    assert.ok(Number(prepared.removed_posts || 0) >= posts.length,
      "Stale synthetic cleanup did not remove every authored post.");

    const remaining = await responseJson(await fetch(
      supabaseUrl + "/rest/v1/mnemonics?author_id=eq." + encodeURIComponent(id) + "&select=id",
      { headers: headers(serviceRoleKey, serviceRoleKey) },
    ), "Stale synthetic post-deletion verification");
    assert.equal(remaining.length, 0, "Stale synthetic cleanup left authored posts behind.");

    const deleted = await fetch(supabaseUrl + "/auth/v1/admin/users/" + encodeURIComponent(id), {
      method: "DELETE",
      headers: headers(serviceRoleKey, serviceRoleKey),
    });
    if (!deleted.ok) throw new Error("Auth user deletion returned HTTP " + deleted.status + ".");
  } catch (error) {
    const detail = error instanceof Error ? error.message : "unknown";
    failures.push("stale-synthetic:" + id + ":" + detail.slice(0, 120));
  }
}

async function cleanup() {
  const failures = [];
  let storageCleanupOk = true;
  let postResetOk = true;
  let memberPrepared = false;

  // Re-list the synthetic member's folder as well as tracked paths, so an
  // upload whose HTTP response was interrupted is still cleaned up.
  if (syntheticMemberId) {
    try {
      const objects = await responseJson(await fetch(
        supabaseUrl + "/storage/v1/object/list/medhooks-images",
        {
          method: "POST",
          headers: headers(serviceRoleKey, serviceRoleKey),
          body: JSON.stringify({
            prefix: syntheticMemberId,
            limit: 100,
            offset: 0,
            sortBy: { column: "name", order: "asc" },
          }),
        },
      ), "Synthetic Storage cleanup listing");
      for (const object of objects) {
        if (object?.name && object.id) {
          const path = syntheticMemberId + "/" + object.name;
          if (!createdStoragePaths.includes(path)) createdStoragePaths.push(path);
        }
      }
    } catch {
      failures.push("storage-list:" + syntheticMemberId);
      storageCleanupOk = false;
    }
  }

  for (const path of createdStoragePaths) {
    try {
      const r = await fetch(supabaseUrl + "/storage/v1/object/medhooks-images", {
        method: "DELETE",
        headers: headers(serviceRoleKey, serviceRoleKey),
        body: JSON.stringify({ prefixes: [path] }),
      });
      if (!r.ok) {
        failures.push("storage:" + path);
        storageCleanupOk = false;
      }
    } catch {
      failures.push("storage:" + path);
      storageCleanupOk = false;
    }
  }

  // The service-role API intentionally has no direct DELETE grant on mnemonics.
  // Use the product's account-deletion preparation RPC for the synthetic member.
  if (storageCleanupOk) {
    for (const id of createdPostIds) {
      try {
        const r = await fetch(supabaseUrl + "/rest/v1/mnemonics?id=eq." + encodeURIComponent(id), {
          method: "PATCH",
          headers: headers(serviceRoleKey, serviceRoleKey, { Prefer: "return=minimal" }),
          body: JSON.stringify({ license_accepted_at: null, legacy_rights_reconfirmed_at: null }),
        });
        if (!r.ok) {
          failures.push("post-license-reset:" + id);
          postResetOk = false;
        }
      } catch {
        failures.push("post-license-reset:" + id);
        postResetOk = false;
      }
    }
  } else {
    postResetOk = false;
  }

  if (syntheticMemberId && storageCleanupOk && postResetOk) {
    try {
      const prepared = await responseJson(await fetch(supabaseUrl + "/rest/v1/rpc/prepare_medhooks_account_deletion", {
        method: "POST",
        headers: headers(serviceRoleKey, serviceRoleKey),
        body: JSON.stringify({ p_user_id: syntheticMemberId, p_keep_post_ids: [], p_confirm_legacy_post_ids: [] }),
      }), "Synthetic member account-deletion preparation");
      assert.equal(Number(prepared.retained_published_posts || 0), 0,
        "Synthetic cleanup must not retain any published test post.");
      assert.ok(Number(prepared.removed_posts || 0) >= createdPostIds.length,
        "Synthetic account cleanup did not remove every acknowledged test post.");
      const remaining = await responseJson(await fetch(
        supabaseUrl + "/rest/v1/mnemonics?author_id=eq." + encodeURIComponent(syntheticMemberId) + "&select=id",
        { headers: headers(serviceRoleKey, serviceRoleKey) },
      ), "Synthetic account post-deletion verification");
      assert.equal(remaining.length, 0, "Synthetic account cleanup left authored posts behind.");
      memberPrepared = true;
    } catch {
      failures.push("account-preparation:" + syntheticMemberId);
    }
  }

  const staleIds = (process.env.MEDHOOKS_STALE_SYNTHETIC_USER_IDS || "")
    .split(",").map((id) => id.trim()).filter(Boolean);
  for (const id of staleIds) {
    await cleanupStaleSyntheticUser(id, failures);
  }

  for (const id of createdUserIds.reverse()) {
    if (id === syntheticMemberId && !memberPrepared) {
      failures.push("auth-user-kept-for-safe-retry:" + id);
      continue;
    }
    try {
      const r = await fetch(supabaseUrl + "/auth/v1/admin/users/" + encodeURIComponent(id), {
        method: "DELETE", headers: headers(serviceRoleKey, serviceRoleKey),
      });
      if (!r.ok) failures.push("auth-user:" + id);
    } catch {
      failures.push("auth-user:" + id);
    }
  }

  if (memberPrepared) {
    for (const id of createdPostIds) {
      try {
        const rows = await responseJson(await fetch(
          supabaseUrl + "/rest/v1/mnemonics?id=eq." + encodeURIComponent(id) + "&select=id",
          { headers: headers(serviceRoleKey, serviceRoleKey) },
        ), "Synthetic post cleanup verification");
        if (rows.length !== 0) failures.push("post-still-present:" + id);
      } catch {
        failures.push("post-verification:" + id);
      }
    }
  }

  if (failures.length) {
    throw new Error("Synthetic smoke cleanup incomplete; manual cleanup identifiers: " + failures.join(", "));
  }
}

async function provisionSyntheticModeratorOnly() {
  const suffix = randomUUID().replace(/-/g, "").slice(0, 16);
  const email = "medhooks-prod-smoke-moderator-" + suffix + "@example.invalid";
  const created = await responseJson(await fetch(supabaseUrl + "/auth/v1/admin/users", {
    method: "POST",
    headers: headers(serviceRoleKey, serviceRoleKey),
    body: JSON.stringify({
      email,
      email_confirm: true,
      user_metadata: { full_name: "Synthetic MedHooks production smoke moderator" },
    }),
  }), "Synthetic moderator Auth account provisioning");
  const user = created.user || created;
  assert.ok(user.id, "Supabase Auth did not return the synthetic moderator ID.");
  // The account is intentionally left without a moderator role here. The project
  // owner assigns that role via the documented SQL editor path; this smoke never
  // writes the protected user_roles table via REST or a service-role bypass.
  console.log("[medhooks-synthetic-moderator-provisioned] " + JSON.stringify({
    id: user.id,
    email,
    role_assignment: "pending_owner_sql",
  }));
}

async function main() {
  if (process.env.MEDHOOKS_CLEANUP_STALE_SYNTHETIC_ONLY === "true") {
    const ids = (process.env.MEDHOOKS_STALE_SYNTHETIC_USER_IDS || "")
      .split(",").map((id) => id.trim()).filter(Boolean);
    assert.ok(ids.length > 0, "A reserved synthetic account ID is required for cleanup-only mode.");
    const failures = [];
    for (const id of ids) await cleanupStaleSyntheticUser(id, failures);
    if (failures.length) {
      throw new Error("Synthetic cleanup-only run incomplete: " + failures.join(", "));
    }
    console.log("[medhooks-synthetic-cleanup-only] verified cleanup of " + ids.length + " reserved synthetic account(s).");
    return;
  }
  if (process.env.MEDHOOKS_PROVISION_SYNTHETIC_MODERATOR === "true") {
    await provisionSyntheticModeratorOnly();
    return;
  }
  let smokeError = null;
  try {
    const member = await createSyntheticUser("member");
    syntheticMemberId = member.id;
    const outsider = await createSyntheticUser("outsider");
    const moderator = await usePreprovisionedSyntheticModerator();

    await runSignalDispositionSmoke(member, moderator);
    await runImageApprovalSmoke(member, outsider, moderator);
    await runReportRpcAvailabilitySmoke(moderator);

    console.log("[medhooks-production-smoke] passed: synthetic Auth identities, private member upload, pending image hold, anonymous/cross-member denial, signed moderator preview, exact signal disposition, audited image approval, published-reader access, report-resolution RPC availability and audited account-deletion cleanup.");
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
