import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  generateSecureToken,
  hashPassword,
  setSessionCookie,
  verifySameOrigin,
} from "@/lib/auth";
import { registerSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { apiError, handleApiError } from "@/lib/api-utils";
import { mergeGuestCartIntoUser } from "@/lib/cart";
import { sendWelcomeAndVerificationEmail } from "@/lib/email";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return apiError("Invalid origin", 403);
    }

    const ip = getClientIp(request);
    const rl = checkRateLimit(`register:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return apiError("Too many registration attempts. Please try again shortly.", 429);
    }

    const body = await request.json();
    const parsed = registerSchema.parse(body);

    const existing = await prisma.user.findUnique({
      where: { email: parsed.email },
    });
    if (existing) {
      return apiError("An account with this email already exists", 409);
    }

    const passwordHash = await hashPassword(parsed.password);
    const verificationToken = generateSecureToken(24);
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const user = await prisma.user.create({
      data: {
        name: parsed.name,
        email: parsed.email,
        phone: parsed.phone || null,
        passwordHash,
        role: "CUSTOMER",
        emailVerified: false,
        verificationToken,
        verificationExpires,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        emailVerified: true,
      },
    });

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    });

    await mergeGuestCartIntoUser(user.id);

    await sendWelcomeAndVerificationEmail({
      userId: user.id,
      to: user.email,
      name: user.name,
      verificationToken,
    });

    return NextResponse.json(
      {
        user,
        message: "Account created! Please verify your email address.",
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
