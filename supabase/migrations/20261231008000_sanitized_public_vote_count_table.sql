-- Replace the public SECURITY DEFINER vote-count RPC with a sanitized projection table.
DROP FUNCTION IF EXISTS public.get_public_vote_counts();

CREATE TABLE IF NOT EXISTS public.published_vote_counts (
  mnemonic_id uuid PRIMARY KEY,
  vote_count bigint NOT NULL DEFAULT 0 CHECK (vote_count >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.published_vote_counts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Published vote totals are public" ON public.published_vote_counts;
CREATE POLICY "Published vote totals are public" ON public.published_vote_counts
  FOR SELECT TO public USING (true);

REVOKE ALL ON public.published_vote_counts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.published_vote_counts TO anon, authenticated;

CREATE OR REPLACE FUNCTION private.refresh_published_vote_count(target_mnemonic_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  total_votes bigint;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.mnemonics
    WHERE id = target_mnemonic_id AND status = 'published'
  ) THEN
    SELECT count(*)::bigint INTO total_votes
    FROM public.votes
    WHERE mnemonic_id = target_mnemonic_id;

    INSERT INTO public.published_vote_counts (mnemonic_id, vote_count, updated_at)
    VALUES (target_mnemonic_id, COALESCE(total_votes, 0), now())
    ON CONFLICT (mnemonic_id) DO UPDATE
      SET vote_count = EXCLUDED.vote_count,
          updated_at = EXCLUDED.updated_at;
  ELSE
    DELETE FROM public.published_vote_counts
    WHERE mnemonic_id = target_mnemonic_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION private.refresh_published_vote_count(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.sync_vote_count_from_vote()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM private.refresh_published_vote_count(OLD.mnemonic_id);
    RETURN OLD;
  END IF;
  PERFORM private.refresh_published_vote_count(NEW.mnemonic_id);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.sync_vote_count_from_vote() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS sync_published_vote_count_from_votes ON public.votes;
CREATE TRIGGER sync_published_vote_count_from_votes
AFTER INSERT OR DELETE ON public.votes
FOR EACH ROW EXECUTE FUNCTION private.sync_vote_count_from_vote();

CREATE OR REPLACE FUNCTION private.sync_vote_count_from_mnemonic()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM private.refresh_published_vote_count(OLD.id);
    RETURN OLD;
  END IF;
  PERFORM private.refresh_published_vote_count(NEW.id);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.sync_vote_count_from_mnemonic() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS sync_published_vote_count_from_mnemonics ON public.mnemonics;
CREATE TRIGGER sync_published_vote_count_from_mnemonics
AFTER INSERT OR UPDATE OR DELETE ON public.mnemonics
FOR EACH ROW EXECUTE FUNCTION private.sync_vote_count_from_mnemonic();

INSERT INTO public.published_vote_counts (mnemonic_id, vote_count, updated_at)
SELECT m.id, count(v.mnemonic_id)::bigint, now()
FROM public.mnemonics m
LEFT JOIN public.votes v ON v.mnemonic_id = m.id
WHERE m.status = 'published'
GROUP BY m.id
ON CONFLICT (mnemonic_id) DO UPDATE
  SET vote_count = EXCLUDED.vote_count, updated_at = EXCLUDED.updated_at;
