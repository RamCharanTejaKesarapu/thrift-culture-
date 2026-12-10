import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, requireUser, verifySameOrigin } from "@/lib/auth";
import { ticketCreateSchema } from "@/lib/validation";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireUser();
    const tickets = await prisma.supportTicket.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
    return NextResponse.json({ tickets });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await getCurrentUser();
    const body = await request.json();

    // Reply to existing ticket
    if (body.ticketId && body.message) {
      if (!user) return apiError("Sign in to reply to a ticket", 401);
      const ticket = await prisma.supportTicket.findFirst({
        where: { id: String(body.ticketId), userId: user.id },
      });
      if (!ticket) return apiError("Ticket not found", 404);

      const msg = await prisma.ticketMessage.create({
        data: {
          ticketId: ticket.id,
          senderRole: "CUSTOMER",
          senderName: user.name,
          body: String(body.message).trim(),
        },
      });
      await prisma.supportTicket.update({
        where: { id: ticket.id },
        data: { status: "OPEN" },
      });
      return NextResponse.json({ message: msg }, { status: 201 });
    }

    const parsed = ticketCreateSchema.parse(body);
    const targetEmail = parsed.email || user?.email;
    if (!targetEmail) {
      return apiError("Email address is required", 400);
    }

    const ticketNumber = `TC-SUP-${crypto.randomInt(10000, 99999)}`;
    const ticket = await prisma.supportTicket.create({
      data: {
        ticketNumber,
        userId: user?.id ?? null,
        email: targetEmail,
        orderNumber: parsed.orderNumber || null,
        storeId: parsed.storeId || null,
        category: parsed.category,
        subject: parsed.subject,
        status: "OPEN",
        priority: parsed.category === "ORDER_ISSUE" ? "HIGH" : "NORMAL",
        messages: {
          create: {
            senderRole: "CUSTOMER",
            senderName: user?.name || targetEmail,
            body: parsed.message,
          },
        },
      },
      include: { messages: true },
    });

    return NextResponse.json({ ticket }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
