import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  setSessionCookie,
  verifyPassword,
  verifySameOrigin,
} from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { apiError, handleApiError } from "@/lib/api-utils";
import { mergeGuestCartIntoUser } from "@/lib/cart";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return apiError("Invalid origin", 403);
    }

    const ip = getClientIp(request);
    const rl = checkRateLimit(`login:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return apiError("Too many login attempts. Please wait a minute.", 429);
    }

    const body = await request.json();
    const parsed = loginSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email: parsed.email },
    });

    if (!user || !user.isActive) {
      return apiError("Invalid email or password", 401);
    }

    const valid = await verifyPassword(parsed.password, user.passwordHash);
    if (!valid) {
      return apiError("Invalid email or password", 401);
    }

    if (user.role === "ADMIN" || user.role === "SUPER_ADMIN") {
      await prisma.adminProfile.updateMany({
        where: { userId: user.id },
        data: { lastLoginAt: new Date() },
      });
    }

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    });

    await mergeGuestCartIntoUser(user.id);

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        emailVerified: user.emailVerified,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
