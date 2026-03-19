import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(_req.url);
  const format = url.searchParams.get("format") || "html";

  const block = await prisma.testBlock.findUnique({
    where: { id },
    include: {
      scopes: {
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

  if (!block) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Collect stats
  let totalTests = 0, passed = 0, failed = 0, pending = 0;
  const scopeResults: Array<{
    name: string;
    testMode: string;
    sections: Array<{
      name: string;
      tests: Array<{
        name: string;
        status: string;
        duration: number | null;
        error: string;
      }>;
    }>;
  }> = [];

  for (const scope of block.scopes) {
    const scopeData = { name: scope.name, testMode: scope.testMode, sections: [] as any[] };
    for (const section of scope.sections) {
      const sectionData = { name: section.name, tests: [] as any[] };
      for (const tc of section.testCases) {
        totalTests++;
        const latestRun = tc.runs[0];
        const status = latestRun?.status || "pending";
        if (status === "passed") passed++;
        else if (status === "failed" || status === "error") failed++;
        else pending++;

        const duration = latestRun?.finishedAt && latestRun?.startedAt
          ? new Date(latestRun.finishedAt).getTime() - new Date(latestRun.startedAt).getTime()
          : null;

        sectionData.tests.push({
          name: tc.name,
          status,
          duration,
          error: latestRun?.errorMessage || "",
        });
      }
      scopeData.sections.push(sectionData);
    }
    scopeResults.push(scopeData);
  }

  const passRate = totalTests > 0 ? Math.round((passed / totalTests) * 100) : 100;
  const reportData = {
    block: { name: block.name, url: block.startUrl },
    generatedAt: new Date().toISOString(),
    passRate,
    summary: { total: totalTests, passed, failed, pending },
    scopes: scopeResults,
  };

  if (format === "json") {
    return NextResponse.json(reportData);
  }

  // Generate HTML
  const html = generateHtmlReport(reportData);
  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

function generateHtmlReport(data: any): string {
  const statusIcon = (s: string) => s === "passed" ? "\u2705" : s === "failed" ? "\u274C" : s === "error" ? "\u26A0\uFE0F" : "\u23F3";
  const statusColor = (s: string) => s === "passed" ? "#22c55e" : s === "failed" ? "#ef4444" : s === "error" ? "#f97316" : "#6b7280";
  const formatDuration = (ms: number | null) => ms ? `${(ms / 1000).toFixed(1)}s` : "\u2014";

  const escapeHtml = (str: string) =>
    str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  const scopesHtml = data.scopes.map((scope: any) => `
    <div class="scope">
      <h3>${escapeHtml(scope.name)} ${scope.testMode !== "functional" ? `<span class="mode-badge ${scope.testMode}">${escapeHtml(scope.testMode)}</span>` : ""}</h3>
      ${scope.sections.map((section: any) => `
        <div class="section">
          <h4>${escapeHtml(section.name)}</h4>
          <table>
            <thead><tr><th>Test</th><th>Status</th><th>Duration</th></tr></thead>
            <tbody>
              ${section.tests.map((t: any) => `
                <tr>
                  <td>${escapeHtml(t.name)}</td>
                  <td><span class="status" style="color:${statusColor(t.status)}">${statusIcon(t.status)} ${t.status}</span></td>
                  <td>${formatDuration(t.duration)}</td>
                </tr>
                ${t.error ? `<tr><td colspan="3"><pre class="error">${escapeHtml(t.error.slice(0, 500))}</pre></td></tr>` : ""}
              `).join("")}
            </tbody>
          </table>
        </div>
      `).join("")}
    </div>
  `).join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>E2E Pilot Report \u2014 ${escapeHtml(data.block.name)}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #fafafa; color: #1a1a1a; padding: 2rem; max-width: 960px; margin: 0 auto; }
    h1 { font-size: 1.5rem; margin-bottom: 0.25rem; }
    .subtitle { color: #666; font-size: 0.875rem; margin-bottom: 1.5rem; }
    .summary { display: flex; gap: 1rem; margin-bottom: 2rem; flex-wrap: wrap; }
    .stat { background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 1rem 1.5rem; flex: 1; min-width: 120px; }
    .stat-value { font-size: 1.75rem; font-weight: 700; }
    .stat-label { font-size: 0.75rem; color: #666; text-transform: uppercase; letter-spacing: 0.05em; }
    .pass-rate { color: ${data.passRate > 80 ? "#22c55e" : data.passRate > 60 ? "#eab308" : "#ef4444"}; }
    .scope { margin-bottom: 2rem; }
    .scope h3 { font-size: 1.125rem; margin-bottom: 0.75rem; display: flex; align-items: center; gap: 0.5rem; }
    .section { margin-bottom: 1rem; }
    .section h4 { font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.05em; color: #666; margin-bottom: 0.5rem; }
    table { width: 100%; border-collapse: collapse; background: white; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; margin-bottom: 0.5rem; }
    th { text-align: left; padding: 0.5rem 0.75rem; background: #f9fafb; font-size: 0.75rem; text-transform: uppercase; color: #666; border-bottom: 1px solid #e5e7eb; }
    td { padding: 0.5rem 0.75rem; border-bottom: 1px solid #f3f4f6; font-size: 0.875rem; }
    .status { font-weight: 500; }
    .error { background: #fef2f2; border: 1px solid #fecaca; border-radius: 4px; padding: 0.5rem; font-size: 0.75rem; color: #991b1b; white-space: pre-wrap; word-break: break-all; max-height: 100px; overflow: auto; }
    .mode-badge { font-size: 0.65rem; padding: 2px 8px; border-radius: 999px; font-weight: 500; }
    .mode-badge.security { background: #fef2f2; color: #ef4444; }
    .mode-badge.performance { background: #eff6ff; color: #3b82f6; }
    .footer { margin-top: 3rem; padding-top: 1rem; border-top: 1px solid #e5e7eb; font-size: 0.75rem; color: #999; }
  </style>
</head>
<body>
  <h1>E2E Pilot \u2014 ${escapeHtml(data.block.name)}</h1>
  <p class="subtitle">${escapeHtml(data.block.url || "")} \u00B7 Generated ${new Date(data.generatedAt).toLocaleString()}</p>

  <div class="summary">
    <div class="stat">
      <div class="stat-value pass-rate">${data.passRate}%</div>
      <div class="stat-label">Pass Rate</div>
    </div>
    <div class="stat">
      <div class="stat-value">${data.summary.total}</div>
      <div class="stat-label">Total Tests</div>
    </div>
    <div class="stat">
      <div class="stat-value" style="color:#22c55e">${data.summary.passed}</div>
      <div class="stat-label">Passed</div>
    </div>
    <div class="stat">
      <div class="stat-value" style="color:#ef4444">${data.summary.failed}</div>
      <div class="stat-label">Failed</div>
    </div>
    <div class="stat">
      <div class="stat-value" style="color:#6b7280">${data.summary.pending}</div>
      <div class="stat-label">Pending</div>
    </div>
  </div>

  ${scopesHtml}

  <div class="footer">Generated by E2E Pilot \u00B7 ${new Date(data.generatedAt).toISOString()}</div>
</body>
</html>`;
}
