import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { logAdminAudit } from "@/lib/audit";
import { apiError, handleApiError } from "@/lib/api-utils";

function escapeCsv(val: unknown): string {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") || "products";

    if (type === "orders") {
      const orders = await prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        include: { user: { select: { name: true, email: true } } },
      });
      const header =
        "orderNumber,customerName,email,status,paymentStatus,fulfillmentType,totalAmount,createdAt";
      const rows = orders.map((o) =>
        [
          o.orderNumber,
          o.user.name,
          o.email,
          o.status,
          o.paymentStatus,
          o.fulfillmentType,
          o.totalAmount,
          o.createdAt.toISOString(),
        ]
          .map(escapeCsv)
          .join(",")
      );
      return new NextResponse([header, ...rows].join("\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="thrift-culture-orders.csv"',
        },
      });
    }

    const products = await prisma.product.findMany({
      include: {
        category: true,
        variants: { include: { inventory: true } },
      },
    });
    const header =
      "slug,title,skuPrefix,barcode,categorySlug,gender,basePrice,discountPercent,totalStock,isActive";
    const rows = products.map((p) => {
      const totalStock = p.variants.reduce(
        (s, v) => s + (v.inventory?.quantity ?? 0),
        0
      );
      return [
        p.slug,
        p.title,
        p.skuPrefix,
        p.barcode || "",
        p.category.slug,
        p.gender,
        p.basePrice,
        p.discountPercent,
        totalStock,
        p.isActive,
      ]
        .map(escapeCsv)
        .join(",");
    });

    return new NextResponse([header, ...rows].join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="thrift-culture-products.csv"',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const admin = await requireAdmin();
    const body = await request.json();

    // Bulk image append operation
    if (body.action === "BULK_ADD_IMAGE" && Array.isArray(body.productIds) && body.imageUrl) {
      let updatedCount = 0;
      for (const pid of body.productIds as string[]) {
        await prisma.productImage.create({
          data: {
            productId: pid,
            url: String(body.imageUrl),
            altText: "Studio secondary view",
            sortOrder: 5,
            isPrimary: false,
          },
        });
        updatedCount += 1;
      }
      await logAdminAudit({
        adminId: admin.id,
        action: "BULK_ADD_IMAGE",
        entityType: "ProductImage",
        details: { updatedCount, imageUrl: body.imageUrl },
      });
      return NextResponse.json({
        success: true,
        message: `Added image to ${updatedCount} product(s).`,
      });
    }

    // Bulk CSV import: rows of "slug,basePrice,discountPercent"
    const csvText = String(body.csv || "").trim();
    if (!csvText) {
      return apiError("CSV content is required", 400);
    }

    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    let updated = 0;
    for (const line of lines) {
      if (line.toLowerCase().startsWith("slug,")) continue;
      const [slug, priceStr, discountStr] = line.split(",").map((x) => x.trim());
      if (!slug) continue;

      const existing = await prisma.product.findUnique({ where: { slug } });
      if (existing) {
        await prisma.product.update({
          where: { id: existing.id },
          data: {
            ...(priceStr && !Number.isNaN(Number(priceStr))
              ? { basePrice: Number(priceStr) }
              : {}),
            ...(discountStr && !Number.isNaN(Number(discountStr))
              ? { discountPercent: Number(discountStr) }
              : {}),
          },
        });
        updated += 1;
      }
    }

    await logAdminAudit({
      adminId: admin.id,
      action: "BULK_CSV_IMPORT",
      entityType: "Product",
      details: { updated },
    });

    return NextResponse.json({
      success: true,
      updated,
      message: `Bulk CSV processed: updated ${updated} product(s).`,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
