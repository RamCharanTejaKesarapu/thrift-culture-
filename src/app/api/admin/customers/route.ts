import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    await requireAdmin();
    const customers = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        emailVerified: true,
        isActive: true,
        createdAt: true,
        orders: {
          select: { id: true, totalAmount: true, status: true },
        },
        _count: {
          select: { orders: true, wishlist: true, reviews: true },
        },
      },
    });

    const formatted = customers.map((c) => ({
      ...c,
      totalSpent: c.orders
        .filter((o) => o.status !== "CANCELLED" && o.status !== "REFUNDED")
        .reduce((s, o) => s + o.totalAmount, 0),
    }));

    return NextResponse.json({ customers: formatted });
  } catch (err) {
    return handleApiError(err);
  }
}
