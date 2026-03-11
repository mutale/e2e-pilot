import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET() {
  const blocks = await prisma.testBlock.findMany({
    include: {
      scopes: {
        include: {
          sections: {
            include: {
              testCases: {
                include: { runs: { orderBy: { startedAt: "desc" }, take: 1 } },
                orderBy: { order: "asc" },
              },
            },
            orderBy: { order: "asc" },
          },
        },
        orderBy: { order: "asc" },
      },
    },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json(blocks);
}

export async function POST(request: Request) {
  const body = await request.json();
  const block = await prisma.testBlock.create({
    data: {
      name: body.name || "New Block",
      startUrl: body.startUrl || "",
      authRequired: body.authRequired || false,
    },
  });
  return NextResponse.json(block, { status: 201 });
}
