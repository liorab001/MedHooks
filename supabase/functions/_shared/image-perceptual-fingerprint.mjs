export const IMAGE_PERCEPTUAL_FINGERPRINT_VERSION = "image-perceptual-phash-dhash-v1.0.0";

const REGIONS = [
  { name: "full", x: 0, y: 0, width: 1, height: 1 },
  { name: "center80", x: 0.1, y: 0.1, width: 0.8, height: 0.8 },
  { name: "left80", x: 0, y: 0.1, width: 0.8, height: 0.8 },
  { name: "right80", x: 0.2, y: 0.1, width: 0.8, height: 0.8 },
  { name: "top80", x: 0.1, y: 0, width: 0.8, height: 0.8 },
  { name: "bottom80", x: 0.1, y: 0.2, width: 0.8, height: 0.8 },
];
const DCT_COS = Array.from({ length: 8 }, (_, frequency) =>
  Array.from({ length: 32 }, (_, position) =>
    Math.cos(((2 * position + 1) * frequency * Math.PI) / 64)
  )
);

function sampleGray(bitmap, width, height, region, sampleWidth, sampleHeight) {
  const startX = Math.floor(region.x * width);
  const startY = Math.floor(region.y * height);
  const regionWidth = Math.max(1, Math.floor(region.width * width));
  const regionHeight = Math.max(1, Math.floor(region.height * height));
  const values = new Float64Array(sampleWidth * sampleHeight);
  for (let y = 0; y < sampleHeight; y++) {
    const sourceY = Math.min(height - 1, startY + Math.floor((y + 0.5) * regionHeight / sampleHeight));
    for (let x = 0; x < sampleWidth; x++) {
      const sourceX = Math.min(width - 1, startX + Math.floor((x + 0.5) * regionWidth / sampleWidth));
      const offset = (sourceY * width + sourceX) * 4;
      const red = bitmap[offset];
      const green = bitmap[offset + 1];
      const blue = bitmap[offset + 2];
      const alpha = bitmap[offset + 3] / 255;
      const luminance = 0.299 * red + 0.587 * green + 0.114 * blue;
      values[y * sampleWidth + x] = luminance * alpha + 255 * (1 - alpha);
    }
  }
  return values;
}

function computeDHash(bitmap, width, height, region) {
  // 65x64 samples produce 4096 gradient bits, preserving fine text/diagram
  // detail while multi-crop pHash handles larger resize/crop invariance.
  const values = sampleGray(bitmap, width, height, region, 65, 64);
  let hash = 0n;
  let bit = 0n;
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      if (values[y * 65 + x] > values[y * 65 + x + 1]) hash |= 1n << bit;
      bit++;
    }
  }
  return hash.toString(16).padStart(1024, "0");
}

function computePHash(bitmap, width, height, region) {
  const values = sampleGray(bitmap, width, height, region, 32, 32);
  const coefficients = [];
  for (let vertical = 0; vertical < 8; vertical++) {
    for (let horizontal = 0; horizontal < 8; horizontal++) {
      if (vertical === 0 && horizontal === 0) continue;
      let coefficient = 0;
      for (let y = 0; y < 32; y++) {
        const verticalWeight = DCT_COS[vertical][y];
        const rowOffset = y * 32;
        for (let x = 0; x < 32; x++) {
          coefficient += values[rowOffset + x] * DCT_COS[horizontal][x] * verticalWeight;
        }
      }
      coefficients.push({ vertical, horizontal, coefficient });
    }
  }
  const sorted = coefficients.map(item => item.coefficient).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  let hash = 0n;
  let bit = 0n;
  for (const item of coefficients) {
    if (item.coefficient > median) hash |= 1n << bit;
    bit++;
  }
  return hash.toString(16).padStart(16, "0");
}

export function createImagePerceptualFingerprint({ bitmap, width, height } = {}) {
  if (!ArrayBuffer.isView(bitmap) || bitmap.length !== width * height * 4 ||
      !Number.isInteger(width) || !Number.isInteger(height) || width < 8 || height < 8 ||
      width * height > 6_000_000) {
    return { status: "incomplete", version: IMAGE_PERCEPTUAL_FINGERPRINT_VERSION, hashes: [], reason: "Decoded pixel data is unavailable or outside configured bounds." };
  }
  const hashes = REGIONS.map(region => ({
    region: region.name,
    phash: computePHash(bitmap, width, height, region),
    dhash: computeDHash(bitmap, width, height, region),
  }));
  return {
    status: "complete",
    version: IMAGE_PERCEPTUAL_FINGERPRINT_VERSION,
    algorithm: "64-bit DCT pHash + 4096-bit dHash across full and overlapping crop windows",
    width,
    height,
    pixel_count: width * height,
    hashes,
  };
}

function hammingDistance(hexA, hexB) {
  if (typeof hexA !== "string" || typeof hexB !== "string" ||
      hexA.length !== hexB.length || hexA.length % 2 !== 0 ||
      !/^[0-9a-f]+$/i.test(hexA) || !/^[0-9a-f]+$/i.test(hexB)) return 257;
  let bits = BigInt("0x" + hexA) ^ BigInt("0x" + hexB);
  let count = 0;
  while (bits) {
    bits &= bits - 1n;
    count++;
  }
  return count;
}

export function compareImagePerceptualFingerprints(a, b, {
  maxPHashDistance = 4,
  maxDHashDistance = 800,
} = {}) {
  if (a?.status !== "complete" || b?.status !== "complete" ||
      a?.version !== IMAGE_PERCEPTUAL_FINGERPRINT_VERSION ||
      b?.version !== IMAGE_PERCEPTUAL_FINGERPRINT_VERSION ||
      !Array.isArray(a.hashes) || !Array.isArray(b.hashes)) {
    return { match: false, status: "incomplete", best: null };
  }
  let best = null;
  for (const left of a.hashes) {
    for (const right of b.hashes) {
      const pHashDistance = hammingDistance(left.phash, right.phash);
      // The short pHash is a cheap coarse gate. Avoid expensive 4096-bit
      // dHash comparisons unless the low-frequency structure is already close.
      if (pHashDistance > maxPHashDistance) continue;
      const dHashDistance = hammingDistance(left.dhash, right.dhash);
      const score = pHashDistance + dHashDistance;
      if (!best || score < best.score) {
        best = {
          source_region: left.region,
          candidate_region: right.region,
          p_hash_distance: pHashDistance,
          d_hash_distance: dHashDistance,
          score,
        };
      }
    }
  }
  const match = Boolean(best && best.d_hash_distance <= maxDHashDistance);
  return {
    match,
    status: "complete",
    best,
    thresholds: { max_p_hash_distance: maxPHashDistance, max_d_hash_distance: maxDHashDistance },
  };
}
