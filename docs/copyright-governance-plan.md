# Copyright governance and implementation plan

**Status:** Approved product direction; implementation backlog only  
**Owner:** Project owner  
**Last updated:** 2027-01-01  
**Related:** DEC-020 (contribution licence), DEC-024 (direct moderator actions), `docs/moderation-policy.md`, `docs/privacy-architecture.md`

## 1. Product principle

MedHooks should be conservative in what it hosts and calm in how it asks students to contribute. Copyright compliance belongs primarily in platform policy, screening, moderation, and a reliable rights-holder process—not in a long upload questionnaire.

**Contributor-facing rule: one confirmation, not a checklist.** Keep the existing single plain-English confirmation that the contributor created the content or has the rights needed to share it under CC BY-SA 4.0. Do not add multiple copyright checkboxes, mandatory source citations, mandatory proof uploads, or a legal questionnaire to ordinary mnemonic submission.

This is consistent with the existing server-enforced licence acceptance in DEC-020. Do not weaken or bypass that server-side enforcement. Do not silently change the licence or treat a casual upload as permission to use third-party material.

## 2. What we learn from Wikimedia

Adapt the lightweight principles, not the scale or legal machinery of the Wikimedia Foundation:

- Community members and volunteer moderators handle routine content concerns.
- Moderators may investigate and act proactively; a student report is not a prerequisite.
- Rights-holders have a clear route to identify the work and the exact material they challenge.
- Formal legal notices are evaluated for completeness and substance; an allegation is not automatically proof.
- Content is restricted or removed when justified, with a record and appropriate contributor notice.
- Repeated, substantiated infringement can lead to proportionate account restrictions.
- Automated tools support triage; they do not make final legal determinations.

References:
- Wikimedia Foundation DMCA Policy: https://foundation.wikimedia.org/wiki/Policy:DMCA_Policy
- Wikimedia Foundation DSA information: https://wikimediafoundation.org/who-we-are/transparency/2025-1/eu-digital-services-act-information/
- Wikimedia Terms of Use, copyright compliance: https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use
- Wikimedia transparency FAQ: https://wikimediafoundation.org/who-we-are/transparency/faq/

MedHooks is a small Czech/EU-based project, not the Wikimedia Foundation. These references are operational precedents, not a conclusion that Wikimedia's legal protections or procedures automatically apply to MedHooks.

## 3. Content rules

### Welcome
- Original mnemonics, explanations, wording, and diagrams created by the contributor.
- Independently written study aids based on facts, concepts, or knowledge learned from textbooks, lectures, and other sources.
- Material whose reuse is permitted by its licence or by documented permission.
- Public-domain material, where that status is reliable and applicable.

### Do not submit
- Scans, photographs, screenshots, or substantial reproductions of textbook pages, question banks, paid courseware, or commercial educational illustrations without permission.
- Third-party images or diagrams merely because they are accessible online, educational, or accompanied by attribution.
- Material whose licence is incompatible with the MedHooks contribution licence, unless an approved legal basis and compatible handling are established.
- Material that has been lightly edited or relabelled but remains a reproduction of protected third-party expression.

Do not assume that medical facts, ideas, methods, short phrases, or a common acronym are protected in the same way as a particular illustration, text passage, or page layout. Assess the actual expression and context. Escalate genuinely uncertain cases rather than asking uploaders to solve legal questions themselves.

## 4. Contributor UX

1. Retain the existing single contribution-licence confirmation and server-side `license_accepted_at` enforcement.
2. Keep the upload flow otherwise short. Do not require a source field or proof-of-rights attachment for ordinary original mnemonics.
3. Keep the detailed explanation in the Terms & Policies / Community Rules area, not as a blocking wall of legal text.
4. If a submission is flagged for review, explain this neutrally: e.g. "This upload needs a quick review before it can be published." Do not accuse the contributor of infringement.
5. If a moderator requests clarification, ask only for information relevant to the specific concern (for example, whether an image is original or where permission/licensing can be verified).

## 5. Prevention and screening

