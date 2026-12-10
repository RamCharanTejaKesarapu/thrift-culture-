import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const [banners, sections, categories, sizes, colors] = await Promise.all([
      prisma.siteBanner.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.homepageSection.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.category.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.size.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.color.findMany({ orderBy: { name: "asc" } }),
    ]);

    return NextResponse.json({
      banners,
      sections,
      categories,
      sizes,
      colors,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
