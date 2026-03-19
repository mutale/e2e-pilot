import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";
import { crawlUrl, serializeCrawlData } from "@/lib/investigate/crawl";
import { INVESTIGATE_SYSTEM_PROMPT } from "@/lib/investigate/prompts";
import { generateJSON } from "@/lib/ai/generate-json";
import { validateExternalUrl } from "@/lib/url-validator";

interface InvestigateResult {
  description: string;
  appType: string;
  features: { name: string; description: string; pages: string[] }[];
  flows: { name: string; steps: string[]; pages: string[] }[];
  authDetected?: boolean;
  suggestions?: unknown[];
}

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  // 1. Verify block exists
  const block = await prisma.testBlock.findUnique({
    where: { id },
    include: { profile: true },
  });
  if (!block) {
    return NextResponse.json({ error: "Block not found" }, { status: 404 });
  }

  // 2. Validate URL against SSRF
  const urlCheck = await validateExternalUrl(block.startUrl);
  if (!urlCheck.valid) {
    return NextResponse.json({ error: urlCheck.error }, { status: 400 });
  }

  // 3. Check if already investigating
  if (block.profile?.status === "investigating") {
    return NextResponse.json(
      { error: "Investigation already in progress" },
      { status: 409 },
    );
  }

  // 3. Create or update profile with investigating status
  const profile = await prisma.appProfile.upsert({
    where: { blockId: id },
    create: { blockId: id, status: "investigating" },
    update: { status: "investigating", errorMessage: "" },
  });

  try {
    // 4-7. Crawl the target URL (Layer 1 + optional Layer 2, 20s hard cap)
    const crawlResult = await crawlUrl(block.startUrl);

    // 8. Serialize and trim crawl data
    const crawlData = serializeCrawlData(crawlResult);

    // Save partial crawl data immediately in case AI fails
    await prisma.appProfile.update({
      where: { id: profile.id },
      data: { crawlData },
    });

    // 9. Send to AI for analysis
    const userPrompt = `Analyze this crawled data from ${block.startUrl}:\n\n${crawlData}`;
    const aiResult = await generateJSON<InvestigateResult>(
      INVESTIGATE_SYSTEM_PROMPT,
      userPrompt,
    );

    // 10. Parse and save results
    const features = JSON.stringify(aiResult.features || []);
    const flows = JSON.stringify(aiResult.flows || []);
    const hasContent =
      (aiResult.features?.length ?? 0) > 0 || (aiResult.flows?.length ?? 0) > 0;

    // 11. Determine status
    const status = hasContent ? "ready" : "needs-more-data";

    const updatedProfile = await prisma.appProfile.update({
      where: { id: profile.id },
      data: {
        description: aiResult.description || "",
        appType: aiResult.appType || "",
        features,
        flows,
        crawlData,
        status,
        lastInvestigatedAt: new Date(),
      },
    });

    // 13. Return profile + suggestions
    return NextResponse.json({
      profile: updatedProfile,
      suggestions: aiResult.suggestions || [],
    });
  } catch (err: unknown) {
    // 12. On failure: save error, preserve partial data
    const error = err as Error;
    console.error("Investigation failed:", error.message);
    const failedProfile = await prisma.appProfile.update({
      where: { id: profile.id },
      data: {
        status: "failed",
        errorMessage: error.message.slice(0, 1000),
      },
    });

    return NextResponse.json(
      { error: "Investigation failed. Please try again.", profile: failedProfile },
      { status: 500 },
    );
  }
}
