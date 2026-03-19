import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";
import { randomBytes } from "crypto";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: workspaceId } = await params;

  const webhooks = await prisma.webhookConfig.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(webhooks);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: workspaceId } = await params;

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
  const { provider, repoUrl, events, targetType, targetId } = body;

  // Auto-generate a secret for signature verification
  const secret = randomBytes(32).toString("hex");

  const webhook = await prisma.webhookConfig.create({
    data: {
      workspaceId,
      provider: provider || "github",
      repoUrl: repoUrl || "",
      secret,
      events: events || "push,pull_request",
      targetType: targetType || "block",
      targetId: targetId || "",
      enabled: true,
    },
  });

  return NextResponse.json(webhook);
}
