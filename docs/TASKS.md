

## Privacy-only integration checkpoint — 2027-01-02

**Canonical task:** PRIVACY-LEGAL-READINESS-001  
**Integration branch:** feat/privacy-solo-integration-20270102 (created directly from current Solo; ahead-only, no Solo commits omitted).  
**Production branch:** Solo — unchanged. No production migration, Storage mutation, Edge Function deployment, GitHub Pages release, provider/secret/billing change, or live user-data mutation was performed.

### Engineering implementation now integrated against current Solo source

- **P0 PRIVACY-ANON-IMAGE-PATH-001:** all new uploads use identity-independent images/<random-uuid>.<extension> keys. The current submit-mnemonic handler validates the path format and verifies storage.objects.owner_id matches the authenticated contributor for new/changed paths. An unchanged path on that contributor's own existing post remains supported during the migration window.
- New migration 20270102121618_privacy_anon_image_storage_owner_paths.sql updates Storage INSERT/SELECT/DELETE policies and the member-write trigger. The existing Solo protections were deliberately retained: five-per-ten-minute direct-write DB throttle, forced pending review for direct member writes, demo/AI-field protections, and licence timestamp clearing. The trigger validates random keys only for inserts or changed paths so text-only edits to legacy image posts are not unnecessarily blocked while the one-time migration is pending.
- Guarded migration script scripts/migrate-image-paths-to-identity-independent.mjs is dry-run by default; apply requires explicit flags/environment gate. It copies first, rewrites the base row, verifies the published projection, and only then removes the old object. Runbook: docs/anonymous-image-path-migration-runbook.md.
- **P1 PRIVACY-CLOUD-IDB-CACHE-001:** cloud mode no longer persists or hydrates server content through legacy IndexedDB/localStorage state. Startup clears legacy cloud cache and fails closed on cleanup failure; sign-out and account deletion clear in-memory and persistent moderator/member state, with visible warnings if cleanup fails. Local backup/import/reset controls are unavailable in cloud mode.
- Moderator navigation now requires a resolved current cloud identity with an active moderator/admin role; stale demo/account role state is reset before cloud identity resolution. This also addresses the reported stale Moderator navigation button.
- Synthetic handler, browser-member and production-smoke fixtures now use identity-independent paths. The old account-prefixed path remains only as a negative test proving the legacy format is rejected.

### Validation evidence

- Regression suite: **302/302 passed**, run #53306958714.
- Clean disposable Supabase migration + PostgreSQL + moderation handler + Playwright browser workflow: **passed**, run #53306958693. Logs explicitly confirm moderation-handler-integration passed and moderation-browser-integration passed.
- The browser workflow covered actual member form/file-picker upload, pending/private image state, owner access, second-member/anonymous denial, moderator preview, human approval and public access after approval, plus existing report/signal/moderation behavior.
- One earlier run found a legacy account-prefixed upload path in the test harness; the harness and production smoke fixture were corrected and the latest full run passed.
- The temporary branch-only validation workflow was removed after its successful run; it is not part of the proposed production change.

### Current production read-only status

- Supabase project nyfmtjewncporixcowcf: ACTIVE_HEALTHY, eu-west-1.
- 35 migrations applied through 20270102083833; privacy migration 20270102121618 is **not applied**.
- submit-mnemonic v20 and mnemonic-patrol v24 remain ACTIVE with JWT verification enabled.
- Aggregate read-only check still finds one active image post, one active UUID-folder path and one published UUID-folder path. The P0 leak therefore remains live in production.
- No production state was changed by this integration.

### Release gates — keep scope bounded

1. Reconcile/review the draft change against Solo and obtain explicit owner approval before any merge that can trigger the GitHub Pages production path.
2. Before production migration: verify a current encrypted backup can actually be restored and the passphrase has cryptographic entropy; do not disclose the secret.
3. Production sequence requires separate explicit owner approval: verified backup → pause image uploads → apply SQL migration → dry-run inventory → owner-approved guarded Storage copy/path rewrite → verify base row and published projection → deploy tested submit-mnemonic → release frontend from Solo → synthetic production smoke → verify all paths/access → resume uploads.
4. After the deployed P1 fix, owner performs same-browser moderator sign-in → sign-out → reload/IndexedDB/localStorage inspection and account-deletion cleanup acceptance.
5. Finite conditional owner checks: genuine licence reconfirmation or unpublish of the three legacy posts; applicable vendor DPA/transfer terms; OpenAI API data-sharing setting; Google-OAuth-only Auth provider configuration.

**Do not promote post-launch items into blockers without new concrete evidence:** upload quotas/orphan cleanup, removed-post/outbox retention, moderator direct-write defense-in-depth, self-service export, Anki CSP/CDN, or broad international legal expansion. Do not reopen OCR/detector perfection. Human moderation remains authoritative.
