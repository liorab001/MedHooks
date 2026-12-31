// MedHooks AI moderation screening. Deploy with Supabase Edge Functions.
// Uses OpenAI's Moderation endpoint (free endpoint) for text and optional image safety.
// This does NOT determine copyright ownership, medical accuracy, or user bans.
// A flag should hold content for moderator review, not punish an account.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://liorab001.github.io",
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

Deno.serve(async (req) => {
  const corsHeaders = corsHeadersFor(req);
  const origin = req.headers.get("Origin") || "";
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) return new Response("Origin not allowed", { status: 403, headers: corsHeaders });
    return new Response("ok", { headers: corsHeaders });
  }
  if (origin && !allowedOrigins.has(origin)) return json({ error: "Origin not allowed" }, 403, corsHeaders);
  if (req.method !== "POST") return json({ error: "POST required" }, 405, corsHeaders);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Sign in required" }, 401, corsHeaders);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const openAiKey = Deno.env.get("OPENAI_API_KEY");
  if (!supabaseUrl || !supabaseAnonKey || !openAiKey) {
    return json({ error: "Server moderation secrets are not configured" }, 503, corsHeaders);
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return json({ error: "Invalid session" }, 401, corsHeaders);

  let body: { text?: string; imageBase64?: string; imageMime?: string };
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400, corsHeaders); }

  if (body.text !== undefined && typeof body.text !== "string") return json({ error: "Text must be a string" }, 400, corsHeaders);
  if (body.imageBase64 !== undefined && typeof body.imageBase64 !== "string") return json({ error: "Image must be base64 text" }, 400, corsHeaders);
  const text = String(body.text || "").trim();
  if (!text && !body.imageBase64) return json({ error: "Provide text or image" }, 400, corsHeaders);
  if (text.length > 3000) return json({ error: "Text too long (max 3000 characters)" }, 400, corsHeaders);

  const inputs: Array<Record<string, unknown>> = [];
  if (text) inputs.push({ type: "text", text });
  if (body.imageBase64) {
    const mime = body.imageMime || "image/png";
    if (!["image/png", "image/jpeg", "image/webp"].includes(mime)) {
      return json({ error: "Only PNG, JPEG, and WebP are supported" }, 400, corsHeaders);
    }
    // Keep requests small; the frontend should resize/compress uploads before screening.
    if (body.imageBase64.length > 5_000_000) return json({ error: "Image payload too large" }, 413, corsHeaders);
    inputs.push({ type: "image_url", image_url: { url: `data:${mime};base64,${body.imageBase64}` } });
  }

  const response = await fetch("https://api.openai.com/v1/moderations", {
    method: "POST",
    headers: { "Authorization": `Bearer ${openAiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "omni-moderation-latest", input: inputs }),
  });
  if (!response.ok) {
    const detail = await response.text();
    console.error("OpenAI moderation request failed", response.status, detail.slice(0, 500));
    return json({ error: "Moderation provider unavailable" }, 502, corsHeaders);
  }

  const result = await response.json();
  const moderationResults = Array.isArray(result.results) ? result.results : [];
  if (moderationResults.length === 0) return json({ error: "Moderation provider returned no results" }, 502, corsHeaders);

  // Aggregate every result. When text and an image are sent together, never
  // ignore a flag returned for a later item in the response array.
  const categoryNames = new Set<string>();
  for (const item of moderationResults) {
    for (const category of Object.keys(item.categories || {})) categoryNames.add(category);
  }
  const categories: Record<string, boolean> = {};
  const scores: Record<string, number> = {};
  for (const category of categoryNames) {
    categories[category] = moderationResults.some(item => Boolean(item.categories?.[category]));
    scores[category] = Math.max(...moderationResults.map(item => Number(item.category_scores?.[category]) || 0));
  }
  return json({
    flagged: moderationResults.some(item => Boolean(item.flagged)),
    categories,
    scores,
    resultsProcessed: moderationResults.length,
    model: "omni-moderation-latest",
    note: "Safety moderation only. Copyright, medical correctness, and policy context require separate review."
  }, 200, corsHeaders);
});

function json(value: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}
