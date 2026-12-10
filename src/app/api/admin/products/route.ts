import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { productAdminSchema } from "@/lib/validation";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    await requireAdmin();
    const [products, categories, sizes, colors] = await Promise.all([
      prisma.product.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          category: true,
          images: { orderBy: { sortOrder: "asc" } },
          variants: {
            include: { size: true, color: true, inventory: true },
          },
        },
      }),
      prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.size.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.color.findMany({ orderBy: { name: "asc" } }),
    ]);

    return NextResponse.json({ products, categories, sizes, colors });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    await requireAdmin();

    const body = await request.json();
    const parsed = productAdminSchema.parse(body);

    const existingSlug = await prisma.product.findUnique({
      where: { slug: parsed.slug },
    });
    if (existingSlug) {
      return apiError("A product with this slug already exists", 409);
    }

    const sizeRows = await prisma.size.findMany();
    const colorRows = await prisma.color.findMany();
    const sizeMap = new Map(sizeRows.map((s) => [s.id, s]));
    const colorMap = new Map(colorRows.map((c) => [c.id, c]));

    const created = await prisma.$transaction(async (tx) => {
      const prod = await tx.product.create({
        data: {
          title: parsed.title,
          slug: parsed.slug,
          skuPrefix: parsed.skuPrefix,
          description: parsed.description,
          fabricCare: parsed.fabricCare || null,
          fitNote: parsed.fitNote || null,
          basePrice: parsed.basePrice,
          compareAtPrice: parsed.compareAtPrice ?? null,
          discountPercent: parsed.discountPercent,
          categoryId: parsed.categoryId,
          gender: parsed.gender,
          collectionTag: parsed.collectionTag || null,
          isFeatured: parsed.isFeatured,
          isTrending: parsed.isTrending,
          isNewArrival: parsed.isNewArrival,
          isActive: parsed.isActive,
          images: {
            create: parsed.images.map((img, idx) => ({
              url: img.url,
              altText: img.altText || parsed.title,
              sortOrder: idx,
              isPrimary: idx === 0 || Boolean(img.isPrimary),
            })),
          },
        },
      });

      for (const v of parsed.variants) {
        const sizeObj = sizeMap.get(v.sizeId);
        const colorObj = colorMap.get(v.colorId);
        const sku = `${parsed.skuPrefix}-${(colorObj?.name || "CLR")
          .slice(0, 3)
          .toUpperCase()}-${sizeObj?.code || "SZ"}-${Math.floor(100 + Math.random() * 899)}`;

        await tx.productVariant.create({
          data: {
            productId: prod.id,
            sizeId: v.sizeId,
            colorId: v.colorId,
            sku,
            priceOverride: v.priceOverride ?? null,
            inventory: {
              create: {
                quantity: v.quantity,
                reserved: 0,
                lowStockThreshold: 5,
              },
            },
          },
        });
      }

      return tx.product.findUnique({
        where: { id: prod.id },
        include: {
          category: true,
          images: true,
          variants: { include: { size: true, color: true, inventory: true } },
        },
      });
    });

    return NextResponse.json({ product: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
