import * as tf from "npm:@tensorflow/tfjs-core@4.22.0";
import "npm:@tensorflow/tfjs-backend-cpu@4.22.0";
import { load as loadTfjsFaceDetector } from "npm:@tensorflow-models/face-detection@1.0.3/dist/tfjs/detector.js";
// Import the TFJS detector implementation directly. The package root statically
// loads its unused MediaPipe runtime and large WASM assets even though production
// uses only the local TFJS model. This keeps the exact detector/model without the
// unused MediaPipe bundle or any remote model loader.
import { BLAZEFACE_FULL_MODEL_JSON } from "./models/blazeface/full/model-json.mjs";
import { BLAZEFACE_FULL_WEIGHTS_BASE64 } from "./models/blazeface/full/weights-base64.mjs";

export const IMAGE_FACE_DETECTOR_VERSION = "blazeface-full-tfjs-v1.0.0";
const EXPECTED_MODEL_SHA256 = "23efcb74f315004e28ae19c19f08cb2cc35837dd6b5f1f18462b54384bec5448";
const EXPECTED_WEIGHTS_SHA256 = "5c3f885a2fd36cb36a6e8bf96a902d9702d486dc76454536e7c15ba73c4e5b42";
const EXPECTED_WEIGHTS_BYTES = 1_026_192;
// The caller downsizes the longest edge to 1024px; accept the exact square boundary.
const MAX_FACE_INPUT_PIXELS = 1024 * 1024;

let detectorPromise: Promise<any> | null = null;
let detectorFailure: { stage: string; error_class: string } | null = null;

function bytesFromBase64(value: string): Uint8Array {
  const normalized = value.replace(/\s/g, "");
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", buffer));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function loadDetector() {
  let stage = "model_checksum";
  try {
  const modelBytes = new TextEncoder().encode(BLAZEFACE_FULL_MODEL_JSON);
  if (await sha256Hex(modelBytes) !== EXPECTED_MODEL_SHA256) {
    throw new Error("Local face model topology checksum mismatch.");
  }

  stage = "model_metadata";
  const model = JSON.parse(BLAZEFACE_FULL_MODEL_JSON);
  if (model.format !== "graph-model" ||
      model.signature?.inputs?.input?.tensorShape?.dim?.[1]?.size !== "192" ||
      model.signature?.inputs?.input?.tensorShape?.dim?.[2]?.size !== "192" ||
      model.signature?.outputs?.["Identity:0"]?.tensorShape?.dim?.[1]?.size !== "2304" ||
      !Array.isArray(model.weightsManifest) || model.weightsManifest.length !== 1 ||
      model.weightsManifest[0]?.paths?.length !== 1 ||
      model.weightsManifest[0]?.paths?.[0] !== "group1-shard1of1.bin") {
    throw new Error("Local face model metadata is unexpected.");
  }

  stage = "weights_checksum";
  const weightBytes = bytesFromBase64(BLAZEFACE_FULL_WEIGHTS_BASE64);
  if (weightBytes.byteLength !== EXPECTED_WEIGHTS_BYTES ||
      await sha256Hex(weightBytes) !== EXPECTED_WEIGHTS_SHA256) {
    throw new Error("Local face model weights checksum mismatch.");
  }

  stage = "backend_setup";
  if (!await tf.setBackend("cpu")) throw new Error("TensorFlow.js CPU backend unavailable.");
  await tf.ready();
  if (tf.getBackend() !== "cpu") throw new Error("TensorFlow.js selected an unexpected backend.");

  stage = "graph_model_load";
  const weightData = weightBytes.buffer.slice(
    weightBytes.byteOffset,
    weightBytes.byteOffset + weightBytes.byteLength,
  ) as ArrayBuffer;
  const localHandler = {
    load: async () => ({
      modelTopology: model.modelTopology,
      weightSpecs: model.weightsManifest.flatMap((group: any) => group.weights),
      weightData,
      format: model.format,
      generatedBy: model.generatedBy,
      convertedBy: model.convertedBy,
    }),
  };

  return await loadTfjsFaceDetector({
    runtime: "tfjs",
    modelType: "full",
    maxFaces: 1,
    detectorModelUrl: localHandler,
  });
  } catch (error) {
    detectorFailure = {
      stage,
      error_class: error && typeof error === "object" && "name" in error
        ? String((error as { name?: unknown }).name || "Error")
        : "Error",
    };
    throw error;
  }
}

async function getDetector() {
  if (detectorFailure) throw new Error("Local face detector is unavailable for this worker.");
  if (!detectorPromise) {
    detectorPromise = loadDetector().catch((error) => {
      detectorPromise = null;
      throw error;
    });
  }
  return await detectorPromise;
}

/**
 * Detect face presence from an RGBA image buffer. Only a boolean presence
 * signal escapes; boxes, keypoints, pixels and embeddings are never returned.
 * A negative is deliberately unverified until independent recall evaluation passes.
 */
