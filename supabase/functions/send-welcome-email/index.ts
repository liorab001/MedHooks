import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://medhooks.netlify.app",
  "https://liorab001.github.io",
  "https://medhooks.app",
  "https://www.medhooks.app",
  "http://127.0.0.1:8000",
  "http://localhost:8000",
]);

function corsHeadersFor(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (allowedOrigins.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  const headers = corsHeadersFor(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, headers);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  if (!supabaseUrl || !serviceKey || !resendKey) return json({ error: "Welcome email service is not configured." }, 503, headers);

  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Sign-in required." }, 401, headers);

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  const user = authData?.user;
  if (authError || !user?.id || !user.email) return json({ error: "Could not verify the signed-in account." }, 401, headers);

  const createdAt = Date.parse(user.created_at || "");
  const ageMs = Date.now() - createdAt;
  if (!Number.isFinite(createdAt) || ageMs < -5 * 60 * 1000 || ageMs > 30 * 60 * 1000) {
    return json({ sent: false, skipped: true, reason: "not_a_new_registration" }, 200, headers);
  }

  const { data: claimed, error: claimError } = await admin.rpc("claim_welcome_email", { p_user_id: user.id });
  if (claimError) {
    console.error("Welcome email claim failed", claimError.message);
    return json({ error: "Could not prepare welcome email." }, 503, headers);
  }
  if (claimed !== true) return json({ sent: false, alreadySent: true }, 200, headers);

  const from = "MedHooks <notices@medhooks.app>";
  const replyTo = Deno.env.get("MODERATION_REPLY_TO_EMAIL") || "abk6.yt@gmail.com";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Authorization": "Bearer " + resendKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [user.email],
        reply_to: replyTo,
        subject: "Welcome to MedHooks",
        text: "Welcome to MedHooks! We're glad you're here. Browse quick medical mnemonics, save useful ones, and share your own when you're ready. MedHooks is a student-run, community-powered library. Visit https://medhooks.app to get started.",
        html: `<!doctype html><html><body style="margin:0;background:#f8fafc;font-family:Arial,sans-serif;color:#172033"><div style="max-width:560px;margin:32px auto;padding:32px 28px;background:#fff;border:1px solid #e2e8f0;border-radius:20px"><div style="font-size:13px;font-weight:700;letter-spacing:2px;color:#0f766e">MEDHOOKS</div><h1 style="font-size:26px;margin:22px 0 12px">Welcome to MedHooks!</h1><p style="line-height:1.7;color:#475569">We're glad you're here. MedHooks is a student-run library of quick medical mnemonics, built to make useful knowledge easier to remember and share.</p><p style="line-height:1.7;color:#475569">Browse the library, save mnemonics you find useful, and share your own when you're ready. You can explore freely as a guest, too.</p><p style="margin:26px 0"><a href="https://medhooks.app" style="display:inline-block;padding:12px 18px;background:#0f766e;color:#fff;text-decoration:none;border-radius:10px;font-weight:700">Explore MedHooks</a></p><p style="font-size:12px;color:#94a3b8;margin-top:28px">A student-run library of quick medical mnemonics.</p></div></body></html>`,
      }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = String(body?.message || body?.error || "Resend rejected the message").slice(0, 400);
      await admin.from("welcome_email_deliveries").update({ status: "failed", last_error: detail, updated_at: new Date().toISOString() }).eq("user_id", user.id);
      console.error("Welcome email provider rejected request", response.status, detail);
      return json({ error: "Welcome email could not be sent." }, 502, headers);
    }
    await admin.from("welcome_email_deliveries").update({
      status: "sent", provider_message_id: typeof body?.id === "string" ? body.id : null,
      sent_at: new Date().toISOString(), updated_at: new Date().toISOString(), last_error: null
    }).eq("user_id", user.id);
    return json({ sent: true }, 200, headers);
  } catch (error) {
    const detail = error instanceof Error ? error.message.slice(0, 400) : "Unknown provider error";
    await admin.from("welcome_email_deliveries").update({ status: "failed", last_error: detail, updated_at: new Date().toISOString() }).eq("user_id", user.id);
    console.error("Welcome email delivery failed", detail);
    return json({ error: "Welcome email could not be sent." }, 502, headers);
  }
});
