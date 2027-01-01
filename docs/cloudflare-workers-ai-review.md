# Cloudflare Workers AI provider assessment for MedHooks

_Last reviewed: 2027-01-01 UTC_  
_Status: Conditional candidate; not connected, enabled, or production-approved._  
_Owner constraint: zero spend. Do not enable a paid Cloudflare plan or add a payment method._

## Executive decision

Cloudflare is an established infrastructure provider with independently audited security controls and a published data-processing addendum. Workers AI offers a recurring free allocation and supports an image-capable Meta Llama model.

**Recommendation:** proceed only with a synthetic/public-domain proof of concept on Cloudflare Workers Free. Do not send live MedHooks user images until the privacy and data-protection gates below have been met. This is an engineering/compliance assessment, not legal advice or a guarantee of GDPR compliance.

The candidate model is `@cf/meta/llama-3.2-11b-vision-instruct`. It supports image reasoning, has a model-page Zero Data Retention marker, and is listed at 4,410 neurons per million input tokens and 61,493 neurons per million output tokens. Cloudflare's 10,000-neuron daily free allowance is shared across Workers AI usage; the actual number of images per day cannot be inferred from the token rates because image tokenization varies.

## 1. Provider trust and security evidence

Cloudflare publishes the following independent assurance information:
- SOC 2 Type II report covering security, confidentiality, and availability controls; report is available through the customer dashboard.
- ISO 27001:2022, ISO 27018:2025, and ISO 27701:2019 certifications. Cloudflare states the scope includes its global cloud platform and subsidiary offices.
- A public Data Processing Addendum (DPA), security measures, and a public subprocessor register.

These are meaningful controls and contract transparency, not a guarantee of zero incidents, continuous availability, error-free processing, or suitability for every class of data. Obtain/review the actual SOC 2 report in the account before any higher-risk use.

## 2. Zero-cost plan and hard budget boundary

Cloudflare's Workers AI pricing page states:
- Workers AI is available on Workers Free and Workers Paid.
- Workers Free includes 10,000 Neurons per day at no charge.
- The allocation resets at 00:00 UTC.
- On Workers Free, exceeding the free allocation causes further operations to fail; it does not automatically move the account onto Workers Paid.
- Workers Paid starts at $5/month and excess usage is charged.

The Workers AI error catalogue identifies code `3036` / HTTP 429 as the daily free-allocation limit being exhausted.

The candidate Llama 3.2 Vision model is not among the models currently listed as requiring a paid billing method. Nevertheless, the exact account entitlement must be confirmed in the new account before use. Do not add a card, choose Workers Paid, enable prepaid AI Gateway credits, or configure another paid route. If Cloudflare requires a payment method for this account/model or the free model becomes unavailable, stop rather than upgrade.

**Required application guardrails:**
- Keep the account on Workers Free.
- Add a MedHooks-side daily request/compute budget materially below the provider ceiling, plus a small per-post output cap.
- Limit retries to transient errors; never retry a daily-quota error.
- Cache complete results by SHA-256 of image bytes and model/policy version.
- Never treat timeouts, 429s, provider errors, or malformed output as a clean result: retain `incomplete` and route to human review.
- Do not use any paid fallback or automatically upgrade.

## 3. Model capability and licence

Cloudflare documents `@cf/meta/llama-3.2-11b-vision-instruct` as supporting visual recognition, image reasoning, captioning, and image question answering. It is marked Vision and Zero Data Retention.

The first use requires accepting Meta's Llama 3.2 Community License and Acceptable Use Policy using the documented agreement flow. Do not send the agreement request on behalf of the owner without explicit approval. The licence includes attribution language for products/services making Llama materials available; the safe product-facing approach is to add a concise "Built with Llama" attribution and identify the model/provider in the AI transparency/policy text. Confirm the exact applicability of the attribution clause to hosted inference before production.

Meta's acceptable-use policy prohibits unauthorized practice of medical/health professions and processing sensitive personal information (including health information) unless the operator has the right to do so under applicable law. MedHooks must use this model only for non-clinical copyright-risk triage; it must not diagnose, advise, assess patients, or make medical accuracy decisions.

