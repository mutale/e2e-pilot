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
  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.testMode !== undefined) data.testMode = body.testMode;
  if (body.navigationSteps !== undefined) data.navigationSteps = body.navigationSteps;
  if (body.extensionPath !== undefined) data.extensionPath = body.extensionPath;
  if (body.useBridge !== undefined) data.useBridge = body.useBridge;
  if (body.order !== undefined) data.order = body.order;
  const scope = await prisma.testScope.update({ where: { id }, data });
  return NextResponse.json(scope);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.testScope.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
