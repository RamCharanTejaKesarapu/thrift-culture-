import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getOrCreateCart, getHydratedCart } from "@/lib/cart";

export async function GET() {
  const user = await getCurrentUser();
  const { cart } = await getOrCreateCart(false);
  const hydratedCart = await getHydratedCart(cart?.id ?? null);

  let wishlistProductIds: string[] = [];
  if (user) {
    const items = await prisma.wishlist.findMany({
      where: { userId: user.id },
      select: { productId: true },
    });
    wishlistProductIds = items.map((w) => w.productId);
  }

  return NextResponse.json({
    user,
    wishlistProductIds,
    cartCount: hydratedCart.itemCount,
  });
}
