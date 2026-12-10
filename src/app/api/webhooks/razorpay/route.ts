import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyRazorpayWebhookSignature } from "@/lib/payment";
import { awardPurchasePointsTx, reverseOrderLoyaltyTx } from "@/lib/loyalty";
import { apiError } from "@/lib/api-utils";

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature") || "";

    if (!signature || !verifyRazorpayWebhookSignature(rawBody, signature)) {
      return apiError("Invalid webhook signature", 401);
    }

    const event = JSON.parse(rawBody);
    const eventType = event?.event as string;
    const paymentEntity = event?.payload?.payment?.entity;

    if (!paymentEntity?.order_id) {
      return NextResponse.json({ received: true });
    }

    const payment = await prisma.payment.findUnique({
      where: { providerOrderId: paymentEntity.order_id },
      include: { order: { include: { items: true } } },
    });

    if (!payment) {
      return NextResponse.json({ received: true, note: "Order not matched" });
    }

    if (eventType === "payment.captured" && payment.status !== "PAID") {
      await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            providerPaymentId: paymentEntity.id,
            status: "PAID",
            method: paymentEntity.method || payment.method,
            rawResponse: rawBody.slice(0, 4000),
          },
        });
        await tx.order.update({
          where: { id: payment.orderId },
          data: {
            paymentStatus: "PAID",
            status: "CONFIRMED",
          },
        });
        await awardPurchasePointsTx(tx, {
          userId: payment.order.userId,
          orderId: payment.orderId,
          orderNumber: payment.order.orderNumber,
          paidAmount: payment.order.totalAmount,
        });
      });
    } else if (eventType === "payment.failed" && payment.status === "PENDING") {
      await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: "FAILED",
            failureReason: paymentEntity.error_description || "Payment failed",
            rawResponse: rawBody.slice(0, 4000),
          },
        });
        await tx.order.update({
          where: { id: payment.orderId },
          data: { paymentStatus: "FAILED" },
        });
      });
    } else if (eventType === "refund.processed") {
      await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: "REFUNDED" },
        });
        await tx.order.update({
          where: { id: payment.orderId },
          data: { paymentStatus: "REFUNDED", status: "REFUNDED" },
        });
        await reverseOrderLoyaltyTx(tx, {
          userId: payment.order.userId,
          orderId: payment.orderId,
          orderNumber: payment.order.orderNumber,
          reason: "Webhook refund.processed",
        });
      });
    }

    return NextResponse.json({ received: true, event: eventType });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Webhook error" },
      { status: 400 }
    );
  }
}
