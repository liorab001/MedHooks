-- Remove trailing source-link footers from the seven curated demo mnemonics.
-- The educational explanations remain intact; this migration is title-scoped and idempotent.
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
  AND ai_moderation_categories->>'status' = 'curated_demo_sample'
  AND explanation ~* '[[:space:]]Reference:';
