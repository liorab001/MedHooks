# MedHooks encrypted backup and restore runbook

## Scope and limitations

The reusable workflow in `.github/workflows/backup.yml` on `Solo` exports:

- PostgreSQL custom roles, schema, and application data with the Supabase CLI.
- The exact ordered `supabase_migrations.schema_migrations` version list, stored as `migration-history.txt`, so a restore can reconstruct the correct migration baseline before applying newer checked-in migrations.
- All objects in the medhooks-images Storage bucket, with an object manifest.
- The resulting archive is encrypted with AES-256-CBC/PBKDF2 before upload and accompanied by an HMAC-SHA256 integrity file.

The Supabase CLI dump intentionally excludes Supabase-managed schemas, including auth and storage, and its internal migration-history schema. The separate `migration-history.txt` manifest records the applied version list without exporting any user data. Storage object bytes are exported separately by scripts/backup-storage.mjs, but Auth users, OAuth identities, sessions, refresh tokens, and MFA secrets are not part of this archive. In a disaster restore, users may need to sign in again with Google and profile/ownership references will require a deliberate identity-reconciliation plan. Do not treat this as a complete point-in-time recovery solution.

Supabase Free does not provide automatic database backups. This workflow is an encrypted logical backup/export, not a physical Supabase restore point. A restore should be tested against a separate, disposable Supabase project before an incident.

The repository is public. The workflow never commits plaintext backup files. Its uploaded artifact contains only ciphertext and the HMAC digest. Anyone with access to the repository's Actions artifacts may be able to download that ciphertext, so use a strong unique passphrase and keep it outside GitHub. For stronger isolation, move the artifact destination to a private off-site storage account before treating this as a long-term disaster-recovery arrangement.

The workflow also runs `scripts/verify-backup.mjs` before uploading the artifact. On the temporary GitHub runner it verifies the HMAC before decrypting, checks that the database export files and Storage manifest are present, and verifies each Storage object against the manifest. The plaintext verification copy is kept only in a temporary directory and removed at the end of the step. This verifies the encryption/decryption round trip and archive contents; it is **not** a restore into a separate Supabase database. The actual workflow executes this verifier on every backup before uploading the artifact. The separate isolated restore drill has also passed; see the verified run near the end of this document.

## GitHub Actions secrets

Add these three repository secrets under GitHub → MedHooks → Settings → Secrets and variables → Actions → New repository secret. `SUPABASE_URL` is fixed in the workflow and is not a secret:

| Secret | Value |
|---|---|
| SUPABASE_DB_URL | Supabase Session pooler connection string from the project's Connect panel. GitHub-hosted runners use IPv4; don't use the direct IPv6-only database host unless IPv4 access is enabled. |
| SUPABASE_SERVICE_ROLE_KEY | The existing server-side service-role key already used by the working AI patrol. Never put this in browser code or Git. |
| BACKUP_ENCRYPTION_PASSPHRASE | A unique random passphrase of at least 32 characters (preferably 48–64 random characters). Store it in a password manager outside GitHub. Losing it means the backup cannot be decrypted. |

Do not paste any of these values into chat or commit them to the repository.

## Running and scheduling

The repository default branch is `Solo`. The workflow in `.github/workflows/backup.yml` on `Solo` supports all three invocation modes: `workflow_dispatch` for manual runs, `schedule` every Monday at 03:30 UTC, and `workflow_call` so it can also be reused by another workflow. GitHub evaluates scheduled workflows from the default branch, so keeping this workflow on `Solo` keeps the weekly schedule active after the default-branch switch. The backup job checks out the backup scripts from `Solo`.

A full manual backup completed successfully on 2026-12-31 (GitHub Actions run `52961480479`). It exported the database and Storage objects, encrypted the archive, and uploaded the artifact `medhooks-encrypted-backup-52961480479`. The artifact is retained until 2027-01-28. This verifies the backup/export/encryption/upload path, but it does not prove that a restore will succeed; a separate restore drill is still required. Each encrypted archive is capped at 50 MiB, and artifacts are retained for 28 days. Four weekly backups therefore use at most 200 MiB of artifact storage before ZIP overhead, leaving headroom within the GitHub Free 500 MB Actions artifact-storage allowance. Other repositories or GitHub Packages may consume part of the same allowance, so check account usage periodically. The latest artifact observed was about 20.9 KB. Because the repository is public, readers can download the ciphertext; only the unique passphrase prevents decryption. This is a short-term encrypted off-site copy, not a fully private long-term retention destination. See [docs/offsite-backup-options.md](offsite-backup-options.md) before relying on it for long-term disaster recovery.

