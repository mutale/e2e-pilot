import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const { name, email, password } = await req.json();

    // Validate inputs
    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "Invalid email format" },
        { status: 400 }
      );
    }

    // Validate password length
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }

    // Check if user already exists
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "User with this email already exists" },
        { status: 409 }
      );
    }

    // Determine if this is the first user (becomes owner)
    const userCount = await prisma.user.count();
    const isFirstUser = userCount === 0;

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Create user, default workspace, membership, and settings in a transaction
    const user = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          name: name || "",
          email,
          passwordHash,
        },
      });

      // Create a default workspace
      const slug = `workspace-${newUser.id.slice(0, 8)}`;
      const workspace = await tx.workspace.create({
        data: {
          name: isFirstUser ? "My Workspace" : `${name || email}'s Workspace`,
          slug,
        },
      });

      // Add user as owner of the workspace
      await tx.workspaceMember.create({
        data: {
          workspaceId: workspace.id,
          userId: newUser.id,
          role: "owner",
        },
      });

      // Create default settings for the workspace
      // Use a unique auto-incrementing id to avoid conflict with the global settings row (id=1)
      const maxSettings = await tx.settings.findFirst({ orderBy: { id: "desc" } });
      const nextId = (maxSettings?.id ?? 0) + 1;
      await tx.settings.create({
        data: {
          id: nextId,
          workspaceId: workspace.id,
        },
      });

      return newUser;
    });

    // Return user without passwordHash
    return NextResponse.json({
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("Registration error:", errMsg, error);
    return NextResponse.json(
      { error: errMsg },
      { status: 500 }
    );
  }
}
