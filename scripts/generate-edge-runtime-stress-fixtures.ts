import { Image } from "jsr:@matmen/imagescript@4.6.0";
import { SYNTHETIC_OCR_PII_IMAGE } from "../tests/fixtures/synthetic-ocr-pii-image.mjs";

const outputPaths = Deno.args;
if (outputPaths.length !== 2) throw new Error("Expected output paths for 1.5MP and 5MP fixtures.");

const source = await Image.decode(SYNTHETIC_OCR_PII_IMAGE);
async function writeScaledFixture(scale: number, outputPath: string) {
  const width = source.width * scale;
  const height = source.height * scale;
  const output = new Image(width, height);
  const src = source.bitmap;
  const dst = output.bitmap;
  for (let y = 0; y < height; y++) {
    const sy = Math.floor(y / scale);
    for (let x = 0; x < width; x++) {
      const sx = Math.floor(x / scale);
      const si = (sy * source.width + sx) * 4;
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
    width,
    height,
    mime: "image/png",
    bytes: bytes.length,
    base64: btoa(binary),
  }));
}

await writeScaledFixture(5, outputPaths[0]); // 1.56 MP
await writeScaledFixture(9, outputPaths[1]); // 5.05 MP
