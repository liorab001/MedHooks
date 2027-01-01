import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const verifierPath = join(repoRoot, 'scripts', 'verify-backup.mjs');

test('encrypted backup verifier accepts valid archive and rejects a tampered HMAC', () => {
  const temp = mkdtempSync(join(tmpdir(), 'medhooks-verifier-test-'));
  const passphrase = 'unit-test-only-medhooks-backup-passphrase';
  const encrypted = join(temp, 'backup.tar.gz.enc');
  const digestFile = encrypted + '.hmac';
  const archive = join(temp, 'backup.tar.gz');
  const backupRoot = join(temp, 'private-backup');
  const objectPath = join(backupRoot, 'storage', 'test-user', 'sample.webp');
  const payload = Buffer.from('synthetic-webp-image-payload-for-verifier-test');

  try {
    mkdirSync(dirname(objectPath), { recursive: true });
    writeFileSync(join(backupRoot, 'roles.sql'), '-- roles fixture\n');
    writeFileSync(join(backupRoot, 'schema.sql'), '-- schema fixture\n');
    writeFileSync(join(backupRoot, 'data.sql'), '-- data fixture\n');
    writeFileSync(join(backupRoot, 'migration-history.txt'), '20261230225445\n20261230225856\n');
    writeFileSync(objectPath, payload);
    writeFileSync(join(backupRoot, 'storage-manifest.json'), JSON.stringify({
      bucket: 'medhooks-images',
      objectCount: 1,
      totalBytes: payload.length,
      objects: [{
        path: 'test-user/sample.webp',
        bytes: payload.length,
        contentType: 'image/webp',
        lastModified: null
      }]
    }, null, 2));

    execFileSync('tar', ['-czf', archive, '-C', temp, 'private-backup']);
    execFileSync('openssl', [
      'enc', '-aes-256-cbc', '-salt', '-pbkdf2', '-iter', '200000',
      '-pass', `pass:${passphrase}`,
      '-in', archive, '-out', encrypted
    ]);

    const hmac = createHmac('sha256', passphrase + ':medhooks-backup-integrity:v1')
      .update(readFileSync(encrypted)).digest('hex') + '\n';
    writeFileSync(digestFile, hmac);

    const env = {
      ...process.env,
      ENCRYPTED_BACKUP: encrypted,
      BACKUP_INTEGRITY_FILE: digestFile,
      BACKUP_ENCRYPTION_PASSPHRASE: passphrase
    };
    const valid = spawnSync(process.execPath, [verifierPath], {
      cwd: repoRoot, env, encoding: 'utf8'
    });
    assert.equal(valid.status, 0, valid.stderr || valid.stdout);
    assert.match(valid.stdout, /HMAC valid, decrypt successful/);
    assert.match(valid.stdout, /1 Storage objects/);

    // Older encrypted artifacts predate migration-history.txt. The generic
    // verifier may inspect them, but the restore runner applies its strict
    // one-artifact-only baseline fallback before any migration catch-up.
    rmSync(join(backupRoot, 'migration-history.txt'), { force: true });
    execFileSync('tar', ['-czf', archive, '-C', temp, 'private-backup']);
    execFileSync('openssl', [
      'enc', '-aes-256-cbc', '-salt', '-pbkdf2', '-iter', '200000',
      '-pass', `pass:${passphrase}`,
      '-in', archive, '-out', encrypted
    ]);
    const legacyHmac = createHmac('sha256', passphrase + ':medhooks-backup-integrity:v1')
      .update(readFileSync(encrypted)).digest('hex') + '\n';
    writeFileSync(digestFile, legacyHmac);
    const legacy = spawnSync(process.execPath, [verifierPath], {
      cwd: repoRoot, env, encoding: 'utf8'
    });
    assert.equal(legacy.status, 0, legacy.stderr || legacy.stdout);
    assert.match(legacy.stdout, /Legacy backup: migration-history.txt is absent/);

    writeFileSync(digestFile, '0'.repeat(64) + '\n');
    const tampered = spawnSync(process.execPath, [verifierPath], {
      cwd: repoRoot, env, encoding: 'utf8'
    });
    assert.notEqual(tampered.status, 0);
    assert.match(tampered.stderr, /Backup integrity verification failed/);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});


test("Storage listing classifier treats metadata-bearing rows as objects even without optional IDs", async () => {
  const { isStorageDirectoryEntry } = await import("../scripts/storage-list-utils.mjs");
  assert.equal(isStorageDirectoryEntry({ name: "user-folder", id: null }), true);
  assert.equal(isStorageDirectoryEntry({ name: "user-folder" }), true);
  assert.equal(isStorageDirectoryEntry({
    name: "sample.webp",
    metadata: { mimetype: "image/webp", size: 128 },
  }), false);
  assert.equal(isStorageDirectoryEntry({
    name: "sample.webp",
    id: "object-id",
  }), false);
  assert.equal(isStorageDirectoryEntry({
    name: "sample.webp",
    id: null,
    metadata: { mimetype: "image/webp", size: 128 },
  }), false);
});
