import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { remediationStatus } = await request.json();

  const validStatuses = ["open", "in-progress", "resolved", "accepted-risk"];
  if (!validStatuses.includes(remediationStatus)) {
    return NextResponse.json(
      { error: `Invalid status. Must be one of: ${validStatuses.join(", ")}` },
      { status: 400 }
    );
  }

  const run = await prisma.testRun.update({
    where: { id },
    data: { remediationStatus },
  });
  return NextResponse.json(run);
}
