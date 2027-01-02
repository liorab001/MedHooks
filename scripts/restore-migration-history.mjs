// Reconcile known production migration version renumberings during isolated restore.
// These aliases are grounded in the live Supabase migration ledger: the historical
// records' migration names match the current Solo filenames, while their 14-digit
// versions differ. The demo cleanup pair is special: the first production migration
// updated zero rows (mutable patrol status predicate); the second corrective migration
// performed the scoped cleanup. The restored data dump already contains the final
// state, so both historical records are mapped to their current lineage entries only
// to reconstruct migration bookkeeping, never to replay SQL against restored data.
export const RESTORE_MIGRATION_VERSION_ALIASES = Object.freeze({
  "20270102000834": "20270101020000", // atomic_reasoned_report_resolution
  "20270102000848": "20270101030000", // moderation_signal_dispositions
  "20270102083815": "20270102090000", // omit_reference_urls_from_demo_mnemonics
  "20270102083833": "20270102090100", // fix_curated_demo_reference_cleanup_scope
});

export function reconcileRestoreMigrationVersions(baselineVersions, localMigrationVersions) {
  if (!Array.isArray(baselineVersions) || !Array.isArray(localMigrationVersions)) {
    throw new TypeError("Migration versions must be supplied as arrays.");
  }

  const local = new Set(localMigrationVersions);
  const mapped = [];
  const seen = new Set();

  for (const version of baselineVersions) {
    if (!/^\\d{14}$/.test(version)) {
      throw new Error("Backup migration-history manifest contains an invalid version.");
    }

    const currentVersion = local.has(version)
      ? version
      : RESTORE_MIGRATION_VERSION_ALIASES[version];

    if (!currentVersion || !local.has(currentVersion)) {
      throw new Error("Backup migration history contains versions missing from the checked-in Solo migration set.");
    }
    if (seen.has(currentVersion)) {
      throw new Error("Backup migration history maps multiple records to the same checked-in Solo migration.");
    }

    seen.add(currentVersion);
    mapped.push(currentVersion);
  }

  for (let index = 1; index < mapped.length; index += 1) {
    if (mapped[index] <= mapped[index - 1]) {
      throw new Error("Reconciled backup migration history is not strictly ordered.");
    }
  }

  return mapped;
}
