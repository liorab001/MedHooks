// Public report intake with server-side validation and privacy-preserving rate limits.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://medhooks.netlify.app",
  "https://liorab001.github.io",
  "https://medhooks.app",
  "https://www.medhooks.app",
  "http://127.0.0.1:8000",
  "http://localhost:8000",
]);
const allowedReasons = new Set([
  "Rights-holder copyright complaint",
  "Copyrighted text or commercial art",
  "Scanned textbook page",
  "Inaccurate medical info",
  "Irrelevant, excessive, or misleading tags",
  "Inappropriate or offensive language/content",
  "Spam or off-topic",
  "Contributor request to remove a post",
  "Personal data, privacy, or identity concern",
]);
const allowedCopyrightRoles = new Set([
  "rights_holder",
  "authorized_agent",
  "community_member",
]);

// Launch-phase reporting allowance: support concentrated moderation without removing abuse controls.
// Review after 30 days of live data; target returning to 3 reports/email/day once volume stabilizes.
const REPORT_RATE_LIMITS = {
  network: { limit: 8, windowSeconds: 3600 },
  email: { limit: 10, windowSeconds: 86400 },
} as const;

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

function json(value: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

async function privateHash(secret: string, value: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
  return Array.from(signature, byte => byte.toString(16).padStart(2, "0")).join("");
}


async function parseJsonBody(req: Request, maxBytes: number): Promise<Record<string, unknown>> {
  const declaredLength = Number(req.headers.get("content-length") || 0);
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) throw new Error("body-too-large");

  const reader = req.body?.getReader();
  if (!reader) throw new Error("invalid-json");
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      throw new Error("body-too-large");
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const parsed: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid-json-object");
  return parsed as Record<string, unknown>;
}


const turnstileHostnames = new Set(["medhooks.app", "www.medhooks.app", "localhost", "127.0.0.1"]);

async function verifyTurnstileToken(token: string, secret: string): Promise<boolean> {
  const form = new URLSearchParams({ secret, response: token });
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Turnstile Siteverify request failed");
  const result = await response.json() as { success?: boolean; hostname?: string; action?: string };
  return result.success === true &&
    typeof result.hostname === "string" && turnstileHostnames.has(result.hostname.toLowerCase()) &&
    result.action === "anonymous_report";
}

