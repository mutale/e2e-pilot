import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";
import { buildSuggestSystemPrompt } from "@/lib/investigate/prompts";
import { generateJSON } from "@/lib/ai/generate-json";

interface SuggestResult {
  suggestions: {
    scopeName: string;
    sections: {
      sectionName: string;
      tests: { name: string; freeText: string; priority: string }[];
    }[];
  }[];
}

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const block = await prisma.testBlock.findUnique({ where: { id } });
  if (!block) {
    return NextResponse.json({ error: "Block not found" }, { status: 404 });
  }

  const profile = await prisma.appProfile.findUnique({
    where: { blockId: id },
  });
  if (!profile) {
    return NextResponse.json(
      { error: "No profile found. Run investigation first." },
      { status: 404 },
    );
  }

  // Load all existing test cases for this block to avoid duplicates
  const existingTests = await prisma.testCase.findMany({
    where: {
      section: {
        scope: { blockId: id },
      },
    },
    select: { name: true },
  });
  const existingTestNames = existingTests.map((t) => t.name);

  const systemPrompt = buildSuggestSystemPrompt(existingTestNames);

  const userPrompt = [
    `Application: ${block.startUrl}`,
    `Description: ${profile.description}`,
    `App Type: ${profile.appType}`,
    `Features: ${profile.features}`,
    `Flows: ${profile.flows}`,
    profile.userNotes ? `User Notes: ${profile.userNotes}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const result = await generateJSON<SuggestResult>(systemPrompt, userPrompt);
    return NextResponse.json({ suggestions: result.suggestions || [] });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json(
      { error: `Suggestion generation failed: ${error.message}` },
      { status: 500 },
    );
  }
}
