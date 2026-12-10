import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifySameOrigin } from "@/lib/auth";
import { contactSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const ip = getClientIp(request);
    const rl = checkRateLimit(`contact:${ip}`, 6, 60_000);
    if (!rl.allowed) {
      return apiError("Too many messages submitted. Please wait a minute.", 429);
    }

    const body = await request.json();
    const parsed = contactSchema.parse(body);

    const message = await prisma.contactMessage.create({
      data: {
        name: parsed.name,
        email: parsed.email,
        subject: parsed.subject,
        orderNumber: parsed.orderNumber || null,
        message: parsed.message,
      },
    });

    return NextResponse.json(
      {
        id: message.id,
        message: "Thank you! Our Mumbai support team will respond within 24 hours.",
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
