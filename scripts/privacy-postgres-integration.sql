-- Behavioral privacy integration tests for the isolated restore drill.
-- This file is executed only against the runner's disposable localhost Supabase DB.
-- All fixture writes, trigger effects, and retention cleanup are rolled back.
BEGIN;

DO $privacy_setup$
DECLARE
  v_bad boolean;
BEGIN
  IF current_database() = '' THEN
    RAISE EXCEPTION 'No database selected';
  END IF;

  -- Verify RLS, grants, and SECURITY DEFINER RPC exposure from the actual catalogs.
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.anonymous_post_recovery_tokens'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.anonymous_post_recovery_items'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.moderation_notification_outbox'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.reports'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.moderation_signal_dispositions'::regclass) THEN
    RAISE EXCEPTION 'RLS missing from a privacy-sensitive table';
  END IF;

  IF has_table_privilege('anon', 'public.moderation_signal_dispositions', 'SELECT')
     OR NOT has_table_privilege('authenticated', 'public.moderation_signal_dispositions', 'SELECT')
     OR has_table_privilege('authenticated', 'public.moderation_signal_dispositions', 'INSERT')
     OR has_table_privilege('authenticated', 'public.moderation_signal_dispositions', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.moderation_signal_dispositions', 'DELETE') THEN
    RAISE EXCEPTION 'Signal disposition table grants do not enforce moderator-read-only access';
  END IF;

  IF has_table_privilege('anon', 'public.anonymous_post_recovery_tokens', 'SELECT')
     OR has_table_privilege('authenticated', 'public.anonymous_post_recovery_tokens', 'SELECT')
     OR has_table_privilege('anon', 'public.anonymous_post_recovery_items', 'SELECT')
     OR has_table_privilege('authenticated', 'public.anonymous_post_recovery_items', 'SELECT')
     OR has_table_privilege('anon', 'public.moderation_notification_outbox', 'SELECT')
     OR has_table_privilege('authenticated', 'public.moderation_notification_outbox', 'SELECT') THEN
    RAISE EXCEPTION 'Browser role has direct SELECT privilege on a private recovery/outbox table';
  END IF;

  IF NOT has_table_privilege('service_role', 'public.anonymous_post_recovery_tokens', 'SELECT')
     OR NOT has_table_privilege('service_role', 'public.anonymous_post_recovery_tokens', 'INSERT')
     OR NOT has_table_privilege('service_role', 'public.anonymous_post_recovery_items', 'SELECT')
     OR NOT has_table_privilege('service_role', 'public.anonymous_post_recovery_items', 'INSERT')
     OR NOT has_table_privilege('service_role', 'public.moderation_notification_outbox', 'SELECT')
     OR NOT has_table_privilege('service_role', 'public.moderation_notification_outbox', 'UPDATE') THEN
    RAISE EXCEPTION 'Service-role grants are incomplete for recovery/outbox operations';
  END IF;

  IF has_function_privilege('anon', 'public.record_moderation_signal_disposition(uuid,text,text,text,text,text,text,text)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.record_moderation_signal_disposition(uuid,text,text,text,text,text,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Signal disposition RPC grants do not match the moderator workflow';
  END IF;

  IF has_function_privilege('anon', 'public.store_anonymous_post_recovery(uuid,text,uuid[])', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.store_anonymous_post_recovery(uuid,text,uuid[])', 'EXECUTE')
     OR has_function_privilege('anon', 'public.verify_anonymous_post_recovery(text,uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.verify_anonymous_post_recovery(text,uuid)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.store_anonymous_post_recovery(uuid,text,uuid[])', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.verify_anonymous_post_recovery(text,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Recovery RPC execution grants do not match the service-only contract';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN ('anonymous_post_recovery_tokens', 'anonymous_post_recovery_items')
      AND column_name = ANY (ARRAY['user_id','profile_id','email','name','phone','ip_address','device_id','username'])
  ) THEN
    RAISE EXCEPTION 'Recovery storage contains a prohibited identity column';
  END IF;
END;
$privacy_setup$;

-- Insert two synthetic published posts without touching auth/profile rows.
-- Replica mode is confined to this transaction and skips FK/trigger side effects
-- for the fixtures; it is restored before exercising the real RPCs and triggers.
SET LOCAL session_replication_role = replica;
INSERT INTO public.mnemonics (
  id, author_id, is_anonymous, title, hook, explanation, tags, status,
  content_license, ai_moderation_flagged, copyright_risk_flagged,
  published_at, license_accepted_at
) VALUES
(
  '00000000-0000-4000-8000-000000000101',
  '00000000-0000-4000-8000-000000000201',
  false, 'Privacy drill authorized post', 'Synthetic hook', 'Synthetic explanation',
  ARRAY['test'], 'published', 'CC-BY-SA-4.0', false, false, now(), now()
),
(
  '00000000-0000-4000-8000-000000000102',
  '00000000-0000-4000-8000-000000000202',
  false, 'Privacy drill other-owner post', 'Synthetic hook', 'Synthetic explanation',
  ARRAY['test'], 'published', 'CC-BY-SA-4.0', false, false, now(), now()
);
INSERT INTO public.profiles (id, display_name)
VALUES
  ('00000000-0000-4000-8000-000000000201', 'Synthetic Post Owner'),
  ('00000000-0000-4000-8000-000000000202', 'Synthetic Other Post Owner'),
  ('00000000-0000-4000-8000-000000000298', 'Synthetic Moderator')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.user_roles (user_id, role, is_suspended, posting_blocked)
VALUES ('00000000-0000-4000-8000-000000000298', 'moderator', false, false)
ON CONFLICT (user_id) DO UPDATE SET role = 'moderator', is_suspended = false;
SET LOCAL session_replication_role = origin;

DO $privacy_behavior$
DECLARE
  v_owner uuid := '00000000-0000-4000-8000-000000000201';
  v_post uuid := '00000000-0000-4000-8000-000000000101';
  v_other_post uuid := '00000000-0000-4000-8000-000000000102';
  v_moderator uuid := '00000000-0000-4000-8000-000000000298';
  v_action_result jsonb;
  v_signal_result jsonb;
  v_signal_count bigint;
  v_action_count bigint;
  v_hash text := repeat('a', 64);
  v_token uuid;
  v_report uuid;
  v_nonmod_report uuid;
  v_outbox_recipient text;
  v_payload jsonb;
  v_report_name text;
  v_report_email text;
  v_report_explanation text;
  v_recovery_link uuid;
  v_old_pending uuid;
  v_old_resolved uuid;
  v_visible_count bigint;
  v_rejected boolean := false;
BEGIN
  -- Exercise direct moderator actions without creating a community report.
  IF has_function_privilege('anon', 'public.moderate_mnemonic_with_audit(uuid,text,text,uuid)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.moderate_mnemonic_with_audit(uuid,text,text,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Direct moderation RPC grants are not restricted to authenticated users';
  END IF;

  PERFORM set_config(
    'request.jwt.claims',
    '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000298"}',
    true
  );
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  EXECUTE 'SET LOCAL ROLE authenticated';

  v_action_result := public.moderate_mnemonic_with_audit(
    v_other_post, 'flag', 'Synthetic direct moderator flag for review', null
  );
  IF (v_action_result->>'moderator_flagged')::boolean IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Direct flag action did not mark the post';
  END IF;
  IF EXISTS (SELECT 1 FROM public.reports WHERE mnemonic_id = v_other_post) THEN
    RAISE EXCEPTION 'Direct moderation created a community report';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.moderation_actions
    WHERE mnemonic_id = v_other_post AND actor_id = v_moderator
      AND report_id IS NULL AND action_type = 'mnemonic_flag'
      AND reason = 'Synthetic direct moderator flag for review'
  ) THEN
    RAISE EXCEPTION 'Direct flag action did not write an attributable report-independent audit entry';
  END IF;

  PERFORM public.moderate_mnemonic_with_audit(
    v_other_post, 'hide', 'Synthetic direct moderator hide action', null
  );
  IF NOT EXISTS (
    SELECT 1 FROM public.mnemonics
    WHERE id = v_other_post AND status = 'hidden' AND moderator_flagged = true
  ) THEN
    RAISE EXCEPTION 'Direct hide action did not hide the post or preserve the independent flag';
  END IF;

  PERFORM public.moderate_mnemonic_with_audit(
    v_other_post, 'unflag', 'Synthetic direct moderator flag cleared', null
  );
  IF NOT EXISTS (
    SELECT 1 FROM public.mnemonics
    WHERE id = v_other_post AND status = 'hidden' AND moderator_flagged = false
  ) THEN
    RAISE EXCEPTION 'Direct unflag action did not clear the flag independently of visibility';
  END IF;

  PERFORM public.moderate_mnemonic_with_audit(
    v_other_post, 'publish', 'Synthetic direct moderator restore action', null
  );
  PERFORM public.moderate_mnemonic_with_audit(
    v_other_post, 'remove', 'Synthetic direct moderator soft removal', null
  );
  IF NOT EXISTS (
    SELECT 1 FROM public.mnemonics WHERE id = v_other_post AND status = 'removed'
  ) THEN
    RAISE EXCEPTION 'Direct remove action did not soft-remove the post';
  END IF;

  SELECT count(*) INTO v_action_count
  FROM public.moderation_actions
  WHERE mnemonic_id = v_other_post AND actor_id = v_moderator AND report_id IS NULL;
  IF v_action_count <> 5 THEN
    RAISE EXCEPTION 'Expected five direct moderation audit entries, got %', v_action_count;
  END IF;

  -- Human signal dispositions are scoped to the exact current screening output.
  -- They are independent of moderation_actions and never change post visibility.
  UPDATE public.mnemonics
  SET ai_moderation_categories = jsonb_build_object(
    'policy_screening', jsonb_build_object(
      'engine_version', 'moderation-engine-v1.integration',
      'content_fingerprint', 'sha256:' || repeat('b', 64),
      'signals', jsonb_build_array(jsonb_build_object(
        'module_id', 'safety',
        'policy_version', 'test-safety-v1',
        'category', 'synthetic_pii',
        'priority', 'high'
      ))
    )
  )
  WHERE id = v_post;

  v_signal_result := public.record_moderation_signal_disposition(
    v_post, 'sha256:' || repeat('b', 64), 'moderation-engine-v1.integration',
    'safety', 'test-safety-v1', 'synthetic_pii', 'false_positive',
    'Synthetic review found no personal information'
  );
  IF v_signal_result->>'disposition' IS DISTINCT FROM 'false_positive' THEN
    RAISE EXCEPTION 'Signal disposition RPC did not return the saved human outcome';
  END IF;

  SELECT count(*) INTO v_signal_count
  FROM public.moderation_signal_dispositions
  WHERE mnemonic_id = v_post
    AND content_fingerprint = 'sha256:' || repeat('b', 64)
    AND engine_version = 'moderation-engine-v1.integration'
    AND module_id = 'safety'
    AND policy_version = 'test-safety-v1'
    AND signal_category = 'synthetic_pii';
  IF v_signal_count <> 1 OR NOT EXISTS (
    SELECT 1 FROM public.moderation_signal_dispositions
    WHERE mnemonic_id = v_post
      AND disposition = 'false_positive'
      AND reason = 'Synthetic review found no personal information'
      AND actor_id = v_moderator
  ) THEN
    RAISE EXCEPTION 'Signal disposition did not persist its exact scope, rationale and moderator';
  END IF;

  -- Re-reviewing the same exact signal updates its current disposition, not a duplicate.
  PERFORM public.record_moderation_signal_disposition(
    v_post, 'sha256:' || repeat('b', 64), 'moderation-engine-v1.integration',
    'safety', 'test-safety-v1', 'synthetic_pii', 'needs_follow_up',
    'A second human review is still required'
  );
  SELECT count(*) INTO v_signal_count
  FROM public.moderation_signal_dispositions
  WHERE mnemonic_id = v_post
    AND content_fingerprint = 'sha256:' || repeat('b', 64)
    AND engine_version = 'moderation-engine-v1.integration'
    AND module_id = 'safety'
    AND policy_version = 'test-safety-v1'
    AND signal_category = 'synthetic_pii';
  IF v_signal_count <> 1 OR NOT EXISTS (
    SELECT 1 FROM public.moderation_signal_dispositions
    WHERE mnemonic_id = v_post AND disposition = 'needs_follow_up'
      AND reason = 'A second human review is still required'
  ) THEN
    RAISE EXCEPTION 'Revised signal disposition created duplicates or failed to update the current outcome';
  END IF;

  -- A changed policy version is a fresh review scope even when content and engine are unchanged.
  UPDATE public.mnemonics
  SET ai_moderation_categories = jsonb_build_object(
    'policy_screening', jsonb_build_object(
      'engine_version', 'moderation-engine-v1.integration',
      'content_fingerprint', 'sha256:' || repeat('b', 64),
      'signals', jsonb_build_array(jsonb_build_object(
        'module_id', 'safety',
        'policy_version', 'test-safety-v2',
        'category', 'synthetic_pii',
        'priority', 'high'
      ))
    )
  )
  WHERE id = v_post;

  PERFORM public.record_moderation_signal_disposition(
    v_post, 'sha256:' || repeat('b', 64), 'moderation-engine-v1.integration',
    'safety', 'test-safety-v2', 'synthetic_pii', 'confirmed_concern',
    'The updated policy version needs a separate human review'
  );
  SELECT count(*) INTO v_signal_count
  FROM public.moderation_signal_dispositions
  WHERE mnemonic_id = v_post
    AND content_fingerprint = 'sha256:' || repeat('b', 64)
    AND engine_version = 'moderation-engine-v1.integration'
    AND module_id = 'safety'
    AND signal_category = 'synthetic_pii';
  IF v_signal_count <> 2 OR NOT EXISTS (
    SELECT 1 FROM public.moderation_signal_dispositions
    WHERE mnemonic_id = v_post AND policy_version = 'test-safety-v1'
      AND disposition = 'needs_follow_up'
  ) OR NOT EXISTS (
    SELECT 1 FROM public.moderation_signal_dispositions
    WHERE mnemonic_id = v_post AND policy_version = 'test-safety-v2'
      AND disposition = 'confirmed_concern'
  ) THEN
    RAISE EXCEPTION 'A changed policy version reused an old human disposition instead of opening a fresh review scope';
  END IF;

  -- A browser with an older fingerprint must not close a newer observation.
  v_rejected := false;
  BEGIN
    PERFORM public.record_moderation_signal_disposition(
      v_post, 'sha256:' || repeat('c', 64), 'moderation-engine-v1.integration',
      'safety', 'test-safety-v1', 'synthetic_pii', 'false_positive',
      'Stale content should never accept this decision'
    );
  EXCEPTION WHEN SQLSTATE '40001' THEN
    v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'Stale signal disposition was accepted after the content fingerprint changed';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.mnemonics WHERE id = v_post AND status = 'published') THEN
    RAISE EXCEPTION 'Recording a signal disposition changed post visibility';
  END IF;

  -- Exercise copyright triage flag clearance and publish clearance without creating reports.
  EXECUTE 'RESET ROLE';
  UPDATE public.mnemonics
  SET status = 'published',
      copyright_risk_flagged = true,
      copyright_risk_reason = 'Synthetic automated copyright triage signal'
  WHERE id = v_other_post;

  PERFORM set_config(
    'request.jwt.claims',
    '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000298"}',
    true
  );
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  EXECUTE 'SET LOCAL ROLE authenticated';

  v_action_result := public.moderate_mnemonic_with_audit(
    v_other_post,
    'clear_copyright_risk',
    '[Copyright — cleared] Verified original student diagram and wording',
    null
  );
  IF (v_action_result->>'copyright_risk_flagged')::boolean IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'clear_copyright_risk did not clear copyright_risk_flagged';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.moderation_actions
    WHERE mnemonic_id = v_other_post
      AND actor_id = v_moderator
      AND report_id IS NULL
      AND action_type = 'mnemonic_clear_copyright_risk'
      AND (before_state->>'copyright_risk_flagged')::boolean = true
      AND (after_state->>'copyright_risk_flagged')::boolean = false
  ) THEN
    RAISE EXCEPTION 'clear_copyright_risk did not record before/after copyright flag state in moderation_actions';
  END IF;
  IF EXISTS (SELECT 1 FROM public.reports WHERE mnemonic_id = v_other_post) THEN
    RAISE EXCEPTION 'Copyright risk clearance created a synthetic community report';
  END IF;

  EXECUTE 'RESET ROLE';
  PERFORM set_config(
    'request.jwt.claims',
    '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000299"}',
    true
  );
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_rejected := false;
  BEGIN
    PERFORM public.moderate_mnemonic_with_audit(
      v_other_post, 'publish', 'Non moderator attempt should fail', null
    );
  EXCEPTION WHEN insufficient_privilege THEN
    v_rejected := true;
  END;
  EXECUTE 'RESET ROLE';
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'Non-moderator authenticated user invoked direct moderation RPC';
  END IF;

  PERFORM set_config('request.jwt.claim.role', 'service_role', true);
  PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);

  -- Creation validates ownership/eligibility; verification is scoped to the exact post.
  v_token := public.store_anonymous_post_recovery(v_owner, v_hash, ARRAY[v_post]);
  IF v_token IS NULL THEN
    RAISE EXCEPTION 'Recovery creation returned no token ID';
  END IF;
  IF public.verify_anonymous_post_recovery(v_hash, v_post) IS DISTINCT FROM v_token THEN
    RAISE EXCEPTION 'Authorized post did not verify against its recovery token';
  END IF;
  IF public.verify_anonymous_post_recovery(v_hash, v_other_post) IS NOT NULL THEN
    RAISE EXCEPTION 'Recovery token incorrectly authorized a post outside its exact mapping';
  END IF;

  BEGIN
    PERFORM public.store_anonymous_post_recovery(v_owner, repeat('b', 64), ARRAY[v_other_post]);
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE 'Recovery posts do not match eligible account contributions%' THEN
      RAISE;
    END IF;
    v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'Recovery creation accepted a post owned by another account';
  END IF;

  -- Simulate a contributor-removal report: the recovery token must be attached to
  -- the report, and resolution must queue only minimal metadata before erasure.
  INSERT INTO public.reports (
    mnemonic_id, post_reference, reason_code, explanation,
    reporter_name, reporter_email, good_faith_confirmed, recovery_token_id
  ) VALUES (
    v_post, v_post::text, 'contributor_removal',
    'synthetic private explanation that must not enter the notification payload',
    'Synthetic Reporter', '  RECOVERY-TEST@EXAMPLE.INVALID  ', true, v_token
  ) RETURNING id INTO v_report;

  SELECT recovery_token_id INTO v_recovery_link
  FROM public.reports WHERE id = v_report;
  IF v_recovery_link IS DISTINCT FROM v_token THEN
    RAISE EXCEPTION 'Contributor-removal report did not retain the exact recovery token link';
  END IF;

  -- An ordinary authenticated member cannot resolve someone else's report.
  INSERT INTO public.reports (
    mnemonic_id, post_reference, reason_code, explanation,
    reporter_name, reporter_email, good_faith_confirmed
  ) VALUES (
    v_post, v_post::text, 'other',
    'synthetic report used only to verify non-moderator denial',
    'Non-moderator test reporter', 'non-moderator-test@example.invalid', true
  ) RETURNING id INTO v_nonmod_report;

  PERFORM set_config(
    'request.jwt.claims',
    '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000299"}',
    true
  );
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_rejected := false;
  BEGIN
    PERFORM public.resolve_report_with_audit(
      v_nonmod_report, 'dismissed', 'An ordinary member cannot resolve reports'
    );
  EXCEPTION WHEN insufficient_privilege THEN
    v_rejected := true;
  END;
  EXECUTE 'RESET ROLE';
  IF NOT v_rejected OR NOT EXISTS (
    SELECT 1 FROM public.reports
    WHERE id = v_nonmod_report AND status = 'pending'
      AND reporter_email = 'non-moderator-test@example.invalid'
  ) THEN
    RAISE EXCEPTION 'Non-moderator authenticated user invoked report resolution RPC';
  END IF;
  PERFORM set_config(
    'request.jwt.claims',
    '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000298"}',
    true
  );
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  EXECUTE 'SET LOCAL ROLE authenticated';

  -- A short rationale must fail before any state change or privacy-trigger side effect.
  EXECUTE 'RESET ROLE';
  v_rejected := false;
  BEGIN
    PERFORM public.resolve_report_with_audit(v_report, 'action_taken', 'short');
  EXCEPTION WHEN SQLSTATE '22023' THEN
    v_rejected := true;
  END;
  EXECUTE 'SET LOCAL ROLE authenticated';
  IF NOT v_rejected OR NOT EXISTS (
    SELECT 1 FROM public.reports WHERE id = v_report AND status = 'pending'
      AND reporter_email IS NOT NULL AND reporter_name IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Invalid report rationale changed report or contact state';
  END IF;

  -- Force the audit INSERT to fail, proving the resolution and its trigger
  -- effects are rolled back as one transaction. Schema-only test fixture changes
  -- are performed as the migration owner, then removed before final rollback.
  EXECUTE 'RESET ROLE';
  ALTER TABLE public.moderation_actions
    ADD CONSTRAINT privacy_drill_report_audit_reject
    CHECK (report_id IS NULL OR action_type <> 'report_action_taken');
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_rejected := false;
  BEGIN
    PERFORM public.resolve_report_with_audit(
      v_report, 'action_taken', 'Synthetic audit failure rollback test'
    );
  EXCEPTION WHEN check_violation THEN
    v_rejected := true;
  END;
  EXECUTE 'RESET ROLE';
  ALTER TABLE public.moderation_actions
    DROP CONSTRAINT privacy_drill_report_audit_reject;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'Injected audit failure did not reject report resolution';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.reports WHERE id = v_report AND status = 'pending'
      AND reporter_email = '  RECOVERY-TEST@EXAMPLE.INVALID  '
      AND reporter_name = 'Synthetic Reporter'
  ) OR EXISTS (
    SELECT 1 FROM public.moderation_notification_outbox
    WHERE report_id = v_report AND event_type = 'report_resolution'
  ) OR EXISTS (
    SELECT 1 FROM public.moderation_actions
    WHERE report_id = v_report AND action_type = 'report_action_taken'
  ) THEN
    RAISE EXCEPTION 'Audit-failure test left the report resolved, erased, notified, or audited';
  END IF;

  PERFORM set_config(
    'request.jwt.claims',
    '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000298"}',
    true
  );
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_action_result := public.resolve_report_with_audit(
    v_report, 'action_taken', 'Confirmed contributor requested removal'
  );
  IF v_action_result->>'status' IS DISTINCT FROM 'action_taken' THEN
    RAISE EXCEPTION 'Atomic report resolution returned an unexpected disposition';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.moderation_actions
    WHERE report_id = v_report
      AND mnemonic_id = v_post
      AND actor_id = v_moderator
      AND action_type = 'report_action_taken'
      AND reason = 'Confirmed contributor requested removal'
      AND before_state->>'status' = 'pending'
      AND after_state->>'status' = 'action_taken'
  ) THEN
    RAISE EXCEPTION 'Atomic report resolution did not retain moderator rationale and before/after state';
  END IF;
  EXECUTE 'RESET ROLE';
  SELECT reporter_name, reporter_email, explanation
  INTO v_report_name, v_report_email, v_report_explanation
  FROM public.reports WHERE id = v_report;
  IF v_report_name IS NOT NULL OR v_report_email IS NOT NULL
     OR v_report_explanation NOT LIKE 'Reporter contact details and explanation erased%' THEN
    RAISE EXCEPTION 'Report resolution did not erase reporter contact and free text';
  END IF;

  SELECT recipient_email, payload INTO v_outbox_recipient, v_payload
  FROM public.moderation_notification_outbox
  WHERE report_id = v_report AND event_type = 'report_resolution';
  IF v_outbox_recipient IS DISTINCT FROM 'recovery-test@example.invalid' THEN
    RAISE EXCEPTION 'Report resolution did not queue the normalized reporter recipient';
  END IF;
  IF v_payload ? 'explanation' OR v_payload::text LIKE '%synthetic private explanation%'
     OR v_payload ? 'reporter_name' OR v_payload ? 'reporter_email' THEN
    RAISE EXCEPTION 'Notification payload contains reporter free text or identity';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.mnemonics
    WHERE id = v_post AND status = 'published'
  ) THEN
    RAISE EXCEPTION 'Report resolution unexpectedly changed the linked post visibility';
  END IF;

  -- Exercise the real retention function against synthetic expired rows. Its
  -- effects are rolled back with the entire test transaction.
  UPDATE public.moderation_notification_outbox
  SET created_at = now() - interval '8 days'
  WHERE report_id = v_report AND event_type = 'report_resolution';

  INSERT INTO public.reports (
    mnemonic_id, post_reference, reason_code, explanation,
    reporter_name, reporter_email, good_faith_confirmed, created_at
  ) VALUES (
    v_post, v_post::text, 'other', 'old unresolved synthetic report',
    'Old Reporter', 'old-pending@example.invalid', true, now() - interval '13 months'
  ) RETURNING id INTO v_old_pending;

  INSERT INTO public.reports (
    mnemonic_id, post_reference, reason_code, explanation,
    reporter_name, reporter_email, good_faith_confirmed, status, resolved_at, created_at
  ) VALUES (
    v_post, v_post::text, 'other', 'old resolved synthetic report',
    'Old Reporter', 'old-resolved@example.invalid', true, 'dismissed', now() - interval '25 months',
    now() - interval '25 months'
  ) RETURNING id INTO v_old_resolved;

  PERFORM private.cleanup_medhooks_retention();

  IF NOT EXISTS (
    SELECT 1 FROM public.moderation_notification_outbox
    WHERE report_id = v_report AND recipient_email IS NULL
      AND status = 'failed' AND last_error_code = 'recipient_retention_expired'
  ) THEN
    RAISE EXCEPTION 'Seven-day outbox recipient cleanup did not expire the recipient';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.reports
    WHERE id = v_old_pending AND reporter_name IS NULL
      AND reporter_email IS NULL AND reporter_user_id IS NULL
  ) THEN
    RAISE EXCEPTION 'Twelve-month unresolved report contact cleanup failed';
  END IF;

  IF EXISTS (SELECT 1 FROM public.reports WHERE id = v_old_resolved) THEN
    RAISE EXCEPTION 'Twenty-four-month resolved report cleanup failed';
  END IF;

  UPDATE public.anonymous_post_recovery_tokens
  SET revoked_at = now() WHERE id = v_token;
  IF public.verify_anonymous_post_recovery(v_hash, v_post) IS NOT NULL THEN
    RAISE EXCEPTION 'Revoked recovery token still verifies';
  END IF;

  -- A non-moderator authenticated user must not see the report queue under RLS.
  PERFORM set_config(
    'request.jwt.claims',
    '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000299"}',
    true
  );
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO v_visible_count FROM public.reports;
  EXECUTE 'RESET ROLE';
  IF v_visible_count <> 0 THEN
    RAISE EXCEPTION 'Non-moderator authenticated user can read report rows under RLS';
  END IF;

  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO v_visible_count FROM public.moderation_signal_dispositions;
  EXECUTE 'RESET ROLE';
  IF v_visible_count <> 0 THEN
    RAISE EXCEPTION 'Non-moderator authenticated user can read human signal dispositions';
  END IF;

  PERFORM set_config(
    'request.jwt.claims',
    '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000299"}',
    true
  );
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_rejected := false;
  BEGIN
    PERFORM public.record_moderation_signal_disposition(
      v_post, 'sha256:' || repeat('b', 64), 'moderation-engine-v1.integration',
      'safety', 'test-safety-v1', 'synthetic_pii', 'false_positive',
      'A non-moderator must not record a decision'
    );
  EXCEPTION WHEN SQLSTATE '42501' THEN
    v_rejected := true;
  END;
  EXECUTE 'RESET ROLE';
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'Non-moderator authenticated user recorded a signal disposition';
  END IF;
END;
$privacy_behavior$;

ROLLBACK;