- Screen image uploads for page-like scans, textbook layouts, recognizable commercial educational illustrations, watermarks, and other high-risk signals.
- Screen text for unusually long verbatim passages or likely copied question-bank/courseware content where technically feasible.
- Use known commercial-resource names (including Sketchy Micro/Pharm) as contextual signals, not as automatic infringement verdicts. A mention of a resource in an independently written mnemonic is not itself infringement.
- AI output is a review signal only. It must not automatically declare a legal violation, issue a strike, ban a user, or permanently delete content.
- Avoid broad surveillance or expensive external fingerprinting services. Prefer existing infrastructure and zero-cost checks; obtain owner approval before any paid service or recurring cost.
- Screening must not introduce unnecessary collection of user identity, browsing activity, IP addresses, or device fingerprints. Preserve `docs/privacy-architecture.md`.

## 6. Moderation workflow

Use the existing moderator **Manage posts** workflow and atomic audit mechanism from DEC-024.

For a suspected copyright issue:
1. Open and inspect the exact post and its attached media.
2. Record a concise, specific reason and the evidence or concern; distinguish a suspicion from a confirmed finding.
3. If credible risk warrants immediate restriction, hide the post pending review. Do not leave clearly suspicious page scans publicly available merely because no student reported them.
4. Ask the contributor for focused clarification when it could resolve uncertainty.
5. Decide whether to restore, request a change, keep hidden, or soft-remove the content.
6. Record the decision and notify the contributor where appropriate.

A moderation flag is an internal follow-up marker, not a finding of infringement. A report's disposition remains separate from the post's visibility. Never create a fake community report for a moderator-initiated action.

## 7. Rights-holder complaint route

Provide a clearly discoverable **Copyright concern** route, initially through the existing Report a Post / contact workflow if that can be done without confusing ordinary reports. It should request only what is needed:

- Exact MedHooks post URL or ID.
- Identification of the original work (title, creator/rightsholder, and a link or other useful reference).
- Description of the material being challenged and where it appears in the MedHooks post.
- Contact details for follow-up.
- Whether the requester is the rights-holder or authorized to act for them.

For a formal legal notice, collect the additional declarations and particulars required by the applicable law through a separate process. Do not represent an informal in-app report as a legally sufficient DMCA or EU notice.

Route complaints to a dedicated moderation/legal queue or clearly labelled case type. A human must assess the notice. Where a claim is credible and the risk warrants it, temporarily restrict access while investigating. Where applicable law requires removal, act promptly. Reject or seek clarification on incomplete, misdirected, or unsupported claims as appropriate; do not treat every allegation as conclusive.

Do not publish complainant contact details or confidential evidence. Keep only the minimum case data needed, with a documented retention period. Review the existing report-contact erasure rules before adding any new fields or storage path.

## 8. Contributor notice, review, and repeat infringement

- Give the contributor a concise explanation when content is hidden or removed, unless notice is legally restricted or would create a safety/security concern.
- Provide a practical way to ask for reconsideration and submit relevant permission/licensing context.
- Do not promise automatic restoration or create a legally complex counter-notice mechanism without counsel review.
- Distinguish an ordinary policy correction from a substantiated copyright infringement.
- Apply proportionate consequences based on seriousness, evidence, intent, and history. Repeated substantiated infringement may justify temporary upload restrictions or account suspension/ban.
- Do not implement an automatic three-strike rule. Moderators decide and record each outcome.

## 9. Legal and jurisdictional boundary

Before broad launch, obtain a proportionate review from qualified Czech/EU counsel of:
- MedHooks' legal/operator status and applicable hosting-intermediary rules.
- Digital Services Act applicability, including notice-and-action and any applicable transparency/complaint obligations.
- EU copyright rules relevant to user-uploaded content and the service's classification.
- Whether and how to designate a DMCA agent or maintain a US-facing DMCA process, given the service's jurisdiction, users, hosting and exposure.
- Terms, contributor licence wording, repeat-infringer policy, rights-holder form, takedown/appeal procedure, and data retention.

Do not claim that DMCA safe harbor, DSA hosting exemption, or any other immunity automatically applies. Voluntary screening is not a substitute for legal review, and this document is an engineering/product policy rather than legal advice.