Deno.serve(async (req) => {
  const corsHeaders = corsHeadersFor(req);
  const origin = req.headers.get("Origin") || "";
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) return new Response("Origin not allowed", { status: 403, headers: corsHeaders });
    return new Response("ok", { headers: corsHeaders });
  }
  if (origin && !allowedOrigins.has(origin)) return json({ error: "Origin not allowed" }, 403, corsHeaders);
  if (req.method !== "POST") return json({ error: "POST required" }, 405, corsHeaders);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return json({ error: "Report service is not configured" }, 503, corsHeaders);
  }

  let body: Record<string, unknown>;
  try {
    body = await parseJsonBody(req, 16 * 1024);
  } catch (error) {
    if (error instanceof Error && error.message === "body-too-large") {
      return json({ error: "Report request is too large." }, 413, corsHeaders);
    }
    return json({ error: "Invalid JSON report request." }, 400, corsHeaders);
  }

  // Honeypot and minimum dwell time are low-cost bot friction; database rate
  // limits are authoritative and do not rely on values supplied by the browser.
  if (typeof body.website === "string" && body.website.trim()) {
    return json({ received: true }, 200, corsHeaders);
  }
  const turnstileRequired = true; // Turnstile is enabled after owner configured the matching server secret.
  const turnstileSecret = Deno.env.get("TURNSTILE_SECRET_KEY") || "";
  const turnstileToken = typeof body.turnstileToken === "string" ? body.turnstileToken.trim() : "";
  if (turnstileRequired && !turnstileSecret) {
    console.error("Turnstile is required but its server secret is not configured");
    return json({ error: "Human verification is temporarily unavailable. Please try again later." }, 503, corsHeaders);
  }
  if (turnstileRequired) {
    if (!turnstileToken || turnstileToken.length > 2048) {
      return json({ error: "Complete the human verification before sending your report." }, 400, corsHeaders);
    }
    try {
      if (!await verifyTurnstileToken(turnstileToken, turnstileSecret)) {
        return json({ error: "Human verification failed. Please try again." }, 400, corsHeaders);
      }
    } catch (error) {
      console.error("Turnstile verification unavailable", error instanceof Error ? error.message : "unknown error");
      return json({ error: "Human verification is temporarily unavailable. Please try again later." }, 503, corsHeaders);
    }
  }

  const elapsed = Number(body.formElapsedMs);
  if (!Number.isFinite(elapsed) || elapsed < 1200 || elapsed > 60 * 60 * 1000) {
    return json({ error: "Please review the form and try again." }, 400, corsHeaders);
  }

  const postReference = typeof body.postReference === "string" ? body.postReference.trim() : "";
  const reason = typeof body.reason === "string" ? body.reason : "";
  const explanation = typeof body.explanation === "string" ? body.explanation.trim() : "";
  const reporterName = typeof body.reporterName === "string" ? body.reporterName.trim() : "";
  const reporterEmail = typeof body.reporterEmail === "string" ? body.reporterEmail.trim().toLowerCase() : "";
  if (!postReference || postReference.length > 2048) return json({ error: "Enter the post URL or ID (maximum 2,048 characters)." }, 400, corsHeaders);
  if (!allowedReasons.has(reason)) return json({ error: "Choose a valid report reason." }, 400, corsHeaders);
  if (explanation.length < 10 || explanation.length > 3000) return json({ error: "Explanation must be 10–3,000 characters." }, 400, corsHeaders);
  if (reporterName.length < 2 || reporterName.length > 120) return json({ error: "Name must be 2–120 characters." }, 400, corsHeaders);
  if (reporterEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reporterEmail)) return json({ error: "Enter a valid contact email address." }, 400, corsHeaders);
  if (body.goodFaithConfirmed !== true) return json({ error: "Confirm that your report is accurate and submitted in good faith." }, 400, corsHeaders);

  const isRightsHolderReason = reason === "Rights-holder copyright complaint";
  const isCopyrightNotice =
    isRightsHolderReason ||
    reason === "Copyrighted text or commercial art" ||
    reason === "Scanned textbook page";
  const rawRole = typeof body.copyrightReporterRole === "string" ? body.copyrightReporterRole.trim() : "";
  const copyrightReporterRole = rawRole
    ? rawRole
    : (isRightsHolderReason || body.copyrightAuthorityConfirmed === true ? "rights_holder" : "community_member");
  const copyrightWorkDescription = typeof body.copyrightWorkDescription === "string" ? body.copyrightWorkDescription.trim() : "";
  const copyrightChallengedMaterial = typeof body.copyrightChallengedMaterial === "string" ? body.copyrightChallengedMaterial.trim() : "";

  if (isCopyrightNotice) {
    if (!allowedCopyrightRoles.has(copyrightReporterRole)) {
      return json({ error: "Select whether you are the rights-holder, an authorized representative, or a community member." }, 400, corsHeaders);
    }
    if (isRightsHolderReason && copyrightReporterRole === "community_member") {
      return json({ error: "Rights-holder copyright complaints must be submitted by the rights-holder or an authorized representative. Community members can choose 'Copyrighted text or commercial art' or 'Scanned textbook page'." }, 400, corsHeaders);
    }
    if (copyrightWorkDescription.length < 10 || copyrightWorkDescription.length > 1200) {
      return json({ error: "For copyright reports, identify the original work (10–1,200 characters)." }, 400, corsHeaders);
    }
    if (isRightsHolderReason && (copyrightChallengedMaterial.length < 5 || copyrightChallengedMaterial.length > 800)) {
      return json({ error: "Describe the exact material challenged and where it appears in the MedHooks post (5–800 characters)." }, 400, corsHeaders);
    }
    if (!isRightsHolderReason && copyrightChallengedMaterial.length > 800) {
      return json({ error: "Challenged material location must be 800 characters or fewer." }, 400, corsHeaders);
    }
    const claimsAuthority = copyrightReporterRole === "rights_holder" || copyrightReporterRole === "authorized_agent";
    if (claimsAuthority && body.copyrightAuthorityConfirmed !== true) {
      return json({ error: "Confirm that you are the copyright owner or authorized to act on their behalf." }, 400, corsHeaders);
    }
  }

  let reportExplanation = explanation;
  if (isCopyrightNotice) {
    const claimsAuthority = copyrightReporterRole === "rights_holder" || copyrightReporterRole === "authorized_agent";
    const intakeLabel = claimsAuthority
      ? "Rights-holder / authorized-agent copyright complaint (platform human review; not a statutory DMCA/DSA notice)"
      : "Community copyright concern (informal community flag for moderator review)";
    const roleLabel = copyrightReporterRole === "rights_holder"
      ? "Rights-holder (copyright owner)"
      : copyrightReporterRole === "authorized_agent"
        ? "Authorized representative acting for rights-holder"
        : "Community member (does not claim rights-holder authority)";
    const parts = [
      explanation,
      `Intake type: ${intakeLabel}`,
      `Requester relationship: ${roleLabel}`,
      `Original work identified by reporter: ${copyrightWorkDescription}`,
    ];
    if (copyrightChallengedMaterial) {
      parts.push(`Challenged material & location in post: ${copyrightChallengedMaterial}`);
    }
    parts.push(
      claimsAuthority
        ? "Rights-holder/authorized-agent declaration: confirmed by reporter."
        : "Authority status: informal community notice; no rights-holder authority claimed.",
    );
    reportExplanation = parts.join("\n\n");
  }
  if (reportExplanation.length > 3000) {
    return json({ error: "Combined report and copyright details must be 3,000 characters or fewer." }, 400, corsHeaders);
  }

  // Validate an attached session when present, but never persist the account ID.
  const authHeader = req.headers.get("Authorization");
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  // supabase-js may attach the public anon/publishable key as a Bearer value
  // when the visitor is not signed in. That is not a user session.
  const isPublicApiKey = bearerToken === supabaseAnonKey ||
    bearerToken === (Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "") ||
    bearerToken === (req.headers.get("apikey") || "");
  if (bearerToken && !isPublicApiKey) {
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: "Bearer " + bearerToken } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await userClient.auth.getUser();
    if (error || !data.user) return json({ error: "Your sign-in session expired. Refresh the page and retry." }, 401, corsHeaders);
    // Deliberately do not retain data.user.id in the report.
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Cloudflare's connecting-IP header is preferred. If unavailable, the email
  // limit still applies. Only an HMAC digest is stored; raw IP is never persisted.
  const networkAddress = req.headers.get("cf-connecting-ip")?.trim() || "";
  const networkHash = networkAddress
    ? await privateHash(serviceRoleKey, "network:" + networkAddress)
    : null;
  const emailHash = await privateHash(serviceRoleKey, "email:" + reporterEmail);

  if (networkHash) {
    const { data: networkAllowed, error } = await admin.rpc("consume_report_rate_limit", {
      p_key_hash: networkHash,
      p_limit: REPORT_RATE_LIMITS.network.limit,
      p_window_seconds: REPORT_RATE_LIMITS.network.windowSeconds,
    });
    if (error) {
      console.error("Network report rate limit unavailable", error.message);
      return json({ error: "Report service is temporarily unavailable. Please try again later." }, 503, corsHeaders);
    }
    if (networkAllowed !== true) return json({ error: "Too many reports from this network. Please try again later." }, 429, corsHeaders);
  }

  const { data: emailAllowed, error: emailLimitError } = await admin.rpc("consume_report_rate_limit", {
    p_key_hash: emailHash,
    p_limit: REPORT_RATE_LIMITS.email.limit,
    p_window_seconds: REPORT_RATE_LIMITS.email.windowSeconds,
  });
  if (emailLimitError) {
    console.error("Email report rate limit unavailable", emailLimitError.message);
    return json({ error: "Report service is temporarily unavailable. Please try again later." }, 503, corsHeaders);
  }
  if (emailAllowed !== true) return json({ error: "This email address has reached the report limit for today." }, 429, corsHeaders);

  const uuidMatch = postReference.match(/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i);
  let mnemonicId: string | null = null;
  if (uuidMatch) {
    const lookup = await admin.from("mnemonics").select("id").eq("id", uuidMatch[0]).maybeSingle();
    if (lookup.error) return json({ error: "Could not verify the referenced post." }, 503, corsHeaders);
    mnemonicId = lookup.data?.id || null;
  }

  const recoveryCode = typeof body.recoveryCode === "string" ? body.recoveryCode.trim().toUpperCase() : "";
  let recoveryTokenId: string | null = null;
  if (recoveryCode) {
    if (reason !== "Contributor request to remove a post" || !/^(?:MH-[A-HJ-NP-Z2-9]{4}(?:-[A-HJ-NP-Z2-9]{4}){2}|MH-[0-9A-F]{64})$/.test(recoveryCode) || !mnemonicId) {
      return json({ error: "Enter a valid recovery code for the exact post-removal request." }, 400, corsHeaders);
    }
    const hashBytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(recoveryCode)));
    const codeHash = Array.from(hashBytes, byte => byte.toString(16).padStart(2, "0")).join("");
    const verified = await admin.rpc("verify_anonymous_post_recovery", {
      p_code_hash: codeHash,
      p_mnemonic_id: mnemonicId,
    });
    if (verified.error) {
      console.error("Recovery-code verification unavailable", verified.error.message);
      return json({ error: "Recovery-code verification is temporarily unavailable. Please try again later." }, 503, corsHeaders);
    }
    if (typeof verified.data !== "string") {
      return json({ error: "That recovery code does not authorize a removal request for this post." }, 403, corsHeaders);
    }
    recoveryTokenId = verified.data;
  }

  const inserted = await admin.from("reports").insert({
    mnemonic_id: mnemonicId,
    post_reference: postReference,
    reason_code: reason,
    explanation: reportExplanation,
    reporter_name: reporterName,
    reporter_email: reporterEmail,
    reporter_user_id: null,
    good_faith_confirmed: true,
    recovery_token_id: recoveryTokenId,
  });

  if (inserted.error) {
    console.error("Report insert failed", inserted.error.message);
    return json({ error: "Could not save your report. Please try again." }, 500, corsHeaders);
  }

  return json({ received: true }, 200, corsHeaders);
});
