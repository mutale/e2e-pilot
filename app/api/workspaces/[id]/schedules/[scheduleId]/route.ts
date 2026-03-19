import { prisma } from "@/lib/db";
import { computeNextRun } from "@/lib/scheduler";
import { NextResponse } from "next/server";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string; scheduleId: string }> }
) {
  const { id: workspaceId, scheduleId } = await params;

  const schedule = await prisma.scheduledRun.findFirst({
    where: { id: scheduleId, workspaceId },
  });
  if (!schedule) {
    return NextResponse.json(
      { error: "Schedule not found" },
      { status: 404 }
    );
  }

  const body = await request.json();
  const { name, cronExpr, targetType, targetId, enabled } = body;

  // Recompute nextRunAt if cronExpr changed
  let nextRunAt = schedule.nextRunAt;
  if (cronExpr !== undefined && cronExpr !== schedule.cronExpr) {
    nextRunAt = computeNextRun(cronExpr, schedule.lastRunAt);
  }

  const updated = await prisma.scheduledRun.update({
    where: { id: scheduleId },
    data: {
      ...(name !== undefined && { name }),
      ...(cronExpr !== undefined && { cronExpr }),
      ...(targetType !== undefined && { targetType }),
      ...(targetId !== undefined && { targetId }),
      ...(enabled !== undefined && { enabled }),
      nextRunAt,
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; scheduleId: string }> }
) {
  const { id: workspaceId, scheduleId } = await params;

  const schedule = await prisma.scheduledRun.findFirst({
    where: { id: scheduleId, workspaceId },
  });
  if (!schedule) {
    return NextResponse.json(
      { error: "Schedule not found" },
      { status: 404 }
    );
  }

  await prisma.scheduledRun.delete({ where: { id: scheduleId } });

  return NextResponse.json({ success: true });
}
