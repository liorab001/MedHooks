import { randomUUID } from "node:crypto";

const supabaseUrl = String(process.env.SUPABASE_URL || "").replace(/\/$/, "");
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const bucket = "medhooks-images";
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes("--confirm-live-data-change");

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
}
if (apply && (!confirmed || process.env.MEDHOOKS_ALLOW_LIVE_STORAGE_MUTATION !== "1")) {
  throw new Error("Live mutation requires --apply, --confirm-live-data-change, and MEDHOOKS_ALLOW_LIVE_STORAGE_MUTATION=1.");
}

const headers = {
  apikey: serviceRoleKey,
  Authorization: `Bearer ${serviceRoleKey}`,
  "Content-Type": "application/json",
};

const uuidFolderPath = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[^/]+\.(?:webp|png|jpe?g)$/i;

async function request(url, options, label) {
  const response = await fetch(url, options);
  const body = await response.text();
  if (!response.ok) {
    // Do not include URLs, object keys, account IDs, or provider response bodies in logs.
    throw new Error(`${label} failed (HTTP ${response.status}).`);
  }
  if (!body) return null;
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

async function removeObject(path) {
  await request(`${supabaseUrl}/storage/v1/object/${bucket}`, {
    method: "DELETE",
    headers,
    body: JSON.stringify({ prefixes: [path] }),
  }, "Storage cleanup");
}

async function deleteCopiedObject(path) {
  try {
    await removeObject(path);
  } catch {
    // A failed cleanup is safer than logging a potentially identifying object key.
  }
}

async function main() {
  const query = new URL(`${supabaseUrl}/rest/v1/mnemonics`);
  query.searchParams.set("select", "id,author_id,status,image_path");
  query.searchParams.set("image_path", "not.is.null");
  query.searchParams.set("status", "neq.removed");

  const rows = await request(query, { headers }, "Mnemonic image inventory");
  if (!Array.isArray(rows)) throw new Error("Mnemonic image inventory returned an unexpected response.");

  const references = new Map();
  for (const row of rows) {
    if (typeof row.image_path === "string") {
      references.set(row.image_path, (references.get(row.image_path) || 0) + 1);
    }
  }

  const candidates = rows.filter(row =>
    typeof row.image_path === "string" && uuidFolderPath.test(row.image_path)
  );
  const sharedPaths = candidates.filter(row => references.get(row.image_path) !== 1);
  if (sharedPaths.length) {
    throw new Error("Migration stopped: at least one candidate image path is referenced by multiple posts.");
  }

  console.log(`Mode: ${apply ? "APPLY (explicitly confirmed)" : "DRY RUN"}.`);
  console.log(`Active image posts inspected: ${rows.length}.`);
  console.log(`UUID-prefixed image paths eligible for migration: ${candidates.length}.`);
  console.log("No contributor IDs or object paths are printed.");

  if (!apply || candidates.length === 0) return;

  let migrated = 0;
  let oldObjectCleanupPending = 0;
  for (const row of candidates) {
    const oldPath = row.image_path;
    const extension = oldPath.match(/\.(webp|png|jpe?g)$/i)?.[1]?.toLowerCase() || "webp";
    const newPath = `images/${randomUUID()}.${extension}`;

    await request(`${supabaseUrl}/storage/v1/object/copy`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        bucketId: bucket,
        sourceKey: oldPath,
        destinationBucket: bucket,
        destinationKey: newPath,
      }),
    }, "Storage copy");

    let updated = [];
    try {
      const patchUrl = new URL(`${supabaseUrl}/rest/v1/mnemonics`);
      patchUrl.searchParams.set("id", `eq.${row.id}`);
      patchUrl.searchParams.set("author_id", `eq.${row.author_id}`);
      patchUrl.searchParams.set("image_path", `eq.${oldPath}`);
      updated = await request(patchUrl, {
        method: "PATCH",
        headers: { ...headers, Prefer: "return=representation" },
        body: JSON.stringify({ image_path: newPath }),
      }, "Mnemonic image-path update");
      if (!Array.isArray(updated) || updated.length !== 1) {
        throw new Error("The post changed during migration; no row was updated.");
      }

      if (row.status === "published") {
        const projectionUrl = new URL(`${supabaseUrl}/rest/v1/published_mnemonics`);
        projectionUrl.searchParams.set("select", "image_path");
        projectionUrl.searchParams.set("id", `eq.${row.id}`);
        const projection = await request(projectionUrl, { headers }, "Published projection verification");
        if (!Array.isArray(projection) || projection.length !== 1 || projection[0].image_path !== newPath) {
          throw new Error("Published projection did not reflect the new image path.");
        }
      }
    } catch (error) {
      // Roll back the base-row reference before deleting the copy. If rollback fails,
      // keep the new object in place so the post does not point at a missing image.
      let safeToDeleteCopy = false;
      try {
        const currentUrl = new URL(`${supabaseUrl}/rest/v1/mnemonics`);
        currentUrl.searchParams.set("select", "image_path");
        currentUrl.searchParams.set("id", `eq.${row.id}`);
        currentUrl.searchParams.set("author_id", `eq.${row.author_id}`);
        const currentRows = await request(currentUrl, { headers }, "Mnemonic image-path state check");
        const currentPath = Array.isArray(currentRows) && currentRows.length === 1
          ? currentRows[0].image_path
          : null;
        if (currentPath === oldPath) {
          safeToDeleteCopy = true;
        } else if (currentPath === newPath) {
          const rollbackUrl = new URL(`${supabaseUrl}/rest/v1/mnemonics`);
          rollbackUrl.searchParams.set("id", `eq.${row.id}`);
          rollbackUrl.searchParams.set("author_id", `eq.${row.author_id}`);
          rollbackUrl.searchParams.set("image_path", `eq.${newPath}`);
          const rollback = await request(rollbackUrl, {
            method: "PATCH",
            headers: { ...headers, Prefer: "return=representation" },
            body: JSON.stringify({ image_path: oldPath }),
          }, "Mnemonic image-path rollback");
          safeToDeleteCopy = Array.isArray(rollback) && rollback.length === 1;
        }
      } catch {
        safeToDeleteCopy = false;
      }
      if (safeToDeleteCopy) await deleteCopiedObject(newPath);
      throw new Error("Image-path migration stopped safely; inspect the runbook before retrying.", { cause: error });
    }

    try {
      await removeObject(oldPath);
    } catch {
      oldObjectCleanupPending += 1;
    }
    migrated += 1;
  }

  console.log(`Image paths migrated: ${migrated}.`);
  console.log(`Old private objects still awaiting cleanup: ${oldObjectCleanupPending}.`);
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : "Image-path migration failed.");
  process.exitCode = 1;
});
