
-- Public browse should never expose internal author UUIDs for anonymous posts.
-- Publish only sanitized fields from this owner-owned view, with an explicit
-- published-only predicate; moderators and authors use the protected base table.
DROP POLICY IF EXISTS "Published mnemonics are public" ON public.mnemonics;
CREATE POLICY "Owners and moderators read non-public mnemonics" ON public.mnemonics
  FOR SELECT TO authenticated
  USING (
    (author_id = (SELECT auth.uid()) AND status = 'pending_review')
    OR (SELECT private.is_moderator())
  );

REVOKE SELECT ON public.mnemonics FROM anon;

CREATE OR REPLACE VIEW public.public_mnemonics
WITH (security_invoker = false)
AS
SELECT
  m.id,
  m.is_anonymous,
  CASE
    WHEN m.is_anonymous THEN 'Anonymous'
    ELSE COALESCE(NULLIF(p.handle, ''), NULLIF(p.display_name, ''), 'MedHooks member')
  END AS author,
  m.title,
  m.hook,
  m.explanation,
  m.tags,
  m.image_path,
  m.status,
  m.created_at,
  m.updated_at,
  m.published_at
FROM public.mnemonics AS m
LEFT JOIN public.profiles AS p ON p.id = m.author_id
WHERE m.status = 'published';

REVOKE ALL ON public.public_mnemonics FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_mnemonics TO anon, authenticated;

DROP POLICY IF EXISTS "Profiles are publicly readable" ON public.profiles;
CREATE POLICY "Users and moderators read profiles" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR (SELECT private.is_moderator())
  );
REVOKE SELECT ON public.profiles FROM anon;