## 4. Data protection and EEA transfer assessment

### Positive safeguards
Cloudflare's Workers AI data-usage page says that, for standard stateless inference:
- Inputs and outputs are processed only as needed to provide the service and are not retained after processing, subject to stated exceptions.
- Customer Content processed through Workers AI is not used to train AI models.
- Cloudflare does not make customer content available to other Cloudflare customers.

Operational metadata may be retained (for example account/model identifiers, timestamps, request/response sizes, token/neuron counts, latency, request source, and normalized status/error codes). Customer content can be stored if stateful services are used, such as Cloudflare storage, AI Gateway logging/caching, application logs, or batch features. MedHooks must not enable such stateful content logging/caching for the moderation request.

### Cross-border limitation (material)
Workers AI runs on Cloudflare's global network. Cloudflare's current service subprocessor register lists:
- CoreWeave, Inc. — Workers AI — United States.
- Nebius BV — Workers AI — England.

Cloudflare's Data Localization Suite compatibility table marks Workers AI as **not compatible with Regional Services**. The Customer Metadata Boundary is listed separately; restricting analytics metadata does not make inference EU-only.

Therefore, do not promise EU-only processing or EU data residency for Workers AI. Images may be processed outside the EEA.

### Contractual transfer safeguards
Cloudflare's DPA:
- Is incorporated into Cloudflare's Self-Serve Subscription Agreement and applies when Cloudflare processes personal data as a processor/subprocessor.
- Defines European Data Protection Laws to include the EU GDPR.
- Anticipates processing by Cloudflare and subprocessors outside the EEA.
- Provides EU Standard Contractual Clauses (SCCs) for restricted EU transfers, with the DPA completing the relevant modules and annexes.
- Describes technical/organisational security measures, confidentiality, breach notification, assistance with data-subject requests and deletion/return of personal data after termination (subject to applicable law).

This is a real contractual mechanism for international transfers, but it does not automatically make every MedHooks data use lawful. MedHooks, as the controller (or its responsible operator), remains responsible for identifying its legal basis, documenting the transfer assessment and safeguards, updating the privacy notice/subprocessor disclosure, and handling any special-category data under an applicable Article 9 condition where required. A Czech/EU privacy-law review is needed before sending live personal data at scale.

### Health/patient data rule
MedHooks' existing community policy prohibits patient-identifiable information, clinical records, and confidential institutional material. Preserve that rule.

**Do not send patient-identifiable images, medical records, real patient photographs, labels, names, dates of birth, MRNs, or any special-category health data to Workers AI.** The current deterministic PII detector checks text fields only; it is not an image-OCR/PII preflight. A privacy-safe production rollout therefore requires either:
1. a local OCR/PII preflight with a conservative block/incomplete outcome before any external vision call; or
2. an equivalently reviewed process that reliably excludes personal/special-category content before transmission.

A contributor checkbox alone is not sufficient technical control for inadvertent uploads. The initial proof of concept must use synthetic or public-domain test images only.

## 5. Additional content-rights blocker in Cloudflare's upcoming terms

Cloudflare published a revised Self-Serve Subscription Agreement scheduled to take effect **January 15, 2027** (after this review date). The published revision states that:
- Customer must obtain all necessary rights, releases and permissions to provide Customer Content to Cloudflare, and the content/transfer must comply with applicable law.
- Customer represents that Customer Content does not infringe third-party rights.
- The Free Services restrictions prohibit use to store or transmit HIPAA-defined protected health information without Cloudflare's written consent.

This creates a specific unresolved issue for MedHooks: the intended model is supposed to inspect images that may be unauthorized textbook scans or copied commercial illustrations. Those are exactly the items most likely to raise the non-infringement warranty. An uploader's generic CC BY-SA checkbox or assertion does not prove that the uploader actually had the rights to a copied page.

**Do not send suspected infringing user uploads to Workers AI until Cloudflare or qualified counsel confirms that using Workers AI to perform rights-enforcement/moderation analysis on such content is permitted under the applicable agreement, or a different lawful basis/permission route is established.** This may be a contractual blocker independent of GDPR. POC with synthetic/public-domain examples is unaffected.

