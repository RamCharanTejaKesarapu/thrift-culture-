import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { logAdminAudit } from "@/lib/audit";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    await requireAdmin();
    const [stores, pickupOrders] = await Promise.all([
      prisma.store.findMany({
        orderBy: { name: "asc" },
        include: {
          inventory: {
            take: 25,
            include: {
              variant: {
                include: {
                  product: { select: { title: true, slug: true } },
                  size: true,
                  color: true,
                },
              },
            },
          },
        },
      }),
      prisma.order.findMany({
        where: { fulfillmentType: "CLICK_AND_COLLECT" },
        orderBy: { createdAt: "desc" },
        include: { pickupStore: true, user: { select: { name: true, email: true } } },
      }),
    ]);

    return NextResponse.json({ stores, pickupOrders });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const admin = await requireAdmin();
    const body = await request.json();

    if (body.storeId && body.variantId && body.quantity !== undefined) {
      const inv = await prisma.storeInventory.upsert({
        where: {
          storeId_variantId: {
            storeId: String(body.storeId),
            variantId: String(body.variantId),
          },
        },
        update: { quantity: Math.max(0, Number(body.quantity)) },
        create: {
          storeId: String(body.storeId),
          variantId: String(body.variantId),
          quantity: Math.max(0, Number(body.quantity)),
        },
      });
      await logAdminAudit({
        adminId: admin.id,
        action: "UPDATE_STORE_INVENTORY",
        entityType: "StoreInventory",
        entityId: inv.id,
        details: { storeId: body.storeId, variantId: body.variantId, quantity: body.quantity },
      });
      return NextResponse.json({ inventory: inv });
    }

    if (body.orderId && body.pickupStatus) {
      const order = await prisma.order.update({
        where: { id: String(body.orderId) },
        data: {
          pickupStatus: String(body.pickupStatus),
          ...(body.pickupStatus === "PICKED_UP" ? { status: "DELIVERED" } : {}),
        },
      });
      await logAdminAudit({
        adminId: admin.id,
        action: "UPDATE_PICKUP_STATUS",
        entityType: "Order",
        entityId: order.id,
        details: { pickupStatus: body.pickupStatus },
      });
      return NextResponse.json({ order });
    }

    return apiError("Invalid store operation", 400);
  } catch (err) {
    return handleApiError(err);
  }
}
