import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, verifySameOrigin } from "@/lib/auth";
import { apiError, handleApiError } from "@/lib/api-utils";
import { recordAnalyticsEvent } from "@/lib/analytics";

export async function GET() {
  try {
    const user = await requireUser();
    const items = await prisma.wishlist.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        product: {
          include: {
            category: true,
            images: { orderBy: { sortOrder: "asc" } },
            variants: {
              where: { isActive: true },
              include: { size: true, color: true, inventory: true },
            },
          },
        },
      },
    });
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();
    const { productId } = await request.json();
    if (!productId || typeof productId !== "string") {
      return apiError("productId is required", 400);
    }

    const existing = await prisma.wishlist.findUnique({
      where: { userId_productId: { userId: user.id, productId } },
    });

    if (existing) {
      await prisma.wishlist.delete({ where: { id: existing.id } });
      return NextResponse.json({ wishlisted: false });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, basePrice: true },
    });
    if (!product) return apiError("Product not found", 404);

    await prisma.wishlist.create({
      data: { userId: user.id, productId, priceAtAdd: product.basePrice },
    });
    await recordAnalyticsEvent({
      eventType: "WISHLIST_ADD",
      userId: user.id,
      productId,
    });
    return NextResponse.json({ wishlisted: true }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
