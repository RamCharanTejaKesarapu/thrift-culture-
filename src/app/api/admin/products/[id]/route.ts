import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { apiError, handleApiError } from "@/lib/api-utils";
import { logAdminAudit } from "@/lib/audit";
import { enqueueJob } from "@/lib/jobs";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const admin = await requireAdmin();
    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) return apiError("Product not found", 404);

    // Supports updating core product details, images, and variant stock quantities
    const updated = await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id },
        data: {
          ...(body.title !== undefined ? { title: String(body.title).trim() } : {}),
          ...(body.description !== undefined
            ? { description: String(body.description).trim() }
            : {}),
          ...(body.basePrice !== undefined
            ? { basePrice: Number(body.basePrice) }
            : {}),
          ...(body.compareAtPrice !== undefined
            ? {
                compareAtPrice:
                  body.compareAtPrice === null ? null : Number(body.compareAtPrice),
              }
            : {}),
          ...(body.discountPercent !== undefined
            ? { discountPercent: Number(body.discountPercent) }
            : {}),
          ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
          ...(body.gender !== undefined ? { gender: body.gender } : {}),
          ...(body.isFeatured !== undefined
            ? { isFeatured: Boolean(body.isFeatured) }
            : {}),
          ...(body.isTrending !== undefined
            ? { isTrending: Boolean(body.isTrending) }
            : {}),
          ...(body.isNewArrival !== undefined
            ? { isNewArrival: Boolean(body.isNewArrival) }
            : {}),
          ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
        },
      });

      if (Array.isArray(body.images) && body.images.length > 0) {
        await tx.productImage.deleteMany({ where: { productId: id } });
        await tx.productImage.createMany({
          data: body.images.map(
            (img: { url: string; altText?: string; isPrimary?: boolean }, idx: number) => ({
              productId: id,
              url: img.url,
              altText: img.altText || existing.title,
              sortOrder: idx,
              isPrimary: idx === 0 || Boolean(img.isPrimary),
            })
          ),
        });
      }

      if (Array.isArray(body.stockUpdates)) {
        for (const s of body.stockUpdates as { variantId: string; quantity: number }[]) {
          await tx.inventory.updateMany({
            where: { variantId: s.variantId },
            data: { quantity: Math.max(0, Number(s.quantity)) },
          });
        }
      }

      return tx.product.findUnique({
        where: { id },
        include: {
          category: true,
          images: { orderBy: { sortOrder: "asc" } },
          variants: { include: { size: true, color: true, inventory: true } },
        },
      });
    });

    await logAdminAudit({
      adminId: admin.id,
      action: "UPDATE_PRODUCT",
      entityType: "Product",
      entityId: id,
      details: {
        priceChanged: body.basePrice !== undefined && Number(body.basePrice) !== existing.basePrice,
        stockUpdatesCount: Array.isArray(body.stockUpdates) ? body.stockUpdates.length : 0,
      },
    });

    if (body.basePrice !== undefined && Number(body.basePrice) < existing.basePrice) {
      await enqueueJob({
        type: "PRICE_DROP_SCAN",
        idempotencyKey: `PRICE_DROP_${id}_${Date.now()}`,
      });
    }
    if (Array.isArray(body.stockUpdates) && body.stockUpdates.length > 0) {
      await enqueueJob({
        type: "BACK_IN_STOCK_SCAN",
        idempotencyKey: `RESTOCK_${id}_${Date.now()}`,
      });
    }

    return NextResponse.json({ product: updated });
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
    const admin = await requireAdmin();
    const { id } = await context.params;

    const orderItemCount = await prisma.orderItem.count({
      where: { productId: id },
    });

    if (orderItemCount > 0) {
      // Soft-archive if linked to past orders so historical receipts remain intact
      await prisma.product.update({
        where: { id },
        data: { isActive: false },
      });
      return NextResponse.json({
        success: true,
        archived: true,
        message: "Product archived (it is referenced by existing customer orders).",
      });
    }

    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ success: true, archived: false });
  } catch (err) {
    return handleApiError(err);
  }
}
