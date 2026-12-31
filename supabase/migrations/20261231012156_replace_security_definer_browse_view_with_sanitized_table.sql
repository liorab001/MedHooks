-- Replace the SECURITY DEFINER browse view with a sanitized public projection table.
-- The projection contains no author UUIDs, emails, role state, or moderation metadata.
DROP POLICY IF EXISTS "Published mnemonic images and owners may read" ON storage.objects;
DROP VIEW IF EXISTS public.public_mnemonics;

CREATE TABLE IF NOT EXISTS public.published_mnemonics (
  id uuid PRIMARY KEY REFERENCES public.mnemonics(id) ON DELETE CASCADE,
  is_anonymous boolean NOT NULL,
  author text NOT NULL,
  title varchar(180) NOT NULL,
  hook varchar(600) NOT NULL,
  explanation varchar(1600) NOT NULL,
  tags text[] NOT NULL DEFAULT '{}',
  image_path text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  published_at timestamptz NOT NULL
);

ALTER TABLE public.published_mnemonics ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Published content is public" ON public.published_mnemonics;
CREATE POLICY "Published content is public" ON public.published_mnemonics
  FOR SELECT TO public USING (true);

REVOKE ALL ON public.published_mnemonics FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.published_mnemonics TO anon, authenticated;

CREATE OR REPLACE FUNCTION private.sync_public_mnemonic_projection()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.published_mnemonics WHERE id = OLD.id;
    RETURN OLD;
  END IF;

  IF NEW.status = 'published' THEN
    INSERT INTO public.published_mnemonics (
      id, is_anonymous, author, title, hook, explanation, tags,
      image_path, created_at, updated_at, published_at
    )
    SELECT
      NEW.id,
      NEW.is_anonymous,
      CASE
        WHEN NEW.is_anonymous THEN 'Anonymous'
        ELSE COALESCE(NULLIF(p.handle, ''), NULLIF(p.display_name, ''), 'MedHooks member')
      END,
      NEW.title, NEW.hook, NEW.explanation, NEW.tags,
      NEW.image_path, NEW.created_at, NEW.updated_at, COALESCE(NEW.published_at, now())
    FROM public.profiles p
    WHERE p.id = NEW.author_id
    ON CONFLICT (id) DO UPDATE SET
      is_anonymous = EXCLUDED.is_anonymous,
      author = EXCLUDED.author,
      title = EXCLUDED.title,
      hook = EXCLUDED.hook,
      explanation = EXCLUDED.explanation,
      tags = EXCLUDED.tags,
      image_path = EXCLUDED.image_path,
      updated_at = EXCLUDED.updated_at,
      published_at = EXCLUDED.published_at;
  ELSE
    DELETE FROM public.published_mnemonics WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.sync_public_mnemonic_projection() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS sync_public_mnemonic_projection ON public.mnemonics;
CREATE TRIGGER sync_public_mnemonic_projection
AFTER INSERT OR UPDATE OR DELETE ON public.mnemonics
FOR EACH ROW EXECUTE FUNCTION private.sync_public_mnemonic_projection();

CREATE OR REPLACE FUNCTION private.sync_public_profile_name()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.published_mnemonics pm
  SET author = CASE
    WHEN pm.is_anonymous THEN 'Anonymous'
    ELSE COALESCE(NULLIF(NEW.handle, ''), NULLIF(NEW.display_name, ''), 'MedHooks member')
  END
  FROM public.mnemonics m
  WHERE m.id = pm.id
    AND m.author_id = NEW.id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.sync_public_profile_name() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS sync_public_profile_name ON public.profiles;
CREATE TRIGGER sync_public_profile_name
AFTER UPDATE OF display_name, handle ON public.profiles
FOR EACH ROW EXECUTE FUNCTION private.sync_public_profile_name();

-- Backfill the currently published library into the sanitized projection.
INSERT INTO public.published_mnemonics (
  id, is_anonymous, author, title, hook, explanation, tags,
  image_path, created_at, updated_at, published_at
)
SELECT
  m.id,
  m.is_anonymous,
  CASE
    WHEN m.is_anonymous THEN 'Anonymous'
    ELSE COALESCE(NULLIF(p.handle, ''), NULLIF(p.display_name, ''), 'MedHooks member')
  END,
  m.title, m.hook, m.explanation, m.tags,
  m.image_path, m.created_at, m.updated_at, COALESCE(m.published_at, now())
FROM public.mnemonics m
JOIN public.profiles p ON p.id = m.author_id
WHERE m.status = 'published'
ON CONFLICT (id) DO UPDATE SET
  is_anonymous = EXCLUDED.is_anonymous,
  author = EXCLUDED.author,
  title = EXCLUDED.title,
  hook = EXCLUDED.hook,
  explanation = EXCLUDED.explanation,
  tags = EXCLUDED.tags,
  image_path = EXCLUDED.image_path,
  updated_at = EXCLUDED.updated_at,
  published_at = EXCLUDED.published_at;

CREATE POLICY "Published mnemonic images and owners may read" ON storage.objects
FOR SELECT TO public USING (
  bucket_id = 'medhooks-images'
  AND (
    (storage.foldername(name))[1] = (SELECT auth.uid())::text
    OR (SELECT private.is_moderator())
    OR EXISTS (
      SELECT 1 FROM public.published_mnemonics m
      WHERE m.image_path = objects.name
    )
  )
);
