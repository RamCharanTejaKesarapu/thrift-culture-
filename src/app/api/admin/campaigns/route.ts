import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { enqueueJob, runPendingJobs } from "@/lib/jobs";
import { logAdminAudit } from "@/lib/audit";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    await requireAdmin();
    const [campaigns, failedEmailsCount, sentEmailsCount] = await Promise.all([
      prisma.scheduledCampaign.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.emailNotification.count({ where: { status: "FAILED" } }),
      prisma.emailNotification.count({ where: { status: { in: ["SENT", "SANDBOX_LOGGED"] } } }),
    ]);

    return NextResponse.json({
      campaigns,
      deliveryStats: {
        sentEmailsCount,
        failedEmailsCount,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const admin = await requireAdmin();
    const body = await request.json();

    const title = String(body.title || "").trim();
    const subject = String(body.subject || "").trim();
    const bodyHtml = String(body.bodyHtml || "").trim();
    if (!title || !subject || !bodyHtml) {
      return apiError("Title, subject, and message body are required", 400);
    }

    const campaign = await prisma.scheduledCampaign.create({
      data: {
        title,
        subject,
        bodyHtml,
        targetSegment: String(body.targetSegment || "ALL"),
        channel: String(body.channel || "BOTH"),
        status: "SCHEDULED",
        scheduledFor: body.scheduledFor ? new Date(body.scheduledFor) : new Date(),
      },
    });

    if (body.sendNow !== false) {
      await enqueueJob({
        type: "PROCESS_SCHEDULED_CAMPAIGNS",
        idempotencyKey: `CAMP_RUN_${campaign.id}`,
      });
      await runPendingJobs(5);
    }

    const freshCampaign = await prisma.scheduledCampaign.findUnique({
      where: { id: campaign.id },
    });

    await logAdminAudit({
      adminId: admin.id,
      action: "CREATE_NOTIFICATION_CAMPAIGN",
      entityType: "ScheduledCampaign",
      entityId: campaign.id,
      details: { title, targetSegment: campaign.targetSegment, sendNow: body.sendNow !== false },
    });

    return NextResponse.json({ campaign: freshCampaign || campaign }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
