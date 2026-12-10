import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCompleteTheLook } from "@/lib/ai";
import { computeFitFeedbackSummary } from "@/lib/size-fit";
import { getStoresWithAvailability } from "@/lib/stores";
import { ProductDetailClient } from "@/components/ProductDetailClient";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await prisma.product.findUnique({
    where: { slug },
    include: {
      category: true,
      images: { orderBy: { sortOrder: "asc" } },
      variants: {
        where: { isActive: true },
        include: { size: true, color: true, inventory: true },
      },
      reviews: {
        where: { isApproved: true },
        orderBy: { createdAt: "desc" },
        include: { user: { select: { id: true, name: true } } },
      },
    },
  });

  if (!product || !product.isActive) {
    notFound();
  }

  const [related, completeTheLook, storeData] = await Promise.all([
    prisma.product.findMany({
      where: {
        isActive: true,
        id: { not: product.id },
        OR: [{ categoryId: product.categoryId }, { gender: product.gender }],
      },
      take: 4,
      include: {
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

  const serializedProduct = {
    ...product,
    reviews: product.reviews.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
  };

  return (
    <ProductDetailClient
      product={serializedProduct}
      related={related}
      completeTheLook={completeTheLook}
      fitSummary={fitSummary}
      storeAvailability={storeData}
    />
  );
}
