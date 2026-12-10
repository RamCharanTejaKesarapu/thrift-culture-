import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { enqueueJob, runPendingJobs, triggerAutomationCycle } from "@/lib/jobs";
import { logAdminAudit } from "@/lib/audit";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    await requireAdmin();
    const [jobs, alertsCount] = await Promise.all([
      prisma.backgroundJob.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.productAlert.count({ where: { isActive: true } }),
    ]);
    return NextResponse.json({ jobs, activeAlertsCount: alertsCount });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const admin = await requireAdmin();
    const body = await request.json();

    if (body.action === "RUN_ALL") {
      const results = await triggerAutomationCycle();
      await logAdminAudit({
        adminId: admin.id,
        action: "TRIGGER_ALL_JOBS",
        entityType: "BackgroundJob",
        details: { executed: results.length },
      });
      return NextResponse.json({ jobs: results });
    }

    if (body.action === "RUN_SINGLE" && body.type) {
      await enqueueJob({
        type: String(body.type),
        idempotencyKey: `${body.type}_MANUAL_${Date.now()}`,
      });
      const results = await runPendingJobs(5);
      await logAdminAudit({
        adminId: admin.id,
        action: "RUN_JOB",
        entityType: "BackgroundJob",
        details: { type: body.type },
      });
      return NextResponse.json({ jobs: results });
    }

    return apiError("Invalid job action", 400);
  } catch (err) {
    return handleApiError(err);
  }
}
