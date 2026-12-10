import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, verifySameOrigin } from "@/lib/auth";
import { reviewSchema } from "@/lib/validation";
import { apiError, handleApiError } from "@/lib/api-utils";
import { recordAnalyticsEvent } from "@/lib/analytics";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();
    const body = await request.json();
    const parsed = reviewSchema.parse(body);

    const product = await prisma.product.findUnique({
      where: { id: parsed.productId },
    });
    if (!product) return apiError("Product not found", 404);

    // Check if user actually purchased this product
    const verifiedOrder = await prisma.orderItem.findFirst({
      where: {
        productId: parsed.productId,
        order: {
          userId: user.id,
          paymentStatus: "PAID",
        },
      },
    });

    const review = await prisma.review.upsert({
      where: {
        productId_userId: {
          productId: parsed.productId,
          userId: user.id,
        },
      },
      update: {
        rating: parsed.rating,
        title: parsed.title || null,
        comment: parsed.comment,
        fitFeedback: parsed.fitFeedback || null,
        isVerifiedPurchase: Boolean(verifiedOrder),
      },
      create: {
        productId: parsed.productId,
        userId: user.id,
        rating: parsed.rating,
        title: parsed.title || null,
        comment: parsed.comment,
        fitFeedback: parsed.fitFeedback || null,
        isVerifiedPurchase: Boolean(verifiedOrder),
      },
      include: {
        user: { select: { id: true, name: true } },
      },
    });

    const agg = await prisma.review.aggregate({
      where: { productId: parsed.productId, isApproved: true },
      _avg: { rating: true },
      _count: { id: true },
    });

    await prisma.product.update({
      where: { id: parsed.productId },
      data: {
        ratingAvg: Number((agg._avg.rating || 0).toFixed(1)),
        reviewCount: agg._count.id,
      },
    });

    await recordAnalyticsEvent({
      eventType: "PRODUCT_REVIEW",
      userId: user.id,
      productId: parsed.productId,
      metadata: { rating: parsed.rating, fitFeedback: parsed.fitFeedback || null },
    });

    return NextResponse.json({ review }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
