

## DEC-032 — Identity-independent image object keys

- **Date:** 2027-01-02
- **Status:** Accepted; implementation integrated on feat/privacy-solo-integration-20270102; production migration not yet applied.
- **Decision:** Storage object names must never contain a contributor's Auth UUID, account ID, email, handle or other identity-derived folder. All new images, whether attributed or anonymous, use random identity-independent keys in the form images/<random-uuid>.<allowed-extension>.
- **Access control:** ownership is enforced through Storage owner_id for new uploads and a private author-ownership helper for service-role-migrated objects whose owner_id may be null. Public reads remain limited to paths present in the published projection; moderators and the owning contributor retain their intended private access.
- **Migration contract:** copy the object to a random key first, update the base mnemonic row, verify the published projection, and only then delete the old object. Default to dry-run; production apply requires a verified backup, upload pause and explicit owner approval. Do not expose identifiers in migration logs.
- **Privacy invariant:** anonymous recovery remains identity-detached. Never reintroduce account ID, email, name or browser grant into recovery-token records. Do not solve image ownership by putting contributor IDs back into object paths.
- **Rationale:** public image paths must not enable correlation of anonymous contributions with Auth accounts, including if a contributor later changes attribution.
- **Implementation:** migration 20270102121618_privacy_anon_image_storage_owner_paths.sql; script scripts/migrate-image-paths-to-identity-independent.mjs; runbook docs/anonymous-image-path-migration-runbook.md.

## DEC-033 — No persistent browser cache of cloud content

- **Date:** 2027-01-02
- **Status:** Accepted; source implementation integrated on feat/privacy-solo-integration-20270102; production release and owner acceptance pending.
- **Decision:** Cloud-sourced mnemonics, anonymous contributor identity details, reports, audit records, moderation reasons and moderator-only state must not be persisted or hydrated through the legacy IndexedDB/localStorage application cache.
- **Required behavior:** cloud startup clears legacy cloud cache before loading server content and fails closed if cleanup fails. Sign-out and account deletion clear in-memory and persistent cloud state; cleanup failures must be surfaced rather than silently reported as success. Cloud mode must not offer local demo backup/export/import/reset controls.
- **Separation:** separately designed user preferences/bookmarks may remain in their own storage area when disclosed; they must not contain cached cloud post content or moderator details.
- **Rationale:** shared-browser sign-out must not leave the previous member's or moderator's data available to the next user.
- **Implementation:** storage-utils.js clearAll(); cloud-mode persistence/auth handlers in the main HTML; tests in tests/privacy-solo-integration.test.mjs.
