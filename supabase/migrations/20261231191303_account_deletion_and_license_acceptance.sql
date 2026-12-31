-- Record explicit contribution licensing, allow de-identification of eligible published posts,
-- and prepare a self-service account-erasure transaction. Existing rows are not backfilled:
-- absence of a timestamp deliberately means that historical acceptance was not recorded.

ALTER TABLE public.mnemonics
  ADD COLUMN IF NOT EXISTS license_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS legacy_rights_reconfirmed_at timestamptz;

ALTER TABLE public.mnemonics
  DROP CONSTRAINT IF EXISTS mnemonics_author_id_fkey;

ALTER TABLE public.mnemonics
  ALTER COLUMN author_id DROP NOT NULL;

ALTER TABLE public.mnemonics
  ADD CONSTRAINT mnemonics_author_id_fkey
  FOREIGN KEY (author_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.mnemonics
  ADD CONSTRAINT mnemonics_legacy_rights_reconfirmation_requires_licence
  CHECK (legacy_rights_reconfirmed_at IS NULL OR content_license = 'CC-BY-SA-4.0');

-- Authenticated direct table writes are not the licence-acceptance channel.
-- The trusted submit-mnemonic Edge Function uses the server key and records the
-- timestamp only after receiving an explicit acceptance from the signed-in user.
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
      -- A direct table write is never accepted as proof of the licence checkbox.
      -- The trusted submit-mnemonic Edge Function records explicit acceptance.
      NEW.license_accepted_at := NULL;
      NEW.legacy_rights_reconfirmed_at := NULL;
    END IF;
  END IF;

  IF NEW.author_id IS NULL AND NEW.image_path IS NOT NULL THEN
    RAISE EXCEPTION 'De-identified mnemonics cannot reference contributor-owned images';
  END IF;

  IF NEW.author_id IS NOT NULL
     AND NEW.image_path IS NOT NULL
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

-- The public projection contains no author UUID. A NULL author_id is a
-- de-identified retained contribution and is always rendered as Anonymous.
CREATE OR REPLACE FUNCTION private.sync_public_mnemonic_projection()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  public_author text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.published_mnemonics WHERE id = OLD.id;
    RETURN OLD;
  END IF;

  IF NEW.status = 'published' THEN
    IF NEW.is_anonymous OR NEW.author_id IS NULL THEN
      public_author := 'Anonymous';
    ELSE
      SELECT COALESCE(NULLIF(p.handle, ''), NULLIF(p.display_name, ''), 'MedHooks member')
      INTO public_author
      FROM public.profiles AS p
      WHERE p.id = NEW.author_id;
      public_author := COALESCE(public_author, 'MedHooks member');
    END IF;

    INSERT INTO public.published_mnemonics (
      id, is_anonymous, author, title, hook, explanation, tags,
      image_path, created_at, updated_at, published_at, is_demo
    )
    VALUES (
      NEW.id,
      (NEW.is_anonymous OR NEW.author_id IS NULL),
      public_author,
      NEW.title, NEW.hook, NEW.explanation, NEW.tags,
      NEW.image_path, NEW.created_at, NEW.updated_at, COALESCE(NEW.published_at, now()), NEW.is_demo
    )
    ON CONFLICT (id) DO UPDATE SET
      is_anonymous = EXCLUDED.is_anonymous,
      author = EXCLUDED.author,
      title = EXCLUDED.title,
      hook = EXCLUDED.hook,
      explanation = EXCLUDED.explanation,
      tags = EXCLUDED.tags,
      image_path = EXCLUDED.image_path,
      updated_at = EXCLUDED.updated_at,
      published_at = EXCLUDED.published_at,
      is_demo = EXCLUDED.is_demo;
  ELSE
    DELETE FROM public.published_mnemonics WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.sync_public_mnemonic_projection() FROM PUBLIC, anon, authenticated, service_role;
DROP TRIGGER IF EXISTS sync_public_mnemonic_projection ON public.mnemonics;
CREATE TRIGGER sync_public_mnemonic_projection
AFTER INSERT OR UPDATE OR DELETE ON public.mnemonics
FOR EACH ROW EXECUTE FUNCTION private.sync_public_mnemonic_projection();

-- Only the server-side account-deletion function can invoke this RPC.
-- It anonymizes licensed public text, removes ineligible/private content,
-- redacts personal report details, and leaves no user identifier in the audit row.
CREATE OR REPLACE FUNCTION public.prepare_medhooks_account_deletion(
  p_user_id uuid,
  p_confirm_legacy_rights boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  current_role public.medhooks_role;
  account_email text;
  retained_count integer := 0;
  removed_count integer := 0;
  redacted_report_count integer := 0;
  legacy_unconfirmed_count integer := 0;
  now_utc timestamptz := now();
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'This operation is available only to the account deletion service';
  END IF;
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'A user identifier is required';
  END IF;

  SELECT u.email INTO account_email FROM auth.users AS u WHERE u.id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The account no longer exists';
  END IF;

  SELECT r.role INTO current_role
  FROM public.user_roles AS r
  WHERE r.user_id = p_user_id
  FOR UPDATE;
  IF current_role = 'admin'::public.medhooks_role THEN
    RAISE EXCEPTION 'Administrator accounts cannot be deleted by the self-service workflow';
  END IF;

  SELECT count(*)::integer INTO legacy_unconfirmed_count
  FROM public.mnemonics AS m
  WHERE m.author_id = p_user_id
    AND m.status = 'published'
    AND m.content_license = 'CC-BY-SA-4.0'
    AND m.license_accepted_at IS NULL
    AND m.legacy_rights_reconfirmed_at IS NULL;

  -- If the optional notification outbox is installed later, prevent old-address
  -- decision messages from being delivered after the account has been erased.
  IF to_regclass('public.moderation_notification_outbox') IS NOT NULL THEN
    EXECUTE $sql$
      UPDATE public.moderation_notification_outbox AS o
      SET recipient_email = 'redacted@invalid.example',
          payload = '{}'::jsonb,
          status = 'failed',
          locked_until = NULL,
          last_error_code = 'recipient_erased'
      WHERE o.mnemonic_id IN (
        SELECT m.id FROM public.mnemonics AS m WHERE m.author_id = $1
      )
      OR o.report_id IN (
        SELECT r.id FROM public.reports AS r
        WHERE r.reporter_user_id = $1
           OR ($2 IS NOT NULL AND lower(r.reporter_email) = lower($2))
      )
    $sql$ USING p_user_id, account_email;
  END IF;

  -- The reporter's explanatory text may contain personal data. Preserve only
  -- the minimum case-routing fields needed for moderation and the retention period.
  UPDATE public.reports
  SET reporter_user_id = NULL,
      reporter_name = 'Former account holder',
      reporter_email = 'redacted@invalid.example',
      explanation = 'Reporter-provided personal details were erased following account deletion.'
  WHERE reporter_user_id = p_user_id
     OR (account_email IS NOT NULL AND lower(reporter_email) = lower(account_email));
  GET DIAGNOSTICS redacted_report_count = ROW_COUNT;

  -- Keep only published, non-flagged CC BY-SA text with a server-recorded grant,
  -- or with the contributor's explicit reconfirmation of older work in the
  -- account-deletion screen. All retained author identity is detached.
  UPDATE public.mnemonics AS m
  SET author_id = NULL,
      is_anonymous = true,
      image_path = NULL,
      legacy_rights_reconfirmed_at = CASE
        WHEN m.license_accepted_at IS NULL
          AND m.legacy_rights_reconfirmed_at IS NULL
          AND p_confirm_legacy_rights
        THEN now_utc
        ELSE m.legacy_rights_reconfirmed_at
      END
  WHERE m.author_id = p_user_id
    AND m.status = 'published'
    AND m.content_license = 'CC-BY-SA-4.0'
    AND NOT m.ai_moderation_flagged
    AND NOT m.copyright_risk_flagged
    AND (
      m.license_accepted_at IS NOT NULL
      OR m.legacy_rights_reconfirmed_at IS NOT NULL
      OR p_confirm_legacy_rights
    );
  GET DIAGNOSTICS retained_count = ROW_COUNT;

  -- Pending, hidden, removed, flagged, and legacy posts not reaffirmed are
  -- removed. Their public projection rows and votes cascade with the content.
  DELETE FROM public.mnemonics AS m
  WHERE m.author_id = p_user_id;
  GET DIAGNOSTICS removed_count = ROW_COUNT;

  INSERT INTO public.moderation_actions (
    action_type, reason, before_state, after_state
  )
  VALUES (
    'account_deletion_prepared',
    'Contributor identity erased; only eligible published CC BY-SA contributions were retained without attribution.',
    jsonb_build_object(
      'retained_published_posts', retained_count,
      'removed_posts', removed_count,
      'redacted_reports', redacted_report_count,
      'legacy_rights_reconfirmed', (p_confirm_legacy_rights AND legacy_unconfirmed_count > 0)
    ),
    jsonb_build_object(
      'author_identity_removed', true,
      'public_attribution', 'Anonymous',
      'content_license', 'CC-BY-SA-4.0'
    )
  );

  RETURN jsonb_build_object(
    'retained_published_posts', retained_count,
    'removed_posts', removed_count,
    'redacted_reports', redacted_report_count,
    'legacy_unconfirmed_removed', CASE
      WHEN p_confirm_legacy_rights THEN 0
      ELSE legacy_unconfirmed_count
    END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.prepare_medhooks_account_deletion(uuid, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_medhooks_account_deletion(uuid, boolean)
  TO service_role;
