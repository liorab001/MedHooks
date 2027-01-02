import test from "node:test";
import assert from "node:assert/strict";
import {
  RESTORE_MIGRATION_VERSION_ALIASES,
  reconcileRestoreMigrationVersions,
} from "../scripts/restore-migration-history.mjs";

const localVersions = [
  "20261230225445",
  "20270101020000",
  "20270101030000",
  "20270102090000",
  "20270102090100",
  "20270102121618",
];

test("reconciles the four verified production migration version renumberings", () => {
  const historical = [
    "20261230225445",
    "20270102000834",
    "20270102000848",
    "20270102083815",
    "20270102083833",
  ];
  assert.deepEqual(reconcileRestoreMigrationVersions(historical, localVersions), [
    "20261230225445",
    "20270101020000",
    "20270101030000",
    "20270102090000",
    "20270102090100",
  ]);
  assert.equal(Object.keys(RESTORE_MIGRATION_VERSION_ALIASES).length, 4);
});

test("leaves already matching migration versions unchanged", () => {
  assert.deepEqual(
    reconcileRestoreMigrationVersions(["20270101020000", "20270101030000"], localVersions),
    ["20270101020000", "20270101030000"],
  );
});

test("continues to reject unknown historical versions", () => {
  assert.throws(
    () => reconcileRestoreMigrationVersions(["20270102999999"], localVersions),
    /missing from the checked-in Solo migration set/,
  );
});

test("rejects aliases whose target is not present locally", () => {
  assert.throws(
    () => reconcileRestoreMigrationVersions(["20270102000834"], ["20270101030000"]),
    /missing from the checked-in Solo migration set/,
  );
});

test("rejects duplicate mappings and non-monotonic reconciled history", () => {
  assert.throws(
    () => reconcileRestoreMigrationVersions(
      ["20270101020000", "20270102000834"],
      localVersions,
    ),
    /same checked-in Solo migration/,
  );
  assert.throws(
    () => reconcileRestoreMigrationVersions(
      ["20270102000848", "20270101020000"],
      localVersions,
    ),
    /not strictly ordered/,
  );
});
