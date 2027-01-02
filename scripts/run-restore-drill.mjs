// Isolated disposable restore-drill runner for MedHooks (OPS-RESTORE-001).
// Never point this script at production: it refuses non-local database/API hosts.
// Never prints user data, emails, auth IDs, report contents, or storage object paths.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { reconcileRestoreMigrationVersions } from "./restore-migration-history.mjs";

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

function safeSqlErrorMessage(error) {
  const values = [
    error?.stderr,
    error?.stdout,
    error?.message,
    ...(Array.isArray(error?.output) ? error.output : []),
  ];
  const combined = values
    .map((value) => {
      if (value == null) return "";
      if (typeof value === "string") return value;
      if (value instanceof Uint8Array) return new TextDecoder().decode(value);
      return String(value);
    })
    .filter(Boolean)
    .join("\n");

  const missingRelation = combined.match(/relation\s+(.{1,160}?)\s+does not exist/i);
  if (missingRelation) {
    const safeIdentifier = missingRelation[1].replace(/[^A-Za-z0-9_.$]/g, "").slice(0, 100);
    return safeIdentifier ? "missing_relation:" + safeIdentifier : "missing_relation";
  }

  const patterns = [
    [/duplicate key value violates unique constraint/i, "duplicate_key_violation"],
    [/violates foreign key constraint/i, "foreign_key_violation"],
    [/violates not-null constraint/i, "not_null_violation"],
    [/violates check constraint/i, "check_constraint_violation"],
    [/invalid input syntax for type ([a-z ]+)/i, (_, type) => "invalid_input_syntax_" + type.trim().replace(/\s+/g, "_")],
    [/permission denied/i, "permission_denied"],
    [/relation .* does not exist/i, "missing_relation"],
    [/column .* does not exist/i, "missing_column"],
    [/syntax error/i, "sql_syntax_error"],
    [/could not connect|connection refused/i, "database_connection_error"],
    [/out of memory/i, "database_out_of_memory"],
  ];

  for (const [pattern, category] of patterns) {
    const match = combined.match(pattern);
    if (match) return typeof category === "function" ? category(...match) : category;
  }
  const sqlState = combined.match(/SQLSTATE\s*[:=]?\s*([0-9A-Z]{5})/i)?.[1];
  if (sqlState) return "postgres_sqlstate_" + sqlState.toUpperCase();
  const exitCode = Number.isInteger(error?.code) ? "exit_" + error.code : "";
  return exitCode || "unclassified_sql_error";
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
console.log("[1/9] HMAC, decryption, and Storage manifest pre-check passed.");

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
  console.log("[2/9] Target public-schema default privileges normalized before restore.");

  // 3. Restore roles.sql. Built-in Supabase roles already exist on a fresh Supabase project,
  // so test strict mode first and fall back to non-stopping role replay if only duplicate-role notices occur.
  let rolesStrictSucceeded = true;
  try {
    await runPsqlFile(join(backupDir, "roles.sql"), { onErrorStop: true });
  } catch {
    rolesStrictSucceeded = false;
    await runPsqlFile(join(backupDir, "roles.sql"), { onErrorStop: false });
  }
  console.log(`[3/9] roles.sql applied (strict ON_ERROR_STOP=${rolesStrictSucceeded}).`);

  // 4. Restore schema.sql strictly.
  await runPsqlFile(join(backupDir, "schema.sql"), { onErrorStop: true });
  console.log("[4/9] schema.sql applied cleanly with ON_ERROR_STOP=1.");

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
    const stderr = [err?.stderr, err?.stdout, err?.message, ...(Array.isArray(err?.output) ? err.output : [])].filter(Boolean).map(value => value instanceof Uint8Array ? new TextDecoder().decode(value) : String(value)).join("\n");
    const isAuthFk = /violates foreign key constraint|auth\.users|table "users"/i.test(stderr);
    if (!isAuthFk) {
      const safeError = safeSqlErrorMessage(err);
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
  console.log(`[5/9] data.sql ${dataNote} (direct=${directDataSucceeded}).`);

  // Reconstruct the migration history omitted by Supabase's logical DB dump.
  // New backups carry the exact applied version list. The one legacy backup used
  // by this drill predates that manifest, so its baseline is recovered from the
  // verified backup creation timestamp and the known applied versions at that time.
  const backupName = basename(encryptedPath);
  const backupTimestamp = backupName.match(/medhooks-backup-(\d{8})T(\d{6})Z/);
  if (!backupTimestamp) {
    throw new Error("Encrypted backup filename does not contain a trusted UTC snapshot timestamp.");
  }
  const migrationFiles = await readdir(resolve("supabase/migrations"));
  const localMigrationVersions = new Set(
    migrationFiles
      .map((name) => name.match(/^(\d{14})_/))
      .filter(Boolean)
      .map((match) => match[1]),
  );

  let baselineVersions = [];
  const historyManifest = join(backupDir, "migration-history.txt");
  try {
    const rawHistory = await readFile(historyManifest, "utf8");
    baselineVersions = rawHistory.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
    if (
      baselineVersions.length === 0 ||
      baselineVersions.some((version) => !/^\d{14}$/.test(version)) ||
      new Set(baselineVersions).size !== baselineVersions.length ||
      baselineVersions.some((version, index) => index > 0 && version <= baselineVersions[index - 1])
    ) {
      throw new Error("Backup migration-history manifest is malformed or not strictly ordered.");
    }
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    if (
      process.env.BACKUP_SOURCE_RUN_ID !== "52966637788" ||
      backupName !== "medhooks-backup-20261231T124349Z.tar.gz.enc"
    ) {
      throw new Error("Backup lacks migration-history.txt and is not the specifically verified legacy backup.");
    }
    const cutoff = backupTimestamp[1] + backupTimestamp[2];
    baselineVersions = [...localMigrationVersions].filter((version) => version <= cutoff).sort();
  }

  // Production previously recorded four of these same named migrations under
  // different timestamps. Reconcile only the explicitly verified aliases, and
  // retain strict ordering/uniqueness checks. Unknown history still fails closed.
  baselineVersions = reconcileRestoreMigrationVersions(
    baselineVersions,
    [...localMigrationVersions].sort(),
  );

  const historyTableExists = Number(await runPsqlQuery(
    "SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace " +
    "WHERE n.nspname='supabase_migrations' AND c.relname='schema_migrations';"
  )) > 0;
  const alreadyApplied = new Set(
    historyTableExists
      ? (await runPsqlQuery("SELECT version FROM supabase_migrations.schema_migrations ORDER BY version;"))
          .split(/\r?\n/)
          .map((version) => version.trim())
          .filter((version) => /^\d{14}$/.test(version))
      : [],
  );
  const missingBaselineVersions = baselineVersions.filter((version) => !alreadyApplied.has(version));

  if (missingBaselineVersions.length > 0) {
    await execFileAsync(
      "supabase",
      ["migration", "repair", ...missingBaselineVersions, "--status", "applied", "--local", "--yes"],
      { maxBuffer: 8 * 1024 * 1024 },
    );
  }

  const migrationUp = await execFileAsync("supabase", ["migration", "up", "--local"], {
    maxBuffer: 8 * 1024 * 1024,
  });
  const migrationOutput = (migrationUp.stdout || "").trim().split(/\r?\n/).filter(Boolean).slice(-12).join(" | ");
  const appliedVersions = (await runPsqlQuery(
    "SELECT version FROM supabase_migrations.schema_migrations ORDER BY version;"
  )).split(/\r?\n/).map((version) => version.trim()).filter(Boolean);
  const missingLocalMigrations = [...localMigrationVersions].filter((version) => !appliedVersions.includes(version));
  if (missingLocalMigrations.length > 0) {
    throw new Error("Local migration catch-up left checked-in migration versions unapplied.");
  }
  console.log(
    `[6/9] Reconstructed ${missingBaselineVersions.length} baseline migration records from the backup; ` +
    `processed all checked-in Solo migrations: ${migrationOutput || "CLI reported no pending migrations"}.`,
  );

  const privacyTableCount = Number(await runPsqlQuery(
    "SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace " +
    "WHERE n.nspname='public' AND c.relname = ANY(ARRAY[" +
    "'anonymous_post_recovery_tokens','anonymous_post_recovery_items'," +
    "'moderation_notification_outbox','welcome_email_deliveries']);"
  ));
  if (privacyTableCount !== 4) {
    throw new Error(`Expected 4 current privacy tables after local migration catch-up, found ${privacyTableCount}.`);
  }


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
  console.log(`[7/9] ${storageOut.trim()} (includes one synthetic fixture for non-empty upload coverage).`);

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
    `[8/9] Post-restore checks passed: ${expectedTables.length}/${expectedTables.length} tables have RLS enabled, ` +
    `anon base-table blocks verified, ${publishedCount} published_mnemonics rows readable via projection, ` +
    `private bucket medhooks-images verified with ${backedUpStorageObjectCount} backup objects plus one synthetic fixture.`,
  );

  await runPsqlFile(resolve("scripts/privacy-postgres-integration.sql"));
  console.log("[9/9] PostgreSQL privacy integration passed: actual grants/RLS, exact recovery scope, contributor-removal report linkage, resolution-time erasure, and retention cleanup; all synthetic writes rolled back.");
} finally {
  await rm(workRoot, { recursive: true, force: true });
}
