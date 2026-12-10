import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { logAdminAudit } from "@/lib/audit";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    await requireAdmin();
    const tickets = await prisma.supportTicket.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        user: { select: { id: true, name: true, email: true } },
        messages: { orderBy: { createdAt: "asc" } },
      },
    });
    return NextResponse.json({ tickets });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const admin = await requireAdmin();
    const { ticketId, status, replyBody } = await request.json();
    if (!ticketId) return apiError("ticketId is required", 400);

    if (replyBody && String(replyBody).trim()) {
      await prisma.ticketMessage.create({
        data: {
          ticketId: String(ticketId),
          senderRole: "ADMIN",
          senderName: admin.name,
          body: String(replyBody).trim(),
        },
      });
    }

    const updated = await prisma.supportTicket.update({
      where: { id: String(ticketId) },
      data: {
        ...(status ? { status: String(status) } : {}),
      },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });

    await logAdminAudit({
      adminId: admin.id,
      action: "UPDATE_SUPPORT_TICKET",
      entityType: "SupportTicket",
      entityId: String(ticketId),
      details: { status, replied: Boolean(replyBody) },
    });

    return NextResponse.json({ ticket: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
