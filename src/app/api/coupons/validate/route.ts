import { NextResponse } from "next/server";
import { evaluateCoupon, getHydratedCart, getOrCreateCart } from "@/lib/cart";
import { prisma } from "@/lib/prisma";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function POST(request: Request) {
  try {
    const { code } = await request.json();
    if (!code || typeof code !== "string") {
      return apiError("Coupon code is required", 400);
    }

    const { cart } = await getOrCreateCart(false);
    const hydrated = await getHydratedCart(cart?.id ?? null);
    const res = await evaluateCoupon(code, hydrated.subtotal);

    if (!res.valid) {
      return apiError(res.message, 400);
    }

    if (cart) {
      await prisma.cart.update({
        where: { id: cart.id },
        data: { couponCode: res.coupon!.code },
      });
    }

    const updatedCart = await getHydratedCart(cart?.id ?? null);
    return NextResponse.json({
      valid: true,
      discount: res.discount,
      message: res.message,
      cart: updatedCart,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
