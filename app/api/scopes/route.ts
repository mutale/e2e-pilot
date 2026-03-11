import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = await request.json();
  const maxOrder = await prisma.testScope.aggregate({
    where: { blockId: body.blockId },
    _max: { order: true },
  });
  const scope = await prisma.testScope.create({
    data: {
      blockId: body.blockId,
      name: body.name || "New Scope",
      navigationSteps: body.navigationSteps || "",
      extensionPath: body.extensionPath || "",
      useBridge: body.useBridge ?? true,
      order: (maxOrder._max.order ?? -1) + 1,
    },
  });
  return NextResponse.json(scope, { status: 201 });
}
