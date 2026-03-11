import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const testCase = await prisma.testCase.findUnique({
    where: { id },
    include: {
      runs: { orderBy: { startedAt: "desc" }, take: 20 },
      section: { include: { scope: { include: { block: true } } } },
    },
  });
  if (!testCase) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(testCase);
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const testCase = await prisma.testCase.update({ where: { id }, data: body });
  return NextResponse.json(testCase);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.testCase.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
