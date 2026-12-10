import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, requireUser, verifySameOrigin } from "@/lib/auth";
import { alertSubscribeSchema } from "@/lib/validation";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireUser();
    const alerts = await prisma.productAlert.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        product: {
          select: { id: true, title: true, slug: true, basePrice: true },
        },
        variant: {
          include: { size: true, color: true },
        },
      },
    });
    return NextResponse.json({ alerts });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await getCurrentUser();
    const body = await request.json();
    const parsed = alertSubscribeSchema.parse(body);

    const targetEmail = parsed.email || user?.email;
    if (!targetEmail) {
      return apiError("Please sign in or enter an email for alert notifications", 400);
    }

    const product = await prisma.product.findUnique({
      where: { id: parsed.productId },
    });
    if (!product) return apiError("Product not found", 404);

    const alert = await prisma.productAlert.create({
      data: {
        userId: user?.id ?? null,
        email: targetEmail,
        productId: parsed.productId,
        variantId: parsed.variantId || null,
        alertType: parsed.alertType,
        targetPrice: parsed.targetPrice ?? null,
        channel: parsed.channel,
        isActive: true,
      },
    });

    return NextResponse.json({
      alert,
      message: `Alert active! We will notify ${targetEmail} when triggered.`,
    }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return apiError("Alert ID required", 400);

    await prisma.productAlert.deleteMany({
      where: { id, userId: user.id },
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
