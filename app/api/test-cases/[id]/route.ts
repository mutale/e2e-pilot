import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const testCase = await prisma.testCase.findUnique({
    where: { id },
    include: {
      runs: { orderBy: { startedAt: "desc" }, take: 20 },
      section: { include: { scope: { include: { block: true } } } },
      steps: { orderBy: { order: "asc" } },
    },
  });
  if (!testCase) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(testCase);
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.freeText !== undefined) data.freeText = body.freeText;
  if (body.generatedCode !== undefined) data.generatedCode = body.generatedCode;
  if (body.codeStatus !== undefined) data.codeStatus = body.codeStatus;
  if (body.testTarget !== undefined) data.testTarget = body.testTarget;
  if (body.owaspCategory !== undefined) data.owaspCategory = body.owaspCategory;
  if (body.frameIndex !== undefined) data.frameIndex = body.frameIndex;
  if (body.order !== undefined) data.order = body.order;
  const testCase = await prisma.testCase.update({ where: { id }, data });
  return NextResponse.json(testCase);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.testCase.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
