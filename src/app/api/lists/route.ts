import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, verifySameOrigin } from "@/lib/auth";
import { savedListSchema } from "@/lib/validation";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireUser();
    const lists = await prisma.savedList.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        items: {
          include: {
            product: {
              include: {
                images: { orderBy: { sortOrder: "asc" }, take: 1 },
                variants: {
                  where: { isActive: true },
                  include: { size: true, color: true, inventory: true },
                },
              },
            },
          },
        },
      },
    });
    return NextResponse.json({ lists });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();
    const body = await request.json();

    // Add item to existing list
    if (body.listId && body.productId) {
      const list = await prisma.savedList.findFirst({
        where: { id: String(body.listId), userId: user.id },
      });
      if (!list) return apiError("Shopping list not found", 404);

      const item = await prisma.savedListItem.upsert({
        where: {
          listId_productId: {
            listId: list.id,
            productId: String(body.productId),
          },
        },
        update: { note: body.note ? String(body.note) : null },
        create: {
          listId: list.id,
          productId: String(body.productId),
          variantId: body.variantId ? String(body.variantId) : null,
          note: body.note ? String(body.note) : null,
        },
      });
      return NextResponse.json({ item }, { status: 201 });
    }

    // Create a new list
    const parsed = savedListSchema.parse(body);
    const list = await prisma.savedList.create({
      data: {
        userId: user.id,
        name: parsed.name,
        description: parsed.description || null,
      },
      include: { items: true },
    });

    if (body.productId) {
      await prisma.savedListItem.create({
        data: {
          listId: list.id,
          productId: String(body.productId),
        },
      });
    }

    return NextResponse.json({ list }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const listId = searchParams.get("listId") || searchParams.get("id");
    const productId = searchParams.get("productId");

    if (listId && productId) {
      await prisma.savedListItem.deleteMany({
        where: {
          listId,
          productId,
          list: { userId: user.id },
        },
      });
      return NextResponse.json({ success: true });
    }

    if (listId) {
      await prisma.savedList.deleteMany({
        where: { id: listId, userId: user.id },
      });
      return NextResponse.json({ success: true });
    }

    return apiError("listId is required", 400);
  } catch (err) {
    return handleApiError(err);
  }
}
