// Synthetic-only adapter for exercising MedHooks local image scanning inside Supabase Edge Runtime.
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

Deno.serve(async (request: Request) => {
  const { pathname } = new URL(request.url);
  if (pathname === "/_internal/health") return Response.json({ status: "ok" });
  if (pathname !== "/image-policy-envelope-smoke") return new Response("Not found", { status: 404 });
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });

  try {
    const worker = await EdgeRuntime.userWorkers.create({
      servicePath: "/workspace/scripts/edge-runtime-policy-smoke/user",
      memoryLimitMb: 256,
      workerTimeoutMs: 120_000,
      noModuleCache: false,
      envVars: [],
      forceCreate: true,
      cpuTimeSoftLimitMs: 1_500,
      cpuTimeHardLimitMs: 2_000,
      staticPatterns: [],
      context: { useReadSyncFileAPI: true },
    });
    return await worker.fetch(request);
  } catch {
    // Never return raw runtime/provider exceptions from this synthetic diagnostic.
    return Response.json({ ok: false, error: "Isolated image-policy worker failed before returning a result." }, { status: 500 });
  }
});