## Verify and decrypt

Download both files from the same workflow artifact: the .tar.gz.enc encrypted archive and its adjacent .hmac file.

Set BACKUP_ENCRYPTION_PASSPHRASE locally in a secure shell environment. Do not put it in command history or paste it into a support chat.

Verify the HMAC before decrypting:

~~~bash
node --input-type=module -e '
import {createHmac} from "node:crypto";
import {readFile} from "node:fs/promises";
const [file, digestFile] = process.argv.slice(1);
const key = process.env.BACKUP_ENCRYPTION_PASSPHRASE;
if (!key) throw new Error("Set BACKUP_ENCRYPTION_PASSPHRASE first");
const expected = createHmac("sha256", key + ":medhooks-backup-integrity:v1")
  .update(await readFile(file)).digest("hex");
const actual = (await readFile(digestFile, "utf8")).trim();
if (expected !== actual) throw new Error("Backup integrity verification failed");
console.log("Backup integrity verified.");
' medhooks-backup-YYYYMMDDTHHMMSSZ.tar.gz.enc medhooks-backup-YYYYMMDDTHHMMSSZ.tar.gz.enc.hmac
~~~

Only after the HMAC matches, decrypt and extract:

~~~bash
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
  -pass env:BACKUP_ENCRYPTION_PASSPHRASE \
  -in medhooks-backup-YYYYMMDDTHHMMSSZ.tar.gz.enc \
  -out medhooks-backup.tar.gz
mkdir -p restore-work
tar -xzf medhooks-backup.tar.gz -C restore-work
~~~

## Restore procedure

