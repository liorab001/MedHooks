-- Replace Auth-UUID folder paths with identity-independent Storage keys.
-- New client uploads use images/<random-uuid>.<extension>.
-- Storage assigns owner_id after upload; it is used for subsequent owner access.

CREATE OR REPLACE FUNCTION private.is_mnemonic_image_owner(p_object_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.mnemonics AS m
    WHERE m.image_path = p_object_name
      AND m.author_id = (SELECT auth.uid())
  );
$$;

REVOKE ALL ON FUNCTION private.is_mnemonic_image_owner(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.is_mnemonic_image_owner(text) TO PUBLIC;

DROP POLICY IF EXISTS "Members upload own images" ON storage.objects;
CREATE POLICY "Members upload own images" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'medhooks-images'
  AND name ~* '^images/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(webp|png|jpe?g)$'
);

DROP POLICY IF EXISTS "Owners delete own unused images" ON storage.objects;
CREATE POLICY "Owners delete own unused images" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'medhooks-images'
  AND (
    owner_id = (SELECT auth.uid())::text
    OR private.is_mnemonic_image_owner(objects.name)
  )
);

DROP POLICY IF EXISTS "Published mnemonic images and owners may read" ON storage.objects;
CREATE POLICY "Published mnemonic images and owners may read" ON storage.objects
FOR SELECT TO public
USING (
  bucket_id = 'medhooks-images'
  AND (
    owner_id = (SELECT auth.uid())::text
    OR private.is_mnemonic_image_owner(objects.name)
    OR (SELECT private.is_moderator())
    OR EXISTS (
      SELECT 1
      FROM public.published_mnemonics AS m
      WHERE m.image_path = objects.name
    )
  )
);
