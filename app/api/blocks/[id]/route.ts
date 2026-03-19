import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const block = await prisma.testBlock.findUnique({
    where: { id },
    include: {
      scopes: {
        include: {
          sections: {
            include: { testCases: { orderBy: { order: "asc" } } },
            orderBy: { order: "asc" },
          },
        },
        orderBy: { order: "asc" },
      },
    },
  });
  if (!block) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(block);
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.startUrl !== undefined) data.startUrl = body.startUrl;
  if (body.authRequired !== undefined) data.authRequired = body.authRequired;
  if (body.authStoragePath !== undefined) data.authStoragePath = body.authStoragePath;
  const block = await prisma.testBlock.update({ where: { id }, data });
  return NextResponse.json(block);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.testBlock.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
