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

  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) return NextResponse.json({ error: "Settings not found" }, { status: 500 });

  const systemPrompt = `You are a Playwright selector expert. Analyze the failed test code and error message to identify broken selectors and suggest fixes.

Your response MUST be valid JSON with this structure:
{
  "fixes": [
    {
      "original": "the broken selector string",
      "suggested": "the suggested replacement selector",
      "reason": "why this fix should work",
      "confidence": "high|medium|low"
    }
  ],
  "fixedCode": "the complete fixed test code with all selectors replaced"
}

Selector fix strategies:
1. If an element ID changed, suggest alternatives: data-testid, aria-label, role, class combinations
2. If a class name changed (e.g., from BEM to utility classes), suggest more stable selectors
3. If the DOM structure changed, suggest more resilient selectors using text content or ARIA roles
4. Prefer selectors in this order: data-testid > role + name > aria-label > text > CSS class
5. Always provide the complete fixed code, not just individual selector changes`;

  const userPrompt = `Test: "${run.testCase.name}"
URL: ${run.testCase.section.scope.block.startUrl}

Original Code:
\`\`\`typescript
${run.testCase.generatedCode}
\`\`\`

Error Message:
${run.errorMessage}

Test Log:
${(run.log || "").slice(0, 2000)}

Analyze the error, identify which selectors are broken, and provide fixed alternatives.`;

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
    const result = JSON.parse(response);
    return NextResponse.json(result);
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
