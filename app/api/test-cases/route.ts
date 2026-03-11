import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = await request.json();
  const maxOrder = await prisma.testCase.aggregate({
    where: { sectionId: body.sectionId },
    _max: { order: true },
  });
  const testCase = await prisma.testCase.create({
    data: {
      sectionId: body.sectionId,
      name: body.name || "New Test",
      freeText: body.freeText || "",
      order: (maxOrder._max.order ?? -1) + 1,
    },
  });
  return NextResponse.json(testCase, { status: 201 });
}
