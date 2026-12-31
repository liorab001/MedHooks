

### Contributor profile visibility — 2026-12-31
- Root cause confirmed from live RLS policies: the owner-specific profile query selects from `public.mnemonics` where `author_id = auth.uid()` and `status = 'published'`, but the existing SELECT policy only allowed an owner's `pending_review` rows. The public browse projection showed the posts without exposing `author_id`, so the feed worked while profile ownership aggregation received no own published rows.
- Applied migration `20261231211023_allow_authors_to_read_own_published_mnemonics.sql`: authors can SELECT only their own rows when status is `pending_review` or `published`; moderator access remains unchanged. Anonymous posts remain anonymous in the public view; the author can see their own anonymous post in their private profile view.
- Verification under the `authenticated` database role with the contributor's JWT subject returned both newly published test posts (one anonymous, one attributed). A separate unrelated UUID returned zero own rows. No content or UI workaround was needed.


### Account-deletion retention choice — 2026-12-31
- Corrected mismatch found during UI review: the dialog previously described anonymous retention but offered no explicit choice, while delete-account v11 retained all eligible published posts automatically.
- Dialog now has a checked-by-default `Delete all my published posts` checkbox. Unchecking it explicitly requests retention of eligible published posts anonymously. The general acknowledgement and typed DELETE confirmation remain separate requirements.
- Browser adapter sends `keepPublishedPosts` as a boolean. Edge Function v13 rejects requests without an explicit boolean and only queries eligible published posts / creates recovery codes when it is true. When false, it passes an empty retained-post list to the existing deletion RPC, causing all authored posts to be deleted.
- UI success text and farewell email distinguish the two choices. No account was deleted during this implementation. Live end-to-end testing must still use a disposable non-admin account.


### 2026-12-31 account deletion failure investigation
- User attempted the retention path after UI update; account deletion failed before Auth deletion.
- Supabase logs identified exact cause: `operator does not exist: name = public.medhooks_role` at the admin-role guard. PL/pgSQL's special `CURRENT_ROLE` keyword shadowed the local variable named `current_role`.
- Fixed by renaming local variable to `account_role`; production migration `20261231212200_fix_account_deletion_role_variable_shadowing` applied successfully.
- Verified account UUID from request still exists, is not deleted, role=member, and still owns 2 published posts. The recovery token created by the failed attempt (code was never returned) was deleted to avoid an orphan record. No account data was deleted or anonymized.
- Retry may proceed only after the user refreshes/reopens the dialog. No destructive retry performed by agent.

### Farewell email 403 — 2026-12-31
- Production function log confirmed Resend returned HTTP 403 for the post-deletion farewell email. The request was attempted; this was not a missing-key skip.
- Function fallback sender was `notices@notifications.medhooks.app`, while the verified DNS domain / intended API-key domain restriction was `medhooks.app`. This is a likely mismatch if `MODERATION_FROM_EMAIL` was unset; secret values are not readable through current tooling, so whether the fallback was used is unconfirmed.
- Corrected fallback to `MedHooks <notices@medhooks.app>`; deployed delete-account v14. Non-2xx responses now log a bounded (500-char) Resend response body so future failures expose the provider's specific reason. No additional email was sent during this fix.

### Recovery UX and account emails — 2026-12-31
- New recovery codes use `MH-XXXX-XXXX-XXXX`, with 12 random Crockford-style Base32 characters (60 bits), grouped 4-4-4. Existing 64-hex recovery codes remain valid for compatibility with codes already issued.
- Replaced browser `window.prompt()` with a branded in-app recovery modal, explicit copy action, delivery status, and acknowledgement button.
- Farewell email now has a branded HTML version and readable plain-text version. Sender fallback is `MedHooks <notices@medhooks.app>`; no new sender secret required.
- Added welcome email for new Google registrations only. Client invokes an authenticated Edge Function only for accounts created within 30 minutes; database claim table/RPC makes delivery idempotent and allows controlled retry after failures. Returning logins are skipped.
- Production: delete-account v16, submit-report v20, send-welcome-email v1. Database migration `20261231230000_add_welcome_email_delivery_tracking` applied. GitHub changes committed to Solo.
- Email delivery still requires a real provider send test. The previous farewell send returned HTTP 403; delete-account v14 added provider response-body logging, but the original recipient is no longer available from Auth after deletion. Do not claim delivery is fixed until a controlled test confirms Resend accepts the sender and API key.

### Report form recovery UX and scrollbar polish — 2026-12-31
- Recovery-code input is now hidden by default. It appears only when the reporter selects the reason `Contributor request to remove a post`; changing away clears any entered code. It is labelled as required for former account holders, while active contributors may still submit without a recovery code.
- Reworked report modal structure: rounded outer panel clips content; header remains fixed; form owns the scroll area with thin, rounded, theme-aware scrollbar styling. This addresses the square scrollbar protruding past rounded panel edges.
- Commit: `940e6fbaaad9ae1963d72e637381850cc9576210`.

### Report target integrity
When Report a Post is opened from a specific post, its Post URL/ID field is read-only and displays the selected post reference. The general report entry point (opened without a selected post) still allows manual URL/ID entry.

### Logged-out profile identity bug — 2026-12-31
- Root cause: `getCurrentDemoAuthor()` fell through to the local/demo identity (`@lior`) whenever `cloudMode` was true but `cloudUser` was null. The My Profile navigation then opened a synthetic `@lior` profile with zero cloud posts. This was not an authenticated account profile and did not mean the deleted account still existed.
- Fix: cloud mode now returns no current author when signed out. My Profile prompts for Google sign-in; `renderProfile()` has a safe signed-out state; SIGNED_OUT clears stale profile identity and navigates away from an own-profile view. Public contributor profiles can still be opened by passing a specific author from a post.
- Commit: `284021cbb971d0c84d901bfc80a8ffb634cd166c`.

### Recovery report linkage hotfix — 2026-12-31
- The end-to-end report test exposed a production bug: `submit-report` verified the recovery code and derived `recoveryTokenId`, but omitted `recovery_token_id` from the `reports` insert. The report was accepted, but no durable token-to-report link was saved.
- Repaired the test report after independently verifying that its recovery code hash matched an active token mapped to the exact reported mnemonic. The pending report now links to the correct token. No post was removed.
- Deployed `submit-report` v21 with `recovery_token_id: recoveryTokenId` in the insert and synced the Edge Function source to GitHub `Solo`.
