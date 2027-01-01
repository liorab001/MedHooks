# Face-detector positive fixture

- File: `portrait.jpg`, distributed as base64 in `portrait-base64.mjs`.
- Source: `tensorflow/tfjs-models/face-detection/test_data/portrait.jpg`.
- Immutable upstream commit: `c731b9ebbd6f4c9e8bf99b0df76bbdbf9c25b07f`.
- Upstream blob SHA-1: `8a290a969e1a608b5a1268b94d012ae8bb3aedbe`.
- Original bytes: 176,561.
- Independently calculated SHA-256: `a6f11efaa834706db23f275b6115058fa87fc7f14362681e6abe14e82749de3e`.
- Licence: Apache-2.0, from the upstream `tensorflow/tfjs-models` repository; full text is in `LICENSE.apache-2.0.txt`.
- The upstream face-detector TFJS test uses this fixture at 820×1024 and asserts one detected face, a bounding box within 10 px of [292, 106, 526, 339], and six keypoints within 10 px of the published expected coordinates.
- MedHooks uses it only as a deterministic, rights-noted CI fixture. It is not user content and is never sent to an external provider.
