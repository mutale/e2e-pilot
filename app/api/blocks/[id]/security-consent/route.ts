import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const consent = await prisma.securityConsent.findFirst({
    where: { blockId: id },
    orderBy: { consentedAt: "desc" },
  });
  return NextResponse.json(consent);
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { consentText } = await request.json();
  const consent = await prisma.securityConsent.create({
    data: { blockId: id, consentText },
  });
  return NextResponse.json(consent);
}
