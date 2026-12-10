import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { getSystemSettings } from "@/lib/settings";
import { reindexVisualCatalog } from "@/lib/ai";
import { logAdminAudit } from "@/lib/audit";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    await requireAdmin();
    const [settings, recentLogs, totalActive, indexedCount] = await Promise.all([
      getSystemSettings(),
      prisma.aiUsageLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.product.count({ where: { isActive: true } }),
      prisma.product.count({
        where: { isActive: true, visualAttributesJson: { not: null } },
      }),
    ]);

    const totalRequests = recentLogs.length;
    const errorCount = recentLogs.filter((l) => !l.success).length;
    const avgLatencyMs =
      totalRequests > 0
        ? Math.round(recentLogs.reduce((s, l) => s + l.latencyMs, 0) / totalRequests)
        : 0;

    return NextResponse.json({
      settings,
      visualIndexStats: {
        totalActive,
        indexedCount,
        coveragePercent:
          totalActive > 0 ? Math.round((indexedCount / totalActive) * 100) : 100,
      },
      usageSummary: {
        totalRequests,
        errorCount,
        avgLatencyMs,
        recentLogs,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const admin = await requireAdmin();
    const body = await request.json();

    await getSystemSettings();
    const updated = await prisma.systemSetting.update({
      where: { key: "default" },
      data: {
        ...(body.aiEnabled !== undefined ? { aiEnabled: Boolean(body.aiEnabled) } : {}),
        ...(body.visualSearchEnabled !== undefined
          ? { visualSearchEnabled: Boolean(body.visualSearchEnabled) }
          : {}),
        ...(body.personalizationEnabled !== undefined
          ? { personalizationEnabled: Boolean(body.personalizationEnabled) }
          : {}),
        ...(body.aiProvider ? { aiProvider: String(body.aiProvider) } : {}),
        ...(body.aiModel ? { aiModel: String(body.aiModel) } : {}),
        ...(body.stylistRateLimitPerMin !== undefined
          ? { stylistRateLimitPerMin: Math.max(5, Number(body.stylistRateLimitPerMin)) }
          : {}),
        ...(body.visualRateLimitPerMin !== undefined
          ? { visualRateLimitPerMin: Math.max(3, Number(body.visualRateLimitPerMin)) }
          : {}),
      },
    });

    await logAdminAudit({
      adminId: admin.id,
      action: "UPDATE_AI_SETTINGS",
      entityType: "SystemSetting",
      entityId: "default",
      details: body,
    });

    return NextResponse.json({ settings: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const admin = await requireAdmin();
    const body = await request.json();

    if (body.action === "REINDEX_VISUAL") {
      const result = await reindexVisualCatalog();
      await logAdminAudit({
        adminId: admin.id,
        action: "REINDEX_VISUAL_CATALOG",
        entityType: "Product",
        details: result,
      });
      return NextResponse.json(result);
    }

    return apiError("Unsupported AI admin action", 400);
  } catch (err) {
    return handleApiError(err);
  }
}
