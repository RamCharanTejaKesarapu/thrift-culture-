import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { verifyUnsubscribeToken } from "@/lib/email";
import { apiError, handleApiError } from "@/lib/api-utils";

async function applyUnsubscribe(email: string) {
  const clean = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: clean } });
  if (user) {
    await prisma.notificationPreference.upsert({
      where: { userId: user.id },
      update: {
        emailMarketing: false,
        backInStock: false,
        priceDrops: false,
        consentUpdatedAt: new Date(),
      },
      create: {
        userId: user.id,
        emailMarketing: false,
        backInStock: false,
        priceDrops: false,
        orderUpdates: true,
        pushEnabled: false,
      },
    });
    await prisma.productAlert.updateMany({
      where: { userId: user.id, isActive: true },
      data: { isActive: false },
    });
  } else {
    await prisma.productAlert.updateMany({
      where: { email: clean, isActive: true },
      data: { isActive: false },
    });
  }

  await prisma.newsletterSubscriber.updateMany({
    where: { email: clean },
    data: { isActive: false },
  });
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token") || "";
    const email = verifyUnsubscribeToken(token);
    if (!email) {
      return new NextResponse(
        `<html><body style="font-family:sans-serif;padding:48px;text-align:center;"><h1>Invalid Unsubscribe Link</h1><p>This unsubscribe link is expired or invalid.</p></body></html>`,
        { status: 400, headers: { "Content-Type": "text/html; charset=utf-8" } }
      );
    }

    await applyUnsubscribe(email);
    return new NextResponse(
      `<html><body style="font-family:sans-serif;padding:48px;text-align:center;background:#F5F0E6;color:#0A0A0A;"><h1>Unsubscribed Successfully</h1><p>${email} has been opted out of promotional campaigns and product alert emails.</p><p><a href="/" style="color:#0A0A0A;font-weight:bold;">Return to Thrift Culture</a></p></body></html>`,
      { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    let targetEmail: string | null = null;

    if (body.token) {
      targetEmail = verifyUnsubscribeToken(String(body.token));
      if (!targetEmail) return apiError("Invalid unsubscribe token", 400);
    } else {
      const user = await getCurrentUser();
      if (!user) return apiError("Authentication or valid unsubscribe token required", 401);
      targetEmail = user.email;
    }

    await applyUnsubscribe(targetEmail);
    return NextResponse.json({
      unsubscribed: true,
      email: targetEmail,
      message: "You have been unsubscribed from marketing & product alert notifications.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
