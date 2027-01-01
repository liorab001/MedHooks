import { Image } from "jsr:@matmen/imagescript@4.6.0";
import * as ZXingModule from "npm:@zxing/library@0.23.0";
import { BARCODE_MATRIX_PNG_BASE64 } from "./edge-runtime-image-smoke/fixtures/barcode-matrix-png.mjs";

const ZXing = (ZXingModule as any).default || ZXingModule;
const {
  BarcodeFormat,
  BinaryBitmap,
  DecodeHintType,
  HybridBinarizer,
  MultiFormatReader,
  RGBLuminanceSource,
} = ZXing;

const expectedFormats: Record<string, number> = {
  UPC_A: BarcodeFormat.UPC_A,
  UPC_E: BarcodeFormat.UPC_E,
  EAN_8: BarcodeFormat.EAN_8,
  EAN_13: BarcodeFormat.EAN_13,
  CODE_39: BarcodeFormat.CODE_39,
  CODE_93: BarcodeFormat.CODE_93,
  CODE_128: BarcodeFormat.CODE_128,
  CODABAR: BarcodeFormat.CODABAR,
  ITF: BarcodeFormat.ITF,
  DATA_MATRIX: BarcodeFormat.DATA_MATRIX,
  AZTEC: BarcodeFormat.AZTEC,
  PDF_417: BarcodeFormat.PDF_417,
};

const expectedNames = Object.keys(expectedFormats);
const fixtureEntries = Object.entries(BARCODE_MATRIX_PNG_BASE64);

function decodeStatus(
  luminances: Uint8ClampedArray,
  width: number,
  height: number,
  possibleFormats: number[],
): { status: "detected" | "no_match" | "incomplete"; detected_format?: string } {
  const reader = new MultiFormatReader();
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, possibleFormats);
  hints.set(DecodeHintType.TRY_HARDER, true);
  reader.setHints(hints);

  try {
    const source = new RGBLuminanceSource(luminances, width, height);
    const binary = new BinaryBitmap(new HybridBinarizer(source));
    const decoded = reader.decodeWithState(binary);
    return {
      status: "detected",
      detected_format: String(decoded.getBarcodeFormat()),
    };
  } catch (error) {
    const errorName = error && typeof error === "object"
      ? ((error as { name?: string }).name ||
        (error as { constructor?: { name?: string } }).constructor?.name)
      : "";
    if (errorName === "NotFoundException") return { status: "no_match" };
    return { status: "incomplete" };
  } finally {
    reader.reset();
  }
}

if (fixtureEntries.length !== expectedNames.length ||
    expectedNames.some((name) => !(name in BARCODE_MATRIX_PNG_BASE64))) {
  throw new Error("Barcode fixture set does not match the expected 12-format matrix.");
}

let decodedPngCount = 0;
for (const [format, base64] of fixtureEntries) {
  if (!(format in expectedFormats) || typeof base64 !== "string" || !base64.length) {
    throw new Error("Barcode fixture manifest contains an invalid entry.");
  }

  const binary = atob(base64);
  const pngBytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const image = await Image.decode(pngBytes);
  if (!Number.isInteger(image.width) || !Number.isInteger(image.height) ||
      image.width < 1 || image.height < 1) {
    throw new Error("A generated barcode PNG has invalid dimensions.");
  }

  const pixels = new Uint8Array(image.bitmap);
  const luminances = new Uint8ClampedArray(image.width * image.height);
  for (let pixel = 0; pixel < image.width * image.height; pixel++) {
    const offset = pixel * 4;
    luminances[pixel] = Math.round(
      pixels[offset] * 0.299 + pixels[offset + 1] * 0.587 + pixels[offset + 2] * 0.114,
    );
  }

  // This mirrors the production all-format reader hint set and conversion.
  // The expected-format-only run helps separate fixture generation from
  // multi-format reader selection. Never inspect, log, or return decoded text.
  const allFormats = decodeStatus(
    luminances,
    image.width,
    image.height,
    Object.values(expectedFormats),
  );
  const expectedOnly = decodeStatus(
    luminances,
    image.width,
    image.height,
    [expectedFormats[format]],
  );

  console.log("BARCODE_FIXTURE_DIAGNOSTIC " + JSON.stringify({
    format,
    width: image.width,
    height: image.height,
    all_formats: allFormats,
    expected_only: expectedOnly,
  }));
  decodedPngCount++;
}

console.log(JSON.stringify({
  diagnostic: "local-barcode-fixture-v1",
  fixture_count: fixtureEntries.length,
  png_decode_count: decodedPngCount,
  note: "ZXing output contains status and symbology only; decoded text is never read, logged or retained.",
}));

if (decodedPngCount !== expectedNames.length) {
  throw new Error("Not all synthetic barcode PNG fixtures decoded as images.");
}

// Generate alternate UPC-E and Code 93 symbols to distinguish fixture input/options
// from ZXing decoder limitations. Only format/status is ever emitted.
const bwipjsModule = await import("npm:bwip-js@4.11.4");
const bwipjs = (bwipjsModule as any).default || bwipjsModule;
const candidateSpecifications = [
  { label: "upce-seven-digit", format: "UPC_E", bcid: "upce", text: "0123456" },
  { label: "upce-explicit-check", format: "UPC_E", bcid: "upce", text: "01234565" },
  { label: "upce-alt-seven-digit", format: "UPC_E", bcid: "upce", text: "0123455" },
  { label: "upce-alt-explicit-check", format: "UPC_E", bcid: "upce", text: "01234558" },
  { label: "upce-compressible-upca", format: "UPC_E", bcid: "upce", text: "042100005264" },
  { label: "code93-default", format: "CODE_93", bcid: "code93", text: "MEDHOOKS123" },
  { label: "code93-explicit-check", format: "CODE_93", bcid: "code93", text: "MEDHOOKS123", includecheck: true },
  { label: "code93-short-alpha", format: "CODE_93", bcid: "code93", text: "CODE93" },
  { label: "code93-short-numeric", format: "CODE_93", bcid: "code93", text: "1234567890" },
] as const;

for (const candidate of candidateSpecifications) {
  try {
    const png = await bwipjs.toBuffer({
      bcid: candidate.bcid,
      text: candidate.text,
      scale: 4,
      height: 20,
      paddingwidth: 24,
      paddingheight: 16,
      backgroundcolor: "FFFFFF",
      barcolor: "000000",
      includetext: false,
      ...( "includecheck" in candidate ? { includecheck: candidate.includecheck } : {}),
    });
    const image = await Image.decode(new Uint8Array(png));
    const pixels = new Uint8Array(image.bitmap);
    const luminances = new Uint8ClampedArray(image.width * image.height);
    for (let pixel = 0; pixel < image.width * image.height; pixel++) {
      const offset = pixel * 4;
      luminances[pixel] = Math.round(
        pixels[offset] * 0.299 + pixels[offset + 1] * 0.587 + pixels[offset + 2] * 0.114,
      );
    }
    const result = decodeStatus(
      luminances,
      image.width,
      image.height,
      [expectedFormats[candidate.format]],
    );
    console.log("BARCODE_CANDIDATE_DIAGNOSTIC " + JSON.stringify({
      label: candidate.label,
      format: candidate.format,
      width: image.width,
      height: image.height,
      status: result.status,
    }));
  } catch {
    console.log("BARCODE_CANDIDATE_DIAGNOSTIC " + JSON.stringify({
      label: candidate.label,
      format: candidate.format,
      status: "generation_or_decode_incomplete",
    }));
  }
}
