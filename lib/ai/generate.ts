import { prisma } from "@/lib/db";
import { buildSystemPrompt } from "./system-prompt";
import { buildSecurityPrompt } from "./security-prompt";
import { generateWithOpenAI } from "./providers/openai";
import { generateWithAnthropic } from "./providers/anthropic";
import { generateWithClaudeCli } from "./providers/claude-cli";
import { generateWithGemini } from "./providers/gemini";

export async function generateTestCode(testCaseId: string): Promise<string> {
  const testCase = await prisma.testCase.findUnique({
    where: { id: testCaseId },
    include: { section: { include: { scope: { include: { block: true } } } } },
  });
  if (!testCase) throw new Error("Test case not found");

  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) throw new Error("Settings not found");

  const { block } = testCase.section.scope;
  const scope = testCase.section.scope;

  const systemPrompt = scope.testMode === "security"
    ? buildSecurityPrompt({
        startUrl: block.startUrl,
        navigationSteps: scope.navigationSteps,
        useBridge: scope.useBridge,
        sectionDescription: testCase.section.description,
        testTarget: testCase.testTarget,
        owaspCategory: testCase.owaspCategory,
        frameIndex: testCase.frameIndex,
      })
    : buildSystemPrompt({
        startUrl: block.startUrl,
        navigationSteps: scope.navigationSteps,
        useBridge: scope.useBridge,
        sectionDescription: testCase.section.description,
        frameIndex: testCase.frameIndex,
      });

  const userPrompt = `Generate test code for: "${testCase.name}"\n\nDescription:\n${testCase.freeText}`;

  await prisma.testCase.update({
    where: { id: testCaseId },
    data: { codeStatus: "generating" },
  });

  try {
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

    await prisma.testCase.update({
      where: { id: testCaseId },
      data: { generatedCode: code, codeStatus: "ready" },
    });

    return code;
  } catch (err: unknown) {
    const error = err as Error;
    await prisma.testCase.update({
      where: { id: testCaseId },
      data: { codeStatus: "error" },
    });
    throw error;
  }
}
