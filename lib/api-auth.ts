import { prisma } from "./db";
import { hashToken } from "./api-tokens";

type AuthResult = {
  userId: string;
  workspaceId: string | null;
  authenticated: boolean;
};

/**
 * Authenticate an incoming request via API token (Bearer header) or session.
 * Falls back to allowing unauthenticated access in single-user / no-users mode.
 */
export async function authenticateRequest(
  request: Request
): Promise<AuthResult> {
  // 1. Check for API token in Authorization header
  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer e2e_")) {
    const rawToken = authHeader.slice(7); // strip "Bearer "
    const hash = hashToken(rawToken);

    const apiToken = await prisma.apiToken.findUnique({
      where: { token: hash },
    });

    if (!apiToken) {
      return { userId: "", workspaceId: null, authenticated: false };
    }

    // Check expiration
    if (apiToken.expiresAt && new Date() > apiToken.expiresAt) {
      return { userId: "", workspaceId: null, authenticated: false };
    }

    // Update lastUsedAt (fire-and-forget)
    prisma.apiToken
      .update({
        where: { id: apiToken.id },
        data: { lastUsedAt: new Date() },
      })
      .catch(() => {
        /* best-effort */
      });

    return {
      userId: apiToken.userId,
      workspaceId: apiToken.workspaceId,
      authenticated: true,
    };
  }

  // 2. No API token — allow through for backward compatibility (single-user mode)
  //    When auth is fully integrated, add session checking here.
  const userCount = await prisma.user.count();
  if (userCount === 0) {
    return { userId: "", workspaceId: null, authenticated: true };
  }

  return { userId: "", workspaceId: null, authenticated: false };
}
