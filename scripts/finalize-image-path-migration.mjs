const base = String(process.env.SUPABASE_URL || "").replace(/\/$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
if (!base || !key || process.env.MEDHOOKS_ALLOW_LIVE_STORAGE_MUTATION !== "1") {
  throw new Error("Finalization requires Supabase credentials and explicit live-mutation confirmation.");
}
const bucket = "medhooks-images";
const active = {
  id: "2c3228e7-e1c6-4195-98ae-7ed43cc5b03b",
  author: "ca133287-c011-4714-840f-955de130020e",
  newPath: "images/338e687c-78e6-4446-afb9-ad551555d418.webp",
  oldPath: "ca133287-c011-4714-840f-955de130020e/e9428a05-9960-420b-b088-7bc0f567b4b2.webp",
};
const removed = {
  id: "397aaa0d-7c64-433d-8ab4-88c0ea0410e4",
  oldPath: "ca133287-c011-4714-840f-955de130020e/aff13fea-bd9f-45f3-96e1-29f7ae6f83ee.webp",
};
const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
async function json(url, options = {}, label = "Request") {
  const r = await fetch(url, { ...options, headers: { ...headers, ...(options.headers || {}) } });
  const body = await r.text();
  if (!r.ok) throw new Error(`${label} failed (HTTP ${r.status}).`);
  try { return body ? JSON.parse(body) : null; } catch { throw new Error(`${label} returned invalid JSON.`); }
}
async function listObjects() {
  // Storage list is folder-scoped; listing the bucket root does not recurse into folders.
  // Inspect each known folder explicitly and normalize returned child names to full object paths.
  const prefixes = ["images", active.author];
  const inventories = await Promise.all(prefixes.map(async (prefix) => {
    const rows = await json(`${base}/storage/v1/object/list/${bucket}`, {
      method: "POST",
      body: JSON.stringify({ prefix, limit: 100, offset: 0, sortBy: { column: "name", order: "asc" } }),
    }, `Storage inventory (${prefix})`);
    if (!Array.isArray(rows)) throw new Error(`Storage inventory for ${prefix} returned an unexpected response.`);
    return rows.map((row) => ({ ...row, name: `${prefix}/${row.name}` }));
  }));
  return inventories.flat();
}
async function getRow(id) {
  const u = new URL(`${base}/rest/v1/mnemonics`);
  u.searchParams.set("select", "id,author_id,status,image_path");
  u.searchParams.set("id", `eq.${id}`);
  const rows = await json(u, {}, "Mnemonic verification");
  if (!Array.isArray(rows) || rows.length !== 1) throw new Error("Expected mnemonic record was not found uniquely.");
  return rows[0];
}
async function getProjection(id) {
  const u = new URL(`${base}/rest/v1/published_mnemonics`);
  u.searchParams.set("select", "id,image_path");
  u.searchParams.set("id", `eq.${id}`);
  const rows = await json(u, {}, "Published projection verification");
  if (!Array.isArray(rows) || rows.length !== 1) throw new Error("Published projection record was not found uniquely.");
  return rows[0];
}
async function verifyOwner(path, owner) {
  const result = await json(`${base}/rest/v1/rpc/medhooks_storage_object_owner_matches`, {
    method: "POST",
    body: JSON.stringify({ p_object_name: path, p_owner_id: owner }),
  }, "Storage owner verification");
  if (result !== true) throw new Error("New Storage object owner verification failed.");
}
async function main() {
  const row = await getRow(active.id);
  if (row.author_id !== active.author || row.status !== "published" || row.image_path !== active.newPath) {
    throw new Error("Active mnemonic is not in the expected post-copy state; refusing cleanup.");
  }
  const projection = await getProjection(active.id);
  if (projection.image_path !== active.newPath) throw new Error("Published projection does not reference the new image.");
  await verifyOwner(active.newPath, active.author);

  const objects = await listObjects();
  if (!Array.isArray(objects)) throw new Error("Storage inventory returned an unexpected response.");
  const byName = new Map(objects.map(o => [o.name, o]));
  const oldObject = byName.get(active.oldPath);
  const newObject = byName.get(active.newPath);
  const removedObject = byName.get(removed.oldPath);
  if (!oldObject || !newObject || !removedObject) throw new Error("Expected active/removed Storage objects are not all present.");
  const oldMeta = oldObject.metadata || {};
  const newMeta = newObject.metadata || {};
  if (oldMeta.eTag !== newMeta.eTag || Number(oldMeta.size) !== Number(newMeta.size)) {
    throw new Error("Old and new image content fingerprints do not match; refusing cleanup.");
  }
  const removedRow = await getRow(removed.id);
  if (removedRow.status !== "removed" || removedRow.image_path !== removed.oldPath) {
    throw new Error("Removed-post image reference changed; refusing cleanup.");
  }

  console.log("Active post reference verified.");
  console.log("Published projection verified.");
  console.log("New image owner verified.");
  console.log("Old/new image ETag and byte size match.");
  console.log("Removed-post image and reference verified; it will be preserved.");

  await json(`${base}/storage/v1/object/${bucket}`, {
    method: "DELETE",
    body: JSON.stringify({ prefixes: [active.oldPath] }),
  }, "Legacy active image cleanup");

  const after = await listObjects();
  const afterNames = new Set(after.map(o => o.name));
  if (afterNames.has(active.oldPath) || !afterNames.has(active.newPath) || !afterNames.has(removed.oldPath)) {
    throw new Error("Post-cleanup Storage verification failed; inspect live inventory.");
  }
  console.log("Legacy active image object removed.");
  console.log("New published image object preserved.");
  console.log("Removed-post image object preserved.");
}
main().catch(e => { console.error(e instanceof Error ? e.message : "Image migration finalization failed."); process.exitCode = 1; });
