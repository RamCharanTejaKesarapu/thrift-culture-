import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, handleApiError } from "@/lib/api-utils";
import { getCompleteTheLook } from "@/lib/ai";
import { computeFitFeedbackSummary } from "@/lib/size-fit";
import { getStoresWithAvailability } from "@/lib/stores";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        category: true,
        images: { orderBy: { sortOrder: "asc" } },
        variants: {
          where: { isActive: true },
          include: {
            size: true,
            color: true,
            inventory: true,
          },
        },
        reviews: {
          where: { isApproved: true },
          orderBy: { createdAt: "desc" },
          include: {
            user: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!product || !product.isActive) {
      return apiError("Product not found", 404);
    }

    const [related, completeTheLook, storesRes] = await Promise.all([
      prisma.product.findMany({
        where: {
          isActive: true,
          id: { not: product.id },
          OR: [{ categoryId: product.categoryId }, { gender: product.gender }],
        },
        take: 4,
        include: {
          category: true,
          images: { orderBy: { sortOrder: "asc" } },
          variants: {
            where: { isActive: true },
            include: { size: true, color: true, inventory: true },
          },
        },
      }),
      getCompleteTheLook(product.id),
      getStoresWithAvailability({ productId: product.id }),
    ]);

    const fitSummary = computeFitFeedbackSummary(product.reviews);

    return NextResponse.json({
      product,
      related,
      completeTheLook,
      fitSummary,
      storeAvailability: storesRes.stores,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
