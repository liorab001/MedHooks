-- Seven additional original-worded MedHooks demo samples (no source URLs).
-- These are published as illustrative education aids, not individual clinical advice.
-- Insert is idempotent by demo title; no existing member content is altered.

INSERT INTO public.mnemonics (
  author_id, is_anonymous, is_demo, title, hook, explanation, tags,
  status, content_license, ai_moderation_flagged, ai_moderation_categories,
  published_at
)
SELECT
  'ca133287-c011-4714-840f-955de130020e'::uuid,
  true,
  true,
  seed.title,
  seed.hook,
  seed.explanation,
  seed.tags,
  'published'::public.mnemonic_status,
  'CC-BY-SA-4.0',
  false,
  jsonb_build_object(
    'status', 'curated_demo_sample',
    'image_status', 'no_image',
    'note', 'Original educational summary; not an AI medical-accuracy review.'
  ),
  now()
FROM (VALUES
  (
    'Cerebrospinal fluid circulation',
    'Monro → Aqueduct → Magendie/Luschka: lateral → 3rd → 4th → subarachnoid.',
    'The classic ventricular route is: paired lateral ventricles → interventricular foramina of Monro → third ventricle → cerebral aqueduct → fourth ventricle → median aperture of Magendie and paired lateral apertures of Luschka → subarachnoid space. CSF is reabsorbed mainly through arachnoid villi/granulations into dural venous sinuses. Remember the named openings in order; this is the main teaching pathway, not a claim that all CSF uses only one absorption route.',
    ARRAY['neuroanatomy','anatomy','cerebrospinal fluid']
  ),
  (
    'Rotator cuff muscles — SITS',
    'SITS: Supraspinatus, Infraspinatus, Teres minor, Subscapularis.',
    'SITS recalls the four rotator cuff muscles. Supraspinatus initiates shoulder abduction, especially the first 0–15 degrees; infraspinatus and teres minor are external rotators; subscapularis is the principal internal rotator. Together, the cuff dynamically centers and stabilizes the humeral head in the glenoid. The deltoid becomes the major abductor beyond the initial range.',
    ARRAY['anatomy','musculoskeletal','shoulder','orthopedics']
  ),
  (
    'Facial nerve terminal branches',
    'T-Z-B-M-C: Temporal, Zygomatic, Buccal, Marginal mandibular, Cervical.',
    'After entering the parotid gland, the facial nerve forms a plexus that gives five major terminal motor branches to the muscles of facial expression: temporal, zygomatic, buccal, marginal mandibular, and cervical. The mnemonic T-Z-B-M-C gives their familiar superior-to-inferior sequence. These are terminal branches within the parotid; the facial nerve gives other branches before reaching the gland.',
    ARRAY['anatomy','neuroanatomy','cranial nerves','facial nerve']
  ),
  (
    'Cervical dermatomes — C6, C7, C8',
    '6 = thumb; 7 = middle finger; 8 = little finger.',
    'A quick upper-limb sensory landmark set: C6 is commonly tested at the thumb, C7 at the middle finger, and C8 at the little finger. Use these as approximate clinical reference points, not sharply separated borders: dermatomes overlap and individual maps vary. Correlate sensory findings with myotomes, reflexes, and the full examination.',
    ARRAY['anatomy','neurology','dermatomes','clinical']
  ),
  (
    'Brachial plexus — five levels',
    'Roots → Trunks → Divisions → Cords → Branches: “Randy Travis Drinks Cold Beer.”',
    'The brachial plexus is organized from proximal to distal as roots, trunks, divisions, cords, and terminal branches. Its usual roots are the anterior rami of C5–T1; these form superior, middle, and inferior trunks. Each trunk divides anteriorly and posteriorly, which regroup as lateral, posterior, and medial cords around the axillary artery. The cords give rise to the terminal nerves. The mnemonic remembers the five structural levels, not the individual nerve branches.',
    ARRAY['anatomy','neurology','brachial plexus']
  ),
  (
    'Acute pancreatitis — the 2-of-3 rule',
    'Diagnosis: any 2 of 3 — characteristic pain, enzymes ≥3× ULN, or characteristic imaging.',
    'The usual diagnostic framework for acute pancreatitis requires at least two of three features: (1) abdominal pain consistent with acute pancreatitis, typically persistent upper-abdominal pain; (2) serum lipase or amylase at least three times the upper limit of normal; and (3) characteristic findings on abdominal imaging. If two criteria are already present, imaging is not automatically required just to establish the diagnosis. This is a diagnostic memory aid, not a severity score or treatment algorithm.',
    ARRAY['gastroenterology','pancreas','diagnosis','clinical']
  ),
  (
    'Immunoglobulin classes — MAGE-D',
    'M = first and pentamer; A = mucosal; G = crosses placenta; E = allergy/parasites; D = B-cell receptor.',
    'MAGE-D is a quick map of the five antibody classes. IgM is produced early in the primary response and is secreted mainly as a pentamer; IgA is the key antibody in mucosal secretions; IgG is the only class that crosses the placenta and is abundant in serum; IgE binds mast cells and basophils and participates in allergic responses and parasite defense; IgD is displayed on mature naïve B cells as an antigen receptor. IgM is also a B-cell receptor, so D is not the only surface immunoglobulin.',
    ARRAY['immunology','antibodies','microbiology']
  )
) AS seed(title, hook, explanation, tags)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.mnemonics AS existing
  WHERE existing.title = seed.title
    AND existing.is_demo = true
);
