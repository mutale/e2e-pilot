import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET() {
  let settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) {
    settings = await prisma.settings.create({ data: { id: 1 } });
  }
  return NextResponse.json({
    ...settings,
    openaiApiKey: settings.openaiApiKey ? "••••" + settings.openaiApiKey.slice(-4) : "",
    anthropicApiKey: settings.anthropicApiKey ? "••••" + settings.anthropicApiKey.slice(-4) : "",
  });
}

export async function PUT(request: Request) {
  const body = await request.json();
  const data: Record<string, unknown> = {};
  if (body.aiProvider !== undefined) data.aiProvider = body.aiProvider;
  if (body.openaiApiKey !== undefined && !body.openaiApiKey.startsWith("••••")) {
    data.openaiApiKey = body.openaiApiKey;
  }
  if (body.anthropicApiKey !== undefined && !body.anthropicApiKey.startsWith("••••")) {
    data.anthropicApiKey = body.anthropicApiKey;
  }
  if (body.defaultExtensionPath !== undefined) data.defaultExtensionPath = body.defaultExtensionPath;
  if (body.defaultHeadless !== undefined) data.defaultHeadless = body.defaultHeadless;

  const settings = await prisma.settings.update({ where: { id: 1 }, data });

  return NextResponse.json({
    ...settings,
    openaiApiKey: settings.openaiApiKey ? "••••" + settings.openaiApiKey.slice(-4) : "",
    anthropicApiKey: settings.anthropicApiKey ? "••••" + settings.anthropicApiKey.slice(-4) : "",
  });
}
