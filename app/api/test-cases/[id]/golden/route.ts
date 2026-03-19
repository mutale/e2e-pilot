import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  const { artifactId } = await request.json();

  const artifact = await prisma.testArtifact.findUnique({
    where: { id: artifactId },
  });

  if (!artifact) {
    return NextResponse.json(
      { error: "Artifact not found" },
      { status: 404 }
    );
  }

  if (artifact.type !== "screenshot") {
    return NextResponse.json(
      { error: "Artifact must be a screenshot" },
      { status: 400 }
    );
  }

  // Copy screenshot to a stable golden path
  const goldenDir = path.join(process.cwd(), "tests", ".golden");
  if (!fs.existsSync(goldenDir)) {
    fs.mkdirSync(goldenDir, { recursive: true });
  }

  const ext = path.extname(artifact.filePath) || ".png";
  const goldenPath = path.join(goldenDir, `${id}${ext}`);

  try {
    fs.copyFileSync(artifact.filePath, goldenPath);
  } catch {
    return NextResponse.json(
      { error: "Failed to copy screenshot file" },
      { status: 500 }
    );
  }

  const testCase = await prisma.testCase.update({
    where: { id },
    data: {
      goldenScreenshotPath: goldenPath,
    },
  });

  return NextResponse.json({
    goldenScreenshotPath: testCase.goldenScreenshotPath,
    message: "Golden screenshot set successfully",
  });
}

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;

  const testCase = await prisma.testCase.findUnique({
    where: { id },
    select: {
      id: true,
      goldenScreenshotPath: true,
      visualThreshold: true,
    },
  });

  if (!testCase) {
    return NextResponse.json(
      { error: "Test case not found" },
      { status: 404 }
    );
  }

  const hasGolden =
    testCase.goldenScreenshotPath !== "" &&
    fs.existsSync(testCase.goldenScreenshotPath);

  return NextResponse.json({
    testCaseId: testCase.id,
    goldenScreenshotPath: testCase.goldenScreenshotPath,
    visualThreshold: testCase.visualThreshold,
    hasGolden,
  });
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;

  const testCase = await prisma.testCase.findUnique({
    where: { id },
    select: { goldenScreenshotPath: true },
  });

  if (!testCase) {
    return NextResponse.json(
      { error: "Test case not found" },
      { status: 404 }
    );
  }

  // Remove the golden file if it exists
  if (testCase.goldenScreenshotPath && fs.existsSync(testCase.goldenScreenshotPath)) {
    try {
      fs.unlinkSync(testCase.goldenScreenshotPath);
    } catch {
      // File already gone, that's fine
    }
  }

  await prisma.testCase.update({
    where: { id },
    data: { goldenScreenshotPath: "" },
  });

  return NextResponse.json({ message: "Golden screenshot removed" });
}
