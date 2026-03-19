import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const section = await prisma.testSection.findUnique({
    where: { id },
    include: {
      testCases: {
        include: { runs: { orderBy: { startedAt: "desc" }, take: 1 } },
        orderBy: { order: "asc" },
      },
    },
  });
  if (!section) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(section);
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.description !== undefined) data.description = body.description;
  if (body.order !== undefined) data.order = body.order;
  const section = await prisma.testSection.update({ where: { id }, data });
  return NextResponse.json(section);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.testSection.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
