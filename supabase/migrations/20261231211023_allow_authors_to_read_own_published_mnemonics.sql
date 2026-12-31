-- Allow contributors to read their own published mnemonics.
-- The public browse view intentionally hides author_id; profile aggregation needs
-- the protected base-table query to recover ownership, including anonymous posts.
drop policy if exists "Owners and moderators read non-public mnemonics" on public.mnemonics;

create policy "Authors and moderators read own and moderated mnemonics"
on public.mnemonics
for select
to authenticated
using (
  (author_id = (select auth.uid()) and status in ('pending_review'::public.mnemonic_status, 'published'::public.mnemonic_status))
  or (select private.is_moderator())
);
