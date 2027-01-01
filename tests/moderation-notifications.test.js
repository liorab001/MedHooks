import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildModerationEmail } from "../supabase/functions/process-moderation-notifications/notification-templates.mjs";
import { getJwtRoleFromVerifiedToken } from "../supabase/functions/_shared/verified-service-role.mjs";

const migration = readFileSync(new URL("../supabase/migrations/20261231183000_add_moderation_notification_outbox.sql", import.meta.url), "utf8");
const privacyMigration = readFileSync(new URL("../supabase/migrations/20261231220120_erase_reporter_contact_after_resolution.sql", import.meta.url), "utf8");
const worker = readFileSync(new URL("../supabase/functions/process-moderation-notifications/index.ts", import.meta.url), "utf8");
const config = readFileSync(new URL("../supabase/config.toml", import.meta.url), "utf8");
const deliveryWorkflow = readFileSync(new URL("../.github/workflows/moderation-email-delivery.yml", import.meta.url), "utf8");
const reportFunction = readFileSync(new URL("../supabase/functions/submit-report/index.ts", import.meta.url), "utf8");

test("moderation email templates cover report and contributor decisions", () => {
  const report = buildModerationEmail({
    event_type: "report_resolution",
    payload: { status: "action_taken", post_reference: "MH-104" },
  });
  assert.match(report.subject, /MedHooks report/);
  assert.match(report.text, /action was taken/);
  assert.match(report.text, /abk6\.yt@gmail\.com/);

  const contributor = buildModerationEmail({
    event_type: "contributor_post_review",
    payload: { status: "published", title: "Lymph node mnemonic" },
  });
  assert.match(contributor.subject, /published/);
  assert.match(contributor.text, /approved and published/);
});

test("email templates escape contributor-supplied title text", () => {
  const email = buildModerationEmail({
    event_type: "contributor_post_review",
    payload: { status: "removed", title: '<img src=x onerror="alert(1)">' },
  });
  assert.ok(email.html.includes("&lt;img"));
  assert.ok(!email.html.includes('<img src=x'));
});

test("unsupported notification event/status cannot silently generate a message", () => {
  assert.throws(() => buildModerationEmail({
    event_type: "unknown_event",
    payload: { status: "published" },
  }));
  assert.throws(() => buildModerationEmail({
    event_type: "report_resolution",
    payload: { status: "pending" },
  }));
});

test("migration creates a private-to-browser durable outbox and safe batch claim", () => {
  assert.match(migration, /CREATE TABLE public\.moderation_notification_outbox/);
  assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /REVOKE ALL ON public\.moderation_notification_outbox FROM PUBLIC, anon, authenticated/);
  assert.match(migration, /GRANT SELECT, UPDATE ON public\.moderation_notification_outbox TO service_role/);
  assert.match(migration, /FOR UPDATE\s+SKIP LOCKED/);
  assert.match(migration, /safe_batch_limit := least\(p_limit, greatest\(0, 80 - daily_sent_count\)\)/);
  assert.match(migration, /pg_advisory_xact_lock\(20261231, 18000\)/);
  assert.match(migration, /first_attempt_at >= now\(\) - interval '24 hours'/);
  assert.match(migration, /coalesce\(last_error_code, ''\) NOT IN \('daily_quota_exceeded', 'monthly_quota_exceeded'\)/);
  assert.match(migration, /WHEN outbox\.last_error_code IN \('daily_quota_exceeded', 'monthly_quota_exceeded'\) THEN now\(\)/);
  assert.match(migration, /first_attempt_at timestamptz/);
  assert.ok(migration.includes('ELSE coalesce(outbox.first_attempt_at, now())'));
  assert.match(migration, /outbox\.attempts < 20/);
  assert.doesNotMatch(migration, /CHECK \(\s*\(event_type = 'report_resolution'/);
  assert.match(migration, /ON CONFLICT \(event_key\) DO NOTHING/);
  assert.match(migration, /enqueue_report_resolution_notification/);
  assert.match(migration, /enqueue_contributor_post_review_notification/);
  assert.match(migration, /status <> 'pending'/);
  assert.match(migration, /status IN \('sent', 'failed'\)/);
  assert.match(privacyMigration, /ALTER COLUMN reporter_email DROP NOT NULL/);
  assert.match(privacyMigration, /reporter_email = NULL/);
  assert.match(privacyMigration, /reporter_user_id = NULL/);
  assert.match(privacyMigration, /recipient_email = NULL/);
  assert.match(privacyMigration, /7 days/);
  assert.match(privacyMigration, /12 months/);
});

test("worker validates a service-role caller, uses Resend idempotency and retries transient failures", () => {
  assert.match(worker, /getJwtRoleFromVerifiedToken\(bearerToken\) !== "service_role"/);
  assert.doesNotMatch(worker, /authorization !== "Bearer " \+ serviceRoleKey/);
  assert.match(worker, /Idempotency-Key/);
  assert.match(worker, /claim_moderation_notification_batch/);
  assert.match(worker, /MAX_ATTEMPTS = 20/);
  assert.match(worker, /23 \* 60 \* 60 \* 1000/);
  assert.match(worker, /idempotency_window_expired/);
  assert.match(worker, /daily_quota_exceeded/);
  assert.match(worker, /monthly_quota_exceeded/);
  assert.match(worker, /concurrent_idempotent_requests/);
  assert.match(worker, /response.status === 409 && errorCode === "concurrent_idempotent_requests"/);
  assert.match(worker, /response\.status === 429/);
  assert.match(worker, /response\.status >= 500/);
  assert.match(worker, /summary\.failed > 0 \? 500 : 200/);
  assert.match(worker, /notices@medhooks/);
  assert.match(worker, /recipient_email: null/);
  assert.doesNotMatch(worker, /console\.(log|error)\([^)]*recipient_email/);
});


test("scheduler runs automatically when the existing service-role secret is present and Edge Function requires JWT", () => {
  assert.match(deliveryWorkflow, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(deliveryWorkflow, /secrets\.SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(deliveryWorkflow, /cron: "\*\/5 \* \* \* \*"/);
  assert.match(config, /\[functions\.process-moderation-notifications\]\s+verify_jwt = true/);
});

test("report intake validates a session but never persists the reporter account ID", () => {
  assert.match(reportFunction, /reporter_user_id: null/);
  assert.doesNotMatch(reportFunction, /reporterUserId = data\.user\.id/);
});


test("notification worker admits only the gateway-verified service_role claim", () => {
  const servicePayload = Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url");
  const userPayload = Buffer.from(JSON.stringify({ role: "authenticated" })).toString("base64url");
  assert.equal(getJwtRoleFromVerifiedToken("header." + servicePayload + ".signature"), "service_role");
  assert.equal(getJwtRoleFromVerifiedToken("header." + userPayload + ".signature"), "authenticated");
  assert.equal(getJwtRoleFromVerifiedToken("not-a-jwt"), "");
  assert.match(config, /\[functions\.process-moderation-notifications\]\s+verify_jwt = true/);
});
