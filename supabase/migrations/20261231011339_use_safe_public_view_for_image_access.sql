
DROP POLICY IF EXISTS "Published mnemonic images and owners may read" ON storage.objects;
CREATE POLICY "Published mnemonic images and owners may read" ON storage.objects
FOR SELECT TO public USING (
  bucket_id = 'medhooks-images'
  AND (
    (storage.foldername(name))[1] = (SELECT auth.uid())::text
    OR (SELECT private.is_moderator())
    OR EXISTS (
      SELECT 1 FROM public.public_mnemonics m
      WHERE m.image_path = objects.name
    )
  )
);
