import init, { WasmExtractInput, WasmExtractionConfig, WasmOcrConfig, extract } from "npm:@xberg-io/xberg-wasm@1.5.5";
import { inspectOcrTextForImagePii } from "../supabase/functions/_shared/image-ocr-screening.mjs";

// Experimental runtime proof only: package is pinned to the published Xberg WASM 1.5.5 release.
// Synthetic, locally generated 1-bit PNG containing fake patient identifiers.
// No real user image or real personal data is used.
const SYNTHETIC_PNG_BASE64 = "iVBORw0KGgoAAAANSUhEUgAAAggAAAB4AQAAAAC/OjcmAAADOElEQVR42u2XP27cRhSHvyEJcAMIIdMLWQK+gMogUMApXPgWyRFcqjCys4gLd/ERnIsYXEeIXeoIlKwiJRmomBWG81Lwz67tRBwhXcBpdjC7+817b34z+D0l/McRsRAWwkL4vxIk74pt0em/YK/UTqH2SnWFRFwbbkRpSeZisA7+pB5XOjTcci/mzRtq4N6HZOFoxhU3TqphzYbUIXsLQGolFTaplRjlWF9wRVk17mGE+Cft+tdrl7YiYuW9NCJWZC1+Le/lG1/K7/LgGLLI0SNSHX8WQDKbhW/69Pf/EGCYHvJo3O2L4TVQBSmqYToyMdP+HzDsSPM5gtRww/CzfbR6NXxVtK8doO/v5girhPYpKWm/kuynDIo9UNsgRa1gCJ54mDm4isAR13OE5BnY8cxST9OXzprsokHFTZKFaNIclfzrfs8Wzm8Bs1qFZHF+dM0HSd1Asc90iB6iHL6Fz7O9fNwLk09insZ4qOgggnC43r2UJYe6bCuMtXMEVfenOejgzhcAvkBfQtflp23QOzmqYa+6BLi+drtiZ4Ck6IoQQnKc7jRbAeg8Coqhmi7niRrjqZ5DrMzJyYMEtXi5hbAQFsJCWAgL4TE9jtK0ulMGeEerJRGl4SVSwDt2s05KPJmY1LEW8UqqzClPKR5xa/FKyGS+O7jDuNEFVdYJgJ88iZ2vQ/mzZG/ZWOCMtLLWlBXuOzrgjNIEVPJH8gIqUBWvTlXvbv+oLKiK6jyAkPtiMr55/vkxFQGEFXoF3PaWfsy+bh6hhxcHLze5IzUQgwgJJoFnw0rqzO7g5L50y/+qyW1fgKZJvhr8YDUZxUBVF6cAF3UUDfu+7tc/BBOuek+r77uhcS4+dbuzhM1F72dza7dxc+g1JQ+OoVfO2U9tUmEUeM3WgC+CCMaNQWfPoxG6vQVwOoDgXh5l2/9fRICNARtSB0t1uID1aOuH6NsQRTVR3R6U430fUSynQ8M2T/iNpobLW4DqaeZ+6HL4Xoc2bOKJhdiRfhRPZrKGF5Ti2MhaPBlxwBuVYE6ma5CvMGiiWSUdx1BKs3aUH8WTVRsfixKRXyQwhqXHWQgLYSEshIWwEBbCY8ffyi3BVf8VsaIAAAAASUVORK5CYII=";

const png = Uint8Array.from(atob(SYNTHETIC_PNG_BASE64), (char) => char.charCodeAt(0));
await init();

const ocr = WasmOcrConfig.default();
ocr.enabled = true;
ocr.backend = "tesseract";
ocr.language = ["eng"];

const config = WasmExtractionConfig.default();
config.ocr = ocr;

const output = await extract(
  WasmExtractInput.fromBytes(png, "image/png", "synthetic-patient-labels.png"),
  config,
);
const result = output?.results?.[0];
const metadata = result?.metadata && typeof result.metadata === "object" ? result.metadata : {};
console.log("OCR result metadata keys:", Object.keys(metadata).sort().join(",") || "(none)");
console.log("OCR result fields:", Object.keys(result ?? {}).sort().join(",") || "(none)");
const recognizedText = String(result?.content ?? "");
if (!recognizedText.trim()) throw new Error("OCR produced no text from the synthetic fixture.");
if (!/MRN/i.test(recognizedText) || !/DOB/i.test(recognizedText)) {
  throw new Error("OCR failed to recognize both synthetic patient-label markers.");
}

const preflight = inspectOcrTextForImagePii({
  status: "complete",
  text: recognizedText,
  confidence: 100,
});
if (preflight.status !== "blocked") {
  throw new Error("OCR-derived PII preflight did not block the synthetic MRN/DOB fixture.");
}
const serialized = JSON.stringify(preflight);
if (/TEST123456|1985-04-12/.test(serialized)) {
  throw new Error("OCR-derived PII values leaked into the returned preflight result.");
}
if (preflight.external_vision_allowed !== false) {
  throw new Error("OCR text preflight must never authorize external vision by itself.");
}

console.log("Synthetic OCR runtime POC passed: MRN/DOB markers recognized and sensitive values redacted.");
