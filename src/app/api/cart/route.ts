import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifySameOrigin } from "@/lib/auth";
import { getOrCreateCart, getHydratedCart } from "@/lib/cart";
import { cartAddSchema, cartUpdateSchema } from "@/lib/validation";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const { cart } = await getOrCreateCart(false);
    const hydrated = await getHydratedCart(cart?.id ?? null);
    return NextResponse.json({ cart: hydrated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const body = await request.json();
    const parsed = cartAddSchema.parse(body);

    const variant = await prisma.productVariant.findUnique({
      where: { id: parsed.variantId },
      include: { inventory: true, product: true },
    });

    if (!variant || !variant.isActive || !variant.product.isActive) {
      return apiError("Selected product variant is unavailable", 404);
    }

    const available =
      (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved ?? 0);
    if (available < parsed.quantity) {
      return apiError(
        available <= 0
          ? "This size & color is currently out of stock"
          : `Only ${available} left in stock`,
        400
      );
    }

    const { cart } = await getOrCreateCart(true);
    if (!cart) return apiError("Failed to initialize cart", 500);

    const existingItem = await prisma.cartItem.findUnique({
      where: {
        cartId_variantId: {
          cartId: cart.id,
          variantId: parsed.variantId,
        },
      },
    });

    const targetQty = (existingItem?.quantity ?? 0) + parsed.quantity;
    if (targetQty > available) {
      return apiError(`Only ${available} units available in stock`, 400);
    }

    if (existingItem) {
      await prisma.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: Math.min(20, targetQty) },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          variantId: parsed.variantId,
          quantity: parsed.quantity,
        },
      });
    }

    const hydrated = await getHydratedCart(cart.id);
    return NextResponse.json({ cart: hydrated }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const body = await request.json();

    const { cart } = await getOrCreateCart(false);
    if (!cart) return apiError("Cart not found", 404);

    // Support applying or clearing a coupon code on the cart
    if (typeof body.couponCode === "string") {
      await prisma.cart.update({
        where: { id: cart.id },
        data: {
          couponCode: body.couponCode.trim() ? body.couponCode.trim().toUpperCase() : null,
        },
      });
      const hydrated = await getHydratedCart(cart.id);
      return NextResponse.json({ cart: hydrated });
    }

    const parsed = cartUpdateSchema.parse(body);

    const item = await prisma.cartItem.findFirst({
      where: { id: parsed.itemId, cartId: cart.id },
      include: { variant: { include: { inventory: true } } },
    });
    if (!item) return apiError("Cart item not found", 404);

    if (parsed.quantity <= 0) {
      await prisma.cartItem.delete({ where: { id: item.id } });
    } else {
      const available =
        (item.variant.inventory?.quantity ?? 0) -
        (item.variant.inventory?.reserved ?? 0);
      if (parsed.quantity > available) {
        return apiError(`Only ${available} units available in stock`, 400);
      }
      await prisma.cartItem.update({
        where: { id: item.id },
        data: { quantity: parsed.quantity },
      });
    }

    const hydrated = await getHydratedCart(cart.id);
    return NextResponse.json({ cart: hydrated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const { cart } = await getOrCreateCart(false);
    if (!cart) return NextResponse.json({ cart: await getHydratedCart(null) });

    const { searchParams } = new URL(request.url);
    const itemId = searchParams.get("itemId");

    if (itemId) {
      await prisma.cartItem.deleteMany({
        where: { id: itemId, cartId: cart.id },
      });
    } else {
      await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
      await prisma.cart.update({
        where: { id: cart.id },
        data: { couponCode: null },
      });
    }

    const hydrated = await getHydratedCart(cart.id);
    return NextResponse.json({ cart: hydrated });
  } catch (err) {
    return handleApiError(err);
  }
}
