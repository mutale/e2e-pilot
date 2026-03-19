import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET() {
  const allRuns = await prisma.testRun.findMany({
    include: { testCase: true },
    orderBy: { startedAt: "desc" },
  });

  // Get latest run per test case
  const latestByTest = new Map<string, (typeof allRuns)[0]>();
  for (const run of allRuns) {
    if (!latestByTest.has(run.testCaseId)) {
      latestByTest.set(run.testCaseId, run);
    }
  }

  const latest = Array.from(latestByTest.values());
  const passed = latest.filter((r) => r.status === "passed").length;
  const failed = latest.filter((r) => r.status === "failed").length;
  const error = latest.filter((r) => r.status === "error").length;
  const total = latest.length;
  const pending = (await prisma.testCase.count()) - total;

  // Calculate pass rate over time (last 30 days, grouped by day)
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const recentRuns = allRuns.filter(
    (r) => r.finishedAt && new Date(r.finishedAt) > thirtyDaysAgo
  );

  const dailyStats: Record<
    string,
    { passed: number; failed: number; total: number }
  > = {};
  for (const run of recentRuns) {
    if (!run.finishedAt) continue;
    const day = new Date(run.finishedAt).toISOString().split("T")[0];
    if (!dailyStats[day])
      dailyStats[day] = { passed: 0, failed: 0, total: 0 };
    dailyStats[day].total++;
    if (run.status === "passed") dailyStats[day].passed++;
    if (run.status === "failed" || run.status === "error")
      dailyStats[day].failed++;
  }

  const trend = Object.entries(dailyStats)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, stats]) => ({
      date,
      passRate:
        stats.total > 0
          ? Math.round((stats.passed / stats.total) * 100)
          : 0,
      ...stats,
    }));

  // Slowest tests (by average duration)
  const durationByTest: Record<
    string,
    { name: string; durations: number[] }
  > = {};
  for (const run of recentRuns) {
    if (!run.finishedAt) continue;
    const dur =
      new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime();
    if (!durationByTest[run.testCaseId]) {
      durationByTest[run.testCaseId] = {
        name: run.testCase.name,
        durations: [],
      };
    }
    durationByTest[run.testCaseId].durations.push(dur);
  }

  const slowest = Object.entries(durationByTest)
    .map(([id, { name, durations }]) => ({
      id,
      name,
      avgDuration: Math.round(
        durations.reduce((a, b) => a + b, 0) / durations.length
      ),
    }))
    .sort((a, b) => b.avgDuration - a.avgDuration)
    .slice(0, 10);

  // Flaky tests (alternating pass/fail in recent runs)
  const flakyTests: Array<{ id: string; name: string; flakyCount: number }> =
    [];
  const runsByTest: Record<string, typeof allRuns> = {};
  for (const run of recentRuns) {
    if (!runsByTest[run.testCaseId]) runsByTest[run.testCaseId] = [];
    runsByTest[run.testCaseId].push(run);
  }
  for (const [testId, runs] of Object.entries(runsByTest)) {
    if (runs.length < 3) continue;
    let flips = 0;
    for (let i = 1; i < runs.length; i++) {
      if (
        runs[i].status !== runs[i - 1].status &&
        ["passed", "failed"].includes(runs[i].status) &&
        ["passed", "failed"].includes(runs[i - 1].status)
      ) {
        flips++;
      }
    }
    if (flips >= 2) {
      flakyTests.push({
        id: testId,
        name: runs[0].testCase.name,
        flakyCount: flips,
      });
    }
  }

  const passRate = total > 0 ? Math.round((passed / total) * 100) : 100;

  return NextResponse.json({
    passRate,
    passed,
    failed,
    error,
    pending,
    total: passed + failed + error + pending,
    trend,
    slowest,
    flakyTests,
  });
}
