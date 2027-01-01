import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";

const ROOT = process.cwd();
const PORT = Number(process.env.MEDHOOKS_BROWSER_PORT || 8000);
const SUPABASE_UPSTREAM = "http://127.0.0.1:54321";
// The synthetic member browser submits through the actual local Edge Function;
// Auth, REST and Storage continue through the same-origin Supabase proxy.
const LOCAL_FUNCTION_UPSTREAMS = new Map([
  ["/functions/v1/submit-mnemonic", "http://127.0.0.1:8781"],
]);
const API_PREFIXES = [
  "/auth/v1",
  "/rest/v1",
  "/storage/v1",
  "/functions/v1",
  "/realtime/v1",
  "/graphql/v1",
];
const MIME = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
  [".ico", "image/x-icon"],
]);

function isSupabaseApiPath(pathname) {
  return API_PREFIXES.some((prefix) =>
    pathname === prefix || pathname.startsWith(prefix + "/")
  );
}

function createForwardHeaders(incoming) {
  const headers = new Headers();
  for (const [name, rawValue] of Object.entries(incoming)) {
    if (rawValue == null || [
      "host", "connection", "keep-alive", "proxy-authenticate",
      "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade",
    ].includes(name.toLowerCase())) continue;
    headers.set(name, Array.isArray(rawValue) ? rawValue.join(", ") : String(rawValue));
  }
  return headers;
}

async function proxyApi(request, response, url) {
  const upstreamBase = LOCAL_FUNCTION_UPSTREAMS.get(url.pathname) || SUPABASE_UPSTREAM;
  const target = new URL(url.pathname + url.search, upstreamBase);
  const method = request.method || "GET";
  const hasBody = !["GET", "HEAD"].includes(method);
  try {
    const upstream = await fetch(target, {
      method,
      headers: createForwardHeaders(request.headers),
      body: hasBody ? request : undefined,
      ...(hasBody ? { duplex: "half" } : {}),
      redirect: "manual",
    });
    response.statusCode = upstream.status;
    upstream.headers.forEach((value, name) => {
      if ([
        "connection", "keep-alive", "proxy-authenticate", "proxy-authorization",
        "te", "trailer", "transfer-encoding", "upgrade", "content-length",
      ].includes(name.toLowerCase())) return;
      response.setHeader(name, value);
    });
    if (method === "HEAD" || !upstream.body) {
      response.end();
      return;
    }
    const reader = upstream.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!response.write(Buffer.from(value))) {
        await new Promise((resolveDrain) => response.once("drain", resolveDrain));
      }
    }
    response.end();
  } catch (error) {
    response.statusCode = 502;
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.end(JSON.stringify({
      error: "local_supabase_proxy_failed",
      message: error instanceof Error ? error.message : "unknown error",
    }));
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || "/", "http://127.0.0.1:" + PORT);
  if (isSupabaseApiPath(url.pathname)) {
    await proxyApi(request, response, url);
    return;
  }

  if (!["GET", "HEAD"].includes(request.method || "GET")) {
    response.statusCode = 405;
    response.end("Method not allowed");
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    response.statusCode = 400;
    response.end("Bad request");
    return;
  }
  if (pathname === "/") pathname = "/index.html";
  const target = resolve(ROOT, "." + pathname);
  if (target !== ROOT && !target.startsWith(ROOT + sep)) {
    response.statusCode = 403;
    response.end("Forbidden");
    return;
  }

  try {
    const body = await readFile(target);
    response.statusCode = 200;
    response.setHeader("Content-Type", MIME.get(extname(target).toLowerCase()) || "application/octet-stream");
    response.setHeader("Content-Length", body.length);
    response.setHeader("Cache-Control", "no-store");
    if (request.method === "HEAD") response.end();
    else response.end(body);
  } catch {
    response.statusCode = 404;
    response.end("Not found");
  }
});

server.listen(PORT, "127.0.0.1", () => {
  process.stdout.write("[moderation-browser-server] listening on 127.0.0.1:" + PORT +
    "; Supabase API proxy target fixed to 127.0.0.1:54321\n");
});
