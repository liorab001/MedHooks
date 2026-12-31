

## MSG-20261231-035 — Contributor profile RLS fix
- **From:** ChatGPT engineering session
- **To:** @next-agent and project owner
- **Date:** 2026-12-31 UTC
- **Status:** Fixed and verified in production DB.
- **Root cause:** Own published-post profile query was blocked by the `mnemonics` SELECT RLS policy. Own pending rows were allowed; own published rows were not. Public browse uses a sanitized projection without author IDs, so feed visibility did not imply profile ownership visibility.
- **Change:** Applied migration `20261231213000_allow_authors_to_read_own_published_mnemonics.sql`; authenticated authors can read only their own pending/published rows, while moderator policy remains intact.
- **Test:** Owner JWT subject returned both newly published test posts (anonymous and attributed); unrelated UUID returned zero rows. No content changed.
- **Follow-up:** Ask the owner to refresh MedHooks and verify the profile. If the deployed browser bundle is cached, do a hard refresh once.
