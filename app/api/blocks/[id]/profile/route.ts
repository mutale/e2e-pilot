import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const block = await prisma.testBlock.findUnique({ where: { id } });
  if (!block) {
    return NextResponse.json({ error: "Block not found" }, { status: 404 });
  }

  const profile = await prisma.appProfile.findUnique({
    where: { blockId: id },
  });

  return NextResponse.json({ profile: profile || null });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const block = await prisma.testBlock.findUnique({ where: { id } });
  if (!block) {
    return NextResponse.json({ error: "Block not found" }, { status: 404 });
  }

  const body = await req.json();

  // Only allow updating specific fields
  const allowedFields = ["description", "userNotes", "docUrls"] as const;
  const data: Record<string, string> = {};
  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      data[field] = String(body[field]);
    }
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json(
      { error: "No valid fields to update. Allowed: description, userNotes, docUrls" },
      { status: 400 },
    );
  }

  const profile = await prisma.appProfile.upsert({
    where: { blockId: id },
    create: { blockId: id, ...data },
    update: data,
  });

  return NextResponse.json({ profile });
}
