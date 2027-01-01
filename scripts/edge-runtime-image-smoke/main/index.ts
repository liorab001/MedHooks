// Supabase Edge Runtime main-worker adapter for an isolated CI smoke test.
// This is not a deployable MedHooks Edge Function and accepts synthetic fixtures only.
type RuntimeWorker = { fetch(request: Request): Promise<Response> };
declare const EdgeRuntime: {
  userWorkers: {
    create(options: {
      servicePath: string;
      memoryLimitMb: number;
      workerTimeoutMs: number;
      noModuleCache: boolean;
      envVars: [string, string][];
      forceCreate: boolean;
      cpuTimeSoftLimitMs: number;
      cpuTimeHardLimitMs: number;
      staticPatterns: string[];
      context: { useReadSyncFileAPI: boolean };
    }): Promise<RuntimeWorker>;
  };
};

const USER_SERVICE_PATH = "/workspace/scripts/edge-runtime-image-smoke/user";

Deno.serve(async (request: Request) => {
  const { pathname } = new URL(request.url);
  if (pathname === "/_internal/health") {
    return Response.json({ status: "ok" });
  }
  if (pathname !== "/image-runtime-smoke" && pathname !== "/image-runtime-stress") {
    return new Response("Not found", { status: 404 });
  }
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const worker = await EdgeRuntime.userWorkers.create({
      servicePath: USER_SERVICE_PATH,
      memoryLimitMb: 256,
      workerTimeoutMs: 120_000,
      noModuleCache: false,
      envVars: [],
      forceCreate: request.headers.get("x-medhooks-force-create") === "true",
      cpuTimeSoftLimitMs: 1_500,
      cpuTimeHardLimitMs: 2_000,
      staticPatterns: [],
      context: { useReadSyncFileAPI: true },
    });
    return await worker.fetch(request);
  } catch {
    // Deliberately omit raw runtime/provider exceptions from test output.
    return Response.json(
      { ok: false, error: "Edge Runtime could not create or invoke the isolated image smoke worker." },
      { status: 500 },
    );
  }
});
