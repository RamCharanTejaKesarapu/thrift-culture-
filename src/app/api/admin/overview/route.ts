import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";
import { isRazorpayConfigured } from "@/lib/payment";
import { isCloudinaryConfigured } from "@/lib/storage";

export async function GET() {
  try {
    await requireAdmin();

    const [
      orders,
      customersCount,
      productsCount,
      lowStockVariants,
      pendingReturns,
      recentOrders,
      contactMessages,
    ] = await Promise.all([
      prisma.order.findMany({
        select: {
          id: true,
          totalAmount: true,
          status: true,
          paymentStatus: true,
          createdAt: true,
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.user.count({ where: { role: "CUSTOMER" } }),
      prisma.product.count({ where: { isActive: true } }),
      prisma.inventory.findMany({
        where: { quantity: { lte: 5 } },
        take: 10,
        include: {
          variant: {
            include: {
              product: { select: { title: true, slug: true } },
              size: true,
              color: true,
            },
          },
        },
      }),
      prisma.returnRequest.count({ where: { status: "REQUESTED" } }),
      prisma.order.findMany({
        take: 8,
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { name: true, email: true } },
          items: { select: { id: true, title: true, quantity: true } },
        },
      }),
      prisma.contactMessage.count({ where: { status: "OPEN" } }),
    ]);

    const totalRevenue = orders
      .filter((o) => o.status !== "CANCELLED" && o.status !== "REFUNDED")
      .reduce((sum, o) => sum + o.totalAmount, 0);

    const paidRevenue = orders
      .filter((o) => o.paymentStatus === "PAID")
      .reduce((sum, o) => sum + o.totalAmount, 0);

    // Build daily revenue chart data for the last 7 days
    const dailyMap = new Map<string, { date: string; revenue: number; orders: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400_000);
      const key = d.toISOString().slice(0, 10);
      dailyMap.set(key, {
        date: d.toLocaleDateString("en-IN", { month: "short", day: "numeric" }),
        revenue: 0,
        orders: 0,
      });
    }
    for (const o of orders) {
      const key = o.createdAt.toISOString().slice(0, 10);
      const entry = dailyMap.get(key);
      if (entry && o.status !== "CANCELLED") {
        entry.revenue += o.totalAmount;
        entry.orders += 1;
      }
    }

    const emailMode = process.env.RESEND_API_KEY
      ? "Resend API"
      : process.env.SMTP_HOST
        ? "SMTP / Gmail"
        : "Local DB Outbox (Sandbox)";

    return NextResponse.json({
      kpis: {
        totalRevenue,
        paidRevenue,
        totalOrders: orders.length,
        customersCount,
        productsCount,
        lowStockCount: lowStockVariants.length,
        pendingReturns,
        openMessages: contactMessages,
      },
      salesSeries: Array.from(dailyMap.values()),
      lowStockVariants,
      recentOrders,
      integrations: {
        database:
          process.env.NETLIFY_DB_URL?.startsWith("postgres") ||
          process.env.DATABASE_URL?.startsWith("postgres")
            ? "PostgreSQL (Netlify DB)"
            : "SQLite (Prisma)",
        payment: isRazorpayConfigured() ? "Razorpay Live/Test" : "Local Payment Sandbox",
        email: emailMode,
        storage: isCloudinaryConfigured() ? "Cloudinary CDN" : "Local /public/uploads",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
