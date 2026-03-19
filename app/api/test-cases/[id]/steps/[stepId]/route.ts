import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; stepId: string }> },
) {
  const { stepId } = await params;
  const step = await prisma.testStep.findUnique({ where: { id: stepId } });
  if (!step) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(step);
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string; stepId: string }> },
) {
  const { stepId } = await params;
  const body = await req.json();
  const step = await prisma.testStep.update({ where: { id: stepId }, data: body });
  return NextResponse.json(step);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; stepId: string }> },
) {
  const { stepId } = await params;
  await prisma.testStep.delete({ where: { id: stepId } });
  return NextResponse.json({ ok: true });
}
