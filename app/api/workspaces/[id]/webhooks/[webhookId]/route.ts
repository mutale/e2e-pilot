import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string; webhookId: string }> }
) {
  const { id: workspaceId, webhookId } = await params;

  const webhook = await prisma.webhookConfig.findFirst({
    where: { id: webhookId, workspaceId },
  });
  if (!webhook) {
    return NextResponse.json({ error: "Webhook not found" }, { status: 404 });
  }

  const body = await request.json();
  const { provider, repoUrl, events, targetType, targetId, enabled } = body;

  const updated = await prisma.webhookConfig.update({
    where: { id: webhookId },
    data: {
      ...(provider !== undefined && { provider }),
      ...(repoUrl !== undefined && { repoUrl }),
      ...(events !== undefined && { events }),
      ...(targetType !== undefined && { targetType }),
      ...(targetId !== undefined && { targetId }),
      ...(enabled !== undefined && { enabled }),
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; webhookId: string }> }
) {
  const { id: workspaceId, webhookId } = await params;

  const webhook = await prisma.webhookConfig.findFirst({
    where: { id: webhookId, workspaceId },
  });
  if (!webhook) {
    return NextResponse.json({ error: "Webhook not found" }, { status: 404 });
  }

  await prisma.webhookConfig.delete({ where: { id: webhookId } });

  return NextResponse.json({ success: true });
}
