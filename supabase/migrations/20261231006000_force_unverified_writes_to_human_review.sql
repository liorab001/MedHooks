CREATE OR REPLACE FUNCTION private.guard_member_mnemonic_writes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  recent_submission_count integer;
BEGIN
  IF auth.uid() IS NOT NULL THEN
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
      NEW.ai_moderation_flagged := false;
      NEW.ai_moderation_categories := jsonb_build_object(
        'status', 'unavailable',
        'reason', 'direct_database_write_requires_human_review',
        'image_status', CASE WHEN NEW.image_path IS NULL THEN 'no_image' ELSE 'not_screened' END
      );
      NEW.published_at := NULL;
      NEW.moderation_reviewed_at := NULL;
      NEW.moderation_reviewed_by := NULL;
    END IF;
  END IF;

  IF NEW.image_path IS NOT NULL
     AND split_part(NEW.image_path, '/', 1) <> NEW.author_id::text THEN
    RAISE EXCEPTION 'Mnemonic images must belong to the author account';
  END IF;

  RETURN NEW;
END;
$$;
