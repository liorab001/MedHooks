import bwipjs from "npm:bwip-js@4.11.4";

const generator = bwipjs as unknown as {
  toSVG: (options: Record<string, unknown>) => string;
};

const specifications = [
  { format: "UPC_A", bcid: "upca", text: "042100005264", height: 16 },
  { format: "UPC_E", bcid: "upce", text: "01234565", height: 16 },
  { format: "EAN_8", bcid: "ean8", text: "96385074", height: 16 },
  { format: "EAN_13", bcid: "ean13", text: "5901234123457", height: 16 },
  { format: "CODE_39", bcid: "code39", text: "MEDHOOKS123", height: 16 },
  { format: "CODE_93", bcid: "code93", text: "MEDHOOKS123", height: 16 },
  { format: "CODE_128", bcid: "code128", text: "MEDHOOKS123", height: 16 },
  { format: "CODABAR", bcid: "rationalizedCodabar", text: "A123456B", height: 16 },
  { format: "ITF", bcid: "interleaved2of5", text: "1234567890", height: 16 },
  { format: "DATA_MATRIX", bcid: "datamatrix", text: "MEDHOOKS123", height: 12 },
  { format: "AZTEC", bcid: "azteccode", text: "MEDHOOKS123", height: 12 },
  { format: "PDF_417", bcid: "pdf417", text: "MEDHOOKS123", height: 12 },
] as const;

const fixtures: Record<string, string> = {};
for (const specification of specifications) {
  const options: Record<string, unknown> = {
    bcid: specification.bcid,
    text: specification.text,
    scale: 3,
    includetext: false,
    paddingwidth: 8,
    paddingheight: 8,
  };
  if ("height" in specification) options.height = specification.height;
  const svg = generator.toSVG(options);
  const dimensions = /viewBox="0 0 ([0-9]+) ([0-9]+)"/.exec(svg);
  if (!dimensions) throw new Error(`Missing SVG viewBox for ${specification.format}`);
  const width = Number(dimensions[1]);
  const height = Number(dimensions[2]);
  fixtures[specification.format] = svg.replace(
    "<svg ",
    `<svg width="${width}" height="${height}" `,
  );
}

const output = [
  `export const BARCODE_MATRIX_SVG = ${JSON.stringify(fixtures)};`,
  `export const BARCODE_MATRIX_FIXTURE_COUNT = ${Object.keys(fixtures).length};`,
  "",
].join("\n");

await Deno.writeTextFile(
  "scripts/edge-runtime-image-smoke/fixtures/barcode-matrix-svg.mjs",
  output,
);
console.log(`Generated ${Object.keys(fixtures).length} independent synthetic barcode SVG fixtures.`);
