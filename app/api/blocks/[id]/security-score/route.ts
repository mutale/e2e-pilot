import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

const SEVERITY_WEIGHTS: Record<string, number> = {
  critical: 20,
  high: 15,
  medium: 10,
  low: 5,
  info: 2,
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  // Find all test cases in security-mode scopes of this block
  const securityScopes = await prisma.testScope.findMany({
    where: { blockId: id, testMode: "security" },
    include: {
      sections: {
        include: {
          testCases: {
            include: {
              runs: {
                orderBy: { startedAt: "desc" },
                take: 1,
              },
            },
          },
        },
      },
    },
  });

  const bySeverity = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  const byStatus: Record<string, number> = {
    open: 0,
    "in-progress": 0,
    resolved: 0,
    "accepted-risk": 0,
  };
  const byOwasp: Record<
    string,
    { total: number; passed: number; failed: number }
  > = {};
  const recentRuns: Array<{
    id: string;
    status: string;
    severity: string;
    testName: string;
    owaspCategory: string;
    remediationStatus: string;
    startedAt: string;
  }> = [];

  let totalFindings = 0;
  let score = 100;

  for (const scope of securityScopes) {
    for (const section of scope.sections) {
      for (const tc of section.testCases) {
        const latestRun = tc.runs[0];
        if (!latestRun) continue;

        totalFindings++;

        // Severity counts
        const sev = latestRun.severity || "info";
        if (sev in bySeverity) {
          bySeverity[sev as keyof typeof bySeverity]++;
        }

        // Remediation status counts
        const remStatus = latestRun.remediationStatus || "open";
        if (remStatus in byStatus) {
          byStatus[remStatus]++;
        }

        // OWASP grouping
        const owasp = tc.owaspCategory || "Uncategorized";
        if (!byOwasp[owasp]) {
          byOwasp[owasp] = { total: 0, passed: 0, failed: 0 };
        }
        byOwasp[owasp].total++;
        if (latestRun.status === "passed") {
          byOwasp[owasp].passed++;
        } else if (
          latestRun.status === "failed" ||
          latestRun.status === "error"
        ) {
          byOwasp[owasp].failed++;
        }

        // Score deduction for failed tests
        if (
          latestRun.status === "failed" ||
          latestRun.status === "error"
        ) {
          const weight = SEVERITY_WEIGHTS[sev] ?? 2;
          score -= weight;
        }

        recentRuns.push({
          id: latestRun.id,
          status: latestRun.status,
          severity: sev,
          testName: tc.name,
          owaspCategory: tc.owaspCategory || "",
          remediationStatus: latestRun.remediationStatus || "open",
          startedAt: latestRun.startedAt.toISOString(),
        });
      }
    }
  }

  score = Math.max(0, score);

  // Sort recent runs by date descending, take top 10
  recentRuns.sort(
    (a, b) =>
      new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
  );
  const topRuns = recentRuns.slice(0, 10);

  return NextResponse.json({
    score,
    totalFindings,
    bySeverity,
    byStatus,
    byOwasp,
    recentRuns: topRuns,
  });
}
