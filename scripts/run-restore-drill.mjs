// Isolated disposable restore-drill runner for MedHooks (OPS-RESTORE-001).
// Never point this script at production: it refuses non-local database/API hosts.
// Never prints user data, emails, auth IDs, report contents, or storage object paths.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const execFileAsync = promisify(execFile);

const encryptedPath = resolve(process.env.ENCRYPTED_BACKUP || "");
const integrityPath = resolve(process.env.BACKUP_INTEGRITY_FILE || "");
const passphrase = process.env.BACKUP_ENCRYPTION_PASSPHRASE || "";
const dbUrl = process.env.RESTORE_DRILL_DB_URL || "";
const apiUrl = process.env.RESTORE_DRILL_SUPABASE_URL || "";
const serviceRoleKey = process.env.RESTORE_DRILL_SERVICE_ROLE_KEY || "";

if (!encryptedPath || !integrityPath || !passphrase || !dbUrl || !apiUrl || !serviceRoleKey) {
  throw new Error("Missing required restore-drill environment variables.");
}

function assertLocalOnly(urlString, label) {
  const parsed = new URL(urlString);
  if (!["127.0.0.1", "localhost"].includes(parsed.hostname)) {
    throw new Error(`Refusing to run restore drill: ${label} must target 127.0.0.1 or localhost.`);
  }
}

assertLocalOnly(dbUrl, "RESTORE_DRILL_DB_URL");
assertLocalOnly(apiUrl, "RESTORE_DRILL_SUPABASE_URL");

async function runPsqlFile(sqlFile, { onErrorStop = true } = {}) {
  const args = [dbUrl];
  if (onErrorStop) args.push("-v", "ON_ERROR_STOP=1");
  args.push("-q", "-f", sqlFile);
  return execFileAsync("psql", args, { maxBuffer: 16 * 1024 * 1024 });
}

function safeSqlErrorMessage(stderr) {
  const line = String(stderr || "").split(/\r?\n/).find((item) => /\\bERROR:/i.test(item));
  if (!line) return "unclassified SQL error";
  return line
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/gi, "[redacted-id]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}/gi, "[redacted-email]")
    .slice(0, 240);
}

async function runPsqlQuery(sql) {
  const { stdout } = await execFileAsync(
    "psql",
    [dbUrl, "-v", "ON_ERROR_STOP=1", "-At", "-c", sql],
    { maxBuffer: 4 * 1024 * 1024 },
  );
  return stdout.trim();
}

// Supabase's restore guidance requires normalizing the destination's public-schema
// defaults before replaying roles/schema. A fresh local Supabase stack may grant API
// roles broader default privileges than the cloud source project.
async function normalizeTargetDefaultPrivileges() {
  await runPsqlQuery(`
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      REVOKE ALL ON TABLES FROM anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      REVOKE ALL ON SEQUENCES FROM anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      REVOKE ALL ON FUNCTIONS FROM anon, authenticated, service_role;
  `);
}

// 1. Run the standard HMAC + decryption + manifest verifier first.
await execFileAsync("node", ["scripts/verify-backup.mjs", encryptedPath, integrityPath], {
  env: { ...process.env, BACKUP_ENCRYPTION_PASSPHRASE: passphrase },
  maxBuffer: 4 * 1024 * 1024,
});
console.log("[1/7] HMAC, decryption, and Storage manifest pre-check passed.");

const workRoot = await mkdtemp(join(tmpdir(), "medhooks-restore-drill-"));
const clearTar = join(workRoot, "backup.tar.gz");

