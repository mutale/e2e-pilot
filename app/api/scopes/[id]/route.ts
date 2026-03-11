import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const scope = await prisma.testScope.findUnique({
    where: { id },
    include: { sections: { include: { testCases: true }, orderBy: { order: "asc" } } },
  });
  if (!scope) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(scope);
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const scope = await prisma.testScope.update({ where: { id }, data: body });
  return NextResponse.json(scope);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.testScope.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
