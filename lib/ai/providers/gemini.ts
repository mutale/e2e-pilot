import { GoogleGenerativeAI } from "@google/generative-ai";

export async function generateWithGemini(apiKey: string, systemPrompt: string, userPrompt: string, model?: string): Promise<string> {
  const client = new GoogleGenerativeAI(apiKey);
  const generativeModel = client.getGenerativeModel({
    model: model || "gemini-2.0-flash",
    systemInstruction: systemPrompt,
  });
  const result = await generativeModel.generateContent({
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    generationConfig: { temperature: 0.2 },
  });
  return result.response.text().trim();
}
