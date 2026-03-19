import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";
import { ENRICH_SYSTEM_PROMPT } from "@/lib/investigate/prompts";
import { generateJSON } from "@/lib/ai/generate-json";
import { parseDocument } from "@/lib/upload/parse-document";
import { writeFile, mkdir, unlink } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";

interface EnrichResult {
  description: string;
  appType: string;
  features: { name: string; description: string; pages: string[] }[];
  flows: { name: string; steps: string[]; pages: string[] }[];
}

async function fetchUrlText(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": "E2EPilot-Investigator/1.0" },
    signal: AbortSignal.timeout(10_000),
  });
  const html = await res.text();
  // Basic HTML to text extraction
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 50_000); // Cap at 50KB of text
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const block = await prisma.testBlock.findUnique({ where: { id } });
  if (!block) {
    return NextResponse.json({ error: "Block not found" }, { status: 404 });
  }

  let profile = await prisma.appProfile.findUnique({
    where: { blockId: id },
  });
  if (!profile) {
    return NextResponse.json(
      { error: "No profile found. Run investigation first." },
      { status: 404 },
    );
  }

  const contentType = req.headers.get("content-type") || "";
  let additionalContext = "";

  if (contentType.includes("multipart/form-data")) {
    // File upload
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "file is required" }, { status: 400 });
    }

    const allowedExts = [".pdf", ".txt", ".md", ".docx", ".doc", ".xlsx", ".xls", ".pptx", ".csv"];
    const ext = path.extname(file.name).toLowerCase();
    if (!allowedExts.includes(ext)) {
      return NextResponse.json(
        { error: `Unsupported file type: ${ext}` },
        { status: 400 },
      );
    }

    const tmpDir = path.join(process.cwd(), "tmp");
    await mkdir(tmpDir, { recursive: true });
    const tmpPath = path.join(tmpDir, `${randomUUID()}${ext}`);

    try {
      const bytes = await file.arrayBuffer();
      await writeFile(tmpPath, Buffer.from(bytes));
      additionalContext = await parseDocument(tmpPath, file.type);
    } finally {
      try { await unlink(tmpPath); } catch { /* ignore */ }
    }

    // Append extracted text to userNotes
    const updatedNotes = profile.userNotes
      ? `${profile.userNotes}\n\n--- Uploaded: ${file.name} ---\n${additionalContext}`
      : `--- Uploaded: ${file.name} ---\n${additionalContext}`;

    profile = await prisma.appProfile.update({
      where: { id: profile.id },
      data: { userNotes: updatedNotes },
    });
  } else {
    // JSON body
    const body = await req.json();
    const { type, content } = body as { type: string; content: string };

    if (!type || !content) {
      return NextResponse.json(
        { error: "type and content are required" },
        { status: 400 },
      );
    }

    if (type === "text") {
      // Append to userNotes
      const updatedNotes = profile.userNotes
        ? `${profile.userNotes}\n\n${content}`
        : content;

      profile = await prisma.appProfile.update({
        where: { id: profile.id },
        data: { userNotes: updatedNotes },
      });
      additionalContext = content;
    } else if (type === "url") {
      // Append to docUrls array and fetch content
      let docUrls: string[] = [];
      try {
        docUrls = JSON.parse(profile.docUrls || "[]");
      } catch {
        docUrls = [];
      }
      if (!docUrls.includes(content)) {
        docUrls.push(content);
      }

      // Fetch URL content
      try {
        additionalContext = await fetchUrlText(content);
      } catch (err: unknown) {
        const error = err as Error;
        return NextResponse.json(
          { error: `Failed to fetch URL: ${error.message}` },
          { status: 400 },
        );
      }

      profile = await prisma.appProfile.update({
        where: { id: profile.id },
        data: { docUrls: JSON.stringify(docUrls) },
      });
    } else {
      return NextResponse.json(
        { error: 'type must be "text" or "url"' },
        { status: 400 },
      );
    }
  }

  // Re-run AI analysis with enriched context
  try {
    const contextParts = [
      `Application URL: ${block.startUrl}`,
      `Current profile description: ${profile.description}`,
      `Current features: ${profile.features}`,
      `Current flows: ${profile.flows}`,
      `Crawl data: ${profile.crawlData.slice(0, 100_000)}`,
      `User notes: ${profile.userNotes}`,
      `New additional context:\n${additionalContext.slice(0, 50_000)}`,
    ];

    const userPrompt = contextParts.join("\n\n");
    const aiResult = await generateJSON<EnrichResult>(ENRICH_SYSTEM_PROMPT, userPrompt);

    const updatedProfile = await prisma.appProfile.update({
      where: { id: profile.id },
      data: {
        description: aiResult.description || profile.description,
        appType: aiResult.appType || profile.appType,
        features: JSON.stringify(aiResult.features || []),
        flows: JSON.stringify(aiResult.flows || []),
        status: "ready",
        lastInvestigatedAt: new Date(),
      },
    });

    return NextResponse.json({ profile: updatedProfile });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json(
      { error: `AI analysis failed: ${error.message}` },
      { status: 500 },
    );
  }
}
