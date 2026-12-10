import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifySameOrigin } from "@/lib/auth";
import { apiError, handleApiError } from "@/lib/api-utils";
import { sendPromotionalEmail } from "@/lib/email";

const newsletterSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
});

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const body = await request.json();
    const { email } = newsletterSchema.parse(body);

    const sub = await prisma.newsletterSubscriber.upsert({
      where: { email },
      update: { isActive: true },
      create: { email },
    });

    await sendPromotionalEmail({
      to: email,
      subject: "Welcome to Thrift Culture Insiders — 10% Off Your First Order",
      headline: "You're On The List",
      bodyText:
        "Welcome to Thrift Culture. Enjoy 10% off your first order above ₹1,499 with code <strong>THRIFT10</strong> and early access to weekly archive drops.",
      ctaText: "SHOP NEW ARRIVALS",
      ctaPath: "/collections/new-arrivals",
    });

    return NextResponse.json({
      subscriber: sub,
      message: "Subscribed! Check your inbox for your 10% welcome code THRIFT10.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
