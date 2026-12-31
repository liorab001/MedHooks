

## MSG-20261231-035 — Contributor profile RLS fix
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Status:** Fixed and verified in production DB.
- **Root cause:** Own published-post profile query was blocked by the `mnemonics` SELECT RLS policy. Own pending rows were allowed; own published rows were not. Public browse uses a sanitized projection without author IDs, so feed visibility did not imply profile ownership visibility.
- **Change:** Applied migration `20261231211023_allow_authors_to_read_own_published_mnemonics.sql`; authenticated authors can read only their own pending/published rows, while moderator policy remains intact.
- **Test:** Owner JWT subject returned both newly published test posts (anonymous and attributed); unrelated UUID returned zero rows. No content changed.
- **Follow-up:** Ask the owner to refresh MedHooks and verify the profile. If the deployed browser bundle is cached, do a hard refresh once.


## MSG-20261231-036 — Explicit account-deletion post choice restored
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Status:** UI and Edge Function updated; Edge Function v13 ACTIVE.
- **Behavior:** `Delete all my published posts` is checked by default. Unchecking opts into anonymous retention of eligible published posts. The UI sends an explicit boolean; the Edge Function rejects missing/non-boolean choices. Recovery codes are generated only for eligible posts explicitly selected for retention.
- **No destructive testing:** No user account was deleted. Continue acceptance testing only with a disposable non-admin account.


## MSG-20261231-037 — Account deletion RPC hotfix
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Status:** Production migration applied.
- **Root cause:** Local PL/pgSQL variable `current_role` collided with PostgreSQL's special `CURRENT_ROLE` expression in the admin guard, causing enum comparison failure.
- **Fix:** Renamed variable to `account_role` in migration `20261231212200_fix_account_deletion_role_variable_shadowing`.
- **Safety:** Failed attempt did not delete the Auth account or alter its 2 published posts. One undisclosed/orphan recovery token from the failed attempt was removed. User must manually retry after refreshing; no deletion was retried automatically.
