import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const url = new URL(req.url);
  const format = url.searchParams.get("format") || "json";

  const block = await prisma.testBlock.findUnique({
    where: { id },
    include: {
      scopes: {
        where: { testMode: "security" },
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
      },
    },
  });

  if (!block) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const SEVERITY_WEIGHTS: Record<string, number> = {
    critical: 20,
    high: 15,
    medium: 10,
    low: 5,
    info: 2,
  };

  let score = 100;
  let totalTests = 0;
  let passed = 0;
  let failed = 0;
  const bySeverity: Record<string, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
  };

  type FindingRow = {
    test: string;
    owasp: string;
    severity: string;
    status: string;
    description: string;
    remediation: string;
    date: string;
  };

  const findings: FindingRow[] = [];

  for (const scope of block.scopes) {
    for (const section of scope.sections) {
      for (const tc of section.testCases) {
        const latestRun = tc.runs[0];
        if (!latestRun) continue;

        totalTests++;
        const sev = latestRun.severity || "info";
        const status = latestRun.status;

        if (status === "passed") {
          passed++;
        } else if (status === "failed" || status === "error") {
          failed++;
          const weight = SEVERITY_WEIGHTS[sev] ?? 2;
          score -= weight;
        }

        if (sev in bySeverity) {
          bySeverity[sev]++;
        }

        findings.push({
          test: tc.name,
          owasp: tc.owaspCategory || "",
          severity: sev,
          status,
          description: tc.freeText || "",
          remediation: latestRun.remediationStatus || "open",
          date: latestRun.startedAt.toISOString(),
        });
      }
    }
  }

  score = Math.max(0, score);

  if (format === "csv") {
    const header = "Test,OWASP,Severity,Status,Remediation,Date";
    const rows = findings.map(
      (f) =>
        `"${f.test.replace(/"/g, '""')}",${f.owasp},${f.severity},${f.status},${f.remediation},${f.date}`
    );
    const csv = [header, ...rows].join("\n");

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="security-report-${id}.csv"`,
      },
    });
  }

  return NextResponse.json({
    block: { name: block.name, url: block.startUrl },
    generatedAt: new Date().toISOString(),
    score,
    summary: { total: totalTests, passed, failed },
    bySeverity,
    findings,
  });
}
