import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const store = await prisma.store.findUnique({
      where: { slug },
      include: {
        inventory: {
          where: { quantity: { gt: 0 } },
          include: {
            variant: {
              include: {
                size: true,
                color: true,
                product: {
                  include: {
                    images: { orderBy: { sortOrder: "asc" }, take: 1 },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!store || !store.isActive) {
      return apiError("Store not found", 404);
    }

    return NextResponse.json({ store });
  } catch (err) {
    return handleApiError(err);
  }
}
