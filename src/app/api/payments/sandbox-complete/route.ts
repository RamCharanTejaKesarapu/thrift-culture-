import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireUser, verifySameOrigin } from "@/lib/auth";
import { generateSandboxSignature, isRazorpayConfigured } from "@/lib/payment";
import { apiError, handleApiError } from "@/lib/api-utils";
import {
  sendOrderConfirmationEmail,
  sendPaymentConfirmationEmail,
} from "@/lib/email";
import { awardPurchasePointsTx } from "@/lib/loyalty";
import { recordAnalyticsEvent } from "@/lib/analytics";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    if (isRazorpayConfigured()) {
      return apiError(
        "Sandbox simulator is disabled while live Razorpay credentials are configured",
        403
      );
    }

    const user = await requireUser();
    const { orderId, providerOrderId, outcome, methodLabel } =
      await request.json();

    const order = await prisma.order.findFirst({
      where: { id: orderId, userId: user.id },
      include: { items: true, payments: true },
    });
    if (!order) return apiError("Order not found", 404);

    const payment = order.payments.find(
      (p) => p.providerOrderId === providerOrderId
    );
    if (!payment || payment.provider !== "SANDBOX") {
      return apiError("Sandbox payment session not found", 404);
    }

    if (outcome === "FAILURE") {
      await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: "FAILED",
            failureReason: "Simulated gateway decline by user in Sandbox Mode",
          },
        });
        await tx.order.update({
          where: { id: order.id },
          data: {
            paymentStatus: "FAILED",
            status: "CANCELLED",
          },
        });
        for (const item of order.items) {
          if (item.variantId) {
            const inv = await tx.inventory.findUnique({
              where: { variantId: item.variantId },
            });
            if (inv) {
              await tx.inventory.update({
                where: { variantId: item.variantId },
                data: {
                  reserved: Math.max(0, inv.reserved - item.quantity),
                },
              });
            }
          }
        }
      });

      return NextResponse.json(
        {
          success: false,
          error: "Payment failed in Test Sandbox. Reserved inventory has been released.",
        },
        { status: 402 }
      );
    }

    const providerPaymentId = `pay_tc_sbx_${crypto.randomBytes(7).toString("hex")}`;
    const signature = generateSandboxSignature(providerOrderId, providerPaymentId);

    const updatedOrder = await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          providerPaymentId,
          providerSignature: signature,
          status: "PAID",
          method: methodLabel || "Sandbox UPI / Card",
        },
      });

      const upd = await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: "PAID",
          status: "CONFIRMED",
        },
        include: { items: true },
      });

      if (order.fulfillmentType !== "CLICK_AND_COLLECT") {
        for (const item of order.items) {
          if (item.variantId) {
            const inv = await tx.inventory.findUnique({
              where: { variantId: item.variantId },
            });
            if (inv) {
              await tx.inventory.update({
                where: { variantId: item.variantId },
                data: {
                  quantity: Math.max(0, inv.quantity - item.quantity),
                  reserved: Math.max(0, inv.reserved - item.quantity),
                },
              });
            }
          }
        }
      }

      const earnedPts = await awardPurchasePointsTx(tx, {
        userId: user.id,
        orderId: order.id,
        orderNumber: order.orderNumber,
        paidAmount: order.totalAmount,
      });

      if (earnedPts > 0) {
        await tx.order.update({
          where: { id: order.id },
          data: { loyaltyPointsEarned: earnedPts },
        });
      }

      if (order.couponId) {
        await tx.coupon.update({
          where: { id: order.couponId },
          data: { usedCount: { increment: 1 } },
        });
      }

      const cart = await tx.cart.findUnique({ where: { userId: user.id } });
      if (cart) {
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        await tx.cart.update({
          where: { id: cart.id },
          data: { couponCode: null },
        });
      }

      return upd;
    });

    await recordAnalyticsEvent({
      eventType: "PURCHASE_COMPLETE",
      userId: user.id,
      orderId: updatedOrder.id,
      metadata: { totalAmount: updatedOrder.totalAmount },
    });

    await Promise.all([
      sendOrderConfirmationEmail({
        userId: user.id,
        to: user.email,
        name: user.name,
        orderNumber: updatedOrder.orderNumber,
        totalAmount: updatedOrder.totalAmount,
        items: updatedOrder.items,
      }),
      sendPaymentConfirmationEmail({
        userId: user.id,
        to: user.email,
        name: user.name,
        orderNumber: updatedOrder.orderNumber,
        paymentId: providerPaymentId,
        amount: updatedOrder.totalAmount,
        method: methodLabel || "Sandbox UPI / Card",
      }),
    ]);

    return NextResponse.json({
      success: true,
      order: updatedOrder,
      providerPaymentId,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
