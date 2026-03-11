import { prisma } from "@/lib/db";
import { generateWithOpenAI } from "@/lib/ai/providers/openai";
import { generateWithAnthropic } from "@/lib/ai/providers/anthropic";
import { generateWithClaudeCli } from "@/lib/ai/providers/claude-cli";

const EXTRACTION_PROMPT = `You are a test extraction assistant. Given a document that describes test flows, features, or acceptance criteria, extract individual test cases.

For each test case, output a JSON array of objects with:
- "name": A short descriptive name for the test (e.g., "Create new order with valid data")
- "freeText": The full test description/steps in natural language

Output ONLY valid JSON. No markdown, no explanation. Just the JSON array.

Example output:
[
  {"name": "Login with valid credentials", "freeText": "Navigate to login page, enter username 'admin', enter password, click login button, verify dashboard is displayed"},
  {"name": "Login with invalid password", "freeText": "Navigate to login page, enter username 'admin', enter wrong password, click login, verify error message 'Invalid credentials' is shown"}
]`;

export async function extractTestsFromDocument(
  documentText: string,
  sectionId: string,
): Promise<{ name: string; freeText: string }[]> {
  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) throw new Error("Settings not found");

  const userPrompt = `Extract test cases from this document:\n\n${documentText.slice(0, 50000)}`;

  let response: string;
  switch (settings.aiProvider) {
    case "openai":
      if (!settings.openaiApiKey) throw new Error("OpenAI API key not configured");
      response = await generateWithOpenAI(settings.openaiApiKey, EXTRACTION_PROMPT, userPrompt);
      break;
    case "anthropic":
      if (!settings.anthropicApiKey) throw new Error("Anthropic API key not configured");
      response = await generateWithAnthropic(settings.anthropicApiKey, EXTRACTION_PROMPT, userPrompt);
      break;
    case "claude-cli":
      response = await generateWithClaudeCli(EXTRACTION_PROMPT, userPrompt);
      break;
    default:
      throw new Error(`Unknown AI provider: ${settings.aiProvider}`);
  }

  // Parse JSON from response, stripping markdown fences if present
  const cleaned = response.replace(/^```(?:json)?\n?/gm, "").replace(/\n?```$/gm, "").trim();

  try {
    const tests = JSON.parse(cleaned);
    if (!Array.isArray(tests)) throw new Error("Expected JSON array");
    return tests.filter((t: any) => t.name && t.freeText);
  } catch (err) {
    throw new Error(`Failed to parse AI response as JSON: ${(err as Error).message}`);
  }
}
