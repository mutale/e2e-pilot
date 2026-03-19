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
    geminiApiKey: settings.geminiApiKey ? "••••" + settings.geminiApiKey.slice(-4) : "",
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
  if (body.geminiApiKey !== undefined && !body.geminiApiKey.startsWith("••••")) {
    data.geminiApiKey = body.geminiApiKey;
  }
  if (body.aiModel !== undefined) data.aiModel = body.aiModel;
  if (body.defaultExtensionPath !== undefined) {
    const extPath = String(body.defaultExtensionPath);
    if (extPath.startsWith("/") || extPath.includes("..")) {
      return NextResponse.json({ error: "Extension path must be relative and cannot contain .." }, { status: 400 });
    }
    data.defaultExtensionPath = extPath;
  }
  if (body.defaultHeadless !== undefined) data.defaultHeadless = body.defaultHeadless;

  const settings = await prisma.settings.update({ where: { id: 1 }, data });

  return NextResponse.json({
    ...settings,
    openaiApiKey: settings.openaiApiKey ? "••••" + settings.openaiApiKey.slice(-4) : "",
    anthropicApiKey: settings.anthropicApiKey ? "••••" + settings.anthropicApiKey.slice(-4) : "",
    geminiApiKey: settings.geminiApiKey ? "••••" + settings.geminiApiKey.slice(-4) : "",
  });
}
