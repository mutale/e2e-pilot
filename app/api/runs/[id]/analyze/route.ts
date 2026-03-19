import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";
import { generateWithOpenAI } from "@/lib/ai/providers/openai";
import { generateWithAnthropic } from "@/lib/ai/providers/anthropic";
import { generateWithClaudeCli } from "@/lib/ai/providers/claude-cli";
import { generateWithGemini } from "@/lib/ai/providers/gemini";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const run = await prisma.testRun.findUnique({
    where: { id },
    include: {
      testCase: {
        include: { section: { include: { scope: { include: { block: true } } } } },
      },
    },
  });

  if (!run) return NextResponse.json({ error: "Run not found" }, { status: 404 });
  if (run.status !== "failed" && run.status !== "error") {
    return NextResponse.json({ error: "Only failed/error runs can be analyzed" }, { status: 400 });
  }

  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) return NextResponse.json({ error: "Settings not found" }, { status: 500 });

  const systemPrompt = `You are a Playwright test debugging expert. Analyze the failed test and provide a structured analysis.

Your response MUST be valid JSON with this exact structure:
{
  "summary": "One sentence describing the failure",
  "rootCause": "Most likely root cause explanation",
  "suggestions": ["Specific fix suggestion 1", "Specific fix suggestion 2", "..."],
  "codefix": "If applicable, the corrected code snippet (or empty string)",
  "severity": "critical|high|medium|low",
  "category": "selector|timeout|assertion|network|auth|logic|environment"
}

Categories:
- selector: Element not found, wrong selector
- timeout: Action or page load timed out
- assertion: Expected value didn't match
- network: API/network request failed
- auth: Authentication/authorization issue
- logic: Business logic error in test
- environment: Test environment or setup issue`;

  const userPrompt = `Test: "${run.testCase.name}"
URL: ${run.testCase.section.scope.block.startUrl}
Description: ${run.testCase.freeText}

Generated Code:
\`\`\`typescript
${run.testCase.generatedCode}
\`\`\`

Error Message:
${run.errorMessage}

Test Log:
${(run.log || "").slice(0, 2000)}`;

  try {
    let response: string;
    switch (settings.aiProvider) {
      case "openai":
        if (!settings.openaiApiKey) throw new Error("OpenAI API key not configured");
        response = await generateWithOpenAI(settings.openaiApiKey, systemPrompt, userPrompt, settings.aiModel || undefined);
        break;
      case "anthropic":
        if (!settings.anthropicApiKey) throw new Error("Anthropic API key not configured");
        response = await generateWithAnthropic(settings.anthropicApiKey, systemPrompt, userPrompt, settings.aiModel || undefined);
        break;
      case "gemini":
        if (!settings.geminiApiKey) throw new Error("Gemini API key not configured");
        response = await generateWithGemini(settings.geminiApiKey, systemPrompt, userPrompt, settings.aiModel || undefined);
        break;
      case "claude-cli":
        response = await generateWithClaudeCli(systemPrompt, userPrompt);
        break;
      default:
        throw new Error(`Unknown provider: ${settings.aiProvider}`);
    }

    // Strip markdown fences if present
    response = response.replace(/^```(?:json)?\n/gm, "").replace(/\n```$/gm, "");

    const analysis = JSON.parse(response);
    return NextResponse.json(analysis);
  } catch (err: unknown) {
    const error = err as Error;
    // If JSON parse fails, return raw text as fallback
    return NextResponse.json({
      summary: "Analysis completed but structured parsing failed",
      rootCause: error.message,
      suggestions: ["Check the raw error message for details"],
      codefix: "",
      severity: "medium",
      category: "logic",
    });
  }
}
