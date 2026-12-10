import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { CART_COOKIE, getCurrentUser } from "@/lib/auth";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await getCurrentUser();
    const cookieStore = await cookies();
    const sessionId = cookieStore.get(CART_COOKIE)?.value;

    if (!user && !sessionId) {
      return NextResponse.json({ products: [] });
    }

    const rows = await prisma.recentlyViewed.findMany({
      where: user ? { userId: user.id } : { sessionId },
      orderBy: { viewedAt: "desc" },
      take: 12,
      include: {
        product: {
          include: {
            category: true,
            images: { orderBy: { sortOrder: "asc" } },
            variants: {
              where: { isActive: true },
              include: { size: true, color: true, inventory: true },
            },
          },
        },
      },
    });

    const unique = Array.from(
      new Map(
        rows
          .filter((r) => r.product.isActive)
          .map((r) => [r.product.id, r.product])
      ).values()
    ).slice(0, 8);

    return NextResponse.json({ products: unique });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { productId } = await request.json();
    if (!productId || typeof productId !== "string") {
      return apiError("productId is required", 400);
    }

    const user = await getCurrentUser();
    const cookieStore = await cookies();
    let sessionId = cookieStore.get(CART_COOKIE)?.value;

    if (!user && !sessionId) {
      sessionId = crypto.randomBytes(16).toString("hex");
      cookieStore.set(CART_COOKIE, sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    await prisma.recentlyViewed.deleteMany({
      where: {
        productId,
        ...(user ? { userId: user.id } : { sessionId }),
      },
    });

    await prisma.recentlyViewed.create({
      data: {
        productId,
        userId: user?.id ?? null,
        sessionId: user ? null : sessionId,
      },
    });

    return NextResponse.json({ recorded: true }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
