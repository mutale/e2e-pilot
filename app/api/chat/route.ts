import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";
import { generateWithOpenAI } from "@/lib/ai/providers/openai";
import { generateWithAnthropic } from "@/lib/ai/providers/anthropic";
import { generateWithClaudeCli } from "@/lib/ai/providers/claude-cli";
import { generateWithGemini } from "@/lib/ai/providers/gemini";

export async function POST(request: Request) {
  const { messages, testCaseId, runId } = await request.json();

  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) return NextResponse.json({ error: "Settings not found" }, { status: 500 });

  // Build context from test case and run
  let context = "";
  if (testCaseId) {
    const tc = await prisma.testCase.findUnique({
      where: { id: testCaseId },
      include: { section: { include: { scope: { include: { block: true } } } } },
    });
    if (tc) {
      context += `\nTest: "${tc.name}"\nURL: ${tc.section.scope.block.startUrl}\nDescription: ${tc.freeText}\n\nGenerated Code:\n\`\`\`typescript\n${tc.generatedCode}\n\`\`\`\n`;
    }
  }
  if (runId) {
    const run = await prisma.testRun.findUnique({ where: { id: runId } });
    if (run) {
      context += `\nRun Status: ${run.status}\nError: ${run.errorMessage}\nLog:\n${run.log.slice(0, 2000)}\n`;
    }
  }

  const systemPrompt = `You are an expert Playwright test debugging assistant for E2E Pilot. You help users understand test failures, fix broken tests, and write better test code.

You have context about the current test:
${context}

Guidelines:
- Be conversational and helpful
- When suggesting code changes, show the exact code
- Explain WHY things fail, not just HOW to fix them
- If asked to fix code, provide the complete corrected version
- You can reference Playwright API docs, best practices, and common patterns
- When asked about selectors, suggest resilient alternatives (data-testid, role, aria-label)
- Keep responses focused and practical`;

  // Build conversation messages for the AI
  const conversationText = messages
    .map((m: { role: string; content: string }) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
    .join("\n\n");

  const userPrompt = conversationText;

  try {
    let response: string;
    switch (settings.aiProvider) {
      case "openai":
        response = await generateWithOpenAI(settings.openaiApiKey, systemPrompt, userPrompt, settings.aiModel || undefined);
        break;
      case "anthropic":
        response = await generateWithAnthropic(settings.anthropicApiKey, systemPrompt, userPrompt, settings.aiModel || undefined);
        break;
      case "gemini":
        response = await generateWithGemini(settings.geminiApiKey, systemPrompt, userPrompt, settings.aiModel || undefined);
        break;
      case "claude-cli":
        response = await generateWithClaudeCli(systemPrompt, userPrompt);
        break;
      default:
        throw new Error(`Unknown provider: ${settings.aiProvider}`);
    }

    return NextResponse.json({ message: response });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
