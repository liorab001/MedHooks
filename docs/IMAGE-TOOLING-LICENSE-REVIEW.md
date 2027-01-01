# MedHooks image-tooling source and licence review

**Reviewed:** 2027-01-01  
**Scope:** candidate open-source engines discussed in the revised image moderation plan.  
**Decision reference:** DEC-031.  
**Important:** this is engineering due diligence, not a legal opinion, guarantee of non-infringement, or substitute for checking the exact version and all shipped assets at adoption time.

## Summary

The shortlisted software projects are free to obtain and use under permissive open-source licences, subject to licence notices and the conditions below. They do not require a paid API or hosted inference service. "Free/open source" does not mean "no obligations": preserve notices, pin exact versions, inspect bundled binaries/models and transitive dependencies, and do not assume an upstream code licence automatically covers weights, training data, example images, trademarks or external services.

| Component | Role | Licence finding | Current decision |
|---|---|---|---|
| [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) | Local WASM barcode reader; UPC-E candidate | Wrapper MIT; ZXing-C++ and bridge Apache-2.0; Zint BSD-3-Clause | Preferred bounded barcode comparison; not integrated yet |
| [Tesseract.js](https://github.com/naptha/tesseract.js) v7 | OCR comparison engine | Apache-2.0 wrapper; audit matching core/WASM, language data and exact dependency graph | Evaluation-only; not a replacement yet |
| [TensorFlow.js models](https://github.com/tensorflow/tfjs-models) face detection | Existing offline face detector code | Upstream project code Apache-2.0 | Keep current candidate; separately verify exact bundled weights/model provenance |
| [Xberg](https://github.com/xberg-io/xberg/tree/v1.5.5) / `@xberg-io/xberg-wasm@1.5.5` | Existing OCR baseline | Upstream repository MIT; its OCR bundle carries additional Tesseract/binding notices | Keep pinned baseline and current notice files |

## 1. Barcode: zxing-wasm

**Upstream:** https://github.com/Sec-ant/zxing-wasm  
**Licence components disclosed by upstream:**
- `zxing-wasm` wrapper-specific code: MIT.
- ZXing-C++: Apache License 2.0.
- `ZXingWasm.cpp` bridge: Apache License 2.0.
- Zint: BSD 3-Clause.

These are permissive licences, not AGPL/LGPL/GPL copyleft licences. They allow redistribution and modification when their respective notice/conditions are followed. Preserve all component copyright and licence texts in MedHooks' third-party notices and in source/binary website distributions. For Apache-2.0 components, retain required notices and mark modified files; do not imply that the licence grants trademarks.

**Technical relevance:** upstream documents Web, Node.js, Bun and Deno support, plus UPC-E and the other formats needed for the current matrix. The `reader` entry avoids bundling writer functionality. It accepts RGBA `ImageData`-shaped input, which can be adapted from the existing local image decoder.

**Critical privacy integration condition:** upstream README documents CDN-backed WASM location resolution by default. A dependency is not local-only merely because its JS package is installed. The POC must ship the exact WASM binary with MedHooks, configure the package to load those local bytes (e.g. supported `wasmBinary` / `instantiateWasm` path for the pinned build), block outbound HTTP(S) during import and decode, and verify the WASM hash. Do not accept the default CDN path. Discard `ReadResult.text` immediately at the adapter boundary; only return an allowed format/presence category. Never log, store or return decoded barcode/QR payloads.

**Conclusion:** suitable for a no-cost self-hosted POC and likely redistribution with the above notices. It is not approved for production until the exact pinned package, WASM build, component notices, Deno Edge compatibility, resource consumption and no-network proof pass.

Sources:
- https://github.com/Sec-ant/zxing-wasm
- https://github.com/Sec-ant/zxing-wasm/blob/main/src/cpp/LICENSE
- https://github.com/Sec-ant/zxing-wasm/blob/main/README.md

## 2. OCR: Tesseract.js v7

**Upstream:** https://github.com/naptha/tesseract.js  
**Licence:** Apache License 2.0 for the Tesseract.js project. The project uses `tesseract.js-core` for the WebAssembly engine; inspect and preserve the exact matching core release notices as well as the chosen traineddata/model files and all runtime dependencies. The English traineddata distribution is also presented under Apache-2.0 in the upstream tessdata_fast repository, but the exact file/revision selected must be verified.

**Technical relevance:** the v7 API exposes confidence and bounding-box information at word/line/paragraph/block levels, which may improve on the current Xberg adapter's lack of usable confidence/element information. This is a reason to benchmark it, not evidence that it is more accurate on MedHooks images.

**Compatibility limitation:** upstream documents browser and Node.js usage; that does not prove Deno or Supabase Edge compatibility. The POC must prove that the worker, core WASM and traineddata all load from local bundled assets, with no CDN/remote traineddata fallback, no network attempts, and bounded time/memory under the hosted Edge Runtime. Do not copy OCR text into logs or retained moderation metadata. Return only redacted PII categories, confidence bands/aggregate geometry and review signals.

**Conclusion:** open-source/permissively licensed evaluation candidate; not yet an approved dependency or production replacement. Adoption requires a lockfile/transitive licence scan and a tested third-party notices update.

Sources:
- https://github.com/naptha/tesseract.js
- https://github.com/naptha/tesseract.js/blob/master/LICENSE.md
- https://github.com/naptha/tesseract.js-core
- https://github.com/tesseract-ocr/tessdata_fast

## 3. Face: current TensorFlow.js detector

**Upstream code:** https://github.com/tensorflow/tfjs-models  
**Licence:** repository code is Apache License 2.0. That is a permissive open-source licence and supports redistribution when its conditions are met.

**Important distinction:** the face-detection JS package licence does not by itself prove the licence or provenance of the exact model JSON and weight shards bundled in MedHooks. Treat code and checkpoint as separate assets. Before redistributing or deploying a specific model version, record:
- exact upstream model name and immutable revision/URL;
- model-card or dataset/training provenance, where documented;
- explicit licence/redistribution terms for JSON and every weight shard;
- SHA-256 of every bundled asset;
- any additional notices.

Do not infer that a pretrained model is clear for website redistribution solely from the npm package's Apache-2.0 metadata. The existing offline, local-IOHandler approach is still preferred to a remote hosted detector, but keep the detector's negative result unverified until evaluation passes.

**Conclusion:** keep the existing TFJS candidate for now; no new detector switch is approved by this review. Model-weight provenance remains an adoption/deployment gate.

Sources:
- https://github.com/tensorflow/tfjs-models
- https://github.com/tensorflow/tfjs-models/blob/master/LICENSE

## 4. Existing baseline: Xberg OCR

**Pinned package:** `@xberg-io/xberg-wasm@1.5.5`  
**Upstream:** https://github.com/xberg-io/xberg/tree/v1.5.5  
The upstream repository is MIT-licensed, but the WASM OCR build bundles or incorporates other components. MedHooks' existing `THIRD_PARTY_NOTICES.md` records Xberg's OCR bundle, `xberg-tesseract` MIT, `tesseract-rs` binding MIT and Tesseract OCR Apache-2.0 notices. Preserve those notices; do not simplify this package to a single MIT attribution. The package is already used locally and has a verified no-network OCR-only proof. Keep it as the baseline until the Tesseract.js comparison is complete.

## 5. Candidates not approved

| Candidate | Licence/uncertainty | Decision |
|---|---|---|
| [@undecaf/zbar-wasm](https://github.com/undecaf/zbar-wasm) | LGPL-2.1; copyleft obligations require separate legal/distribution analysis | Do not select for this plan |
| [Scribe.js](https://github.com/scribeocr/scribe.js) | AGPL-3.0 | Do not select without explicit owner/legal approval |
| [OpenCV Zoo YuNet](https://github.com/opencv/opencv_zoo) | Code/model-weight and training-data provenance must be separated; do not assume repository-level code licence clears model weights | Not selected pending exact asset-rights proof |
| Older standalone `@tensorflow-models/blazeface@0.1.0` | Apache-2.0 code but a different/deprecated model path; no measured advantage over current full-range face detection | No switch planned |

## 6. Website redistribution checklist

Before shipping any new component:
1. Pin exact npm package version and integrity hash; pin the source tag/commit for review.
2. Inspect all direct and transitive runtime packages, not just development dependencies. Generate a licence inventory from the resolved lockfile.
3. Inspect WASM files, model checkpoints, language data, fonts, sample images and downloaded assets separately; record provenance and hashes.
4. Preserve full MIT/Apache/BSD licence and copyright notices in `THIRD_PARTY_NOTICES.md` and any required distribution locations. For Apache-2.0, preserve NOTICE material when supplied and identify modifications.
5. Remove external asset fallback: bundle the exact WASM/weights/traineddata and assert zero outbound requests in cold import and inference.
6. Do not use third-party trademarks/logos as if endorsed. Factual attribution to identify a dependency is acceptable under normal licence terms; trademarks are not granted by the software licence.
7. Re-run security/dependency review on updates. Do not auto-upgrade pinned inference packages.
8. Keep the app's own open-source licence and notices consistent with any bundled components. Ask counsel to review if a future component is copyleft or has unclear model/data terms.

## Bottom line

- **Good candidate now:** `zxing-wasm` for a local UPC-E-capable decoder POC, subject to offline WASM loading and all notices.
- **Good candidate for a controlled comparison:** Tesseract.js v7, subject to Deno compatibility and exact bundled/transitive licence verification.
- **Keep, but do not overclaim:** the current TFJS face implementation; verify checkpoint/weight rights separately.
- **Do not introduce:** AGPL/LGPL alternatives under the current no-friction/no-cost distribution plan without a separate owner/legal decision.

The projects listed as candidates are free to obtain and permissively open source at the code level where stated; no candidate provides a guarantee that every bundled model/data asset, transitive package or deployment practice is automatically cleared. Final use should follow the exact-version checklist above.
