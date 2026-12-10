import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { triggerAutomationCycle } from "@/lib/jobs";
import { apiError, handleApiError } from "@/lib/api-utils";
import { logAdminAudit } from "@/lib/audit";

export async function POST(request: Request) {
  try {
    const cronHeader = request.headers.get("x-cron-secret");
    const validCron =
      Boolean(process.env.CRON_SECRET) && cronHeader === process.env.CRON_SECRET;

    const user = validCron ? null : await getCurrentUser();
    const isAdmin =
      user && (user.role === "ADMIN" || user.role === "SUPER_ADMIN");

    if (!validCron && !isAdmin) {
      return apiError("Unauthorized job trigger", 403);
    }

    const results = await triggerAutomationCycle();
    if (user) {
      await logAdminAudit({
        adminId: user.id,
        action: "RUN_AUTOMATION_CYCLE",
        entityType: "BackgroundJob",
        details: { jobsExecuted: results.length },
      });
    }

    return NextResponse.json({
      success: true,
      executedCount: results.length,
      jobs: results,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
