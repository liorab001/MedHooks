-- Identity-independent Storage keys for all new image uploads.
-- Preserve Solo's member-write protections, including its 5-per-10-minute DB throttle,
-- pending-review enforcement, demo/AI-field protections, and licence timestamp guard.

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

CREATE OR REPLACE FUNCTION private.guard_member_mnemonic_writes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  recent_submission_count integer;
BEGIN
  IF auth.uid() IS NOT NULL AND auth.role() IS DISTINCT FROM 'service_role' THEN
    IF NOT private.is_moderator() THEN
      IF NEW.author_id IS DISTINCT FROM auth.uid() THEN
        RAISE EXCEPTION 'Members may write only their own mnemonics';
      END IF;

      IF TG_OP = 'INSERT' THEN
        PERFORM pg_catalog.pg_advisory_xact_lock(
          pg_catalog.hashtextextended(NEW.author_id::text, 0)
        );
        SELECT count(*)::integer INTO recent_submission_count
        FROM public.mnemonics
        WHERE author_id = NEW.author_id
          AND created_at > now() - interval '10 minutes';
        IF recent_submission_count >= 5 THEN
          RAISE EXCEPTION 'Submission rate limit exceeded; try again in 10 minutes';
        END IF;
      END IF;

      NEW.status := 'pending_review';
      NEW.is_demo := false;
      NEW.ai_moderation_flagged := false;
      NEW.ai_moderation_categories := jsonb_build_object(
        'status', 'unavailable',
        'reason', 'direct_database_write_requires_human_review',
        'image_status', CASE WHEN NEW.image_path IS NULL THEN 'no_image' ELSE 'not_screened' END
      );
      NEW.published_at := NULL;
      NEW.moderation_reviewed_at := NULL;
      NEW.moderation_reviewed_by := NULL;
      NEW.license_accepted_at := NULL;
      NEW.legacy_rights_reconfirmed_at := NULL;
    END IF;
  END IF;

  IF NEW.author_id IS NULL AND NEW.image_path IS NOT NULL THEN
    RAISE EXCEPTION 'De-identified mnemonics cannot reference contributor-owned images';
  END IF;

  IF NEW.image_path IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.image_path IS DISTINCT FROM OLD.image_path)
     AND NEW.image_path !~* '^images/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(webp|png|jpe?g)$' THEN
    RAISE EXCEPTION 'Mnemonic images must use identity-independent random paths';
  END IF;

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
 THEN
    RAISE EXCEPTION 'Mnemonic images must use identity-independent random paths';
  END IF;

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
 THEN
    RAISE EXCEPTION 'Mnemonic images must use identity-independent random paths';
  END IF;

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
 THEN
    RAISE EXCEPTION 'Mnemonic images must use identity-independent random paths';
  END IF;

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
