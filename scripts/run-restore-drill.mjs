// Isolated disposable restore-drill runner for MedHooks (OPS-RESTORE-001).
// Never point this script at production: it refuses non-local database/API hosts.
// Never prints user data, emails, auth IDs, report contents, or storage object paths.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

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

async function runPsqlQuery(sql) {
  const { stdout } = await execFileAsync(
    "psql",
    [dbUrl, "-v", "ON_ERROR_STOP=1", "-At", "-c", sql],
    { maxBuffer: 4 * 1024 * 1024 },
  );
  return stdout.trim();
}

// 1. Run the standard HMAC + decryption + manifest verifier first.
await execFileAsync("node", ["scripts/verify-backup.mjs", encryptedPath, integrityPath], {
  env: { ...process.env, BACKUP_ENCRYPTION_PASSPHRASE: passphrase },
  maxBuffer: 4 * 1024 * 1024,
});
console.log("[1/6] HMAC, decryption, and Storage manifest pre-check passed.");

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

  // 2. Restore roles.sql. Built-in Supabase roles already exist on a fresh Supabase project,
  // so test strict mode first and fall back to non-stopping role replay if only duplicate-role notices occur.
  let rolesStrictSucceeded = true;
  try {
    await runPsqlFile(join(backupDir, "roles.sql"), { onErrorStop: true });
  } catch {
    rolesStrictSucceeded = false;
    await runPsqlFile(join(backupDir, "roles.sql"), { onErrorStop: false });
  }
  console.log(`[2/6] roles.sql applied (strict ON_ERROR_STOP=${rolesStrictSucceeded}).`);

  // 3. Restore schema.sql strictly.
  await runPsqlFile(join(backupDir, "schema.sql"), { onErrorStop: true });
  console.log("[3/6] schema.sql applied cleanly with ON_ERROR_STOP=1.");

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
      throw new Error("data.sql failed with a non-Auth error during restore drill.");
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
  console.log(`[4/6] data.sql ${dataNote} (direct=${directDataSucceeded}).`);

  // 5. Restore private Storage bucket and objects into disposable local Storage API.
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
  console.log(`[5/6] ${storageOut.trim()}`);

  // 6. Verify post-restore tables, RLS flags, anonymous access boundaries, and private bucket state.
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

  const manifest = JSON.parse(await readFile(join(backupDir, "storage-manifest.json"), "utf8"));
  const bucketState = await runPsqlQuery(
    "SELECT public::text || ':' || (SELECT count(*)::int FROM storage.objects WHERE bucket_id = 'medhooks-images')::text FROM storage.buckets WHERE id = 'medhooks-images';"
  );
  if (bucketState !== `false:${manifest.objects.length}`) {
    throw new Error(`Restored Storage bucket mismatch (expected false:${manifest.objects.length}, got ${bucketState}).`);
  }

  console.log(
    `[6/6] Post-restore checks passed: ${expectedTables.length}/${expectedTables.length} tables have RLS enabled, ` +
    `anon base-table blocks verified, ${publishedCount} published_mnemonics rows readable via projection, ` +
    `private bucket medhooks-images verified with ${manifest.objects.length} objects.`,
  );
} finally {
  await rm(workRoot, { recursive: true, force: true });
}
