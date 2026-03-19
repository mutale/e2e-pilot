import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; tokenId: string }> }
) {
  const { id: workspaceId, tokenId } = await params;

  // Verify token belongs to this workspace
  const token = await prisma.apiToken.findFirst({
    where: { id: tokenId, workspaceId },
  });

  if (!token) {
    return NextResponse.json({ error: "Token not found" }, { status: 404 });
  }

  await prisma.apiToken.delete({ where: { id: tokenId } });

  return NextResponse.json({ success: true });
}