The new terms also say no HIPAA-defined PHI may be stored/transmitted through Free Services without written consent. MedHooks already prohibits patient-identifiable information; maintain a hard technical gate so clinical records, patient images and identifiers are not sent.

The revised agreement is not effective until January 15, 2027, but any production rollout after that date must account for it. The exact agreement in force on any account-creation date must be rechecked at acceptance.

## 6. Production acceptance gates

Do not enable the provider in production until every item is satisfied:

1. Owner creates/signs into a Cloudflare account on Workers Free. No payment method, Workers Paid plan, AI Gateway prepaid balance, or paid add-on is activated.
2. Owner reviews and accepts Meta's model licence/AUP and confirms the attribution requirement.
3. Confirm in the dashboard that Llama 3.2 Vision is available to this Free account and that the free 10,000-neuron quota is active. Capture the model-specific account limits.
4. Review the current Cloudflare DPA, self-serve terms, CoreWeave/Nebius subprocessor entries, and any relevant changes in Cloudflare's DPA/subprocessor notices.
5. Update MedHooks' privacy notice to disclose AI-assisted image screening, Cloudflare as processor, international transfers, purposes, retention/no-training commitments, and limitations; confirm the lawful basis and transfer assessment with Czech/EU counsel where needed.
6. Implement local image-derived PII screening before transmission. Until that is available, no live contributor image may be sent.
7. Test only with synthetic/public-domain images: textbook-page-like scan, commercial diagram-like image, original hand-drawn diagram, ordinary educational photograph, ambiguous image, and non-image/bad input. Measure false positives and false negatives and have moderators review outputs.
8. Add server-side daily/per-post caps, SHA-256 caching, no paid fallback, no content logging, no automatic retry after quota errors, and fail-closed `incomplete` status.
9. Keep results advisory only. AI cannot publish, hide, delete, strike, warn, suspend or ban contributors.
10. Add regression tests proving the budget, cache, error behaviour, image-PII gate and human-only moderation authority.
11. Owner explicitly approves the live rollout after reviewing the POC and privacy changes.

## 7. Implementation boundary for the first phase

The first phase is a **non-production POC only**:
- No production API key/secret.
- No live user uploads.
- No production Edge Function deployment.
- No payment details or billing activation.
- No actual external inference request until the owner creates the account, confirms the Free plan and explicitly approves the one-time Meta licence acceptance/request.
- Evaluate synthetic/public-domain images and record model, policy version, prompt version, request counts, neuron consumption, latency, and reviewer decisions. Do not store sensitive image content in test logs.

## Official sources

- Workers AI pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/
- Workers AI model: https://developers.cloudflare.com/workers-ai/models/llama-3.2-11b-vision-instruct/
- Llama Vision tutorial and licence agreement flow: https://developers.cloudflare.com/workers-ai/guides/tutorials/llama-vision-tutorial/
- Workers AI data use: https://developers.cloudflare.com/workers-ai/platform/data-usage/
- Cloudflare DPA: https://www.cloudflare.com/cloudflare-customer-dpa/
- Cloudflare Workers AI subprocessors: https://www.cloudflare.com/gdpr/subprocessors/cloudflare-services/
- Cloudflare announced the Self-Serve Subscription Agreement update effective January 15, 2027: https://blog.cloudflare.com/terms-and-privacy-policy-update/
- Published revised Self-Serve Subscription Agreement: https://www.cloudflare.com/terms-update/
- Cloudflare Data Localization Suite compatibility: https://developers.cloudflare.com/data-localization/compatibility/
- Cloudflare SOC 2: https://www.cloudflare.com/trust-hub/compliance-resources/soc-2/
- Cloudflare ISO certifications: https://www.cloudflare.com/trust-hub/compliance-resources/iso-certifications/
- Meta Llama 3.2 licence: https://github.com/meta-llama/llama-models/blob/main/models/llama3_2/LICENSE
- Meta Llama 3.2 Acceptable Use Policy: https://github.com/meta-llama/llama-models/blob/main/models/llama3_2/USE_POLICY.md
