import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";

export { emitRunEvent } from "@/lib/events";

export async function GET(req: NextRequest) {
  const encoder = new TextEncoder();
  const runStates = new Map<string, string>();
  // Track total runs per block for accurate progress
  const blockTotals = new Map<string, number>();
  let hadRunning = false;

  try {
    const recent = await prisma.testRun.findMany({
      orderBy: { startedAt: "desc" },
      take: 50,
      select: { id: true, status: true },
    });
    for (const r of recent) runStates.set(r.id, r.status);
    hadRunning = recent.some((r) => r.status === "running");
  } catch {}

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;

      const emit = (event: Record<string, unknown>) => {
        if (closed) return;
        try { controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`)); } catch {}
      };

      const poll = setInterval(async () => {
        if (closed) return;
        try {
          const recent = await prisma.testRun.findMany({
            orderBy: { startedAt: "desc" },
            take: 50,
            select: { id: true, status: true, testCaseId: true, errorMessage: true, startedAt: true },
          });

          const hasRunning = recent.some((r) => r.status === "running" || r.status === "pending");

          for (const run of recent) {
            const prevStatus = runStates.get(run.id);
            if (prevStatus === run.status) continue;

            // Look up block
            let blockId = "";
            try {
              const tc = await prisma.testCase.findUnique({
                where: { id: run.testCaseId },
                select: { section: { select: { scope: { select: { block: { select: { id: true } } } } } } },
              });
              blockId = tc?.section?.scope?.block?.id || "";
            } catch {}

            // Compute total: count all runs (including pending) for this block from same batch
            if (blockId && !blockTotals.has(blockId)) {
              // Count all pending + running + just-completed runs in the last 2 minutes
              try {
                const blockRunCount = await prisma.testRun.count({
                  where: {
                    testCase: { section: { scope: { blockId } } },
                    startedAt: { gte: new Date(Date.now() - 120000) },
                  },
                });
                blockTotals.set(blockId, blockRunCount);
              } catch {
                blockTotals.set(blockId, 1);
              }
            }
            const total = blockTotals.get(blockId) || 0;

            const base = { testCaseId: run.testCaseId, runId: run.id, blockId, total };

            if (!prevStatus) {
              if (run.status === "running") {
                emit({ type: "test-start", ...base });
              } else if (run.status === "passed") {
                emit({ type: "test-pass", ...base });
              } else {
                emit({ type: "test-fail", ...base, message: run.errorMessage?.slice(0, 500) });
              }
            } else if (prevStatus === "running") {
              if (run.status === "passed") {
                emit({ type: "test-pass", ...base });
              } else {
                emit({ type: "test-fail", ...base, message: run.errorMessage?.slice(0, 500) });
              }
            }

            runStates.set(run.id, run.status);
          }

          if (hadRunning && !hasRunning) {
            emit({ type: "run-complete", testCaseId: "", runId: "", message: "All tests completed" });
            blockTotals.clear(); // Reset for next run
          }

          hadRunning = hasRunning;
        } catch {}
      }, 500);

      const keepalive = setInterval(() => {
        if (closed) return;
        try { controller.enqueue(encoder.encode(": keepalive\n\n")); } catch { clearInterval(keepalive); }
      }, 30_000);

      req.signal.addEventListener("abort", () => {
        closed = true;
        clearInterval(poll);
        clearInterval(keepalive);
      });
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" },
  });
}
