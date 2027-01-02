# Anonymous image-path migration runbook

**Task:** `PRIVACY-ANON-IMAGE-PATH-001`  
**Migration:** `20270102121618_privacy_anon_image_storage_owner_paths.sql`  
**Script:** `scripts/migrate-image-paths-to-identity-independent.mjs`

## Purpose

Replace Storage object keys whose first path segment is an Auth UUID with random keys such as `images/<random-uuid>.webp`. This prevents public image paths from linking anonymous posts to an author's account UUID or other posts by the same author.

The script migrates every active mnemonic image whose existing path has the legacy UUID-folder format, not only currently anonymous posts. This prevents a previously named post from becoming linkable if the contributor later switches it to anonymous.

## Preconditions

Do not run the live migration until all of these are true:

1. The Storage RLS migration has been applied to the intended project.
2. The updated `submit-mnemonic` Edge Function is deployed and verifies new object ownership through `storage.objects.owner_id`.
3. The updated Solo frontend is released and new uploads use `images/<random-uuid>.<extension>`.
4. The disposable migration/browser workflow passes with the migration and code in the same branch.
5. The owner explicitly approves the live data/Storage mutation and confirms a current encrypted backup is available.

The script uses the Storage API for copy and delete. Never update or delete rows in `storage.objects` directly with SQL.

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
