import { createHmac, timingSafeEqual } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";

const execFileAsync = promisify(execFile);
const encryptedPath = resolve(process.env.ENCRYPTED_BACKUP || process.argv[2] || "");
const integrityPath = resolve(process.env.BACKUP_INTEGRITY_FILE || process.argv[3] || "");
const passphrase = process.env.BACKUP_ENCRYPTION_PASSPHRASE || "";
const bucket = "medhooks-images";
const allowedTypes = new Set(["image/png", "image/jpeg", "image/webp"]);

if (!encryptedPath || !integrityPath || !passphrase) {
  throw new Error("Encrypted backup path, HMAC path, and BACKUP_ENCRYPTION_PASSPHRASE are required.");
}

const encrypted = await readFile(encryptedPath);
const suppliedHex = (await readFile(integrityPath, "utf8")).trim();
if (!/^[0-9a-f]{64}$/i.test(suppliedHex)) {
  throw new Error("Backup integrity sidecar is missing or malformed.");
}

const expected = createHmac("sha256", passphrase + ":medhooks-backup-integrity:v1")
  .update(encrypted)
  .digest();
const supplied = Buffer.from(suppliedHex, "hex");
if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
  throw new Error("Backup integrity verification failed; refusing to decrypt.");
}

const tempRoot = await mkdtemp(join(tmpdir(), "medhooks-backup-verify-"));
const clearArchive = join(tempRoot, "backup.tar.gz");
const extractedRoot = join(tempRoot, "extracted");

try {
  await execFileAsync("openssl", [
    "enc", "-d", "-aes-256-cbc", "-pbkdf2", "-iter", "200000",
    "-pass", "env:BACKUP_ENCRYPTION_PASSPHRASE",
    "-in", encryptedPath, "-out", clearArchive,
  ], { env: process.env, maxBuffer: 1024 * 1024 });

  const listing = await execFileAsync("tar", ["-tzf", clearArchive], {
    maxBuffer: 8 * 1024 * 1024,
  });
  const entries = new Set(listing.stdout.split("\n").filter(Boolean));
  const required = [
    "private-backup/roles.sql",
    "private-backup/schema.sql",
    "private-backup/data.sql",
    "private-backup/storage-manifest.json",
  ];
  for (const entry of required) {
    if (!entries.has(entry)) throw new Error("Backup archive is missing a required component.");
  }

  await execFileAsync("tar", ["-xzf", clearArchive, "-C", tempRoot], {
    maxBuffer: 1024 * 1024,
  });

  if (entries.has("private-backup/migration-history.txt")) {
    const migrationHistory = (await readFile(
      join(tempRoot, "private-backup", "migration-history.txt"),
      "utf8",
    )).split(/\r?\n/).map(value => value.trim()).filter(Boolean);
    if (
      migrationHistory.length === 0 ||
      migrationHistory.some(version => !/^\d{14}$/.test(version)) ||
      new Set(migrationHistory).size !== migrationHistory.length ||
      migrationHistory.some((version, index) => index > 0 && version <= migrationHistory[index - 1])
    ) {
      throw new Error("Backup migration history is invalid or not strictly ordered.");
    }
  } else {
    console.log("Legacy backup: migration-history.txt is absent; restore requires an explicit verified legacy-baseline fallback.");
  }

  for (const name of ["roles.sql", "schema.sql", "data.sql"]) {
    const file = join(tempRoot, "private-backup", name);
    const info = await stat(file);
    if (!info.isFile() || info.size === 0) {
      throw new Error("Backup archive contains an empty or invalid database export.");
    }
  }

  const storageRoot = join(tempRoot, "private-backup", "storage");
  const manifest = JSON.parse(await readFile(
    join(tempRoot, "private-backup", "storage-manifest.json"),
    "utf8",
  ));
  if (manifest.bucket !== bucket || !Array.isArray(manifest.objects)) {
    throw new Error("Backup Storage manifest is invalid.");
  }
  if (Number(manifest.objectCount) !== manifest.objects.length) {
    throw new Error("Backup Storage manifest object count is inconsistent.");
  }

  let verifiedObjects = 0;
  let verifiedBytes = 0;
  for (const item of manifest.objects) {
    if (typeof item?.path !== "string" || !Number.isSafeInteger(Number(item.bytes)) || Number(item.bytes) < 0) {
      throw new Error("Backup Storage manifest contains an invalid object record.");
    }
    const segments = item.path.split("/");
    if (segments.length < 2 || segments.some(part => !part || part === "." || part === "..")) {
      throw new Error("Backup Storage manifest contains an unsafe object path.");
    }
    if (!allowedTypes.has(String(item.contentType || "").toLowerCase())) {
      throw new Error("Backup Storage manifest contains an unsupported content type.");
    }
    const file = resolve(storageRoot, ...segments);
    const rel = relative(storageRoot, file);
    if (rel === ".." || rel.startsWith(".." + sep)) {
      throw new Error("Backup Storage manifest path escapes the storage directory.");
    }
    const info = await stat(file);
    if (!info.isFile() || info.size !== Number(item.bytes)) {
      throw new Error("A Storage object is missing or does not match its manifest byte count.");
    }
    verifiedObjects += 1;
    verifiedBytes += info.size;
  }

  console.log(`Encrypted backup verified: HMAC valid, decrypt successful, database exports present, ${verifiedObjects} Storage objects / ${verifiedBytes} bytes match the manifest.`);
} finally {
  await rm(tempRoot, { recursive: true, force: true });
}
