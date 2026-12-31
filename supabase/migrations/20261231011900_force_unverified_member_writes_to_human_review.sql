
CREATE OR REPLACE FUNCTION private.guard_member_mnemonic_writes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT private.is_moderator() THEN
    IF NEW.author_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'Members may write only their own mnemonics';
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

  IF NEW.image_path IS NOT NULL
     AND split_part(NEW.image_path, '/', 1) <> NEW.author_id::text THEN
    RAISE EXCEPTION 'Mnemonic images must belong to the author account';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.guard_member_mnemonic_writes() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_member_mnemonic_writes ON public.mnemonics;
CREATE TRIGGER guard_member_mnemonic_writes
BEFORE INSERT OR UPDATE ON public.mnemonics
FOR EACH ROW EXECUTE FUNCTION private.guard_member_mnemonic_writes();
