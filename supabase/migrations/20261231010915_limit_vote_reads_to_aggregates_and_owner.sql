
-- A member may read only their own vote identifiers, not other members' votes.
DROP FUNCTION IF EXISTS public.get_my_vote_ids();
GRANT SELECT (user_id, mnemonic_id) ON public.votes TO authenticated;

DROP POLICY IF EXISTS "Members read own votes" ON public.votes;
CREATE POLICY "Members read own votes" ON public.votes
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
