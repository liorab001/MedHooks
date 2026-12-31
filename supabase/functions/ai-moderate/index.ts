// Retired legacy endpoint.
// AI screening now runs only inside the server-authoritative submit-mnemonic
// Edge Function so that the result and publication decision cannot be spoofed.
const allowedOrigins = new Set([
  "https://medhooks.netlify.app",
  "https://liorab001.github.io",
  "https://medhooks.app",
  "https://www.medhooks.app",
  "http://127.0.0.1:8000",
  "http://localhost:8000",
]);

Deno.serve((req: Request) => {
  const origin = req.headers.get("Origin") || "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
  if (allowedOrigins.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) return new Response("Origin not allowed", { status: 403, headers });
    return new Response("ok", { headers });
  }
  return new Response(JSON.stringify({
    error: "This endpoint has been retired. Submit mnemonics through the MedHooks submission form."
  }), { status: 410, headers });
});
