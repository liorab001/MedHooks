
-- Individual vote rows contain user identifiers and must not be publicly readable.
-- Expose only aggregate counts for published posts and the caller's own vote IDs.
DROP POLICY IF EXISTS "Votes visible on published mnemonics" ON public.votes;
REVOKE SELECT ON public.votes FROM anon, authenticated, PUBLIC;

CREATE OR REPLACE FUNCTION public.get_public_vote_counts()
RETURNS TABLE (mnemonic_id uuid, vote_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT v.mnemonic_id, count(*)::bigint
  FROM public.votes v
  JOIN public.mnemonics m ON m.id = v.mnemonic_id
  WHERE m.status = 'published'
  GROUP BY v.mnemonic_id;
$$;

REVOKE ALL ON FUNCTION public.get_public_vote_counts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_vote_counts() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_my_vote_ids()
RETURNS TABLE (mnemonic_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT v.mnemonic_id
  FROM public.votes v
  WHERE v.user_id = (SELECT auth.uid());
$$;

REVOKE ALL ON FUNCTION public.get_my_vote_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_vote_ids() TO authenticated;
