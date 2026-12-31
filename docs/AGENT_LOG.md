

## 2026-12-31 — Contributor profile posts missing
- **Agent:** ChatGPT engineering session
- **Symptom:** Two new posts appeared in the public home feed but neither appeared on the contributor's profile.
- **Evidence:** Live DB showed both posts had `status='published'`, same author ID, one `is_anonymous=true` and one `false`. The profile client fetches the author's published rows from `public.mnemonics` by `author_id`; the active RLS SELECT policy permitted own `pending_review` rows only. The public browse view correctly omitted author IDs, so it could not fill the profile ownership data.
- **Fix:** Added and applied `20261231211023_allow_authors_to_read_own_published_mnemonics.sql`. New policy permits an authenticated user to read their own pending and published rows and preserves moderator access. It does not grant access to other users' rows.
- **Verification:** Simulated the authenticated DB role with the contributor's JWT subject; both new posts were returned. Simulated a separate unrelated UUID; zero rows were returned. No post data was modified.
- **Commit:** migration file committed to `Solo`; see GitHub commit `fb734ccec3237260cb21021efc99e4522fb0a5a8`.
