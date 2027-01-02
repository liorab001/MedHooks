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

-- Keep the existing member-write protections, but replace the Auth-UUID path
-- requirement with an identity-independent key and actual Storage ownership.
CREATE OR REPLACE FUNCTION private.guard_member_mnemonic_writes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND auth.role() IS DISTINCT FROM 'service_role' THEN
    IF NOT private.is_moderator() THEN
      IF TG_OP = 'UPDATE' AND NEW.author_id IS DISTINCT FROM auth.uid() THEN
        RAISE EXCEPTION 'You can only edit your own mnemonics';
      END IF;

      IF NEW.author_id IS DISTINCT FROM auth.uid() THEN
        RAISE EXCEPTION 'Mnemonic author must match the signed-in account';
      END IF;

      IF TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status THEN
        NEW.status = 'pending';
        NEW.ai_moderation_categories = '{}'::jsonb;
        NEW.ai_moderation_reason = NULL;
        NEW.moderation_note = NULL;
        NEW.reviewed_at = NULL;
        NEW.reviewed_by = NULL;
        NEW.removed_at = NULL;
        NEW.removed_by = NULL;
        NEW.published_at = NULL;
        NEW.moderator_decision = NULL;
        NEW.moderator_reason = NULL;
      END IF;

      IF TG_OP = 'INSERT' OR NEW.license_accepted_at IS DISTINCT FROM OLD.license_accepted_at THEN
        NEW.license_accepted_at = NULL;
      END IF;

      NEW.created_at = CASE WHEN TG_OP = 'INSERT' THEN COALESCE(NEW.created_at, now()) ELSE OLD.created_at END;
      NEW.updated_at = now();
    END IF;
  END IF;

  IF NEW.author_id IS NULL AND NEW.image_path IS NOT NULL THEN
    RAISE EXCEPTION 'Anonymous retained mnemonics cannot reference contributor-owned images';
  END IF;

  IF NEW.image_path IS NOT NULL
     AND NEW.image_path !~* '^images/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(webp|png|jpe?g)$' THEN
    RAISE EXCEPTION 'Mnemonic images must use identity-independent random paths';
  END IF;

  -- New/changed images must belong to the author. An unchanged path is allowed
  -- for a previously migrated service-role copy whose owner_id is intentionally null.
  IF auth.role() IS DISTINCT FROM 'service_role'
     AND NEW.author_id IS NOT NULL
     AND NEW.image_path IS NOT NULL
     AND NOT (
       TG_OP = 'UPDATE'
       AND NEW.image_path IS NOT DISTINCT FROM OLD.image_path
       AND NEW.author_id IS NOT DISTINCT FROM OLD.author_id
     )
     AND NOT EXISTS (
       SELECT 1
       FROM storage.objects AS o
       WHERE o.bucket_id = 'medhooks-images'
         AND o.name = NEW.image_path
         AND o.owner_id = NEW.author_id::text
     ) THEN
    RAISE EXCEPTION 'Mnemonic image must be uploaded by its author account';
  END IF;

  RETURN NEW;
END;
$$;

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