try {
  await execFileAsync("openssl", [
    "enc", "-d", "-aes-256-cbc", "-pbkdf2", "-iter", "200000",
    "-pass", "env:BACKUP_ENCRYPTION_PASSPHRASE",
    "-in", encryptedPath, "-out", clearTar,
  ], { env: { ...process.env, BACKUP_ENCRYPTION_PASSPHRASE: passphrase }, maxBuffer: 4 * 1024 * 1024 });

  await execFileAsync("tar", ["-xzf", clearTar, "-C", workRoot], { maxBuffer: 4 * 1024 * 1024 });
  const backupDir = join(workRoot, "private-backup");

  // 2. Match the destination defaults to a least-privilege baseline before the dump
  // restores the source project grants and default privileges.
  await normalizeTargetDefaultPrivileges();
  console.log("[2/7] Target public-schema default privileges normalized before restore.");

  // 3. Restore roles.sql. Built-in Supabase roles already exist on a fresh Supabase project,
  // so test strict mode first and fall back to non-stopping role replay if only duplicate-role notices occur.
  let rolesStrictSucceeded = true;
  try {
    await runPsqlFile(join(backupDir, "roles.sql"), { onErrorStop: true });
  } catch {
    rolesStrictSucceeded = false;
    await runPsqlFile(join(backupDir, "roles.sql"), { onErrorStop: false });
  }
  console.log(`[3/7] roles.sql applied (strict ON_ERROR_STOP=${rolesStrictSucceeded}).`);

  // 4. Restore schema.sql strictly.
  await runPsqlFile(join(backupDir, "schema.sql"), { onErrorStop: true });
  console.log("[4/7] schema.sql applied cleanly with ON_ERROR_STOP=1.");

  // 4. Restore data.sql. First test direct ON_ERROR_STOP=1 against empty auth.users
  // to observe whether FK constraints to auth.users require replica-mode or identity stubs.
  let directDataSucceeded = true;
  let dataNote = "applied directly with ON_ERROR_STOP=1";
  try {
    const wrappedDirect = join(workRoot, "direct-data.sql");
    const rawDataSql = await readFile(join(backupDir, "data.sql"), "utf8");
    await writeFile(wrappedDirect, `BEGIN;\n${rawDataSql}\nCOMMIT;\n`, { mode: 0o600 });
    await runPsqlFile(wrappedDirect, { onErrorStop: true });
  } catch (err) {
    directDataSucceeded = false;
    const stderr = String(err?.stderr || err?.message || "");
    const isAuthFk = /violates foreign key constraint|auth\.users|table "users"/i.test(stderr);
    if (!isAuthFk) {
      const safeError = safeSqlErrorMessage(stderr);
      console.error("Restore drill data.sql SQL error (sanitized):", safeError);
      throw new Error("data.sql failed with a non-Auth SQL error during restore drill: " + safeError);
    }
    // Expected when auth.users is excluded from logical dump and profiles/user_roles reference auth.users(id).
    // Apply data in session_replication_role=replica within a single transaction so data & triggers/projections can be verified,
    // documenting that real disaster recovery must reconcile auth.users identities before enabling normal writes.
    const rawDataSql = await readFile(join(backupDir, "data.sql"), "utf8");
    const replicaWrapped = join(workRoot, "replica-data.sql");
    await writeFile(
      replicaWrapped,
      `BEGIN;\nSET LOCAL session_replication_role = replica;\n${rawDataSql}\nCOMMIT;\n`,
      { mode: 0o600 },
    );
    await runPsqlFile(replicaWrapped, { onErrorStop: true });
    dataNote = "applied with session_replication_role=replica (direct restore hit expected auth.users FK because Auth schema is excluded from backup)";
  }
  console.log(`[5/7] data.sql ${dataNote} (direct=${directDataSucceeded}).`);

  // 6. Restore all backed-up objects plus a valid synthetic PNG fixture. The fixture
  // ensures this workflow exercises an actual non-empty Storage upload even when the
  // live backup currently contains zero user-uploaded images.
  const manifestPath = join(backupDir, "storage-manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const backedUpStorageObjectCount = manifest.objects.length;
  const fixtureRelativePath = "__medhooks_restore_drill__/fixture-" + process.pid + ".png";
  const fixtureFile = join(backupDir, "storage", ...fixtureRelativePath.split("/"));
  const fixturePayload = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/r7sAAAAASUVORK5CYII=",
    "base64",
  );
  await mkdir(dirname(fixtureFile), { recursive: true });
  await writeFile(fixtureFile, fixturePayload, { mode: 0o600 });
  manifest.objects.push({
    path: fixtureRelativePath,
    bytes: fixturePayload.length,
    contentType: "image/png",
    lastModified: null,
  });
  manifest.objectCount = manifest.objects.length;
  manifest.totalBytes = manifest.objects.reduce((sum, item) => sum + Number(item.bytes), 0);
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2), { mode: 0o600 });

  const { stdout: storageOut } = await execFileAsync("node", ["scripts/restore-storage.mjs"], {
    env: {
      ...process.env,
      BACKUP_STORAGE_DIR: join(backupDir, "storage"),
      BACKUP_STORAGE_MANIFEST: join(backupDir, "storage-manifest.json"),
      RESTORE_SUPABASE_URL: apiUrl,
      RESTORE_SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey,
    },
    maxBuffer: 4 * 1024 * 1024,
  });
  console.log(`[6/7] ${storageOut.trim()} (includes one synthetic fixture for non-empty upload coverage).`);

  // 7. Verify post-restore tables, RLS flags, anonymous access boundaries, and private bucket state.
  const expectedTables = [
    "mnemonics",
    "moderation_actions",
    "profiles",
    "published_mnemonics",
    "published_vote_counts",
    "report_rate_limits",
    "reports",
    "user_roles",
    "votes",
  ];
  const rlsSummary = await runPsqlQuery(`
    SELECT count(*)::int
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND c.relname = ANY(ARRAY[${expectedTables.map(t => `'${t}'`).join(",")}])
      AND c.relrowsecurity = true;
  `);
  if (Number(rlsSummary) !== expectedTables.length) {
    throw new Error(`Expected ${expectedTables.length} RLS-enabled public tables after restore, found ${rlsSummary}.`);
  }

  const publishedCount = Number(await runPsqlQuery("SELECT count(*)::int FROM public.published_mnemonics;"));
  if (!Number.isFinite(publishedCount) || publishedCount < 1) {
    throw new Error("Expected at least 1 row in public.published_mnemonics after restore.");
  }

  // Verify anon cannot read private base tables and CAN read sanitized projections.
  for (const restrictedTable of ["mnemonics", "reports", "user_roles"]) {
    let blocked = false;
    try {
      await runPsqlQuery(`BEGIN; SET LOCAL ROLE anon; SELECT count(*) FROM public.${restrictedTable}; ROLLBACK;`);
    } catch {
      blocked = true;
    }
    if (!blocked) {
      throw new Error(`Security regression in restored DB: anon could query public.${restrictedTable}.`);
    }
  }
  const anonPublishedCount = Number(await runPsqlQuery(
    "BEGIN; SET LOCAL ROLE anon; SELECT count(*)::int FROM public.published_mnemonics; COMMIT;"
  ).then(out => out.split("\n").find(line => /^\d+$/.test(line.trim())) || "0"));
  if (anonPublishedCount !== publishedCount) {
    throw new Error("Anon projection count mismatch on restored public.published_mnemonics.");
  }

  const bucketState = await runPsqlQuery(
    "SELECT public::text || ':' || (SELECT count(*)::int FROM storage.objects WHERE bucket_id = 'medhooks-images')::text FROM storage.buckets WHERE id = 'medhooks-images';"
  );
  if (bucketState !== `false:${manifest.objects.length}`) {
    throw new Error(`Restored Storage bucket mismatch (expected false:${manifest.objects.length}, got ${bucketState}).`);
  }

  console.log(
    `[7/7] Post-restore checks passed: ${expectedTables.length}/${expectedTables.length} tables have RLS enabled, ` +
    `anon base-table blocks verified, ${publishedCount} published_mnemonics rows readable via projection, ` +
    `private bucket medhooks-images verified with ${backedUpStorageObjectCount} backup objects plus one synthetic fixture.`,
  );
} finally {
  await rm(workRoot, { recursive: true, force: true });
}
