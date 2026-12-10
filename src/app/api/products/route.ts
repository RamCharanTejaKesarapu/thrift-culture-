import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category")?.trim();
    const gender = searchParams.get("gender")?.trim().toUpperCase();
    const q = searchParams.get("q")?.trim();
    const size = searchParams.get("size")?.trim();
    const color = searchParams.get("color")?.trim();
    const minPrice = Number(searchParams.get("minPrice") || 0);
    const maxPrice = Number(searchParams.get("maxPrice") || 0);
    const inStock = searchParams.get("inStock") === "true";
    const isNew = searchParams.get("isNew") === "true";
    const isTrending = searchParams.get("isTrending") === "true";
    const onSale = searchParams.get("onSale") === "true";
    const sort = searchParams.get("sort") || "newest";
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(48, Math.max(1, Number(searchParams.get("limit") || 24)));

    const where: Prisma.ProductWhereInput = {
      isActive: true,
    };

    if (category) {
      if (category === "new-arrivals") {
        where.isNewArrival = true;
      } else if (category === "trending") {
        where.isTrending = true;
      } else if (category === "sale") {
        where.discountPercent = { gt: 0 };
      } else if (category === "women" || category === "men" || category === "kids") {
        where.OR = [
          { category: { slug: category } },
          { gender: category.toUpperCase() },
          ...(category !== "kids" ? [{ gender: "UNISEX" }] : []),
        ];
      } else {
        where.category = { slug: category };
      }
    }

    if (gender && ["WOMEN", "MEN", "KIDS", "UNISEX"].includes(gender)) {
      where.gender = gender;
    }
    if (isNew) where.isNewArrival = true;
    if (isTrending) where.isTrending = true;
    if (onSale) where.discountPercent = { gt: 0 };

    if (q) {
      where.AND = [
        ...(Array.isArray(where.AND) ? where.AND : []),
        {
          OR: [
            { title: { contains: q } },
            { description: { contains: q } },
            { collectionTag: { contains: q } },
            { skuPrefix: { contains: q } },
          ],
        },
      ];
    }

    if (minPrice > 0 || maxPrice > 0) {
      where.basePrice = {
        ...(minPrice > 0 ? { gte: minPrice } : {}),
        ...(maxPrice > 0 ? { lte: maxPrice } : {}),
      };
    }

    if (size || color || inStock) {
      where.variants = {
        some: {
          isActive: true,
          ...(size ? { size: { code: size } } : {}),
          ...(color ? { color: { name: color } } : {}),
          ...(inStock ? { inventory: { quantity: { gt: 0 } } } : {}),
        },
      };
    }

    let orderBy: Prisma.ProductOrderByWithRelationInput = { createdAt: "desc" };
    if (sort === "price_asc") orderBy = { basePrice: "asc" };
    else if (sort === "price_desc") orderBy = { basePrice: "desc" };
    else if (sort === "popular") orderBy = { reviewCount: "desc" };
    else if (sort === "discount") orderBy = { discountPercent: "desc" };

    const [total, products] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          images: { orderBy: { sortOrder: "asc" } },
          variants: {
            where: { isActive: true },
            include: {
              size: true,
              color: true,
              inventory: true,
            },
          },
        },
      }),
    ]);

    const serialized = products.map((p) => {
      const totalStock = p.variants.reduce(
        (sum, v) => sum + Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0)),
        0
      );
      const uniqueColors = Array.from(
        new Map(p.variants.map((v) => [v.color.id, v.color])).values()
      );
      const uniqueSizes = Array.from(
        new Map(p.variants.map((v) => [v.size.id, v.size])).values()
      ).sort((a, b) => a.sortOrder - b.sortOrder);

      return {
        ...p,
        totalStock,
        colors: uniqueColors,
        sizes: uniqueSizes,
      };
    });

    return NextResponse.json({
      products: serialized,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
