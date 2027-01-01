import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildModerationEmail } from "./notification-templates.mjs";
import { getJwtRoleFromVerifiedToken } from "../_shared/verified-service-role.mjs";

const RESEND_ENDPOINT = "https://api.resend.com/emails";
const MAX_ATTEMPTS = 20;
const DAILY_SEND_CAP = 80;
const BATCH_SIZE = 10;
const MAX_BACKOFF_SECONDS = 6 * 60 * 60;

function json(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function isEmail(value) {
  return typeof value === "string" && value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function retrySeconds(attempts, statusCode, errorName) {
  const now = new Date();
  if (statusCode === 429 && errorName === "daily_quota_exceeded") {
    const nextUtcDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
    return Math.max(60, Math.ceil((nextUtcDay - now.getTime()) / 1000) + 60);
  }
  if (statusCode === 429 && errorName === "monthly_quota_exceeded") {
    const nextUtcMonth = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
    return Math.max(60, Math.ceil((nextUtcMonth - now.getTime()) / 1000) + 60);
  }
  if (statusCode === 409 && errorName === "concurrent_idempotent_requests") return 60;
  if (statusCode === 429) return 60 * 60;
  return Math.min(MAX_BACKOFF_SECONDS, 60 * (2 ** Math.max(0, attempts - 1)));
}

function safeErrorCode(statusCode, body) {
  const candidate = typeof body?.name === "string" ? body.name : "";
  if (/^[a-z0-9_-]{1,60}$/i.test(candidate)) return candidate.toLowerCase();
  return "resend_http_" + statusCode;
}

async function updateOutbox(admin, id, fields) {
  const { error } = await admin.from("moderation_notification_outbox")
    .update(fields)
    .eq("id", id)
    .eq("status", "processing");
  if (error) {
    // Do not log recipient email, event payload or provider response bodies.
    console.error("Could not update moderation notification state", error.code || "database_error");
    return false;
  }
  return true;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const authorization = req.headers.get("Authorization") || "";
  const bearerToken = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : "";
  if (!serviceRoleKey) {
    return json({ error: "Service role database credentials are not configured" }, 503);
  }
  // The Edge gateway verifies the JWT signature before this handler (verify_jwt=true).
  // Authorize by its verified role claim, not by comparing two key strings.
  if (getJwtRoleFromVerifiedToken(bearerToken) !== "service_role") {
    return json({ error: "Service role authorization required" }, 401);
  }

  const resendApiKey = Deno.env.get("RESEND_API_KEY") || "";
  const from = Deno.env.get("MODERATION_FROM_EMAIL") || "MedHooks <notices@medhooks.app>";
  const replyTo = Deno.env.get("MODERATION_REPLY_TO_EMAIL") || "abk6.yt@gmail.com";
  if (!supabaseUrl || !resendApiKey || !from || !isEmail(replyTo)) {
    return json({ error: "Moderation email provider is not configured" }, 503);
  }

  const senderMatch = from.match(/<([^<>]+)>/) || [null, from];
  const senderAddress = senderMatch[1]?.trim() || "";
  if (!isEmail(senderAddress) || !senderAddress.toLowerCase().endsWith("@medhooks.app")) {
    return json({ error: "Moderation sender must use the verified medhooks.app domain" }, 503);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: batch, error: claimError } = await admin.rpc(
    "claim_moderation_notification_batch",
    { p_limit: BATCH_SIZE },
  );
  if (claimError) {
    console.error("Moderation notification claim failed", claimError.code || "database_error");
    return json({ error: "Could not claim moderation notifications" }, 503);
  }

  const summary = { claimed: Array.isArray(batch) ? batch.length : 0, sent: 0, retrying: 0, failed: 0, dailyCap: DAILY_SEND_CAP };
  for (const event of Array.isArray(batch) ? batch : []) {
    if (!isEmail(event.recipient_email)) {
      await updateOutbox(admin, event.id, {
        status: "failed", recipient_email: null, locked_until: null, last_error_code: "invalid_recipient",
      });
      summary.failed++;
      continue;
    }

    const quotaWasExplicitlyRejected = [
      "daily_quota_exceeded",
      "monthly_quota_exceeded",
    ].includes(event.last_error_code);
    const firstAttemptAt = event.first_attempt_at ? Date.parse(event.first_attempt_at) : NaN;
    if (
      Number.isFinite(firstAttemptAt) &&
      Date.now() - firstAttemptAt >= 23 * 60 * 60 * 1000 &&
      !quotaWasExplicitlyRejected
    ) {
      await updateOutbox(admin, event.id, {
        status: "failed",
        locked_until: null,
        last_error_code: "idempotency_window_expired",
        recipient_email: null,
      });
      summary.failed++;
      continue;
    }

    let message;
    try {
      message = buildModerationEmail(event);
    } catch {
      await updateOutbox(admin, event.id, {
        status: "failed", recipient_email: null, locked_until: null, last_error_code: "invalid_event",
      });
      summary.failed++;
      continue;
    }

    try {
      const response = await fetch(RESEND_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + resendApiKey,
          "Content-Type": "application/json",
          "Idempotency-Key": event.event_key,
        },
        body: JSON.stringify({
          from,
          to: [event.recipient_email],
          reply_to: replyTo,
          subject: message.subject,
          text: message.text,
          html: message.html,
        }),
        signal: AbortSignal.timeout(12_000),
      });
      const responseBody = await response.json().catch(() => ({}));
      if (response.ok && typeof responseBody.id === "string") {
        const updated = await updateOutbox(admin, event.id, {
          status: "sent",
          sent_at: new Date().toISOString(),
          provider_message_id: responseBody.id,
          recipient_email: null,
          locked_until: null,
          last_error_code: null,
        });
        if (updated) summary.sent++;
        else summary.retrying++;
        continue;
      }

      const errorCode = safeErrorCode(response.status, responseBody);
      const retryable = response.status === 429 || response.status >= 500 ||
        (response.status === 409 && errorCode === "concurrent_idempotent_requests");
      if (retryable && event.attempts < MAX_ATTEMPTS) {
        const seconds = retrySeconds(event.attempts, response.status, errorCode);
        await updateOutbox(admin, event.id, {
          status: "pending",
          next_attempt_at: new Date(Date.now() + seconds * 1000).toISOString(),
          locked_until: null,
          last_error_code: errorCode,
        });
        summary.retrying++;
      } else {
        await updateOutbox(admin, event.id, {
          status: "failed",
          recipient_email: null,
          locked_until: null,
          last_error_code: errorCode,
        });
        summary.failed++;
      }
    } catch (error) {
      const retryable = event.attempts < MAX_ATTEMPTS;
      if (retryable) {
        const seconds = retrySeconds(event.attempts, 0, "network_error");
        await updateOutbox(admin, event.id, {
          status: "pending",
          next_attempt_at: new Date(Date.now() + seconds * 1000).toISOString(),
          locked_until: null,
          last_error_code: "network_error",
        });
        summary.retrying++;
      } else {
        await updateOutbox(admin, event.id, {
          status: "failed",
          recipient_email: null,
          locked_until: null,
          last_error_code: "network_error",
        });
        summary.failed++;
      }
    }
  }

  return json({ ...summary, provider: "resend", note: "sent means accepted by the provider, not confirmed in the recipient inbox" }, summary.failed > 0 ? 500 : 200);
});