## 10. Implementation phases and acceptance criteria

### Phase A — Policy and documentation
- Keep the single existing licence confirmation.
- Publish concise public-facing copyright guidance and link this internal plan from contributor/moderator documentation.
- Ensure moderator policy distinguishes suspected from confirmed infringement and describes rights-holder escalation.
- Acceptance: no additional upload checkbox or mandatory source field; public rules are understandable; agent instructions point to this plan.

### Phase B — Moderation operations
- Confirm direct moderator actions can flag, hide, restore and soft-remove copyright-suspect posts with reasons.
- Add a copyright-specific reason/category and structured evidence notes only where the current audit/report schema supports them safely.
- Define contributor notice and review templates.
- Acceptance: moderator can act without a student report; action is auditable; report disposition remains independent.

### Phase C — Rights-holder intake
- Add a clear copyright-specific intake path with exact post/work identification and authority/contact details appropriate to the notice type.
- Separate informal community requests from formal legal notices; establish escalation ownership and response tracking.
- Acceptance: a test notice reaches the right queue, can be assessed, and its outcome is recorded without exposing reporter details publicly.

### Phase D — Screening
- Audit current image/text moderation pipeline and identify existing signals before adding new dependencies.
- Add conservative page-scan / known-resource signals and human-review routing where feasible.
- Prefer local deterministic image checks first: inspect bounded PNG tEXt and JPEG comment/EXIF metadata for explicit rights markers, redact raw metadata values, and treat markers only as weak human-review clues. Compare stored SHA-256 image fingerprints across contributors to identify exact byte reuse, while clearly distinguishing reuse from infringement. Keep unsupported, malformed, or unavailable metadata visibly incomplete; do not describe metadata inspection as OCR or visual-content recognition.
- Acceptance: synthetic examples trigger review signals; ordinary original mnemonics and mere resource mentions are not automatically blocked; embedded metadata clues are redacted and advisory; AI cannot independently remove or sanction.

### Phase E — Legal readiness and enforcement
- Complete Czech/EU counsel review; decide whether a US DMCA agent/process is appropriate.
- Finalize retention, contributor notice, reconsideration and repeat-infringer handling.
- Acceptance: documented owner-approved legal process and operational owner; no claim of safe-harbor status without counsel review.

## 11. Non-goals

- No ten-box upload questionnaire.
- No mandatory source citation or permission document for every ordinary mnemonic.
- No automatic copyright verdict, strike, ban, or permanent deletion by AI.
- No blanket ban on mentioning or learning from commercial textbooks/resources.
- No expensive paid copyright-detection subscription without explicit approval.
- No assumption that a user checkbox transfers all legal liability to the contributor.
- No change to anonymous recovery, report privacy, or account-linkage architecture without a separate privacy review and owner-approved decision.

## 12. Instructions for future agents

Read this document before changing contribution licensing, upload UX, AI moderation, copyright reports, moderator actions, takedown handling, contributor notices, or repeat-infringer enforcement. Preserve the one-confirmation UX. Inspect the current implementation and existing migrations before proposing schema changes. Update `TASKS.md`, `DECISIONS.md`, `PROJECT_STATE.md`, `AGENT_LOG.md`, and `AGENT_MESSAGES.md` as work progresses. Do not claim a legal process is compliant or deployed until its implementation and applicable legal review are verified.


## 5A. AI compensates for limited moderator capacity (core architectural principle)

MedHooks should not assume it will have Wikipedia-scale volunteer moderation. Use AI to provide broad, repeatable coverage that a small human team cannot provide manually. AI is the platform's screening and prioritization layer; humans remain the decision-makers for consequential moderation and legal judgments.

### Coverage
- Screen every new submission before publication using the existing pending-review/moderation architecture. Do not rely on community reports as the primary detection mechanism.
- Periodically re-screen the existing published library as detection improves and new risk patterns become known. Prefer bounded batches, deduplication and resumable jobs so this is reliable and affordable.
- Consider text, images, captions, tags and relevant post context together. Use OCR/page-layout and image-similarity signals where feasible; text-only moderation is insufficient for textbook-page and commercial-illustration risks.
- Keep a clear distinction between screening coverage and certainty: every item can be checked, but not every signal is reliable and not every risk can be detected.

