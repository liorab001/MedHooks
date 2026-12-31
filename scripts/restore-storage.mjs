import { readFile, stat } from "node:fs/promises";
import { join, resolve } from "node:path";

const supabaseUrl = String(process.env.RESTORE_SUPABASE_URL || "").replace(/\/$/, "");
const serviceRoleKey = process.env.RESTORE_SUPABASE_SERVICE_ROLE_KEY || "";
const bucket = "medhooks-images";
const storageRoot = resolve(process.env.BACKUP_STORAGE_DIR || "private-backup/storage");
const manifestPath = resolve(process.env.BACKUP_STORAGE_MANIFEST || "private-backup/storage-manifest.json");
const allowedTypes = new Set(["image/png", "image/jpeg", "image/webp"]);

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("RESTORE_SUPABASE_URL and RESTORE_SUPABASE_SERVICE_ROLE_KEY are required.");
}

const headers = {
  apikey: serviceRoleKey,
  Authorization: \`Bearer \${serviceRoleKey}\`,
};

async function ensurePrivateBucket() {
  const bucketUrl = \`\${supabaseUrl}/storage/v1/bucket/\${bucket}\`;
  const existing = await fetch(bucketUrl, { headers });
  if (existing.ok) {
    const details = await existing.json();
    if (details.public !== false) {
      throw new Error("The destination image bucket is public; refusing to restore private user images.");
    }
    return;
  }
  if (existing.status !== 404) {
    throw new Error(\`Could not inspect destination Storage bucket (HTTP \${existing.status}).\`);
  }

  const created = await fetch(\`\${supabaseUrl}/storage/v1/bucket\`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({
      id: bucket,
      name: bucket,
      public: false,
      fileSizeLimit: 5242880,
      allowedMimeTypes: [...allowedTypes],
    }),
  });
  if (!created.ok) {
    throw new Error(\`Could not create the private destination image bucket (HTTP \${created.status}).\`);
  }
}

function validateObjectPath(value) {
  if (typeof value !== "string" || !value.trim() || value.length > 1024) {
    throw new Error("Backup manifest contains an invalid object path.");
  }
  const segments = value.split("/");
  if (segments.length < 2 || segments.some(part => !part || part === "." || part === "..")) {
    throw new Error("Backup manifest contains an unsafe object path.");
  }
  return segments;
}

const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
if (manifest.bucket !== bucket || !Array.isArray(manifest.objects)) {
  throw new Error("Backup manifest does not describe the expected MedHooks image bucket.");
}

await ensurePrivateBucket();

let restored = 0;
let bytesRestored = 0;
for (const item of manifest.objects) {
  const segments = validateObjectPath(item?.path);
  const localFile = join(storageRoot, ...segments);
  const metadata = await stat(localFile);
  if (!metadata.isFile() || metadata.size !== Number(item.bytes)) {
    throw new Error("A backed-up image is missing or its byte count does not match the manifest.");
  }

  const contentType = String(item.contentType || "").toLowerCase();
  if (!allowedTypes.has(contentType)) {
    throw new Error("Backup manifest contains an unsupported image content type.");
  }

  const payload = await readFile(localFile);
  const encodedPath = segments.map(encodeURIComponent).join("/");
  const response = await fetch(\`\${supabaseUrl}/storage/v1/object/\${bucket}/\${encodedPath}\`, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": contentType,
      "x-upsert": "true",
      "cache-control": "3600",
    },
    body: payload,
  });
  if (!response.ok) {
    throw new Error(\`Storage restore stopped after \${restored} objects (HTTP \${response.status}). No object path is printed.\`);
  }

  restored++;
  bytesRestored += payload.byteLength;
}

console.log(\`Storage restore complete: \${restored} objects, \${bytesRestored} bytes.\`);
