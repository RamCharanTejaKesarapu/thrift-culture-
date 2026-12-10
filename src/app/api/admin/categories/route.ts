import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    await requireAdmin();
    const categories = await prisma.category.findMany({
      orderBy: { sortOrder: "asc" },
      include: { _count: { select: { products: true } } },
    });
    return NextResponse.json({ categories });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    await requireAdmin();
    const body = await request.json();

    const name = String(body.name || "").trim();
    const slug = String(body.slug || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-");

    if (!name || !slug) return apiError("Name and slug are required", 400);

    const category = await prisma.category.create({
      data: {
        name,
        slug,
        description: body.description || null,
        imageUrl: body.imageUrl || null,
        sortOrder: Number(body.sortOrder || 0),
        isFeatured: Boolean(body.isFeatured),
        isActive: body.isActive !== false,
      },
    });
    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
