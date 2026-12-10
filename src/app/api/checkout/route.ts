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
import { awardPurchasePointsTx, redeemLoyaltyPointsTx } from "@/lib/loyalty";
import { redeemGiftCardTx } from "@/lib/gift-cards";
import { recordAnalyticsEvent } from "@/lib/analytics";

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

    const isClickCollect = parsed.fulfillmentType === "CLICK_AND_COLLECT";
    let pickupStore = null;
    if (isClickCollect) {
      if (!parsed.pickupStoreId) {
        return apiError("Please choose a pickup store for Click & Collect", 400);
      }
      pickupStore = await prisma.store.findUnique({
        where: { id: parsed.pickupStoreId },
      });
      if (!pickupStore || !pickupStore.isActive) {
        return apiError("Selected store is unavailable", 404);
      }
    }

    // Resolve address (Click & Collect stores store address snapshot when address omitted)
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
    } else if (!shipping && pickupStore) {
      shipping = {
        label: "Store Pickup",
        fullName: user.name,
        phone: user.phone || "9999999999",
        line1: `${pickupStore.name}, ${pickupStore.address}`,
        line2: "Click & Collect Desk",
        city: pickupStore.city,
        state: pickupStore.state,
        postalCode: pickupStore.postalCode,
        country: "India",
        isDefault: false,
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
      if (isClickCollect && pickupStore) {
        const storeInv = await prisma.storeInventory.findUnique({
          where: {
            storeId_variantId: {
              storeId: pickupStore.id,
              variantId: item.variantId,
            },
          },
        });
        if (!storeInv || storeInv.quantity < item.quantity) {
          return apiError(
            `${item.variant.product.title} (${item.variant.size.code}) is out of stock at ${pickupStore.name}`,
            400
          );
        }
      } else {
        const available =
          (item.variant.inventory?.quantity ?? 0) -
          (item.variant.inventory?.reserved ?? 0);
        if (available < item.quantity) {
          return apiError(
            `Insufficient stock for ${item.variant.product.title} (${item.variant.size.name}). Available: ${Math.max(0, available)}`,
            400
          );
        }
      }
      const unitPrice = item.variant.priceOverride ?? item.variant.product.basePrice;
      subtotal += unitPrice * item.quantity;
    }

    const activeCouponCode = (parsed.couponCode?.trim() || cart.couponCode || "").toUpperCase();
    let couponId: string | null = null;
    let rewardVoucherId: string | null = null;
    let discountAmount = 0;
    if (activeCouponCode.startsWith("TC-VOUCH-")) {
      const voucher = await prisma.rewardVoucher.findUnique({
        where: { code: activeCouponCode },
      });
      if (!voucher || voucher.userId !== user.id || voucher.isUsed) {
        return apiError("Reward voucher is invalid or already redeemed", 400);
      }
      if (voucher.expiresAt && voucher.expiresAt < new Date()) {
        return apiError("Reward voucher has expired", 400);
      }
      if (subtotal < voucher.minOrderAmount) {
        return apiError(`Minimum order ₹${voucher.minOrderAmount} required for this voucher`, 400);
      }
      rewardVoucherId = voucher.id;
      discountAmount = Math.min(subtotal, voucher.discountAmount);
    } else if (activeCouponCode) {
      const couponEval = await evaluateCoupon(activeCouponCode, subtotal);
      if (!couponEval.valid) {
        return apiError(couponEval.message, 400);
      }
      couponId = couponEval.coupon!.id;
      discountAmount = couponEval.discount;
    }

    // Gift wrap: ₹99 (FREE for SILVER/GOLD/OBSIDIAN loyalty tiers)
    let giftWrapCost = 0;
    if (parsed.giftWrap) {
      const loyaltyAcc = await prisma.loyaltyAccount.findUnique({
        where: { userId: user.id },
      });
      const freeGiftWrap =
        loyaltyAcc && ["SILVER", "GOLD", "OBSIDIAN"].includes(loyaltyAcc.tier);
      giftWrapCost = freeGiftWrap ? 0 : 99;
    }

    const afterCoupon = Math.max(0, subtotal - discountAmount);
    const shippingCost = isClickCollect ? 0 : calculateShipping(afterCoupon);
    const taxAmount = calculateGstTax(afterCoupon);
    const preCreditTotal = afterCoupon + shippingCost + giftWrapCost;

    const orderNumber = `TC-${new Date().getFullYear()}-${crypto
      .randomInt(100000, 999999)}`;
    const pickupCode = isClickCollect
      ? `PKP-${crypto.randomInt(1000, 9999)}`
      : null;

    const isCod = parsed.paymentMethod === "COD";

    const order = await prisma.$transaction(async (tx) => {
      if (!parsed.addressId && !isClickCollect && shipping) {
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

      const estimatedDelivery = isClickCollect
        ? new Date(Date.now() + 2 * 60 * 60 * 1000)
        : new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);

      // Placeholder id pre-computed so GiftCard / Loyalty ledger link cleanly
      const orderId = crypto.randomUUID().replace(/-/g, "").slice(0, 25);

      let loyaltyPointsUsed = 0;
      let loyaltyDiscount = 0;
      if (parsed.loyaltyPointsToUse && parsed.loyaltyPointsToUse > 0) {
        const maxRedeem = Math.floor(preCreditTotal * 0.3);
        const res = await redeemLoyaltyPointsTx(tx, {
          userId: user.id,
          pointsRequested: parsed.loyaltyPointsToUse,
          maxAllowedDiscount: maxRedeem,
          orderId,
          orderNumber,
        });
        loyaltyPointsUsed = res.pointsUsed;
        loyaltyDiscount = res.discountAmount;
      }

      let giftCardCode: string | null = null;
      let giftCardAmount = 0;
      if (parsed.giftCardCode && parsed.giftCardCode.trim()) {
        const remainingAfterLoyalty = Math.max(0, preCreditTotal - loyaltyDiscount);
        const gcRes = await redeemGiftCardTx(tx, {
          code: parsed.giftCardCode,
          maxApplicableAmount: remainingAfterLoyalty,
          orderId,
        });
        giftCardCode = gcRes.code;
        giftCardAmount = gcRes.appliedAmount;
      }

      const finalTotal = Math.max(
        0,
        preCreditTotal - loyaltyDiscount - giftCardAmount
      );
      const instantPaid = finalTotal === 0;

      const createdOrder = await tx.order.create({
        data: {
          id: orderId,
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
          totalAmount: finalTotal,
          currency: "INR",
          status: instantPaid || isCod ? "CONFIRMED" : "PENDING",
          paymentStatus: instantPaid ? "PAID" : "PENDING",
          paymentMethod: instantPaid ? "GIFT_CARD_OR_POINTS" : parsed.paymentMethod,
          couponId,
          notes: parsed.notes || null,
          estimatedDelivery,
          fulfillmentType: parsed.fulfillmentType,
          pickupStoreId: pickupStore?.id ?? null,
          pickupCode,
          pickupStatus: isClickCollect ? "PREPARING" : null,
          isGift: Boolean(parsed.isGift || parsed.giftWrap || parsed.giftMessage),
          giftWrap: Boolean(parsed.giftWrap),
          giftWrapCost,
          giftMessage: parsed.giftMessage || null,
          giftCardCode,
          giftCardAmount,
          loyaltyPointsUsed,
          loyaltyDiscount,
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
        include: { items: true, pickupStore: true },
      });

      for (const item of cart.items) {
        if (isClickCollect && pickupStore) {
          await tx.storeInventory.update({
            where: {
              storeId_variantId: {
                storeId: pickupStore.id,
                variantId: item.variantId,
              },
            },
            data: { quantity: { decrement: item.quantity } },
          });
        } else if (item.variant.inventory) {
          await tx.inventory.update({
            where: { variantId: item.variantId },
            data:
              instantPaid || isCod
                ? { quantity: { decrement: item.quantity } }
                : { reserved: { increment: item.quantity } },
          });
        }
      }

      if (rewardVoucherId) {
        await tx.rewardVoucher.update({
          where: { id: rewardVoucherId },
          data: { isUsed: true, usedOrderId: orderId },
        });
      }

      if (instantPaid || isCod) {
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
            provider: instantPaid ? "GIFT_CARD" : "COD",
            amount: finalTotal,
            currency: "INR",
            status: instantPaid ? "PAID" : "PENDING",
            method: instantPaid ? "Gift Card / Loyalty Points" : "Cash on Delivery",
          },
        });
      }

      return createdOrder;
    });

    await recordAnalyticsEvent({
      eventType: "CHECKOUT_START",
      userId: user.id,
      orderId: order.id,
      metadata: {
        fulfillmentType: order.fulfillmentType,
        totalAmount: order.totalAmount,
      },
    });

    if (couponId) {
      await recordAnalyticsEvent({
        eventType: "COUPON_USE",
        userId: user.id,
        orderId: order.id,
        metadata: { couponCode: activeCouponCode, discountAmount },
      });
    }

    if (order.paymentStatus === "PAID" || isCod) {
      if (order.paymentStatus === "PAID") {
        await recordAnalyticsEvent({
          eventType: "PURCHASE_COMPLETE",
          userId: user.id,
          orderId: order.id,
          metadata: { totalAmount: order.totalAmount },
        });
      }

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
        paymentMode: order.paymentStatus === "PAID" ? "GIFT_CARD_OR_POINTS" : "COD",
      });
    }

    const gateway = await createGatewayOrder({
      amountInr: order.totalAmount,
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
        amount: order.totalAmount,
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
