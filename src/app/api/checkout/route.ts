import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireUser, verifySameOrigin } from "@/lib/auth";
import { checkoutCreateSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { apiError, handleApiError } from "@/lib/api-utils";
import { evaluateCoupon } from "@/lib/cart";
import { calculateGstTax, calculateShipping } from "@/lib/currency";
import { createGatewayOrder, isRazorpayConfigured } from "@/lib/payment";
import { sendOrderConfirmationEmail } from "@/lib/email";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();

    const ip = getClientIp(request);
    const rl = checkRateLimit(`checkout:${user.id}:${ip}`, 12, 60_000);
    if (!rl.allowed) {
      return apiError("Too many checkout attempts. Please wait briefly.", 429);
    }

    const body = await request.json();
    const parsed = checkoutCreateSchema.parse(body);

    const cart = await prisma.cart.findUnique({
      where: { userId: user.id },
      include: {
        items: {
          include: {
            variant: {
              include: {
                size: true,
                color: true,
                inventory: true,
                product: { include: { images: { orderBy: { sortOrder: "asc" } } } },
              },
            },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      return apiError("Your shopping bag is empty", 400);
    }

    // Resolve shipping address
    let shipping = parsed.shippingAddress;
    if (parsed.addressId) {
      const saved = await prisma.address.findFirst({
        where: { id: parsed.addressId, userId: user.id },
      });
      if (!saved) return apiError("Selected shipping address not found", 404);
      shipping = {
        label: saved.label,
        fullName: saved.fullName,
        phone: saved.phone,
        line1: saved.line1,
        line2: saved.line2 || "",
        city: saved.city,
        state: saved.state,
        postalCode: saved.postalCode,
        country: saved.country,
        isDefault: saved.isDefault,
      };
    }

    if (!shipping) {
      return apiError("Shipping address is required", 400);
    }

    // Validate stock and calculate totals strictly server-side
    let subtotal = 0;
    for (const item of cart.items) {
      if (!item.variant.isActive || !item.variant.product.isActive) {
        return apiError(`${item.variant.product.title} is no longer available`, 400);
      }
      const available =
        (item.variant.inventory?.quantity ?? 0) -
        (item.variant.inventory?.reserved ?? 0);
      if (available < item.quantity) {
        return apiError(
          `Insufficient stock for ${item.variant.product.title} (${item.variant.size.name}). Available: ${Math.max(0, available)}`,
          400
        );
      }
      const unitPrice = item.variant.priceOverride ?? item.variant.product.basePrice;
      subtotal += unitPrice * item.quantity;
    }

    const activeCouponCode = parsed.couponCode?.trim() || cart.couponCode || "";
    let couponId: string | null = null;
    let discountAmount = 0;
    if (activeCouponCode) {
      const couponEval = await evaluateCoupon(activeCouponCode, subtotal);
      if (!couponEval.valid) {
        return apiError(couponEval.message, 400);
      }
      couponId = couponEval.coupon!.id;
      discountAmount = couponEval.discount;
    }

    const afterDiscount = Math.max(0, subtotal - discountAmount);
    const shippingCost = calculateShipping(afterDiscount);
    const taxAmount = calculateGstTax(afterDiscount);
    const totalAmount = afterDiscount + shippingCost;

    const orderNumber = `TC-${new Date().getFullYear()}-${crypto
      .randomInt(100000, 999999)}`;

    const isCod = parsed.paymentMethod === "COD";

    // Create Order + OrderItems + Reserve/Deduct Inventory inside DB transaction
    const order = await prisma.$transaction(async (tx) => {
      // Save address if new and user has none yet
      if (!parsed.addressId && shipping) {
        const count = await tx.address.count({ where: { userId: user.id } });
        if (count === 0) {
          await tx.address.create({
            data: {
              userId: user.id,
              label: shipping.label || "Home",
              fullName: shipping.fullName,
              phone: shipping.phone,
              line1: shipping.line1,
              line2: shipping.line2 || null,
              city: shipping.city,
              state: shipping.state,
              postalCode: shipping.postalCode,
              country: shipping.country || "India",
              isDefault: true,
            },
          });
        }
      }

      const estimatedDelivery = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);

      const createdOrder = await tx.order.create({
        data: {
          orderNumber,
          userId: user.id,
          email: user.email,
          shippingFullName: shipping!.fullName,
          shippingPhone: shipping!.phone,
          shippingLine1: shipping!.line1,
          shippingLine2: shipping!.line2 || null,
          shippingCity: shipping!.city,
          shippingState: shipping!.state,
          shippingPostalCode: shipping!.postalCode,
          shippingCountry: shipping!.country || "India",
          subtotal,
          discountAmount,
          shippingCost,
          taxAmount,
          totalAmount,
          currency: "INR",
          status: isCod ? "CONFIRMED" : "PENDING",
          paymentStatus: "PENDING",
          paymentMethod: parsed.paymentMethod,
          couponId,
          notes: parsed.notes || null,
          estimatedDelivery,
          items: {
            create: cart.items.map((item) => {
              const unitPrice =
                item.variant.priceOverride ?? item.variant.product.basePrice;
              const imgUrl =
                item.variant.product.images.find((i) => i.isPrimary)?.url ||
                item.variant.product.images[0]?.url ||
                null;
              return {
                productId: item.variant.productId,
                variantId: item.variantId,
                title: item.variant.product.title,
                sizeName: item.variant.size.name,
                colorName: item.variant.color.name,
                sku: item.variant.sku,
                unitPrice,
                quantity: item.quantity,
                totalPrice: unitPrice * item.quantity,
                imageUrl: imgUrl,
              };
            }),
          },
        },
        include: { items: true },
      });

      for (const item of cart.items) {
        if (item.variant.inventory) {
          await tx.inventory.update({
            where: { variantId: item.variantId },
            data: isCod
              ? { quantity: { decrement: item.quantity } }
              : { reserved: { increment: item.quantity } },
          });
        }
      }

      if (isCod) {
        if (couponId) {
          await tx.coupon.update({
            where: { id: couponId },
            data: { usedCount: { increment: 1 } },
          });
        }
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        await tx.cart.update({
          where: { id: cart.id },
          data: { couponCode: null },
        });
        await tx.payment.create({
          data: {
            orderId: createdOrder.id,
            provider: "COD",
            amount: totalAmount,
            currency: "INR",
            status: "PENDING",
            method: "Cash on Delivery",
          },
        });
      }

      return createdOrder;
    });

    if (isCod) {
      await sendOrderConfirmationEmail({
        userId: user.id,
        to: user.email,
        name: user.name,
        orderNumber: order.orderNumber,
        totalAmount: order.totalAmount,
        items: order.items,
      });

      return NextResponse.json({
        order,
        requiresPaymentStep: false,
        paymentMode: "COD",
      });
    }

    const gateway = await createGatewayOrder({
      amountInr: totalAmount,
      receipt: order.orderNumber,
      notes: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        userId: user.id,
      },
    });

    await prisma.payment.create({
      data: {
        orderId: order.id,
        provider: gateway.provider,
        providerOrderId: gateway.providerOrderId,
        amount: totalAmount,
        currency: "INR",
        status: "PENDING",
        method: parsed.paymentMethod,
      },
    });

    return NextResponse.json({
      order,
      requiresPaymentStep: true,
      paymentMode: isRazorpayConfigured() ? "RAZORPAY" : "SANDBOX",
      gateway,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
