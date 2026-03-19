import { prisma } from "@/lib/db"
import { NextResponse } from "next/server"

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const artifacts = await prisma.testArtifact.findMany({
    where: { runId: id },
    orderBy: { type: "asc" },
  })
  return NextResponse.json(artifacts)
}
