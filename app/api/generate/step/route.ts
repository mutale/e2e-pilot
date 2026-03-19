import { prisma } from "@/lib/db";
import { buildSystemPrompt } from "@/lib/ai/system-prompt";
import { buildSecurityPrompt } from "@/lib/ai/security-prompt";
import { generateWithOpenAI } from "@/lib/ai/providers/openai";
import { generateWithAnthropic } from "@/lib/ai/providers/anthropic";
import { generateWithClaudeCli } from "@/lib/ai/providers/claude-cli";
import { generateWithGemini } from "@/lib/ai/providers/gemini";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const { stepId } = await request.json();
  if (!stepId) {
    return NextResponse.json({ error: "stepId required" }, { status: 400 });
  }

  try {
    const step = await prisma.testStep.findUnique({
      where: { id: stepId },
      include: {
        testCase: {
          include: { section: { include: { scope: { include: { block: true } } } } },
        },
      },
    });
    if (!step) throw new Error("Step not found");

    const settings = await prisma.settings.findUnique({ where: { id: 1 } });
    if (!settings) throw new Error("Settings not found");

    const { block } = step.testCase.section.scope;
    const scope = step.testCase.section.scope;

    const systemPrompt = scope.testMode === "security"
      ? buildSecurityPrompt({
          startUrl: block.startUrl,
          navigationSteps: scope.navigationSteps,
          useBridge: scope.useBridge,
          sectionDescription: step.testCase.section.description,
          testTarget: step.testCase.testTarget,
          owaspCategory: step.testCase.owaspCategory,
          frameIndex: step.frameIndex || step.testCase.frameIndex,
        })
      : buildSystemPrompt({
          startUrl: block.startUrl,
          navigationSteps: scope.navigationSteps,
          useBridge: scope.useBridge,
          sectionDescription: step.testCase.section.description,
          frameIndex: step.frameIndex || step.testCase.frameIndex,
        });

    const userPrompt = `Generate test code for a single step within the test "${step.testCase.name}".

Step name: "${step.name}"
Step description: ${step.description || "(no description)"}

Parent test description: ${step.testCase.freeText || "(no description)"}

Generate ONLY the code for this specific step. The code will be wrapped inside a test.step() block. Do not include the test.step wrapper itself — just the body code.`;

    await prisma.testStep.update({
      where: { id: stepId },
      data: { codeStatus: "generating" },
    });

    let code: string;
    switch (settings.aiProvider) {
      case "openai":
        if (!settings.openaiApiKey) throw new Error("OpenAI API key not configured");
        code = await generateWithOpenAI(settings.openaiApiKey, systemPrompt, userPrompt, settings.aiModel || undefined);
        break;
      case "anthropic":
        if (!settings.anthropicApiKey) throw new Error("Anthropic API key not configured");
        code = await generateWithAnthropic(settings.anthropicApiKey, systemPrompt, userPrompt, settings.aiModel || undefined);
        break;
      case "gemini":
        if (!settings.geminiApiKey) throw new Error("Gemini API key not configured");
        code = await generateWithGemini(settings.geminiApiKey, systemPrompt, userPrompt, settings.aiModel || undefined);
        break;
      case "claude-cli":
        code = await generateWithClaudeCli(systemPrompt, userPrompt);
        break;
      default:
        throw new Error(`Unknown AI provider: ${settings.aiProvider}`);
    }

    // Strip markdown fences if AI included them
    code = code.replace(/^```(?:typescript|ts)?\n/gm, "").replace(/\n```$/gm, "");

    await prisma.testStep.update({
      where: { id: stepId },
      data: { generatedCode: code, codeStatus: "ready" },
    });

    return NextResponse.json({ code });
  } catch (err: unknown) {
    const error = err as Error;
    await prisma.testStep.update({
      where: { id: stepId },
      data: { codeStatus: "error" },
    }).catch(() => {});
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
