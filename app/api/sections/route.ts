import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = await request.json();
  const maxOrder = await prisma.testSection.aggregate({
    where: { scopeId: body.scopeId },
    _max: { order: true },
  });
  const section = await prisma.testSection.create({
    data: {
      scopeId: body.scopeId,
      name: body.name || "New Section",
      description: body.description || "",
      order: (maxOrder._max.order ?? -1) + 1,
    },
  });
  return NextResponse.json(section, { status: 201 });
}
