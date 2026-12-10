import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, verifySameOrigin } from "@/lib/auth";
import { returnRequestSchema } from "@/lib/validation";
import { apiError, handleApiError } from "@/lib/api-utils";
import { sendOrderStatusEmail } from "@/lib/email";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();
    const body = await request.json();
    const parsed = returnRequestSchema.parse(body);

    const order = await prisma.order.findFirst({
      where: { id: parsed.orderId, userId: user.id },
      include: { items: true, returns: true },
    });

    if (!order) return apiError("Order not found", 404);

    if (parsed.type === "CANCELLATION") {
      if (!["PENDING", "CONFIRMED", "PROCESSING"].includes(order.status)) {
        return apiError(
          "Order cannot be cancelled after shipping. Please request a return once delivered.",
          400
        );
      }

      const result = await prisma.$transaction(async (tx) => {
        const reqRecord = await tx.returnRequest.create({
          data: {
            orderId: order.id,
            userId: user.id,
            type: "CANCELLATION",
            reason: parsed.reason,
            details: parsed.details || null,
            status: "APPROVED",
            refundAmount: order.paymentStatus === "PAID" ? order.totalAmount : 0,
            adminNote: "Auto-approved pre-dispatch cancellation",
            resolvedAt: new Date(),
          },
        });

        await tx.order.update({
          where: { id: order.id },
          data: { status: "CANCELLED" },
        });

        // Restock items
        for (const item of order.items) {
          if (item.variantId) {
            await tx.inventory.updateMany({
              where: { variantId: item.variantId },
              data: { quantity: { increment: item.quantity } },
            });
          }
        }

        return reqRecord;
      });

      await sendOrderStatusEmail({
        userId: user.id,
        to: user.email,
        name: user.name,
        orderNumber: order.orderNumber,
        status: "CANCELLED",
      });

      return NextResponse.json({ returnRequest: result }, { status: 201 });
    }

    if (order.status !== "DELIVERED") {
      return apiError(
        "Returns or exchanges can only be requested after delivery",
        400
      );
    }

    const existingOpen = order.returns.find(
      (r) => r.status === "REQUESTED" || r.status === "APPROVED"
    );
    if (existingOpen) {
      return apiError("A return request is already active for this order", 400);
    }

    const reqRecord = await prisma.returnRequest.create({
      data: {
        orderId: order.id,
        userId: user.id,
        type: parsed.type,
        reason: parsed.reason,
        details: parsed.details || null,
        status: "REQUESTED",
        refundAmount: order.totalAmount,
      },
    });

    return NextResponse.json({ returnRequest: reqRecord }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
