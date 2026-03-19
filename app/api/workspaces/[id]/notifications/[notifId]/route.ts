import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string; notifId: string }> }
) {
  const { id: workspaceId, notifId } = await params;

  const config = await prisma.notificationConfig.findFirst({
    where: { id: notifId, workspaceId },
  });

  if (!config) {
    return NextResponse.json(
      { error: "Notification config not found" },
      { status: 404 }
    );
  }

  const body = await request.json();
  const { webhookUrl, events, enabled } = body;

  const updated = await prisma.notificationConfig.update({
    where: { id: notifId },
    data: {
      ...(webhookUrl !== undefined && { webhookUrl }),
      ...(events !== undefined && { events }),
      ...(enabled !== undefined && { enabled }),
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; notifId: string }> }
) {
  const { id: workspaceId, notifId } = await params;

  const config = await prisma.notificationConfig.findFirst({
    where: { id: notifId, workspaceId },
  });

  if (!config) {
    return NextResponse.json(
      { error: "Notification config not found" },
      { status: 404 }
    );
  }

  await prisma.notificationConfig.delete({ where: { id: notifId } });

  return NextResponse.json({ success: true });
}
