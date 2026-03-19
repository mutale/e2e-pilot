import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";
import { generateToken } from "@/lib/api-tokens";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: workspaceId } = await params;

  const tokens = await prisma.apiToken.findMany({
    where: { workspaceId },
    select: {
      id: true,
      name: true,
      createdAt: true,
      lastUsedAt: true,
      expiresAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(tokens);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: workspaceId } = await params;

  // Verify workspace exists
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
  });
  if (!workspace) {
    return NextResponse.json(
      { error: "Workspace not found" },
      { status: 404 }
    );
  }

  const body = await request.json();
  const { name, expiresInDays, userId } = body;

  const { token, hash } = generateToken();

  const expiresAt = expiresInDays
    ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
    : null;

  // Use provided userId or fall back to first user (single-user mode)
  let resolvedUserId = userId;
  if (!resolvedUserId) {
    const firstUser = await prisma.user.findFirst();
    if (!firstUser) {
      return NextResponse.json(
        { error: "No user found. Create a user first." },
        { status: 400 }
      );
    }
    resolvedUserId = firstUser.id;
  }

  const apiToken = await prisma.apiToken.create({
    data: {
      name: name || "API Token",
      token: hash,
      workspaceId,
      userId: resolvedUserId,
      expiresAt,
    },
  });

  // Return raw token ONCE — it cannot be retrieved later
  return NextResponse.json({
    id: apiToken.id,
    name: apiToken.name,
    token, // Raw token — show once only
    createdAt: apiToken.createdAt,
    expiresAt: apiToken.expiresAt,
  });
}
