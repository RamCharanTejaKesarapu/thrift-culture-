import { cookies } from "next/headers";
import crypto from "crypto";
import { prisma } from "./prisma";
import { CART_COOKIE, getCurrentUser } from "./auth";
import { calculateGstTax, calculateShipping } from "./currency";

export async function getOrCreateCart(createIfMissing = true) {
  const user = await getCurrentUser();
  const cookieStore = await cookies();
  let sessionId = cookieStore.get(CART_COOKIE)?.value;

  if (user) {
    let cart = await prisma.cart.findUnique({
      where: { userId: user.id },
    });
    if (!cart && createIfMissing) {
      cart = await prisma.cart.create({
        data: { userId: user.id },
      });
    }
    return { cart, user, sessionId };
  }

  if (sessionId) {
    const existing = await prisma.cart.findUnique({
      where: { sessionId },
    });
    if (existing) {
      return { cart: existing, user: null, sessionId };
    }
  }

  if (!createIfMissing) {
    return { cart: null, user: null, sessionId };
  }

  sessionId = crypto.randomBytes(16).toString("hex");
  const cart = await prisma.cart.create({
    data: { sessionId },
  });

  cookieStore.set(CART_COOKIE, sessionId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  return { cart, user: null, sessionId };
}

export async function mergeGuestCartIntoUser(userId: string) {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(CART_COOKIE)?.value;
  if (!sessionId) return;

  const guestCart = await prisma.cart.findUnique({
    where: { sessionId },
    include: { items: true },
  });
  if (!guestCart || guestCart.items.length === 0) return;

  let userCart = await prisma.cart.findUnique({
    where: { userId },
  });
  if (!userCart) {
    userCart = await prisma.cart.create({ data: { userId } });
  }

  for (const item of guestCart.items) {
    const existingItem = await prisma.cartItem.findUnique({
      where: {
        cartId_variantId: {
          cartId: userCart.id,
          variantId: item.variantId,
        },
      },
    });
    if (existingItem) {
      await prisma.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: Math.min(20, existingItem.quantity + item.quantity) },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          cartId: userCart.id,
          variantId: item.variantId,
          quantity: item.quantity,
        },
      });
    }
  }

  if (guestCart.couponCode && !userCart.couponCode) {
    await prisma.cart.update({
      where: { id: userCart.id },
      data: { couponCode: guestCart.couponCode },
    });
  }

  await prisma.cart.delete({ where: { id: guestCart.id } });
  cookieStore.delete(CART_COOKIE);
}

export async function evaluateCoupon(code: string, subtotal: number) {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) return { valid: false, discount: 0, message: "Empty coupon" };

  const coupon = await prisma.coupon.findUnique({
    where: { code: cleanCode },
  });

  if (!coupon || !coupon.isActive) {
    return { valid: false, discount: 0, message: "Invalid or inactive coupon code" };
  }

  const now = new Date();
  if (coupon.startsAt > now) {
    return { valid: false, discount: 0, message: "Coupon is not active yet" };
  }
  if (coupon.expiresAt && coupon.expiresAt < now) {
    return { valid: false, discount: 0, message: "Coupon has expired" };
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, discount: 0, message: "Coupon usage limit reached" };
  }
  if (subtotal < coupon.minOrderAmount) {
    return {
      valid: false,
      discount: 0,
      message: `Minimum order of ₹${coupon.minOrderAmount} required for ${coupon.code}`,
    };
  }

  let discount =
    coupon.discountType === "PERCENTAGE"
      ? Math.round((subtotal * coupon.discountValue) / 100)
      : coupon.discountValue;

  if (coupon.maxDiscount !== null) {
    discount = Math.min(discount, coupon.maxDiscount);
  }
  discount = Math.min(discount, subtotal);

  return {
    valid: true,
    coupon,
    discount,
    message: `Applied ${coupon.code} (-₹${discount})`,
  };
}

export async function getHydratedCart(cartId: string | null) {
  if (!cartId) {
    return {
      id: null,
      items: [],
      itemCount: 0,
      subtotal: 0,
      discountAmount: 0,
      shippingCost: 0,
      taxAmount: 0,
      totalAmount: 0,
      couponCode: null,
      couponMessage: null,
    };
  }

  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: {
      items: {
        orderBy: { createdAt: "asc" },
        include: {
          variant: {
            include: {
              size: true,
              color: true,
              inventory: true,
              product: {
                include: {
                  images: { orderBy: { sortOrder: "asc" } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!cart) {
    return {
      id: null,
      items: [],
      itemCount: 0,
      subtotal: 0,
      discountAmount: 0,
      shippingCost: 0,
      taxAmount: 0,
      totalAmount: 0,
      couponCode: null,
      couponMessage: null,
    };
  }

  const items = cart.items.map((item) => {
    const unitPrice =
      item.variant.priceOverride ?? item.variant.product.basePrice;
    const stock = item.variant.inventory?.quantity ?? 0;
    const primaryImage =
      item.variant.product.images.find((i) => i.isPrimary)?.url ||
      item.variant.product.images[0]?.url ||
      "/images/prod-burgundy-sweatshirt.jpg";

    return {
      id: item.id,
      variantId: item.variantId,
      productId: item.variant.productId,
      slug: item.variant.product.slug,
      title: item.variant.product.title,
      sku: item.variant.sku,
      sizeName: item.variant.size.name,
      colorName: item.variant.color.name,
      colorHex: item.variant.color.hexCode,
      unitPrice,
      compareAtPrice: item.variant.product.compareAtPrice,
      quantity: item.quantity,
      lineTotal: unitPrice * item.quantity,
      stockAvailable: stock,
      imageUrl: primaryImage,
    };
  });

  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);

  let discountAmount = 0;
  const couponCode: string | null = cart.couponCode;
  let couponMessage: string | null = null;

  if (cart.couponCode && subtotal > 0) {
    const evalRes = await evaluateCoupon(cart.couponCode, subtotal);
    if (evalRes.valid) {
      discountAmount = evalRes.discount;
      couponMessage = evalRes.message;
    } else {
      couponMessage = evalRes.message;
    }
  }

  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const shippingCost = calculateShipping(afterDiscount);
  const taxAmount = calculateGstTax(afterDiscount);
  // Prices are tax-inclusive on display; taxAmount is shown as GST included breakdown or added cleanly
  const totalAmount = afterDiscount + shippingCost;

  return {
    id: cart.id,
    items,
    itemCount,
    subtotal,
    discountAmount,
    shippingCost,
    taxAmount,
    totalAmount,
    couponCode,
    couponMessage,
  };
}
