import { Image } from "jsr:@matmen/imagescript@4.6.0";
import * as qrcodeModule from "npm:qrcode-generator@2.0.4";
const qrcode = ((qrcodeModule as any).default || qrcodeModule) as (typeNumber: number, errorCorrectionLevel: string) => any;
import { inspectImagePerceptualFingerprint } from "../supabase/functions/_shared/image-perceptual-runtime.ts";
import { compareImagePerceptualFingerprints } from "../supabase/functions/_shared/image-perceptual-fingerprint.mjs";

function makePattern(variant = 0) {
  const image = new Image(320, 240);
  image.fill(0xffffffff);
  const shapes = variant === 0
    ? [
      [20, 20, 140, 18, 0x172554ff], [20, 52, 270, 8, 0x111827ff],
      [20, 76, 110, 50, 0x0f766eff], [150, 76, 140, 50, 0x1d4ed8ff],
      [20, 145, 260, 10, 0x111827ff], [20, 170, 190, 10, 0x111827ff],
      [235, 165, 55, 55, 0xb45309ff], [20, 205, 110, 12, 0x111827ff],
    ]
    : [
      [10, 10, 90, 70, 0x7f1d1dff], [120, 10, 180, 30, 0x166534ff],
      [10, 100, 300, 12, 0x111827ff], [10, 125, 70, 80, 0x6b21a8ff],
      [100, 145, 210, 45, 0x0e7490ff], [15, 220, 280, 8, 0x111827ff],
    ];
  for (const [x, y, width, height, color] of shapes) {
    for (let py = y; py < y + height; py++) {
      for (let px = x; px < x + width; px++) image.setPixelAt(px, py, color);
    }
  }
  return image;
}

const originalBytes = await makePattern(0).encodePNG();
const resizedImage = makePattern(0);
const resizedBytes = await resizedImage.resize({ width: 640, height: 480 }).encodeJPEG({ quality: 82 });
const cropSource = await Image.decode(originalBytes);
const croppedImage = new Image(256, 192);
for (let y = 0; y < 192; y++) {
  for (let x = 0; x < 256; x++) croppedImage.setPixelAt(x, y, cropSource.getPixelAt(x + 32, y + 24));
}
const cropPixelSource = cropSource.getPixelAt(32, 24);
const cropPixelCopy = croppedImage.getPixelAt(0, 0);
console.log("Crop pixel equality:", cropPixelSource === cropPixelCopy, cropPixelSource, cropPixelCopy);
const croppedBytes = await croppedImage.encodePNG();
const negativeBytes = await makePattern(1).encodePNG();

function makeTextPage(variant = 0) {
  const image = new Image(400, 560);
  image.fill(0xffffffff);
  // Same page geometry, different synthetic text-line lengths/content.
  for (let row = 0; row < 20; row++) {
    const y = 70 + row * 22;
    const length = variant === 0 ? 300 - ((row * 29) % 115) : 80 + ((row * 43 + 37) % 220);
    for (let py = y; py < y + 3; py++) {
      for (let px = 40; px < 40 + length; px++) image.setPixelAt(px, py, 0x111827ff);
    }
  }
  for (let row = 0; row < 15; row++) {
    const y = 90 + row * 27;
    const length = variant === 0 ? 145 - ((row * 17) % 65) : 45 + ((row * 31 + 19) % 135);
    for (let py = y; py < y + 2; py++) {
      for (let px = 220; px < 220 + length; px++) image.setPixelAt(px, py, 0x111827ff);
    }
  }
  return image;
}
const pageA = await makeTextPage(0).encodePNG();
const pageB = await makeTextPage(1).encodePNG();

