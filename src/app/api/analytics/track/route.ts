import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { CART_COOKIE, getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recordAnalyticsEvent, TRACKABLE_EVENTS } from "@/lib/analytics";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const eventType = String(body.eventType || "");
    if (!TRACKABLE_EVENTS.includes(eventType as (typeof TRACKABLE_EVENTS)[number])) {
      return apiError("Unsupported analytics eventType", 400);
    }

    // Respect user privacy / analytics consent
    const user = await getCurrentUser();
    if (user) {
      const uRow = await prisma.user.findUnique({
        where: { id: user.id },
        select: { analyticsConsent: true },
      });
      if (uRow && !uRow.analyticsConsent) {
        return NextResponse.json({ tracked: false, reason: "consent_declined" });
      }
    }

    if (body.consent === false) {
      return NextResponse.json({ tracked: false, reason: "consent_declined" });
    }

    const cookieStore = await cookies();
    const sessionId = cookieStore.get(CART_COOKIE)?.value || null;

    await recordAnalyticsEvent({
      eventType,
      userId: user?.id ?? null,
      sessionId,
      productId: body.productId ? String(body.productId) : null,
      orderId: body.orderId ? String(body.orderId) : null,
      query: body.query ? String(body.query) : null,
      metadata: body.metadata || undefined,
    });

    return NextResponse.json({ tracked: true }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
