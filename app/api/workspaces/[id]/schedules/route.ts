import { prisma } from "@/lib/db";
import { computeNextRun } from "@/lib/scheduler";
import { NextResponse } from "next/server";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: workspaceId } = await params;

  const schedules = await prisma.scheduledRun.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(schedules);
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
  const { name, cronExpr, targetType, targetId } = body;

  if (!name || !cronExpr || !targetType || !targetId) {
    return NextResponse.json(
      { error: "Missing required fields: name, cronExpr, targetType, targetId" },
      { status: 400 }
    );
  }

  const nextRunAt = computeNextRun(cronExpr, null);

  const schedule = await prisma.scheduledRun.create({
    data: {
      workspaceId,
      name,
      cronExpr,
      targetType,
      targetId,
      enabled: true,
      nextRunAt,
    },
  });

  return NextResponse.json(schedule);
}
