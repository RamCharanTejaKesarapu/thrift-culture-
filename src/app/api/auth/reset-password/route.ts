import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifySameOrigin } from "@/lib/auth";
import { resetPasswordSchema } from "@/lib/validation";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return apiError("Invalid origin", 403);
    }

    const body = await request.json();
    const parsed = resetPasswordSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { resetToken: parsed.token },
    });

    if (!user || !user.resetExpires || user.resetExpires < new Date()) {
      return apiError("Invalid or expired password reset token", 400);
    }

    const passwordHash = await hashPassword(parsed.password);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetToken: null,
        resetExpires: null,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Password updated successfully. You can now sign in.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