export async function inspectImageFacePresence(
  rgba: Uint8Array,
  width: number,
  height: number,
): Promise<{ status: "detected" | "no_match_unverified" | "incomplete"; elapsed_ms: number; raw_face_data_retained: false }> {
  const started = performance.now();
  let input: tf.Tensor3D | null = null;
  try {
    if (!(rgba instanceof Uint8Array) || !Number.isInteger(width) || !Number.isInteger(height) ||
        width < 1 || height < 1 || width * height > MAX_FACE_INPUT_PIXELS ||
        rgba.byteLength !== width * height * 4) {
      return { status: "incomplete", elapsed_ms: Math.round(performance.now() - started), raw_face_data_retained: false };
    }
    const rgb = new Uint8Array(width * height * 3);
    for (let source = 0, target = 0; source < rgba.length; source += 4) {
      rgb[target++] = rgba[source];
      rgb[target++] = rgba[source + 1];
      rgb[target++] = rgba[source + 2];
    }
    input = tf.tensor3d(rgb, [height, width, 3], "int32");
    const detector = await getDetector();
    const faces = await detector.estimateFaces(input);
    const detected = Array.isArray(faces) && faces.length > 0;
    // Do not return or retain detector geometry/keypoints.
    if (Array.isArray(faces)) faces.length = 0;
    return {
      status: detected ? "detected" : "no_match_unverified",
      elapsed_ms: Math.round(performance.now() - started),
      raw_face_data_retained: false,
    };
  } catch {
    return { status: "incomplete", elapsed_ms: Math.round(performance.now() - started), raw_face_data_retained: false };
  } finally {
    input?.dispose();
  }
}

/** Synthetic CI hook: initialize and checksum the fully local detector without image input. */
export async function verifyOfflineFaceDetector() {
  const started = performance.now();
  try {
    await getDetector();
    return {
      status: "ready" as const,
      version: IMAGE_FACE_DETECTOR_VERSION,
      backend: tf.getBackend(),
      model_sha256: EXPECTED_MODEL_SHA256,
      weights_sha256: EXPECTED_WEIGHTS_SHA256,
      weights_bytes: EXPECTED_WEIGHTS_BYTES,
      elapsed_ms: Math.round(performance.now() - started),
      network_model_fetches: 0,
      failure_stage: null,
      failure_class: null,
    };
  } catch {
    return {
      status: "incomplete" as const,
      version: IMAGE_FACE_DETECTOR_VERSION,
      backend: tf.getBackend(),
      elapsed_ms: Math.round(performance.now() - started),
      network_model_fetches: 0,
      failure_stage: detectorFailure?.stage ?? "unknown",
      failure_class: detectorFailure?.error_class ?? "Error",
    };
  }
}

/**
 * Independently verify the upstream TFJS portrait fixture against its published
 * full-range expected box/keypoints. Only the aggregate pass signal escapes.
 */
export async function verifyKnownPortraitFixture(
  rgba: Uint8Array,
  width: number,
  height: number,
): Promise<{ status: "detected" | "no_match_unverified" | "incomplete"; expected_fixture_match: boolean; elapsed_ms: number; raw_face_data_retained: false }> {
  const started = performance.now();
  let input: tf.Tensor3D | null = null;
  try {
    if (!(rgba instanceof Uint8Array) || !Number.isInteger(width) || !Number.isInteger(height) ||
        width < 1 || height < 1 || width * height > MAX_FACE_INPUT_PIXELS || rgba.byteLength !== width * height * 4) {
      return { status: "incomplete", expected_fixture_match: false, elapsed_ms: Math.round(performance.now() - started), raw_face_data_retained: false };
    }
    const rgb = new Uint8Array(width * height * 3);
    for (let source = 0, target = 0; source < rgba.length; source += 4) {
      rgb[target++] = rgba[source];
      rgb[target++] = rgba[source + 1];
      rgb[target++] = rgba[source + 2];
    }
    input = tf.tensor3d(rgb, [height, width, 3], "int32");
    const detector = await getDetector();
    const faces = await detector.estimateFaces(input);
    const expectedBox = { xMin: 292, xMax: 526, yMin: 106, yMax: 339, width: 234, height: 233 };
    const expectedKeypoints = [[363, 181], [455, 181], [413, 233], [411, 278], [306, 204], [499, 207]];
    const face = Array.isArray(faces) && faces.length === 1 ? faces[0] : null;
    const near = (actual: number, expected: number) => Number.isFinite(actual) && Math.abs(actual - expected) <= 10;
    const boxMatch = !!face && Object.entries(expectedBox).every(([key, value]) => near((face.box as any)[key], value));
    const keypointsMatch = !!face && Array.isArray(face.keypoints) && face.keypoints.length === 6 &&
      face.keypoints.every((point: { x: number; y: number }, index: number) =>
        near(point.x, expectedKeypoints[index][0]) && near(point.y, expectedKeypoints[index][1]));
    const detected = Array.isArray(faces) && faces.length > 0;
    if (Array.isArray(faces)) faces.length = 0;
    return {
      status: detected ? "detected" : "no_match_unverified",
      expected_fixture_match: boxMatch && keypointsMatch,
      elapsed_ms: Math.round(performance.now() - started),
      raw_face_data_retained: false,
    };
  } catch {
    return { status: "incomplete", expected_fixture_match: false, elapsed_ms: Math.round(performance.now() - started), raw_face_data_retained: false };
  } finally {
    input?.dispose();
  }
}
