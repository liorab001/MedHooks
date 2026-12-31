# Moderation decision email setup

_Status: database privacy lifecycle migration applied; worker deployed. Scheduled delivery uses the existing GitHub Actions service-role secret and verified root-domain sender fallback._

## Provider and cost choice

The chosen provider is [Resend](https://resend.com/), using its Free transactional-email plan only. Current published quotas are **3,000 emails/month and 100 emails/day**; inbound emails also count. The database claim RPC caps MedHooks at **80 reserved sends per rolling 24 hours**, leaving headroom below the provider's daily limit and naturally below the monthly free quota in a normal 30-day month. It serializes reservations and counts completed, in-flight, and ambiguous attempts; only explicit provider quota rejections release a reservation. Free-plan limits return 429 errors; Resend does not queue or retry quota failures for us. Keep the provider account on Free and do not enable paid billing or pay-as-you-go. See [current pricing](https://resend.com/pricing) and [account quota documentation](https://resend.com/docs/knowledge-base/account-quotas-and-limits).

Create one sender subdomain, **`notifications.medhooks.app`**, rather than using the root domain. This isolates sender reputation and avoids changing root MX records. Resend will generate the exact SPF/DKIM/return-path DNS records; add only those records at Name.com under the specified `notifications` / `send.notifications` hosts. Do not copy generic/example records and do not overwrite existing apex MX, SPF, TXT, GitHub Pages A/AAAA or challenge records. Resend recommends a separate sending subdomain for reputation segmentation. See [Resend domain guidance](https://resend.com/docs/dashboard/domains/introduction).

## Owner setup required

1. Create a Free account at Resend and add the domain `notifications.medhooks.app`.
2. In Resend, copy the exact DNS records it generates. Add those records in Name.com DNS, without replacing existing apex records. Wait for Resend to show the domain as verified.
3. Create an API key with **Sending access** (not Full access), restricted to the verified `notifications.medhooks.app` domain. This application only needs to send messages, not manage Resend resources. See [API-key permissions](https://resend.com/docs/dashboard/api-keys/permissions).
4. In Supabase → Project Settings → Edge Functions → Secrets, add:
   - `RESEND_API_KEY`: the restricted sending key (keep it in the dashboard; never paste it into Git or chat).
   - `MODERATION_FROM_EMAIL`: optional; defaults to `MedHooks <notices@medhooks.app>` (the verified root sender already used by account emails).
   - `MODERATION_REPLY_TO_EMAIL`: `abk6.yt@gmail.com`.
5. The outbox and privacy-retention migrations are applied; `process-moderation-notifications` is deployed with JWT verification enabled. The worker defaults to the existing verified root sender, so no new sender secret is required.
6. The five-minute GitHub Actions workflow now runs automatically when the existing `SUPABASE_SERVICE_ROLE_KEY` Actions secret is present. If that secret is absent, it safely skips delivery with a warning. No Resend API key is stored in GitHub.
7. The app privacy notice now discloses Resend and the contact-data lifecycle. Run a controlled report-resolution email test and verify provider acceptance before relying on delivery.

No Resend API key is needed in browser code or GitHub Actions. The worker reads it only from Supabase Edge Function Secrets. The scheduler will use the existing GitHub Actions `SUPABASE_SERVICE_ROLE_KEY` secret to invoke the protected worker; it will not include the Resend key.

## What the implementation sends

- **Report submitter:** when their report leaves `pending` for `dismissed`, `action_taken`, or `duplicate`.
- **Contributor:** when a human moderator changes a mnemonic's status to `published`, `hidden`, or `removed`. Author-initiated deletion and automatic submission publication do not trigger this notice.
- Emails contain only the outcome, post reference/title as relevant, MedHooks link, and appeal/contact address. They do not include the full report explanation, patient information, moderator-only records, or another user's email.
- A database trigger inserts an idempotent outbox event. A protected worker claims batches using row locks, sends via Resend with an idempotency key, and records provider acceptance or failure. Transient errors are retried with backoff; daily/monthly quota errors are deferred until the next UTC reset. Other permanent failures are marked failed for manual review. Concurrent workers cannot claim the same active row. The scheduled GitHub Actions run returns non-zero when any item becomes permanently failed, so it can raise an account-level workflow notification; quota deferrals remain normal successful runs.
- The queue is inaccessible to browser roles and retains only sent/failed delivery metadata for 90 days. Pending/processing items are not silently purged.

**Delivery semantics:** status `sent` means Resend accepted the API request and returned a message ID. It does not prove that the recipient's inbox accepted or displayed the email. Bounces/complaints and inbox placement are not yet tracked through Resend webhooks.

## Implementation files

- `supabase/migrations/20261231183000_add_moderation_notification_outbox.sql` — private-to-browser queue, decision triggers, atomic claim RPC, 90-day delivery-metadata cleanup.
- `supabase/functions/process-moderation-notifications/` — service-role-only queue worker and safe templates.
- `.github/workflows/moderation-email-delivery.yml` — 5-minute batch runner, skipped unless the repository variable `MODERATION_EMAILS_ENABLED=true` is set.
- `supabase/config.toml` — keeps JWT verification enabled for the worker.
- `tests/moderation-notifications.test.js` — regression tests for queue security, idempotency, retries and HTML escaping.

The outbox and privacy lifecycle migrations are applied; the worker is deployed. The scheduled workflow is enabled in the repository. Delivery still depends on the existing GitHub Actions service-role secret and the Supabase `RESEND_API_KEY`; the worker uses the verified root sender fallback. Verify a real provider send before treating delivery as proven.
