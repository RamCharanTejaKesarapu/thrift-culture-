import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { apiError, handleApiError } from "@/lib/api-utils";
import { initiateGatewayRefund } from "@/lib/payment";
import { reverseOrderLoyaltyTx } from "@/lib/loyalty";
import { sendOrderStatusEmail } from "@/lib/email";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    await requireAdmin();
    const { id } = await context.params;
    const { status, refundAmount, adminNote } = await request.json();

    const reqRecord = await prisma.returnRequest.findUnique({
      where: { id },
      include: {
        user: true,
        order: { include: { payments: true, items: true } },
      },
    });
    if (!reqRecord) return apiError("Return request not found", 404);

    const amountToRefund =
      refundAmount !== undefined
        ? Number(refundAmount)
        : reqRecord.refundAmount || reqRecord.order.totalAmount;

    if (status === "REFUNDED" && reqRecord.order.paymentStatus === "PAID") {
      const paidPayment = reqRecord.order.payments.find((p) => p.status === "PAID");
      if (paidPayment?.providerPaymentId) {
        const refundRes = await initiateGatewayRefund({
          provider: paidPayment.provider,
          providerPaymentId: paidPayment.providerPaymentId,
          amountInr: amountToRefund,
          notes: { returnId: reqRecord.id, orderNumber: reqRecord.order.orderNumber },
        });
        await prisma.payment.update({
          where: { id: paidPayment.id },
          data: {
            status:
              amountToRefund >= reqRecord.order.totalAmount
                ? "REFUNDED"
                : "PARTIALLY_REFUNDED",
            refundId: refundRes.refundId,
            refundAmount: amountToRefund,
          },
        });
      }

      await prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: reqRecord.orderId },
          data: {
            status: "REFUNDED",
            paymentStatus:
              amountToRefund >= reqRecord.order.totalAmount
                ? "REFUNDED"
                : "PARTIALLY_REFUNDED",
          },
        });
        for (const item of reqRecord.order.items) {
          if (item.variantId) {
            await tx.inventory.updateMany({
              where: { variantId: item.variantId },
              data: { quantity: { increment: item.quantity } },
            });
          }
        }
        await reverseOrderLoyaltyTx(tx, {
          userId: reqRecord.userId,
          orderId: reqRecord.orderId,
          orderNumber: reqRecord.order.orderNumber,
          reason: "Return refunded",
        });
      });

      await sendOrderStatusEmail({
        userId: reqRecord.userId,
        to: reqRecord.user.email,
        name: reqRecord.user.name,
        orderNumber: reqRecord.order.orderNumber,
        status: "REFUNDED",
      });
    }

    const updated = await prisma.returnRequest.update({
      where: { id },
      data: {
        status,
        refundAmount: amountToRefund,
        adminNote: adminNote ?? reqRecord.adminNote,
        resolvedAt:
          status === "REFUNDED" || status === "REJECTED" ? new Date() : null,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        order: { select: { id: true, orderNumber: true, totalAmount: true } },
      },
    });

    return NextResponse.json({ returnRequest: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
