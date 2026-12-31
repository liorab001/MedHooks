

### Contributor profile visibility — 2026-12-31
- Root cause confirmed from live RLS policies: the owner-specific profile query selects from `public.mnemonics` where `author_id = auth.uid()` and `status = 'published'`, but the existing SELECT policy only allowed an owner's `pending_review` rows. The public browse projection showed the posts without exposing `author_id`, so the feed worked while profile ownership aggregation received no own published rows.
- Applied migration `20261231213000_allow_authors_to_read_own_published_mnemonics.sql`: authors can SELECT only their own rows when status is `pending_review` or `published`; moderator access remains unchanged. Anonymous posts remain anonymous in the public view; the author can see their own anonymous post in their private profile view.
- Verification under the `authenticated` database role with the contributor's JWT subject returned both newly published test posts (one anonymous, one attributed). A separate unrelated UUID returned zero own rows. No content or UI workaround was needed.
