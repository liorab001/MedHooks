# Moderation decision email setup

_Status: implementation prepared; production migration/function intentionally not activated until sender credentials and DNS verification are ready._

## Provider and cost choice

The proposed provider is [Resend](https://resend.com/), using its Free transactional-email plan only. Its current published Free quota is **3,000 emails/month, 100 emails/day, and up to three verified domains**. Free-plan limits return API errors when reached; Resend's automatic paid overage feature is for paid subscriptions. Keep this project on Free and do not enable paid billing or pay-as-you-go. See [current pricing](https://resend.com/pricing) and [account quota documentation](https://resend.com/docs/knowledge-base/account-quotas-and-limits).

Create one sender subdomain, **`notifications.medhooks.app`**, rather than using the root domain. This isolates sender reputation and avoids changing root MX records. Resend will generate the exact SPF/DKIM/return-path DNS records; add only those records at Name.com under the specified `notifications` / `send.notifications` hosts. Do not copy generic/example records and do not overwrite existing apex MX, SPF, TXT, GitHub Pages A/AAAA or challenge records. Resend recommends a separate sending subdomain for reputation segmentation. See [Resend domain guidance](https://resend.com/docs/dashboard/domains/introduction).

## Owner setup required

1. Create a Free account at Resend and add the domain `notifications.medhooks.app`.
2. In Resend, copy the exact DNS records it generates. Add those records in Name.com DNS, without replacing existing apex records. Wait for Resend to show the domain as verified.
3. Create an API key with **Sending access** (not Full access), restricted to the verified `notifications.medhooks.app` domain. This application only needs to send messages, not manage Resend resources. See [API-key permissions](https://resend.com/docs/dashboard/api-keys/permissions).
4. In Supabase → Project Settings → Edge Functions → Secrets, add:
   - `RESEND_API_KEY`: the restricted sending key (keep it in the dashboard; never paste it into Git or chat).
   - `MODERATION_FROM_EMAIL`: `MedHooks <notices@notifications.medhooks.app>`.
   - `MODERATION_REPLY_TO_EMAIL`: `abk6.yt@gmail.com`.
5. Tell the engineering agent that the domain is verified and the three secrets are configured. The agent can then apply the additive migration, deploy the worker, enable its five-minute scheduler, and run a test email.

No Resend API key is needed in browser code or GitHub Actions. The worker reads it only from Supabase Edge Function Secrets. The scheduler will use the existing GitHub Actions `SUPABASE_SERVICE_ROLE_KEY` secret to invoke the protected worker; it will not include the Resend key.

## What the implementation sends

- **Report submitter:** when their report leaves `pending` for `dismissed`, `action_taken`, or `duplicate`.
- **Contributor:** when a human moderator changes a mnemonic's status to `published`, `hidden`, or `removed`. Author-initiated deletion and automatic submission publication do not trigger this notice.
- Emails contain only the outcome, post reference/title as relevant, MedHooks link, and appeal/contact address. They do not include the full report explanation, patient information, moderator-only records, or another user's email.
- A database trigger inserts an idempotent outbox event. A protected worker claims batches using row locks, sends via Resend with an idempotency key, and records provider acceptance or failure. Transient errors are retried with backoff; repeated failures are marked failed for manual review.
- The queue is inaccessible to browser roles and retains only sent/failed delivery metadata for 90 days. Pending/processing items are not silently purged.

**Delivery semantics:** status `sent` means Resend accepted the API request and returned a message ID. It does not prove that the recipient's inbox accepted or displayed the email. Bounces/complaints and inbox placement are not yet tracked through Resend webhooks.

## Implementation files

- `supabase/migrations/20261231183000_add_moderation_notification_outbox.sql` — private-to-browser queue, decision triggers, atomic claim RPC, 90-day delivery-metadata cleanup.
- `supabase/functions/process-moderation-notifications/` — service-role-only queue worker and safe templates.
- `tests/moderation-notifications.test.js` — regression tests for queue security, idempotency, retries and HTML escaping.

The migration and worker are **not yet applied/deployed**. This prevents queued emails from accumulating before the provider is ready.
