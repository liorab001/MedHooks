// MedHooks AI moderation screening. Deploy with Supabase Edge Functions.
// Uses OpenAI's Moderation endpoint (free endpoint) for text and optional image safety.
// This does NOT determine copyright ownership, medical accuracy, or user bans.
// A flag should hold content for moderator review, not punish an account.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Sign in required" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const openAiKey = Deno.env.get("OPENAI_API_KEY");
  if (!supabaseUrl || !supabaseAnonKey || !openAiKey) {
    return json({ error: "Server moderation secrets are not configured" }, 503);
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return json({ error: "Invalid session" }, 401);

  let body: { text?: string; imageBase64?: string; imageMime?: string };
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }

  const text = [body.text].filter(Boolean).join("").trim();
  if (!text && !body.imageBase64) return json({ error: "Provide text or image" }, 400);
  if (text.length > 3000) return json({ error: "Text too long (max 3000 characters)" }, 400);

  const inputs: Array<Record<string, unknown>> = [];
  if (text) inputs.push({ type: "text", text });
  if (body.imageBase64) {
    const mime = body.imageMime || "image/png";
    if (!["image/png", "image/jpeg", "image/webp"].includes(mime)) {
      return json({ error: "Only PNG, JPEG, and WebP are supported" }, 400);
    }
    // Keep requests small; the frontend should resize/compress uploads before screening.
    if (body.imageBase64.length > 5_000_000) return json({ error: "Image payload too large" }, 413);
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
    return json({ error: "Moderation provider unavailable" }, 502);
  }

  const result = await response.json();
  const moderation = result.results?.[0];
  const categories = moderation?.categories || {};
  const scores = moderation?.category_scores || {};
  return json({
    flagged: Boolean(moderation?.flagged),
    categories,
    scores,
    model: "omni-moderation-latest",
    note: "Safety moderation only. Copyright, medical correctness, and policy context require separate review."
  }, 200);
});

function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