1. Create or select a separate, empty Supabase project in a suitable region. Do not experiment on the live MedHooks project.
2. Install the current Supabase CLI and psql; use the destination project's Session pooler connection string.
3. Review the SQL files first. The archive has roles.sql, schema.sql, data.sql, storage-manifest.json, and the image object files under storage/.
4. Before replaying the dump, normalize the destination's default privileges for the Supabase API roles. Supabase documents this because a fresh local/self-hosted target can have broader defaults than the hosted source; otherwise a restore may accidentally retain target-side grants that were not present in the source. The automated local restore drill runs these statements before `roles.sql` (see [Supabase's restore guide](https://supabase.com/docs/guides/self-hosting/restore-from-platform)):

~~~sql
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM anon, authenticated, service_role;
~~~

Then restore roles, schema, and data. Stop and resolve any role/extension incompatibilities rather than skipping errors:

~~~bash
psql "$RESTORE_DB_URL" -v ON_ERROR_STOP=1 -f restore-work/private-backup/roles.sql
psql "$RESTORE_DB_URL" -v ON_ERROR_STOP=1 -f restore-work/private-backup/schema.sql
psql "$RESTORE_DB_URL" -v ON_ERROR_STOP=1 -f restore-work/private-backup/data.sql
~~~

5. Enable/configure the required Supabase-managed extensions and Edge Functions on the destination project, add all server secrets, and configure Google OAuth redirect URLs for the destination.
6. Restore Storage objects using the service-role key for the destination project:

~~~bash
BACKUP_STORAGE_DIR="restore-work/private-backup/storage" \
BACKUP_STORAGE_MANIFEST="restore-work/private-backup/storage-manifest.json" \
RESTORE_SUPABASE_URL="https://<destination-ref>.supabase.co" \
RESTORE_SUPABASE_SERVICE_ROLE_KEY="<destination-service-role-key>" \
node scripts/restore-storage.mjs
~~~

7. Reconcile Auth identities and profile ownership. Auth users and OAuth identities are not in the archive; do not assume user UUIDs or ownership links can be recreated automatically.
8. Verify RLS, Storage access, public/anonymous projections, votes, reports, moderation, and the server-side submission function before redirecting users to the restored service.

## Verified isolated restore drill — 2026-12-31

The ephemeral local Supabase restore drill passed in [GitHub Actions run 52980109525](https://github.com/liorab001/MedHooks/actions/runs/52980109525). It used encrypted backup artifact from run [52966637788](https://github.com/liorab001/MedHooks/actions/runs/52966637788) and **never received production database credentials**.

Verified in the successful run:
- HMAC validation and decryption completed.
- `roles.sql`, `schema.sql`, and `data.sql` restored successfully; `data.sql` applied directly with `ON_ERROR_STOP=1`.
- All 9 expected public application tables retained RLS.
- Anonymous access to private base tables was denied, while the sanitized published projection returned 19 rows.
- The `medhooks-images` bucket remained private and accepted one 68-byte synthetic PNG fixture through the Storage API.

The encrypted backup's real Storage manifest contained **zero user-uploaded objects**. The restore runner added the synthetic PNG only to its temporary extracted copy and the disposable local bucket; it did not alter the encrypted backup or production. This validates the Storage upload path, but it does not prove that a real user image was recovered from this particular backup. Auth users, OAuth identities, sessions, refresh tokens, and MFA secrets remain outside the archive and require a separate identity-reconciliation plan in a real disaster recovery.

The first restore attempt ([run 52975980135](https://github.com/liorab001/MedHooks/actions/runs/52975980135)) exposed broader default privileges on the empty local Supabase target. The runner now resets those destination defaults before restoring the cloud dump, following [Supabase's restore guidance](https://supabase.com/docs/guides/self-hosting/restore-from-platform), while keeping the anonymous-access assertions strict.

The isolated restore drill passed in run [52980109525](https://github.com/liorab001/MedHooks/actions/runs/52980109525). Repeat it after changes to the backup or restore workflow, schema, RLS policies, or Storage handling. The successful run verifies only the contents and services included in the documented backup scope; Auth identity recovery remains a separate requirement.

## Repeat verification after restore-runner regression — 2026-12-31

The restore workflow was rerun after subsequent changes and initially failed for two runner issues: the unused Inbucket service collided on port 54324, and then a CLI downgrade to `2.122.1` booted GoTrue `v2.197.0`, whose local Auth schema lacked the `custom_oauth_providers` relation referenced by the Auth-managed data export. The latter was a local Supabase service-version mismatch, not a missing MedHooks table or production data loss. The error classifier was improved to report a sanitized relation identifier without logging SQL row contents or personal data.

The repair pins both `.github/workflows/backup.yml` and `.github/workflows/restore-drill.yml` to Supabase CLI `3.8.0`, matching the known-good current local service set, and excludes the unused `mailpit` service using the current CLI service name. The latest full repeat [run 53011622850](https://github.com/liorab001/MedHooks/actions/runs/53011622850) passed: HMAC/decryption; strict roles, schema and data imports; all 9 RLS flags; anonymous private-table denial; 19 sanitized published rows; and private Storage fixture upload to the disposable bucket. It then removed the local containers and temporary files. No production database credentials were supplied to the restore job and no production schema or data was changed.

Regression tests also passed 121/121 in [run 53011622527](https://github.com/liorab001/MedHooks/actions/runs/53011622527). Keep backup and restore workflows on the same pinned CLI release so the backup dump is restored against a compatible local Supabase service set.


## Migration-history manifest update — 2027-01-01
The backup workflow now exports the exact ordered version list from `supabase_migrations.schema_migrations` to `private-backup/migration-history.txt` before encryption. The archive verifier validates the manifest when present. The restore runner reconstructs that baseline before applying newer checked-in migrations and verifies that all local migrations are recorded as applied.

The one existing, specifically verified 2026-12-31 legacy artifact predates this manifest. The verifier allows it to be inspected, and the restore runner has a narrow fallback restricted to that exact artifact and source run. This fallback is not a general way to restore arbitrary manifest-less backups.

The latest isolated restore drill [run 53055072050](https://github.com/liorab001/MedHooks/actions/runs/53055072050) passed using that legacy artifact: it reconstructed 17 baseline migration records, caught up all checked-in Solo migrations, verified 9/9 public RLS flags, anonymous base-table denial, 26 sanitized published rows, private Storage with a synthetic fixture, and the transactional PostgreSQL privacy integration. All synthetic database writes were rolled back.

**Outstanding:** run the corrected backup workflow to create a fresh encrypted artifact containing `migration-history.txt`, then repeat the isolated restore drill from that new artifact. The existing successful drill proves the legacy fallback and restore process; it does not yet prove the newly added manifest export path end-to-end.
