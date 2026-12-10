import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const { orderNumber } = await context.params;
    const { searchParams } = new URL(request.url);
    const lookupEmail = searchParams.get("email")?.trim().toLowerCase();

    const user = await getCurrentUser();
    const order = await prisma.order.findUnique({
      where: { orderNumber },
      include: {
        items: true,
        payments: true,
        returns: true,
        coupon: { select: { code: true } },
        pickupStore: {
          select: {
            id: true,
            name: true,
            slug: true,
            city: true,
            address: true,
            openingHours: true,
          },
        },
      },
    });

    if (!order) return apiError("Order not found", 404);

    const isOwner = user && user.id === order.userId;
    const isAdmin =
      user && (user.role === "ADMIN" || user.role === "SUPER_ADMIN");
    const isEmailMatched = lookupEmail && order.email.toLowerCase() === lookupEmail;

    if (!isOwner && !isAdmin && !isEmailMatched) {
      return apiError(
        "Please sign in or provide the matching order email to view tracking details",
        403
      );
    }

    return NextResponse.json({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
