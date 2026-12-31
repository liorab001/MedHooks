# Privacy architecture — identity separation and temporary report contact

**Status:** Permanent architectural requirement  
**Decision authority:** Project owner  
**Related decisions:** DEC-020, DEC-021, DEC-022  
**Applies to:** Database schema, RLS, Edge Functions, browser adapters, recovery flows, moderation, notifications, backups, logs, tests, and future integrations.

This document is the detailed engineering contract for MedHooks' privacy boundaries. It supplements (and does not replace) the public privacy notice, database migrations, operational runbooks, or the decision log.

## 1. Non-negotiable invariant: anonymous recovery is not account recovery

Anonymous-post recovery proves authority over a specific set of retained post IDs. It must remain independent of the contributor's former MedHooks account.

The recovery mechanism may persist only the minimum recovery mapping:
- a one-way hash of the high-entropy recovery code (never the plaintext code);
- an opaque recovery-token identifier; and
- the exact retained post IDs authorized by that token.

The opaque token ID is an internal relational key, not an account identifier. It must not be used as a bridge to a user, profile, email, or deleted Auth identity.

**Narrow creation-time exception — transient ownership validation:** the trusted account-deletion service may pass the still-authenticated account's user ID to the server-only token-creation RPC solely to prove that every requested post ID belongs to that account and meets the retention/licensing eligibility rules. This is a one-time authorization check before account deletion, not a recovery identity link. The RPC must not write that user ID (or any derivative) into either recovery table, a token attribute, an audit join, or analytics. The user ID must not be accepted by or consulted in code verification, token lookup, or post-removal authorization. The recovery verification operation is based only on the one-way code hash, active token state, and exact mapped post ID. Keep the ownership check: never replace it with trusting a caller-supplied list of post IDs.

**Never add, persist, infer, or join any of the following into recovery-token records, recovery-item mappings, recovery-code verification lookups, or post-removal authorization paths:**
- email address or phone number;
- personal/display name;
- Supabase Auth user ID or JWT subject;
- profile ID, username, or role row ID;
- IP address or device/browser fingerprint;
- any stable identifier derived from, or capable of reconnecting to, a contributor account.

Do not create a lookup table, audit join, metadata field, analytics event, or indirect relation that reconstructs this link. Do not query deleted-account identity to decide whether a recovery token is valid. Possession of the valid recovery code plus its exact post mapping is the recovery authority.

## 2. Account deletion and retained anonymous posts

Account deletion must remove the Auth identity and profile, remove the user's role and account-owned private data as specified by the deletion workflow, and remove attribution from eligible retained posts.

If eligible licensed posts are retained, they become anonymous and their recovery mapping remains independent. Deleting the account must not invalidate, re-key, or reconnect the recovery token. Conversely, the recovery mechanism must not preserve a hidden copy of the deleted account identity.

Do not weaken the explicit user choice between deleting published posts and retaining eligible posts anonymously. Never create recovery tokens for posts that were not explicitly selected for retention.

## 3. Report contact is a separate, case-scoped channel

Reporters explicitly supply their name and email for each report when they want follow-up. A report may validate an attached authenticated session for abuse prevention or authorization, but report intake must not persist the reporter's Supabase user ID or use it as the report's identity key.

While a report is pending, the supplied contact details may be available to moderators for case follow-up. This is not account linkage and must not be reused to identify a contributor or connect anonymous recovery to an account.

On resolution:
1. In the same database transaction, queue only the minimum outcome-notification data required for delivery.
2. Erase reporter name, email, legacy account-ID fields, and free-text explanation from the report record.
3. Keep the notification recipient only while delivery is actively retrying.
4. Erase the outbox recipient after provider acceptance or permanent failure; stuck recipient data has a seven-day maximum.
5. Apply the documented 12-month maximum to unresolved report contact details.
6. Retain only the non-identifying moderation/case record for its documented retention period (currently 24 months).

Do not log reporter contact details, recovery codes, raw IP addresses, authentication tokens, or secret values. Operational logs and notification metadata must remain minimal and must not recreate identity links.

## 4. Data minimization and access control

- Recovery-token and recovery-item tables are server-only. Browser roles must not receive table grants or direct access.
- Rate-limit records must use keyed HMAC hashes rather than raw email addresses or IP addresses; retain them only for the configured short cleanup window.
- Notification outbox and worker access must remain server-side. The browser must not read or mutate queued recipients.
- Public content projections must not expose contributor IDs or private moderation/report fields.
- RLS is necessary but not sufficient: inspect SQL grants and role privileges as well as policies.
- Service-role and provider credentials remain in secret stores, never in source, documentation, test fixtures, logs, or chat.
- Tests and examples must use synthetic identities and addresses. Never copy production reporter details or recovery codes into repository artifacts.

## 5. Change control: owner approval required

Any proposed change that would add account identity to anonymous recovery, link report contact to a user ID, extend contact retention, expose private tables to browser roles, or otherwise weaken these boundaries requires all of the following **before implementation**:

1. A written proposal stating the exact data, purpose, access path, retention, and deletion behavior.
2. A new or superseding entry in `docs/DECISIONS.md`; do not silently rewrite DEC-022.
3. Explicit project-owner approval.
4. A privacy/security review of schema, RLS, SQL grants, Edge Functions, logs, backups, and third-party processors.
5. Regression tests proving both permitted behavior and prohibited identity linkage.
6. Updates to this document, `docs/PROJECT_STATE.md`, `docs/TASKS.md`, the README if user-facing behavior changes, and the agent journal/handoff.

Absent that approval, preserve the current invariant. Convenience, analytics, moderation tooling, support workflows, or a future SSO integration are not implicit permission to introduce account linkage.

## 6. Required regression coverage for adjacent changes

When modifying account deletion, recovery, report intake, report resolution, notifications, or retention:
- assert that recovery records contain no email, name, Auth user ID, profile ID, or stable account-derived identifier;
- assert that a valid recovery code authorizes only the exact mapped post IDs;
- assert that report intake does not persist the authenticated user ID;
- assert that resolving a report erases report contact and free-text explanation while queuing only the minimal notification;
- assert that outbox recipient cleanup and pending-report expiry remain bounded;
- assert that browser roles cannot access recovery or notification internals;
- assert that account deletion removes identity without breaking the independent recovery mapping for explicitly retained posts.

A test that only checks the happy path is insufficient; include negative assertions for forbidden linkage and unauthorized access.

## 7. Evidence and operational status

The decision log (DEC-020 through DEC-022), `docs/PROJECT_STATE.md`, `docs/TASKS.md`, and `docs/AGENT_LOG.md` record implementation details, migration names, deployment versions, and remaining operational checks.

Documentation is not proof of production behavior. Before claiming a live guarantee, inspect the current schema/grants/RLS, applied migration history, deployed Edge Function versions, scheduled cleanup and workflow runs, and relevant regression results. A real notification-delivery test is a separate operational acceptance check; do not mark it complete based only on a deployed worker or workflow definition.

## 8. Moderator-originated actions and audit trail
Direct moderator actions are not community reports. Do not create a synthetic report, reporter name, reporter email, or reporter account identifier for a moderator-initiated action. A direct action may have a null report_id; an action performed while reviewing a specific report may link only to that exact report and post.

Post-state changes and their audit entry must be committed atomically through the moderator-only SECURITY INVOKER RPC. Every action requires a reason and records the actor, exact post, action, timestamp, and before/after moderation state. The audit table is readable only by active moderators and has no browser-role update/delete grants; the existing retention job deletes audit rows after 24 months. Do not add reporter contact or recovery identity to moderation audit rows.