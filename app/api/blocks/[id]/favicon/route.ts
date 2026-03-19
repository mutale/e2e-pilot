import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const block = await prisma.testBlock.findUnique({ where: { id } });
  if (!block?.startUrl) return NextResponse.json({ error: "No URL" }, { status: 404 });

  try {
    const url = new URL(block.startUrl);
    // Try Google's favicon service first (reliable, handles most sites)
    const faviconUrl = `https://www.google.com/s2/favicons?domain=${url.hostname}&sz=64`;
    const res = await fetch(faviconUrl);
    if (res.ok) {
      const buffer = await res.arrayBuffer();
      return new NextResponse(buffer, {
        headers: {
          "Content-Type": res.headers.get("content-type") || "image/png",
          "Cache-Control": "public, max-age=86400", // Cache for 24h
        },
      });
    }
  } catch {}

  return NextResponse.json({ error: "Favicon not found" }, { status: 404 });
}
