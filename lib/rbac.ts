import { prisma } from "./db";

export type Role = "owner" | "admin" | "editor" | "viewer";

const roleHierarchy: Record<Role, number> = {
  owner: 4,
  admin: 3,
  editor: 2,
  viewer: 1,
};

export async function getUserRole(
  userId: string,
  workspaceId: string
): Promise<Role | null> {
  const member = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
  });
  return member ? (member.role as Role) : null;
}

export function hasPermission(
  userRole: Role | null,
  requiredRole: Role
): boolean {
  if (!userRole) return false;
  return roleHierarchy[userRole] >= roleHierarchy[requiredRole];
}

export async function checkPermission(
  userId: string,
  workspaceId: string,
  requiredRole: Role
): Promise<boolean> {
  const role = await getUserRole(userId, workspaceId);
  return hasPermission(role, requiredRole);
}
