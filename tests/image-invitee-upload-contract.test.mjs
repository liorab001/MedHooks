import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const html = read("../MedHooks - Community Mnemonics Hub Prototype.html");
const cloud = read("../backend/supabase-client.js");
const previewPolicy = read("../backend/image-preview-policy.mjs");
const submit = read("../supabase/functions/submit-mnemonic/index.ts");
const storageSetup = read("../supabase/migrations/20261230225445_initial_medhooks_backend.sql");
const storageReadPolicy = read("../supabase/migrations/20261230225856_harden_rls_and_published_images.sql");
const identityIndependentStorageMigration = read("../supabase/migrations/20270102121618_privacy_anon_image_storage_owner_paths.sql");

test("signed-in contributor image upload stays available and sanitizes before private Storage upload", () => {
  assert.match(html, /id="mediaInput" type="file" accept="\.png,\.jpg,\.jpeg,\.webp"/);
  assert.match(html, /Optional Sketch or Diagram/);
  assert.match(html, /One small original image \(PNG\/JPG\/WebP, max 5 MB\)/);
  assert.match(cloud, /async function sanitizeImageForUpload\(file\)/);
  assert.match(cloud, /new Set\(\['image\/png', 'image\/jpeg', 'image\/webp'\]\)/);
  assert.match(cloud, /file\.size > 5 \* 1024 \* 1024/);
  assert.match(cloud, /width \* height > 40_000_000/);
  assert.match(cloud, /Math\.min\(1, 2400 \/ Math\.max\(width, height\)\)/);
  assert.match(cloud, /new File\(\[blob\], 'medhooks-image\.webp', \{ type: 'image\/webp'/);
  assert.match(cloud, /const path = 'images\/' \+ crypto\.randomUUID\(\) \+ '\.webp'/);
  assert.match(cloud, /upsert: false/);
  assert.match(cloud, /contentType: 'image\/webp'/);
});

test("Storage replaces the legacy UUID-folder policy with identity-independent keys", () => {
  assert.match(storageSetup, /values \('medhooks-images', 'medhooks-images', false, 5242880, array\['image\/png','image\/jpeg','image\/webp'\]\)/);
  assert.match(storageSetup, /create policy "Members upload own images" on storage\.objects\s+for insert to authenticated with check \([\s\S]*?bucket_id = 'medhooks-images'[\s\S]*?\(storage\.foldername\(name\)\)\[1\] = auth\.uid\(\)::text/);
  assert.match(storageReadPolicy, /create policy "Published mnemonic images and owners may read" on storage\.objects/);
  assert.match(storageReadPolicy, /\(storage\.foldername\(name\)\)\[1\] = \(select auth\.uid\(\)\)::text/);
  assert.match(storageReadPolicy, /\(select private\.is_moderator\(\)\)/);
  assert.match(storageReadPolicy, /m\.image_path = name and m\.status = 'published'/);
  assert.match(identityIndependentStorageMigration, /name ~\* '\^images\//);
  assert.match(identityIndependentStorageMigration, /owner_id = \(SELECT auth\.uid\(\)\)::text/);
  assert.match(identityIndependentStorageMigration, /private\.is_mnemonic_image_owner\(objects\.name\)/);
  assert.match(identityIndependentStorageMigration, /SECURITY DEFINER[\s\S]*?SET search_path = ''/);
  assert.match(identityIndependentStorageMigration, /CREATE OR REPLACE FUNCTION private\.guard_member_mnemonic_writes/);
  assert.match(identityIndependentStorageMigration, /NEW\.image_path !~\* '\^images\//);
  assert.match(identityIndependentStorageMigration, /FROM storage\.objects AS o/);
  assert.match(identityIndependentStorageMigration, /o\.owner_id = NEW\.author_id::text/);
  assert.match(identityIndependentStorageMigration, /Mnemonic image must be uploaded by its author account/);
  assert.match(identityIndependentStorageMigration, /NEW\.image_path IS NOT DISTINCT FROM OLD\.image_path/);
  assert.doesNotMatch(identityIndependentStorageMigration, /UPDATE\s+storage\.objects/i);
});

test("submission validates image ownership, scans locally, and keeps image posts pending for human approval", () => {
  assert.match(cloud, /if \(!user\?\.id\) throw new Error\('Sign in with Google before submitting a mnemonic\.'/);
  assert.match(cloud, /client\.functions\.invoke\('submit-mnemonic'/);
  assert.match(cloud, /imagePath: newImagePath \|\| undefined/);
  assert.match(cloud, /if \(newImagePath\) await removeImage\(newImagePath\)/);
  assert.match(submit, /safeNewUploadPath/);
  assert.match(submit, /admin\.schema\("storage"\)\.from\("objects"\)/);
  assert.match(submit, /\.eq\("owner_id", user\.id\)/);
  assert.match(submit, /isExistingImageOnOwnPost/);
  assert.match(submit, /imagePath\.includes\("\.\."\)/);
  assert.match(submit, /admin\.storage\.from\("medhooks-images"\)\.download\(imagePath\)/);
  assert.match(submit, /inspectImageOcr\(fileBytes, imageMime, imageDimensions\)/);
  assert.match(submit, /inspectImagePerceptualFingerprint\(fileBytes, imageMime/);
  assert.match(submit, /imagePiiPolicyModuleStatus\(imageOcrScreening\.text_pii\?\.status\)/);
  assert.match(submit, /id: "image_ocr"/);
  assert.match(submit, /id: "image_text_pii"/);
  assert.match(submit, /id: "image_nontext_pii"/);
  assert.match(submit, /id: "image_layout"/);
  assert.match(submit, /id: "image_perceptual_duplicate"/);
  assert.match(submit, /shouldAutoPublishSubmission\(\{ imagePath, safetyClear, policyScreening \}\)/);
  assert.match(submit, /const status = autoPublish \? "published" : "pending_review"/);
  assert.match(submit, /image_path: imagePath/);
});

test("moderator-only queue and private image preview use short-lived signed URLs", () => {
  assert.match(cloud, /async function getModeratorQueue\(\)/);
  assert.match(cloud, /async function getModeratorMnemonic\(id\)/);
  assert.match(cloud, /if \(!identity\.user \|\| !\['moderator', 'admin'\]\.includes\(identity\.role\?\.role\)/);
  assert.match(cloud, /createSignedUrl\([\s\S]*?getImagePreviewSignedUrlTtlSeconds\(rawStatus\)/);
  assert.match(previewPolicy, /PRIVATE_IMAGE_SIGNED_URL_TTL_SECONDS = 300/);
  assert.match(previewPolicy, /status === "published"[\s\S]*?PUBLISHED_IMAGE_SIGNED_URL_TTL_SECONDS[\s\S]*?:\s*PRIVATE_IMAGE_SIGNED_URL_TTL_SECONDS/);
  assert.match(html, /Image evidence & privacy checks/);
  assert.match(html, /OCR text is not retained or displayed/);
  assert.match(html, /no-match is not proof of originality or privacy clearance/);
});
