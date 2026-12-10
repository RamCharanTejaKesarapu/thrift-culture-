import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, verifySameOrigin } from "@/lib/auth";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireUser();
    const [notifications, preferences] = await Promise.all([
      prisma.inAppNotification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.notificationPreference.upsert({
        where: { userId: user.id },
        update: {},
        create: {
          userId: user.id,
          emailMarketing: true,
          backInStock: true,
          priceDrops: true,
          orderUpdates: true,
          pushEnabled: false,
        },
      }),
    ]);

    return NextResponse.json({ notifications, preferences });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();
    const body = await request.json();

    if (body.markAllRead) {
      await prisma.inAppNotification.updateMany({
        where: { userId: user.id, isRead: false },
        data: { isRead: true },
      });
      return NextResponse.json({ success: true });
    }

    if (body.notificationId) {
      await prisma.inAppNotification.updateMany({
        where: { id: body.notificationId, userId: user.id },
        data: { isRead: true },
      });
      return NextResponse.json({ success: true });
    }

    const updatedPrefs = await prisma.notificationPreference.upsert({
      where: { userId: user.id },
      update: {
        ...(body.emailMarketing !== undefined
          ? { emailMarketing: Boolean(body.emailMarketing) }
          : {}),
        ...(body.backInStock !== undefined
          ? { backInStock: Boolean(body.backInStock) }
          : {}),
        ...(body.priceDrops !== undefined
          ? { priceDrops: Boolean(body.priceDrops) }
          : {}),
        ...(body.orderUpdates !== undefined
          ? { orderUpdates: Boolean(body.orderUpdates) }
          : {}),
        ...(body.pushEnabled !== undefined
          ? { pushEnabled: Boolean(body.pushEnabled) }
          : {}),
        consentUpdatedAt: new Date(),
      },
      create: {
        userId: user.id,
        emailMarketing: body.emailMarketing !== false,
        backInStock: body.backInStock !== false,
        priceDrops: body.priceDrops !== false,
        orderUpdates: body.orderUpdates !== false,
        pushEnabled: Boolean(body.pushEnabled),
      },
    });

    return NextResponse.json({ preferences: updatedPrefs });
  } catch (err) {
    return handleApiError(err);
  }
}
