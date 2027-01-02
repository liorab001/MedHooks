-- Correct the production cleanup migration after patrol had rewritten the JSON status.
-- Scope is deliberately limited to the seven exact curated demo titles and trailing reference footers.
-- Safe to replay: after the suffix is removed, the WHERE predicate no longer matches.
UPDATE public.mnemonics
SET
  explanation = regexp_replace(explanation, '[[:space:]]+Reference:[[:space:]]*.*$', '', 'i'),
  ai_moderation_categories = jsonb_set(coalesce(ai_moderation_categories, '{}'::jsonb), '{note}',
    to_jsonb('Original educational summary; not an AI medical-accuracy review.'::text), true)
WHERE is_demo IS TRUE
  AND title IN (
    'Cerebrospinal fluid circulation','Rotator cuff muscles — SITS','Facial nerve terminal branches',
    'Cervical dermatomes — C6, C7, C8','Brachial plexus — five levels',
    'Acute pancreatitis — the 2-of-3 rule','Immunoglobulin classes — MAGE-D'
  )
  AND explanation ~* '[[:space:]]Reference:';
