import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { isStorageDirectoryEntry } from "./storage-list-utils.mjs";

const supabaseUrl = String(process.env.SUPABASE_URL || "").replace(/\/$/, "");
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const bucket = "medhooks-images";
const outputRoot = resolve(process.env.BACKUP_STORAGE_DIR || "private-backup/storage");

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
}

const headers = {
  apikey: serviceRoleKey,
  Authorization: `Bearer ${serviceRoleKey}`,
  "Content-Type": "application/json",
};

async function listPage(prefix, offset) {
  const response = await fetch(`${supabaseUrl}/storage/v1/object/list/${bucket}`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      prefix,
      limit: 100,
      offset,
      sortBy: { column: "name", order: "asc" },
    }),
  });
  if (!response.ok) {
    throw new Error(`Storage listing failed (HTTP ${response.status}). Check the backup service-role secret and bucket permissions.`);
  }
  return response.json();
}

function safeObjectPath(prefix, name) {
  const path = [prefix, name].filter(Boolean).join("/");
  const segments = path.split("/");
  if (!path || segments.some(segment => !segment || segment === "." || segment === "..")) {
    throw new Error("Storage returned an unsafe object path.");
  }
  return { path, segments };
}

async function downloadObject(path, metadata) {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(`${supabaseUrl}/storage/v1/object/authenticated/${bucket}/${encoded}`, {
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    },
  });
  if (!response.ok) {
    throw new Error(`Storage object download failed (HTTP ${response.status}). No object path is printed to avoid exposing user identifiers.`);
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  const destination = join(outputRoot, ...path.split("/"));
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
  return {
    path,
    bytes: bytes.byteLength,
    contentType: metadata?.mimetype || response.headers.get("content-type") || "application/octet-stream",
    lastModified: metadata?.lastModified || null,
  };
}

const manifest = [];
let objectCount = 0;
let totalBytes = 0;
let listingPageCount = 0;
let listingEntryCount = 0;
let directoryEntryCount = 0;

async function walk(prefix = "") {
  let offset = 0;
  while (true) {
    const rows = await listPage(prefix, offset);
    if (!Array.isArray(rows)) throw new Error("Unexpected response from Storage listing API.");
    listingPageCount += 1;
    listingEntryCount += rows.length;
    for (const item of rows) {
      if (!item || typeof item.name !== "string") continue;
      const { path, segments } = safeObjectPath(prefix, item.name);
      if (isStorageDirectoryEntry(item)) {
        directoryEntryCount += 1;
        await walk(path);
      } else {
        const record = await downloadObject(path, item.metadata || {});
        manifest.push(record);
        objectCount++;
        totalBytes += record.bytes;
      }
    }
    if (rows.length < 100) break;
    offset += rows.length;
  }
}

await mkdir(outputRoot, { recursive: true });
await walk("");

await writeFile(
  join(resolve("private-backup"), "storage-manifest.json"),
  JSON.stringify({
    bucket,
    exportedAt: new Date().toISOString(),
    objectCount,
    totalBytes,
    objects: manifest,
  }, null, 2),
);

console.log(
  `Storage export complete: ${objectCount} objects, ${totalBytes} bytes; ` +
  `${directoryEntryCount} folders, ${listingEntryCount} listing entries across ${listingPageCount} pages. ` +
  `Object names are kept inside the encrypted archive.`,
);
