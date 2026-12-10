import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { logAdminAudit } from "@/lib/audit";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    await requireAdmin();
    const [logs, admins] = await Promise.all([
      prisma.adminAuditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 60,
        include: {
          admin: { select: { id: true, name: true, email: true, role: true } },
        },
      }),
      prisma.user.findMany({
        where: { role: { in: ["ADMIN", "SUPER_ADMIN"] } },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          adminProfile: true,
        },
      }),
    ]);

    return NextResponse.json({ logs, admins });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const actingAdmin = await requireAdmin();
    if (actingAdmin.role !== "SUPER_ADMIN") {
      return apiError("Only SUPER_ADMIN can update admin permissions", 403);
    }

    const { userId, department, permissions } = await request.json();
    if (!userId) return apiError("userId is required", 400);

    const updated = await prisma.adminProfile.upsert({
      where: { userId },
      update: {
        ...(department ? { department: String(department) } : {}),
        ...(permissions ? { permissions: String(permissions) } : {}),
      },
      create: {
        userId,
        department: String(department || "Operations"),
        permissions: String(permissions || "ALL"),
      },
    });

    await logAdminAudit({
      adminId: actingAdmin.id,
      action: "UPDATE_ADMIN_PERMISSIONS",
      entityType: "AdminProfile",
      entityId: userId,
      details: { department, permissions },
    });

    return NextResponse.json({ profile: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
