

## 2026-12-31 — Contributor profile posts missing
- **Agent:** ChatGPT engineering session
- **Symptom:** Two new posts appeared in the public home feed but neither appeared on the contributor's profile.
- **Evidence:** Live DB showed both posts had `status='published'`, same author ID, one `is_anonymous=true` and one `false`. The profile client fetches the author's published rows from `public.mnemonics` by `author_id`; the active RLS SELECT policy permitted own `pending_review` rows only. The public browse view correctly omitted author IDs, so it could not fill the profile ownership data.
- **Fix:** Added and applied `20261231211023_allow_authors_to_read_own_published_mnemonics.sql`. New policy permits an authenticated user to read their own pending and published rows and preserves moderator access. It does not grant access to other users' rows.
- **Verification:** Simulated the authenticated DB role with the contributor's JWT subject; both new posts were returned. Simulated a separate unrelated UUID; zero rows were returned. No post data was modified.
- **Commit:** migration file committed to `Solo`; see GitHub commit `fb734ccec3237260cb21021efc99e4522fb0a5a8`.


## 2026-12-31 — Explicit published-post choice during account deletion
- **Agent:** ChatGPT engineering session
- **Issue:** User screenshot showed no explicit retain/delete choice. Repository inspection confirmed the dialog only had an acknowledgement checkbox and typed DELETE; delete-account v11 retained all eligible published posts automatically.
- **Fix:** Added a separate `Delete all my published posts` checkbox, checked by default. Unchecking it opts into retaining eligible posts anonymously and receiving a recovery code. Updated introductory and detailed copy to match the actual choice. Kept the acknowledgement checkbox and typed confirmation.
- **Backend:** Browser adapter now sends `keepPublishedPosts`; delete-account v13 requires a boolean and only queries eligible posts / creates recovery codes when retention is explicitly true. False passes an empty keep list to the existing database deletion RPC. Success and email copy now accurately describe the selected outcome.
- **Commits:** UI `03cce2c`, adapter `d37e287`, follow-up UI copy `60748cf`. Edge Function v13 ACTIVE.
- **Safety:** No account deletion was performed. Full acceptance test remains pending and must use a disposable non-admin account.


## 2026-12-31 — Account deletion RPC role-check hotfix
- **Root cause from production logs:** `operator does not exist: name = public.medhooks_role` in the admin-role guard. The PL/pgSQL variable name `current_role` collided with PostgreSQL's special `CURRENT_ROLE` expression, so the comparison resolved as `name = medhooks_role`.
- **Fix:** Renamed local variable to `account_role`; kept the enum-typed comparison. Applied production migration `20261231212200_fix_account_deletion_role_variable_shadowing`.
- **Recovery cleanup:** The failed retention attempt had created a recovery token before reaching the RPC. Since the error response did not expose its code, that single orphan token was removed. Its mapped post rows cascade-deleted.
- **Safety verification:** Test account remains active (`deleted_at IS NULL`), role `member`, and owns 2 published posts. No Auth deletion or post anonymization occurred.
- **Next:** User refreshes the app and retries the intended choice; inspect logs immediately afterward.

## 2026-12-31 — Farewell email 403 investigation
- Resend returned HTTP 403 on the deletion email request (confirmed from function_logs). The request reached provider; missing API key was not the cause.
- Likely issue: code fallback sender was `notices@notifications.medhooks.app`, while verified DNS / intended API-key restriction was root `medhooks.app`. Whether the sender override secret was set cannot be inspected through current Supabase tooling.
- Corrected fallback to `MedHooks <notices@medhooks.app>`; deployed delete-account v14. Added bounded provider error-body logging for future 4xx/5xx responses.
- No resend attempt was made; deleted account's original email address is no longer available from Auth.