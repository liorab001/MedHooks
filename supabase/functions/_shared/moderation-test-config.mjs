export const DEFAULT_OPENAI_MODERATIONS_ENDPOINT = "https://api.openai.com/v1/moderations";

const LOOPBACK_HOSTNAMES = new Set(["127.0.0.1", "localhost", "[::1]"]);

function parseLoopbackHttpUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;

  try {
    const url = new URL(value.trim());
    if (!["http:", "https:"].includes(url.protocol)) return null;
    if (!LOOPBACK_HOSTNAMES.has(url.hostname.toLowerCase())) return null;
    if (url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

/**
 * Test-only provider seam. A non-default Moderations URL is accepted only when
 * both the Supabase backend and the target endpoint are loopback HTTP services.
 * Hosted deployments therefore retain the fixed OpenAI endpoint.
 */
export function resolveOpenAIModerationsEndpoint({ supabaseUrl, override } = {}) {
  const requested = typeof override === "string" ? override.trim() : "";
  if (!requested) return DEFAULT_OPENAI_MODERATIONS_ENDPOINT;

  const localBackend = parseLoopbackHttpUrl(supabaseUrl);
  const localTarget = parseLoopbackHttpUrl(requested);
  if (!localBackend || !localTarget || localTarget.protocol !== "http:" ||
      localTarget.pathname !== "/v1/moderations" || localTarget.search || localTarget.hash) {
    throw new Error(
      "OPENAI_MODERATIONS_URL is test-only and requires loopback Supabase and loopback HTTP /v1/moderations endpoints.",
    );
  }

  return localTarget.toString();
}

/**
 * Allows standalone HTTP-handler execution only against a disposable local
 * Supabase URL. Without the test port, Deno.serve keeps its normal defaults.
 */
export function getLocalHandlerServeOptions({ supabaseUrl, testPort } = {}) {
  if (testPort === undefined || testPort === null || String(testPort).trim() === "") {
    return {};
  }

  if (!parseLoopbackHttpUrl(supabaseUrl)) {
    throw new Error("MEDHOOKS_LOCAL_TEST_PORT is permitted only with a loopback Supabase URL.");
  }

  const rawPort = String(testPort).trim();
  if (!/^[0-9]{1,5}$/.test(rawPort)) {
    throw new Error("MEDHOOKS_LOCAL_TEST_PORT must be an integer between 1024 and 65535.");
  }

  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error("MEDHOOKS_LOCAL_TEST_PORT must be an integer between 1024 and 65535.");
  }

  return { hostname: "127.0.0.1", port };
}
