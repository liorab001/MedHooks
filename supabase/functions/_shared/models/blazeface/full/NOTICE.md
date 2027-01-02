# BlazeFace sparse full-range TFJS model assets

- Model: MediaPipe Face Detection, BlazeFace sparse full-range, version 1.
- Upstream references: https://tfhub.dev/mediapipe/tfjs-model/face_detection/full/1 and https://www.kaggle.com/models/mediapipe/face-detection/tfJs/full/1.
- Runtime adapter: `@tensorflow-models/face-detection@1.0.3` (Apache-2.0).
- Model licence: Apache License 2.0 (Google LLC; see the upstream MediaPipe BlazeFace model card).
- Input: 192×192 RGB float tensor; detector output: 2,304 anchors.
- Assets were obtained from public mirror `Dj-Shortcut/ai-dance-motion-control` at immutable commit `28b4c9165fba2e7f4fba72f4bca8fdb40c22d3ac`. Its NOTICE identifies the files as unmodified upstream TFJS assets fetched 2026-12-12. This records the provenance trail; the mirror is not the upstream publisher.
- Original file checksums were independently recomputed from fetched bytes and match that mirror's published NOTICE:
  - `model.json` (196,835 bytes): `23efcb74f315004e28ae19c19f08cb2cc35837dd6b5f1f18462b54384bec5448`
  - `group1-shard1of1.bin` (1,026,192 bytes): `5c3f885a2fd36cb36a6e8bf96a902d9702d486dc76454536e7c15ba73c4e5b42`
- The weight binary is represented as base64 in `weights-base64.mjs` so it is in the Deno module graph without runtime filesystem reads or network fetches. Decode and verify SHA-256 before constructing a TensorFlow.js IOHandler.
- The full Apache License 2.0 text is retained at `third_party_licenses/MEDIAPIPE-BLAZEFACE-APACHE-2.0.txt`; the corresponding component attribution is listed in the repository `THIRD_PARTY_NOTICES.md`.
- Do not use TFHub/Kaggle URLs at runtime. Asset acquisition is not proof of detector accuracy or production readiness.

Copyright 2021 Google LLC. Licensed under the Apache License, Version 2.0.
