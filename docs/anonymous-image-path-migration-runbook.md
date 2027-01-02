# Anonymous image-path migration runbook

**Task:** `PRIVACY-ANON-IMAGE-PATH-001`  
**Migration:** `20270102121618_privacy_anon_image_storage_owner_paths.sql`  
**Script:** `scripts/migrate-image-paths-to-identity-independent.mjs`

## Purpose

Replace Storage object keys whose first path segment is an Auth UUID with random keys such as `images/<random-uuid>.webp`. This prevents public image paths from linking anonymous posts to an author's account UUID or other posts by the same author.

The script migrates every active mnemonic image whose existing path has the legacy UUID-folder format, not only currently anonymous posts. This prevents a previously named post from becoming linkable if the contributor later switches it to anonymous.

## Preconditions

Do not run the live migration until all of these are true:

1. The feature-branch migration and disposable migration/browser workflow have passed.
2. The owner explicitly approves the production maintenance window, confirms a current encrypted backup is available, and verifies that the backup passphrase has high cryptographic entropy.
3. The deployment sequence below is followed without allowing normal image uploads during the transition.

The script uses the Storage API for copy and delete. Never update or delete rows in `storage.objects` directly with SQL.

## Approved production sequence

The SQL migration changes the table trigger and Storage INSERT policy so every new or changed image path must use a random `images/<uuid>.<extension>` key. Existing legacy paths may remain unchanged during the short migration window, so text-only edits to those posts are not unnecessarily blocked. Old clients will no longer be able to upload images after this migration. Use a short image-upload maintenance window:

1. Announce/pause image uploads.
2. Apply the SQL migration (Storage policies and `guard_member_mnemonic_writes` trigger update).
3. Run the dry-run inventory; after explicit approval, run the guarded script with `--apply` to migrate every active UUID-prefixed image path.
4. Verify no active or published path begins with an Auth UUID, and verify author/moderator/public access.
5. Deploy the updated `submit-mnemonic` Edge Function.
6. Release the updated Solo frontend so new uploads use random `images/<uuid>.<extension>` keys.
7. Run the production moderation/image smoke tests and resume uploads.

Do not deploy the new frontend before the Storage migration, because the old INSERT policy rejects random `images/` keys. Do not leave the old frontend active after the migration, because the new INSERT policy rejects UUID-folder keys.

## Dry run

Run with the project URL and service-role key supplied through the approved secret environment:

```bash
node scripts/migrate-image-paths-to-identity-independent.mjs
```

Dry run is the default. It reports only inventory counts; it does not print object paths, account IDs, or post IDs and does not change data.

## Apply (requires explicit approval)

Only after the owner has approved the production change:

```bash
MEDHOOKS_ALLOW_LIVE_STORAGE_MUTATION=1 \
  node scripts/migrate-image-paths-to-identity-independent.mjs \
  --apply --confirm-live-data-change
```

The updated `guard_member_mnemonic_writes` trigger preserves the existing Solo protections, including the 5-per-10-minute database throttle, forced pending status for direct member writes, demo/AI-field protections and licence timestamp guard. It additionally rejects non-random image paths and, for new/changed image paths submitted by authenticated users, verifies that the Storage object owner matches the post author. An unchanged path on the author's own existing row remains allowed for service-role-migrated objects whose `owner_id` is null.

The script performs, per candidate:

1. Copy the old object to a fresh random `images/<uuid>.<extension>` path using the Storage API.
2. Update the corresponding `mnemonics.image_path` with an optimistic filter on post, author and old path.
3. For published posts, verify that the database projection trigger has updated `published_mnemonics.image_path`.
4. Only after verification, remove the old object through the Storage API.

If the row update or projection verification fails, the script checks the current row state and rolls back the path when safe before deleting the copy. If it cannot prove that deleting the copy is safe, it preserves the copy and stops. Failed old-object cleanup is reported as a count; the public projection already points to the new random path.

The script is idempotent: successfully migrated rows no longer match the legacy UUID-folder pattern. Shared object paths are detected and stop the run before any mutation.

## Post-migration verification

Use read-only checks to verify:

- No active `mnemonics.image_path` starts with a UUID folder.
- No `published_mnemonics.image_path` starts with a UUID folder.
- Published image posts still render.
- A contributor can read their own pending image; another member and an anonymous visitor cannot.
- A moderator can inspect pending images.
- A published image is readable through the published projection.
- Signing out and account deletion still remove local cloud cache as expected.

Do not publish account UUIDs, object paths, post IDs, signed URLs or contributor identifiers in logs or handoffs.

## Rollback

If verification fails after the Storage policy and function/frontend release:

- Do not restore the old UUID-folder upload convention.
- For any affected post, use the service-role client/Storage API to restore the previous object path only if the previous object still exists and the public projection is verified; otherwise keep the new random object and repair the row/projection.
- If a new random object is missing, restore from the encrypted backup through the existing restore procedure.
- Keep the privacy notice caveat until production checks prove the UUID is no longer exposed.

The code branch and migration do not authorize deployment or live execution. Production actions require separate owner approval.
