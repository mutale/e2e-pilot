import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

// Import AI providers
import { generateWithOpenAI } from "@/lib/ai/providers/openai";
import { generateWithAnthropic } from "@/lib/ai/providers/anthropic";
import { generateWithClaudeCli } from "@/lib/ai/providers/claude-cli";
import { generateWithGemini } from "@/lib/ai/providers/gemini";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const block = await prisma.testBlock.findUnique({
    where: { id },
    include: {
      scopes: {
        include: {
          sections: {
            include: {
              testCases: {
                include: { runs: { orderBy: { startedAt: "desc" }, take: 1 } },
              },
            },
          },
        },
      },
    },
  });

  if (!block) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const settings = await prisma.settings.findUnique({ where: { id: 1 } });

  // Collect results
  let total = 0, passed = 0, failed = 0, skipped = 0;
  const failures: Array<{ name: string; error: string; code: string; testId: string }> = [];
  const passes: string[] = [];

  for (const scope of block.scopes) {
    for (const section of scope.sections) {
      for (const tc of section.testCases) {
        total++;
        const run = tc.runs[0];
        if (!run) { skipped++; continue; }
        if (run.status === "passed") { passed++; passes.push(tc.name); }
        else {
          failed++;
          failures.push({
            name: tc.name,
            error: run.errorMessage?.slice(0, 300) || "unknown error",
            code: tc.generatedCode?.slice(0, 500) || "",
            testId: tc.id,
          });
        }
      }
    }
  }

  // Auth context
  const authExpired = block.authExpiresAt && new Date(block.authExpiresAt) < new Date();
  const authStatus = block.authRequired
    ? authExpired ? "expired" : block.authStoragePath ? "configured" : "missing"
    : "not_required";

  // ── Pattern Detection (no AI needed) ──
  const actions: Array<{ type: "auto_fix" | "manual" | "info"; label: string; detail: string; testId?: string; fixed?: boolean }> = [];
  let autoFixCount = 0;

  // Detect: tests expecting login form inputs but site uses external IdP
  const loginFormFailures = failures.filter(f =>
    (f.code.includes("input[name=") || f.code.includes("type=\"email\"") || f.code.includes("type=\"password\"") || f.code.includes("placeholder=")) &&
    (f.name.toLowerCase().includes("login") || f.name.toLowerCase().includes("auth") || f.name.toLowerCase().includes("credential"))
  );

  if (loginFormFailures.length > 0) {
    // Auto-fix: rewrite these tests to work with external IdP (button-based login)
    for (const lf of loginFormFailures) {
      try {
        const newCode = [
          '// This app uses external IdP (SSO/OAuth) — no local login form',
          '// Verify the login/redirect mechanism is present',
          'await page.goto("' + block.startUrl + '");',
          'await page.waitForLoadState("networkidle");',
          '',
          '// Check for SSO redirect elements (buttons, links)',
          'const ssoElements = await page.locator(',
          '  "button, a[href*=login], a[href*=auth], a[href*=signin], a[href*=oauth], a[href*=microsoft], a[href*=google], [role=button]"',
          ').count();',
          'expect(ssoElements).toBeGreaterThan(0);',
          '',
          '// Verify page is functional (not erroring)',
          'const bodyText = await page.locator("body").innerText();',
          'expect(bodyText.length).toBeGreaterThan(0);',
        ].join('\n');

        await prisma.testCase.update({
          where: { id: lf.testId },
          data: { generatedCode: newCode, codeStatus: "ready" },
        });
        autoFixCount++;
        actions.push({
          type: "auto_fix",
          label: `Fixed "${lf.name}"`,
          detail: "Rewrote test to support external IdP (SSO/OAuth) instead of expecting a local login form.",
          testId: lf.testId,
          fixed: true,
        });
      } catch {
        actions.push({
          type: "manual",
          label: `Fix "${lf.name}"`,
          detail: "This test expects a login form with email/password inputs, but the app uses external IdP. Regenerate the test code.",
          testId: lf.testId,
        });
      }
    }
  }

  // Detect: failures with "Skipped:" prefix — auth gate blocked them
  const skippedByAuth = failures.filter(f => f.error.startsWith("Skipped:"));
  if (skippedByAuth.length > 0) {
    if (authStatus === "expired") {
      actions.push({ type: "manual", label: "Reconfigure authentication", detail: "Session cookies have expired. Open block settings and re-authenticate." });
    } else if (authStatus === "missing") {
      actions.push({ type: "manual", label: "Configure authentication", detail: "Authentication is required but not set up. Open block settings to authenticate." });
    } else {
      actions.push({ type: "manual", label: "Check authentication", detail: "Cookies are present but the app did not accept the session. Try re-authenticating." });
    }

    // Invalidate auth on the block so badges reflect the broken state
    // Clear authStoragePath so the UI shows "Auth Required — Not Configured"
    try {
      await prisma.testBlock.update({
        where: { id },
        data: { authStoragePath: "", authExpiresAt: null },
      });
    } catch {}
  }

  // Detect: all failures have the same error — systemic issue
  const uniqueErrors = new Set(failures.map(f => f.error.slice(0, 100)));
  if (failures.length > 2 && uniqueErrors.size === 1) {
    const commonError = failures[0].error;
    if (commonError.includes("net::ERR") || commonError.includes("ECONNREFUSED") || commonError.includes("timeout")) {
      actions.push({ type: "info", label: "Site unreachable", detail: "All tests failed with the same network error. Check if the target site is accessible." });
    }
  }

  // Detect: tests with wrong selectors (element not found)
  const selectorFailures = failures.filter(f =>
    f.error.includes("locator.") || f.error.includes("waiting for selector") || f.error.includes("Element not found")
  );
  if (selectorFailures.length > 0 && !loginFormFailures.some(lf => selectorFailures.includes(lf))) {
    actions.push({
      type: "info",
      label: `${selectorFailures.length} test(s) have broken selectors`,
      detail: "Use 'Fix Selectors' on failed tests to get AI-suggested replacements.",
    });
  }

  // ── Generate short AI summary ──
  let summary = "";

  if (settings) {
    const systemPrompt = `You are a QA lead writing a brief run summary for your team. Write 1-2 sentences max. Focus on the story: what worked, what's blocked and WHY. Be specific about root causes (auth issues, site down, wrong test assumptions). No markdown, no bullet points, no test counts — just the narrative. Example good summaries:
- "Site is reachable but login fails because the app uses SSO and tests expected a local login form — authenticated tests could not proceed."
- "All tests passed, including login flow and dashboard navigation."
- "Landing page loads but auth cookies expired, blocking all post-login tests."`;
    const userPrompt = `Block: "${block.name}" (${block.startUrl})
Auth: ${authStatus}${authExpired ? " (EXPIRED)" : ""}
Results: ${passed} passed, ${failed} failed, ${skipped} skipped out of ${total}
${autoFixCount > 0 ? `Auto-fixed: ${autoFixCount} test(s) rewritten` : ""}
Passed tests: ${passes.join(", ") || "none"}
Failed tests: ${failures.map(f => `${f.name}: ${f.error.slice(0, 100)}`).join("; ").slice(0, 500)}`;

    try {
      switch (settings.aiProvider) {
        case "openai":
          summary = await generateWithOpenAI(settings.openaiApiKey, systemPrompt, userPrompt, settings.aiModel || undefined);
          break;
        case "anthropic":
          summary = await generateWithAnthropic(settings.anthropicApiKey, systemPrompt, userPrompt, settings.aiModel || undefined);
          break;
        case "gemini":
          summary = await generateWithGemini(settings.geminiApiKey, systemPrompt, userPrompt, settings.aiModel || undefined);
          break;
        case "claude-cli":
          summary = await generateWithClaudeCli(systemPrompt, userPrompt);
          break;
      }
      summary = summary.trim().replace(/^["']|["']$/g, "");
    } catch {
      // Fallback
    }
  }

  // Fallback summary (when AI is unavailable)
  if (!summary) {
    if (passed === total) {
      summary = `All ${total} tests passed successfully.`;
    } else if (skippedByAuth.length === failures.length && authStatus === "expired") {
      summary = "Site is reachable but auth cookies expired — all authenticated tests were skipped.";
    } else if (skippedByAuth.length === failures.length && authStatus === "missing") {
      summary = "Site is reachable but authentication is not configured — post-login tests could not run.";
    } else if (skippedByAuth.length === failures.length) {
      summary = "Site is reachable but session was not recognized — authenticated tests were blocked.";
    } else if (loginFormFailures.length > 0) {
      summary = `Site uses external IdP but tests expected a local login form — ${autoFixCount} test(s) auto-fixed.`;
    } else if (uniqueErrors.size === 1 && failures.length > 2) {
      summary = `${passed} passed but ${failed} failed with the same error — likely a systemic issue.`;
    } else {
      summary = `${passed} of ${total} tests passed, ${failed} failed.`;
    }
  }

  // Append auto-fix note
  if (autoFixCount > 0) {
    summary += ` ${autoFixCount} test(s) auto-fixed — re-run recommended.`;
  }

  return NextResponse.json({
    summary,
    passed,
    failed,
    total,
    skipped,
    authStatus,
    actions,
    autoFixCount,
  });
}
