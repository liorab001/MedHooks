import { Image } from "jsr:@matmen/imagescript@4.6.0";
import { SYNTHETIC_OCR_PII_IMAGE } from "../tests/fixtures/synthetic-ocr-pii-image.mjs";

const outputPaths = Deno.args;
if (outputPaths.length !== 3) throw new Error("Expected output paths for 1.56MP OCR, 5.05MP OCR and 5.62MP visual fixtures.");

const sourceBytes = Uint8Array.from(atob(SYNTHETIC_OCR_PII_IMAGE.base64), (char) => char.charCodeAt(0));
const source = await Image.decode(sourceBytes);
async function writeScaledFixture(sourceImage: Image, scale: number, kind: string, outputPath: string) {
  const width = sourceImage.width * scale;
  const height = sourceImage.height * scale;
  const output = new Image(width, height);
  const src = sourceImage.bitmap;
  const dst = output.bitmap;
  for (let y = 0; y < height; y++) {
    const sy = Math.floor(y / scale);
    for (let x = 0; x < width; x++) {
      const sx = Math.floor(x / scale);
      const si = (sy * sourceImage.width + sx) * 4;
      const di = (y * width + x) * 4;
      dst[di] = src[si];
      dst[di + 1] = src[si + 1];
      dst[di + 2] = src[si + 2];
      dst[di + 3] = src[si + 3];
    }
  }
  const bytes = await output.encodePNG();
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + 0x8000, bytes.length)));
  }
  await Deno.writeTextFile(outputPath, JSON.stringify({
    kind,
    width,
    height,
    mime: "image/png",
    bytes: bytes.length,
    base64: btoa(binary),
  }));
}

await writeScaledFixture(source, 5, "ocr", outputPaths[0]); // 1.56 MP OCR fixture
await writeScaledFixture(source, 9, "ocr", outputPaths[1]); // 5.05 MP OCR fixture

const visualSource = new Image(520, 300);
visualSource.fill(0xffffffff);
for (let row = 0; row < 9; row++) {
  const y = 28 + row * 28;
  const length = 150 + ((row * 47) % 310);
  for (let py = y; py < y + 4; py++) {
    for (let px = 30; px < 30 + length; px++) visualSource.setPixelAt(px, py, 0x111827ff);
  }
}
for (let row = 0; row < 7; row++) {
  const y = 35 + row * 35;
  const length = 60 + ((row * 31 + 17) % 130);
  for (let py = y; py < y + 3; py++) {
    for (let px = 320; px < 320 + length; px++) visualSource.setPixelAt(px, py, 0x334155ff);
  }
}
for (let cy = 190; cy < 260; cy++) {
  for (let cx = 70; cx < 140; cx++) {
    const dx = cx - 105;
    const dy = cy - 225;
    if (dx * dx + dy * dy < 28 * 28) visualSource.setPixelAt(cx, cy, 0x475569ff);
  }
}
await writeScaledFixture(visualSource, 6, "visual", outputPaths[2]); // 5.62 MP visual fixture
