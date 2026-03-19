import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const steps = await prisma.testStep.findMany({
    where: { testCaseId: id },
    orderBy: { order: "asc" },
  });
  return NextResponse.json(steps);
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json();
  const maxOrder = await prisma.testStep.aggregate({
    where: { testCaseId: id },
    _max: { order: true },
  });
  const step = await prisma.testStep.create({
    data: {
      testCaseId: id,
      name: body.name || "New Step",
      description: body.description || "",
      order: (maxOrder._max.order ?? -1) + 1,
    },
  });
  return NextResponse.json(step, { status: 201 });
}
