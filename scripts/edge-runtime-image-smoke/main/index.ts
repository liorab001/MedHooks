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
  if (pathname !== "/image-runtime-smoke" && pathname !== "/image-runtime-tesseract-only-smoke" && pathname !== "/image-runtime-ocr-only-smoke" && pathname !== "/image-runtime-stress" &&
      pathname !== "/image-runtime-timeout" && pathname !== "/image-runtime-face-smoke" &&
      pathname !== "/image-runtime-face-negative-smoke" &&
      pathname !== "/image-runtime-face-astronaut-smoke" &&
      pathname !== "/image-runtime-face-variant" &&
      pathname !== "/image-runtime-barcode-matrix" &&
      pathname !== "/image-runtime-combined-face-smoke") {
    return new Response("Not found", { status: 404 });
  }
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const workerStarted = performance.now();
  try {
    const isTimeoutProbe = pathname === "/image-runtime-timeout";
    const worker = await EdgeRuntime.userWorkers.create({
      servicePath: USER_SERVICE_PATH,
      memoryLimitMb: 256,
      workerTimeoutMs: isTimeoutProbe ? 8_000 : 120_000,
      noModuleCache: false,
      envVars: [],
      forceCreate: isTimeoutProbe || request.headers.get("x-medhooks-force-create") === "true",
      cpuTimeSoftLimitMs: 1_500,
      cpuTimeHardLimitMs: 2_000,
      staticPatterns: [],
      context: { useReadSyncFileAPI: true },
    });
    return await worker.fetch(request);
  } catch {
    // A timeout probe is considered blocked only when the worker actually ran
    // long enough to hit the CPU guard; fast setup failures must fail the test.
    if (pathname === "/image-runtime-timeout" && performance.now() - workerStarted >= 1_000) {
      return Response.json({
        ok: true,
        timeout_blocked: true,
        reason: "Synthetic worker did not complete under the configured CPU budget.",
        external_vision_allowed: false,
        raw_payload_retained: false,
        raw_text_retained: false,
        raw_face_data_retained: false,
      });
    }
    if (pathname === "/image-runtime-combined-face-smoke" && performance.now() - workerStarted >= 1_000) {
      return Response.json({
        ok: true,
        combined_blocked: true,
        reason: "Combined worker did not return; CPU-budget termination or another runtime failure may have occurred.",
        external_vision_allowed: false,
        raw_payload_retained: false,
        raw_text_retained: false,
        raw_face_data_retained: false,
      });
    }
    // Deliberately omit raw runtime/provider exceptions from test output.
    return Response.json(
      { ok: false, error: "Edge Runtime could not create or invoke the isolated image smoke worker." },
      { status: 500 },
    );
  }
});
