

## 2027-01-02 — Privacy-only integration against current Solo

- Created isolated branch feat/privacy-solo-integration-20270102 directly from current Solo; compare is ahead-only. No application changes were pushed to Solo.
- P0 image path fix implemented: new uploads use random identity-independent object keys; submit-mnemonic validates new/changed paths and Storage owner; migration 20270102121618 preserves Solo's existing direct-write throttle, pending-review enforcement, demo/AI-field protections and licence safeguards.
- P1 cloud browser cache fix implemented: no cloud-content IndexedDB/localStorage persistence or hydration; fail-closed startup cleanup; sign-out/account deletion cleanup; local backup controls blocked in cloud mode; moderator navigation requires resolved active cloud role.
- Updated the synthetic moderation handler, browser-member and production-smoke fixtures to use the new path contract. Only the submit-mnemonic image-path validation was changed in the existing Edge Function; mnemonic-patrol, delete-mnemonic, delete-account, reporting, OCR and moderation workflows were not replaced.
- Validation: Tests #53306958714 passed 302/302. Disposable migration/browser workflow #53306958693 passed, including actual member upload, private Storage checks, moderator preview, approval and public read after approval.
- Production remains unchanged: 35 migrations through 20270102083833; new privacy migration unapplied; submit v20 and patrol v24 active/JWT-verified; one active published UUID-folder image path remains. No production migration, Storage mutation, Edge Function deploy or Pages release.
- Remaining: draft PR/review only; explicit approval before merge/deploy; verified restorable backup; owner same-browser sign-out/cache acceptance; three legacy licence outcomes; vendor/OpenAI/Auth provider checks. Production image-path remediation remains a separate approved maintenance sequence.
