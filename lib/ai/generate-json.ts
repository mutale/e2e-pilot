import { prisma } from "@/lib/db";
import { generateWithOpenAI } from "./providers/openai";
import { generateWithAnthropic } from "./providers/anthropic";
import { generateWithClaudeCli } from "./providers/claude-cli";
import { generateWithGemini } from "./providers/gemini";

/**
 * Send a system + user prompt to the configured AI provider and return the raw text response.
 * Strips markdown JSON fences if present.
 */
export async function generateAIResponse(
  systemPrompt: string,
  userPrompt: string,
): Promise<string> {
  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) throw new Error("Settings not found");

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
      throw new Error(`Unknown AI provider: ${settings.aiProvider}`);
  }

  // Strip markdown JSON fences if present
  response = response.replace(/^```(?:json)?\n?/gm, "").replace(/\n?```$/gm, "").trim();
  return response;
}

/**
 * Call AI and parse the response as JSON. Throws on invalid JSON.
 */
export async function generateJSON<T = unknown>(
  systemPrompt: string,
  userPrompt: string,
): Promise<T> {
  const raw = await generateAIResponse(systemPrompt, userPrompt);
  try {
    return JSON.parse(raw) as T;
  } catch {
    // Try to extract JSON from surrounding text
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]) as T;
    }
    throw new Error(`AI returned invalid JSON: ${raw.slice(0, 200)}`);
  }
}
