import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim().toLowerCase();

    const [allProducts, recentSearches, trending] = await Promise.all([
      prisma.product.findMany({
        where: { isActive: true },
        select: {
          id: true,
          title: true,
          slug: true,
          basePrice: true,
          discountPercent: true,
          occasionTags: true,
          category: { select: { name: true, slug: true } },
          images: { orderBy: { sortOrder: "asc" }, take: 1 },
        },
      }),
      prisma.searchLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.product.findMany({
        where: { isActive: true, isTrending: true },
        take: 4,
        select: {
          id: true,
          title: true,
          slug: true,
          basePrice: true,
          images: { orderBy: { sortOrder: "asc" }, take: 1 },
        },
      }),
    ]);

    const popularMap = new Map<string, number>();
    for (const s of recentSearches) {
      const k = s.query.toLowerCase().trim();
      if (k) popularMap.set(k, (popularMap.get(k) || 0) + 1);
    }
    const popularSearches = Array.from(popularMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([term]) => term);

    const suggestions = q
      ? allProducts
          .filter((p) =>
            `${p.title} ${p.category.name} ${p.occasionTags || ""}`
              .toLowerCase()
              .includes(q)
          )
          .slice(0, 6)
      : [];

    return NextResponse.json(
      {
        suggestions,
        popularSearches,
        trending,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
