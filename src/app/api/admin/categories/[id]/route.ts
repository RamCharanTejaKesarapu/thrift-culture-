import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json();

    const category = await prisma.category.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.imageUrl !== undefined ? { imageUrl: body.imageUrl } : {}),
        ...(body.sortOrder !== undefined ? { sortOrder: Number(body.sortOrder) } : {}),
        ...(body.isFeatured !== undefined ? { isFeatured: Boolean(body.isFeatured) } : {}),
        ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
      },
    });
    return NextResponse.json({ category });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    await requireAdmin();
    const { id } = await context.params;

    const count = await prisma.product.count({ where: { categoryId: id } });
    if (count > 0) {
      return apiError(
        `Cannot delete category with ${count} active products. Reassign products first.`,
        400
      );
    }

    await prisma.category.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
