import { prisma } from "./prisma";

export async function logAdminAudit(params: {
  adminId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
}) {
  try {
    return await prisma.adminAuditLog.create({
      data: {
        adminId: params.adminId,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        detailsJson: params.details ? JSON.stringify(params.details) : null,
      },
    });
  } catch {
    return null;
  }
}

export async function hasAdminPermission(
  userId: string,
  requiredPermission: string
): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { adminProfile: true },
  });
  if (!user || !user.isActive) return false;
  if (user.role === "SUPER_ADMIN") return true;
  if (user.role !== "ADMIN") return false;
  const perms = (user.adminProfile?.permissions || "ALL")
    .split(",")
    .map((p) => p.trim().toUpperCase());
  return perms.includes("ALL") || perms.includes(requiredPermission.toUpperCase());
}