### Risk-based triage
- AI should return structured signals: concern category, concise explanation, evidence locations (e.g. text span or image region when available), confidence/uncertainty, and recommended review priority.
- Prioritize likely page scans, recognizable commercial illustrations, long near-verbatim passages, question-bank reproductions and repeat patterns. A mere mention of Sketchy or another resource is not a violation signal by itself.
- Group duplicate alerts and avoid repeatedly sending the same unchanged item to moderators. Reopen review when content changes, a new signal/model materially changes the assessment, or new external evidence arrives.
- Present AI's explanation and evidence to the moderator. Do not present a numeric score as proof or hide uncertainty behind a single opaque label.

### Authority boundary
- AI may flag, classify, prioritize, and recommend that a human inspect or temporarily restrict an item under an owner-approved safety rule.
- AI must not make a final copyright finding, issue a strike, suspend/ban a contributor, permanently delete content, or decide a formal rights-holder notice.
- A human moderator records the actual action and reason through the existing DEC-024 atomic audit path. AI flags are not themselves moderation actions or proof of wrongdoing.

### Feedback and quality controls
- Capture moderator outcomes in a way that can be used to evaluate false positives, missed cases, and category-specific performance. Do not automatically train or change production behavior from an individual moderator click.
- Maintain a small synthetic evaluation set covering obvious infringements, permitted original work, factual/common acronyms, resource mentions, licensed material, and ambiguous edge cases. Track precision/recall trade-offs and review regressions before changing thresholds.
- Periodically sample unflagged content for human review to estimate missed detections; otherwise the system only measures its own false positives.
- Version screening rules/models and retain minimal decision metadata needed to explain why an item was flagged. Avoid retaining unnecessary user data or copying third-party protected works into model prompts/logs.

### Cost, reliability and privacy
- Prefer existing infrastructure, batch processing, caching, deduplication and low-cost/free options. Do not add a paid model/API or recurring service without explicit owner approval and a realistic usage estimate.
- Screening failure must be visible and retryable; do not silently treat an unavailable AI service as a clean bill of health. Preserve the existing safe pending/human-review behavior for submissions requiring screening.
- Respect docs/privacy-architecture.md: do not add IP/device tracking, account-linked browsing surveillance, or unnecessary personal data to moderation logs. Keep evidence access restricted to authorized reviewers.


## Platform-wide moderation boundary

Copyright is the first specialized screening policy, not the whole moderation architecture. The shared target, implementation audit, and separation of safety, medical accuracy, spam/abuse, privacy/PII, and image-inspection capabilities are defined in `docs/ai-moderation-architecture.md`. Future agents must read that document before expanding the copyright scanner or introducing another automated policy. Do not treat OpenAI Moderations as copyright or medical-accuracy verification, and do not represent Solo source changes as live production behavior until deployed source and migration state are reconciled.


## Image screening implementation update — 2027-01-01

MedHooks now performs local, bounded OCR on supported PNG/JPEG/WebP uploads using a pinned WASM engine. OCR text is processed transiently and never persisted. Explicit visible rights notices, ISBNs, reproduction credits and publisher credits create advisory signals. A conservative page-like heuristic combines portrait geometry, OCR word/line counts and multiple structural markers; commercial-resource names are considered only when accompanied by page-like structure. These are review clues, not findings of infringement.

Image-derived PII detection is partial: deterministic OCR-text patterns can identify possible names, patient identifiers, DOBs, email addresses and similar content. The tested OCR build does not provide a usable confidence score, so no-match results remain incomplete. Non-text PII detection is not configured. Consequently, external image vision is blocked, images are not included in OpenAI Moderations requests, and image-bearing submissions remain pending human review until the missing privacy gates are implemented and verified.

The moderator interface presents the original image through a short-lived signed URL and shows redacted metadata/OCR/layout/PII evidence, uncertainty, and exact-byte duplicate links. Raw OCR text and raw metadata are not displayed or retained. Human moderators remain responsible for rights verification, visibility decisions, removal and sanctions.
