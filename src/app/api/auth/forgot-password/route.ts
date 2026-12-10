import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateSecureToken, verifySameOrigin } from "@/lib/auth";
import { forgotPasswordSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { apiError, handleApiError } from "@/lib/api-utils";
import { sendPasswordResetEmail } from "@/lib/email";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return apiError("Invalid origin", 403);
    }

    const ip = getClientIp(request);
    const rl = checkRateLimit(`forgot:${ip}`, 8, 60_000);
    if (!rl.allowed) {
      return apiError("Too many requests. Please wait a minute.", 429);
    }

    const body = await request.json();
    const { email } = forgotPasswordSchema.parse(body);

    const user = await prisma.user.findUnique({ where: { email } });

    if (user && user.isActive) {
      const resetToken = generateSecureToken(24);
      const resetExpires = new Date(Date.now() + 60 * 60 * 1000);

      await prisma.user.update({
        where: { id: user.id },
        data: { resetToken, resetExpires },
      });

      await sendPasswordResetEmail({
        userId: user.id,
        to: user.email,
        name: user.name,
        resetToken,
      });
    }

    // Always return generic success to prevent email enumeration
    return NextResponse.json({
      success: true,
      message:
        "If an account exists for that email, a password reset link has been sent.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
