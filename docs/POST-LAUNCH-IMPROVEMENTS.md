# MedHooks — Post-launch improvements (non-blocking)

This checklist is deliberately separate from invite-only launch gates. Items below are worthwhile, but are not demonstrated critical vulnerabilities or immediate blockers based on the January 2, 2027 audit and production read-only checks. Do not pull them into the launch critical path without new evidence of material harm or an applicable mandatory requirement.

## Engineering / operational hardening

- [ ] Add per-user Storage upload quotas and bounded file-size/count limits.
- [ ] Ensure suspended/posting-blocked accounts are consistently rejected by direct Storage upload policies, not only mnemonic submission handlers.
- [ ] Add safe orphan-image inventory and cleanup with dry-run, age threshold and reference checks.
- [ ] Define and implement a proportionate retention schedule for removed mnemonic rows; preserve moderation evidence only where justified.
- [ ] Ensure terminally failed notification outbox entries erase recipient contact details promptly.
- [ ] Consider restricting moderator direct UPDATE privileges to audited RPCs. Existing policies already restrict these writes to moderators; this is audit-integrity/defense-in-depth, not a demonstrated member privilege escalation.
- [ ] Implement self-service account data export. Until then, handle valid export/access requests manually within applicable statutory deadlines.
- [ ] Fix the Anki .apkg export CSP/CDN dependency and verify image-inclusive exports in a real browser. This is a functional defect, not a privacy launch blocker.

## Governance / future expansion

- [ ] Obtain Israeli counsel review of the actual operator/controller model and applicable Israeli Privacy Protection Law / Amendment 13 duties before materially scaling.
- [ ] Assess GDPR and other jurisdictional obligations before actively targeting or materially expanding into those jurisdictions; leaving Czechia alone does not determine territorial scope.
- [ ] Keep the subprocessor inventory, retention schedule and request/incident procedures current as vendors/features change.

## Promotion rule

Promote an item to a launch blocker only if new evidence demonstrates unauthorized access/disclosure, material rights/consent defects in content that remains published, or a concrete applicable legal/contractual requirement unmet by processing currently taking place. Generic lint warnings, hypothetical scale concerns and defense-in-depth are not enough.
