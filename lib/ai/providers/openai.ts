import OpenAI from "openai";

export async function generateWithOpenAI(apiKey: string, systemPrompt: string, userPrompt: string): Promise<string> {
  const client = new OpenAI({ apiKey });
  const response = await client.chat.completions.create({
    model: "gpt-4o",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.2,
  });
  return response.choices[0]?.message?.content?.trim() || "";
}
