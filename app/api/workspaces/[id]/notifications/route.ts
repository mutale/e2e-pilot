import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: workspaceId } = await params;

  const configs = await prisma.notificationConfig.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(configs);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: workspaceId } = await params;

  // Verify workspace exists
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
  });
  if (!workspace) {
    return NextResponse.json(
      { error: "Workspace not found" },
      { status: 404 }
    );
  }

  const body = await request.json();
  const { type, webhookUrl, events } = body;

  if (!type || !webhookUrl) {
    return NextResponse.json(
      { error: "type and webhookUrl are required" },
      { status: 400 }
    );
  }

  const config = await prisma.notificationConfig.create({
    data: {
      workspaceId,
      type,
      webhookUrl,
      events: events || "run-complete,test-fail",
      enabled: true,
    },
  });

  return NextResponse.json(config);
}
