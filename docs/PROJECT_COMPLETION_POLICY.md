# Project completion and acceptance policy

**Status:** Owner-requested project-wide working rule, recorded 2027-01-02.  
**Purpose:** Keep MedHooks deliverable to its agreed scope without moving the finish line whenever a possible improvement is discovered.

## Core principle

MedHooks does not need to be perfect, risk-free, or immune to every conceivable attack to be considered complete for an agreed release. A feature or release is complete when its explicit acceptance criteria have been met and the evidence is recorded.

Do not silently expand acceptance criteria during implementation. New ideas and newly noticed risks must be classified before they become work.

## Required classification for every open item

1. **Launch blocker** — a specific agreed requirement is unmet, or a substantiated risk makes the intended release unsafe or non-functional. State the affected release, evidence, and exact condition for closure.
2. **Accepted limitation** — a known residual risk or capability gap that the owner consciously accepts for the defined release. Record the scope and any compensating controls. Acceptance is not a claim of zero risk.
3. **Post-launch improvement** — worthwhile hardening, polish, or capability work that is not required to satisfy the current release criteria.

Avoid unqualified status phrases such as "not fully secure", "not launch-ready", or "needs more hardening". Explain what requirement is unmet, what evidence supports the concern, and which of the three categories applies.

## When completed work may be reopened

Once an acceptance criterion passes its defined tests, keep it complete unless at least one of these occurs:

- A reproducible defect or regression is found.
- New evidence demonstrates a material security, privacy, safety, legal, or operational risk for the intended release.
- An agreed requirement was not actually satisfied, or the original test did not test what it claimed to test.
- The owner changes the scope or acceptance criteria.

A theoretical edge case, optional enhancement, or newly imagined feature is not by itself grounds to reopen a completed task. Add it to the appropriately classified backlog instead.

## Evidence and reporting

- Define acceptance criteria and tests before declaring a task complete.
- Report what passed, what did not, and what was not tested. Do not imply that tests prove more than they do.
- Preserve passed evidence; do not repeat expensive acceptance runs without a reason.
- Keep current release blockers separate from future improvements.
- Do not let detector research, optional polish, or speculative hardening silently expand the moderation launch gate.
- Any accepted risk or production operation requiring owner approval must remain explicit. This policy does not grant permission to deploy, migrate, alter live data, or change providers/secrets/billing.

## Long-term security follow-up: uploaded content and exports

Track **SEC-MALWARE-DEFENSE-001** as a separate security-hardening item, not an automatic blocker for the current invite-only moderation acceptance gate.

Current controls already present in Solo include restricted PNG/JPEG/WebP uploads, browser-side image decoding and WebP re-encoding, file-size/dimension limits, server-side file-signature and dimension checks, private pending-image storage, authenticated owner-scoped uploads, and HTML escaping in the Anki export path. These reduce risk but do not constitute antivirus scanning or a guarantee that every decoder/export consumer is immune to malicious input. Direct API uploads do not pass through the browser re-encoding step.

Long-term follow-up scope:
- Evaluate controlled server-side image decoding and canonical re-encoding for every accepted image, independent of the browser path.
- Add adversarial tests for malformed/truncated images, MIME/signature mismatches, extreme dimensions, and relevant decoder edge cases.
- Add/maintain export tests showing untrusted post text cannot become executable HTML/script or dangerous links in generated Anki content.
- Evaluate a proportionate malware-scanning layer only if it adds meaningful protection without unacceptable cost, privacy exposure, or external transfer.

Do not claim these follow-ups are implemented. Do not make them blockers for the current invite-only release solely because they are desirable. Reassess their priority against the threat model before a broader public release. Do not introduce clickable arbitrary links as part of this task; link handling remains a separate, deliberately deferred product/security decision.

## Ownership and change control

This document records the owner's direction for project planning and agent handoffs. When integrating it into the active taskflow, preserve existing task IDs, current agent work, and the release gate's existing evidence. New findings should be added with one of the three classifications above rather than changing scope implicitly.
