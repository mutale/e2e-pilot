import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const { runId1, runId2 } = await request.json();

  if (!runId1 || !runId2) {
    return NextResponse.json(
      { error: "Both runId1 and runId2 are required" },
      { status: 400 },
    );
  }

  const [run1, run2] = await Promise.all([
    prisma.testRun.findUnique({
      where: { id: runId1 },
      include: { testCase: true, artifacts: true },
    }),
    prisma.testRun.findUnique({
      where: { id: runId2 },
      include: { testCase: true, artifacts: true },
    }),
  ]);

  if (!run1 || !run2) {
    return NextResponse.json({ error: "Run not found" }, { status: 404 });
  }

  const statusChanged = run1.status !== run2.status;

  const duration1 = run1.finishedAt
    ? new Date(run1.finishedAt).getTime() - new Date(run1.startedAt).getTime()
    : null;
  const duration2 = run2.finishedAt
    ? new Date(run2.finishedAt).getTime() - new Date(run2.startedAt).getTime()
    : null;

  return NextResponse.json({
    run1: {
      id: run1.id,
      status: run1.status,
      duration: duration1,
      startedAt: run1.startedAt,
      errorMessage: run1.errorMessage,
      screenshots: run1.artifacts.filter((a) => a.type === "screenshot"),
      testName: run1.testCase.name,
    },
    run2: {
      id: run2.id,
      status: run2.status,
      duration: duration2,
      startedAt: run2.startedAt,
      errorMessage: run2.errorMessage,
      screenshots: run2.artifacts.filter((a) => a.type === "screenshot"),
      testName: run2.testCase.name,
    },
    statusChanged,
    durationDelta:
      duration1 !== null && duration2 !== null ? duration2 - duration1 : null,
  });
}
