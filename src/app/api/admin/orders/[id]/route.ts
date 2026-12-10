import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { apiError, handleApiError } from "@/lib/api-utils";
import { sendOrderStatusEmail } from "@/lib/email";
import { initiateGatewayRefund } from "@/lib/payment";
import { reverseOrderLoyaltyTx } from "@/lib/loyalty";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json();

    const order = await prisma.order.findUnique({
      where: { id },
      include: { user: true, payments: true, items: true },
    });
    if (!order) return apiError("Order not found", 404);

    const nextStatus = body.status || order.status;
    let nextPaymentStatus = body.paymentStatus || order.paymentStatus;

    // Trigger real gateway refund when admin marks order REFUNDED
    if (nextStatus === "REFUNDED" && order.paymentStatus === "PAID") {
      const paidPayment = order.payments.find((p) => p.status === "PAID");
      if (paidPayment?.providerPaymentId) {
        const refund = await initiateGatewayRefund({
          provider: paidPayment.provider,
          providerPaymentId: paidPayment.providerPaymentId,
          amountInr: order.totalAmount,
          notes: { orderNumber: order.orderNumber },
        });
        await prisma.payment.update({
          where: { id: paidPayment.id },
          data: {
            status: "REFUNDED",
            refundId: refund.refundId,
            refundAmount: order.totalAmount,
          },
        });
      }
      nextPaymentStatus = "REFUNDED";
    }

    const updated = await prisma.order.update({
      where: { id },
      data: {
        status: nextStatus,
        paymentStatus: nextPaymentStatus,
        ...(body.trackingNumber !== undefined
          ? { trackingNumber: body.trackingNumber || null }
          : {}),
        ...(body.courierName !== undefined
          ? { courierName: body.courierName || null }
          : {}),
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        items: true,
        payments: true,
        returns: true,
      },
    });

    if (nextStatus === "REFUNDED" || nextStatus === "CANCELLED") {
      await prisma.$transaction(async (tx) => {
        await reverseOrderLoyaltyTx(tx, {
          userId: order.userId,
          orderId: order.id,
          orderNumber: order.orderNumber,
          reason: `Order marked ${nextStatus}`,
        });
      });
    }

    if (nextStatus !== order.status) {
      await sendOrderStatusEmail({
        userId: order.userId,
        to: order.email,
        name: order.user.name,
        orderNumber: order.orderNumber,
        status: nextStatus,
        trackingNumber: updated.trackingNumber,
        courierName: updated.courierName,
      });
    }

    return NextResponse.json({ order: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
