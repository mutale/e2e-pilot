import { prisma } from "@/lib/db";
import { parseDocument } from "@/lib/upload/parse-document";
import { extractTestsFromDocument } from "@/lib/upload/extract-tests";
import { NextResponse } from "next/server";
import { writeFile, mkdir, unlink } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  const sectionId = formData.get("sectionId") as string | null;

  if (!file || !sectionId) {
    return NextResponse.json({ error: "file and sectionId required" }, { status: 400 });
  }

  // Validate file type
  const allowedExts = [".pdf", ".txt", ".md", ".docx", ".doc", ".xlsx", ".xls", ".pptx", ".csv"];
  const ext = path.extname(file.name).toLowerCase();
  if (!allowedExts.includes(ext)) {
    return NextResponse.json(
      { error: `Unsupported file type: ${ext}. Allowed: ${allowedExts.join(", ")}` },
      { status: 400 },
    );
  }

  // Save to temp file
  const tmpDir = path.join(process.cwd(), "tmp");
  await mkdir(tmpDir, { recursive: true });
  const tmpPath = path.join(tmpDir, `${randomUUID()}${ext}`);

  try {
    const bytes = await file.arrayBuffer();
    await writeFile(tmpPath, Buffer.from(bytes));

    // Parse document to text
    const documentText = await parseDocument(tmpPath, file.type);

    if (!documentText.trim()) {
      return NextResponse.json({ error: "Document appears to be empty" }, { status: 400 });
    }

    // Extract tests using AI
    const extractedTests = await extractTestsFromDocument(documentText, sectionId);

    if (extractedTests.length === 0) {
      return NextResponse.json(
        { error: "No test cases could be extracted from the document" },
        { status: 400 },
      );
    }

    // Get current max order
    const maxOrder = await prisma.testCase.aggregate({
      where: { sectionId },
      _max: { order: true },
    });
    let order = (maxOrder._max.order ?? -1) + 1;

    // Create test cases
    const created = [];
    for (const test of extractedTests) {
      const tc = await prisma.testCase.create({
        data: {
          sectionId,
          name: test.name,
          freeText: test.freeText,
          order: order++,
        },
      });
      created.push(tc);
    }

    return NextResponse.json({
      message: `Created ${created.length} test cases from document`,
      testCases: created,
    });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json({ error: error.message }, { status: 500 });
  } finally {
    // Clean up temp file
    try {
      await unlink(tmpPath);
    } catch {}
  }
}