const [base, resized, cropped, negative, pageOriginal, pageDifferentText] = await Promise.all([
  inspectImagePerceptualFingerprint(originalBytes, "image/png"),
  inspectImagePerceptualFingerprint(resizedBytes, "image/jpeg"),
  inspectImagePerceptualFingerprint(croppedBytes, "image/webp"),
  inspectImagePerceptualFingerprint(negativeBytes, "image/png"),
  inspectImagePerceptualFingerprint(pageA, "image/png"),
  inspectImagePerceptualFingerprint(pageB, "image/png"),
]);
for (const [name, result] of [["base", base], ["resized", resized], ["cropped", cropped], ["negative", negative]]) {
  if (result.status !== "complete" || !result.fingerprint) throw new Error(`Fingerprint failed for ${name} fixture.`);
  if (result.raw_pixels_retained !== false) throw new Error("Raw pixels must not be retained.");
}
const resizeMatch = compareImagePerceptualFingerprints(base.fingerprint, resized.fingerprint);
const cropMatch = compareImagePerceptualFingerprints(base.fingerprint, cropped.fingerprint);
const negativeMatch = compareImagePerceptualFingerprints(base.fingerprint, negative.fingerprint);
const pageHardNegative = compareImagePerceptualFingerprints(pageOriginal.fingerprint, pageDifferentText.fingerprint);
const skippedPageFingerprint = await inspectImagePerceptualFingerprint(originalBytes, "image/png", {
  layoutMetrics: { page_like_candidate: true },
  dimensions: { width: 320, height: 240 },
});
const skippedPiiFingerprint = await inspectImagePerceptualFingerprint(originalBytes, "image/png", {
  layoutMetrics: { page_like_candidate: false },
  dimensions: { width: 320, height: 240 },
  textPiiStatus: "blocked",
});
const qr = qrcode(0, "M");
qr.addData("DEMO-CODE-12345");
qr.make();
const qrScale = 8;
const qrMargin = 4;
const qrSize = (qr.getModuleCount() + qrMargin * 2) * qrScale;
const qrImage = new Image(qrSize, qrSize);
qrImage.fill(0xffffffff);
for (let row = 0; row < qr.getModuleCount(); row++) {
  for (let col = 0; col < qr.getModuleCount(); col++) {
    if (!qr.isDark(row, col)) continue;
    for (let y = 0; y < qrScale; y++) {
      for (let x = 0; x < qrScale; x++) {
        qrImage.setPixelAt((col + qrMargin) * qrScale + x, (row + qrMargin) * qrScale + y, 0x000000ff);
      }
    }
  }
}
const qrBytes = await qrImage.encodePNG();
const qrScan = await inspectImagePerceptualFingerprint(qrBytes, "image/png", {
  layoutMetrics: { page_like_candidate: false },
  dimensions: { width: qrSize, height: qrSize },
  textPiiStatus: "incomplete",
});
console.log("Perceptual fixture dimensions:", { base: [320, 240], crop: [croppedImage.width, croppedImage.height] });
console.log("Perceptual distances:", {
  resize: resizeMatch.best,
  crop: cropMatch.best,
  negative: negativeMatch.best,
  sameLayoutDifferentText: pageHardNegative.best,
});
if (!resizeMatch.match) throw new Error("Resize/re-encode variant was not matched.");
if (!cropMatch.match) throw new Error("Center-crop/re-encode variant was not matched.");
if (negativeMatch.match) throw new Error("Visually different negative fixture was incorrectly matched.");
if (pageHardNegative.match) throw new Error("Same-layout/different-text page fixture was incorrectly matched.");
if (skippedPageFingerprint.status !== "incomplete" || skippedPageFingerprint.fingerprint !== null) {
  throw new Error("Text-dense page layouts must be excluded from perceptual matching.");
}
if (skippedPiiFingerprint.status !== "incomplete" || skippedPiiFingerprint.fingerprint !== null) {
  throw new Error("OCR-positive PII images must be excluded from perceptual fingerprint storage.");
}
if (qrScan.visual_pii?.status !== "blocked" ||
    !qrScan.visual_pii.signals.some((signal) => signal.category === "qr_code_present")) {
  throw new Error("Synthetic QR code was not flagged by local non-text PII preflight.");
}
if (JSON.stringify(qrScan).includes("DEMO-CODE-12345") || qrScan.visual_pii.raw_payload_retained !== false) {
  throw new Error("QR payload must be discarded and never returned or retained.");
}
console.log("Synthetic image screening POC passed: OCR PII gate, QR payload redaction, resize/re-encode and center-crop matching; hard negatives rejected.");
