import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { apiError, handleApiError } from "@/lib/api-utils";
import { sendPromotionalEmail } from "@/lib/email";

export async function GET() {
  try {
    await requireAdmin();
    const [emails, subscriberCount, messages] = await Promise.all([
      prisma.emailNotification.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.newsletterSubscriber.count({ where: { isActive: true } }),
      prisma.contactMessage.findMany({
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
    ]);

    return NextResponse.json({ emails, subscriberCount, messages });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    await requireAdmin();
    const { subject, headline, bodyText, ctaText, ctaPath } =
      await request.json();

    if (!subject || !headline || !bodyText) {
      return apiError("Subject, headline, and message body are required", 400);
    }

    const [subscribers, customers] = await Promise.all([
      prisma.newsletterSubscriber.findMany({ where: { isActive: true } }),
      prisma.user.findMany({
        where: { role: "CUSTOMER", isActive: true },
        select: { id: true, email: true },
      }),
    ]);

    const recipientMap = new Map<string, string | null>();
    for (const s of subscribers) recipientMap.set(s.email, null);
    for (const c of customers) recipientMap.set(c.email, c.id);

    let sentCount = 0;
    for (const [to, userId] of recipientMap.entries()) {
      await sendPromotionalEmail({
        to,
        userId,
        subject,
        headline,
        bodyText,
        ctaText: ctaText || "SHOP NOW",
        ctaPath: ctaPath || "/shop",
      });
      sentCount += 1;
    }

    return NextResponse.json({
      success: true,
      sentCount,
      message: `Campaign dispatched to ${sentCount} recipient(s).`,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
