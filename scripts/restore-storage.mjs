import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const supabaseUrl = String(process.env.RESTORE_SUPABASE_URL || "").replace(/\/$/, "");
const serviceRoleKey = process.env.RESTORE_SUPABASE_SERVICE_ROLE_KEY || "";
const bucket = "medhooks-images";
const storageRoot = resolve(process.env.BACKUP_STORAGE_DIR || "private-backup/storage");
const manifestPath = resolve(process.env.BACKUP_STORAGE_MANIFEST || "private-backup/storage-manifest.json");

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("RESTORE_SUPABASE_URL and RESTORE_SUPABASE_SERVICE_ROLE_KEY are required.");
}

const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
if (manifest.bucket !== bucket || !Array.isArray(manifest.objects)) {
  throw new Error("The storage manifest does not describe the expected MedHooks image bucket.");
}

function safeObjectPath(value) {
  if (typeof value !== "string" || !value || value.length > 1024) {
    throw new Error("The storage manifest contains an invalid object path.");
  }
  const segments = value.split("/");
  if (segments.length < 2 || segments.some(segment => !segment || segment === "." || segment === "..")) {
    throw new Error("The storage manifest contains an unsafe object path.");
  }
  return segments;
}

let restored = 0;
let bytesRestored = 0;
for (const item of manifest.objects) {
  const segments = safeObjectPath(item.path);
  const localFile = join(storageRoot, ...segments);
  const payload = await readFile(localFile);
  if (payload.byteLength !== item.bytes) {
    throw new Error("A backup image failed its stored-size check. Restore stopped before upload.");
  }
  const encodedPath = segments.map(encodeURIComponent).join("/");
  const response = await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${encodedPath}`, {
    method: "POST",
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": item.contentType || "application/octet-stream",
      "x-upsert": "true",
      "cache-control": "3600",
    },
    body: payload,
  });
  if (!response.ok) {
    throw new Error(`Storage restore stopped after ${restored} objects (HTTP ${response.status}). No object path is printed.`);
  }
  restored++;
  bytesRestored += payload.byteLength;
}
console.log(`Storage restore complete: ${restored} objects, ${bytesRestored} bytes.`);
