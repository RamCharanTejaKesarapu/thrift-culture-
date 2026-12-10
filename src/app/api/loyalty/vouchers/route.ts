import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, verifySameOrigin } from "@/lib/auth";
import { issueRewardVoucher } from "@/lib/loyalty";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireUser();
    const vouchers = await prisma.rewardVoucher.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ vouchers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();
    const body = await request.json();
    const pointsCost = Number(body.pointsCost || 250);

    const voucher = await issueRewardVoucher(user.id, pointsCost);
    return NextResponse.json(
      {
        voucher,
        message: `Voucher ${voucher.code} worth ₹${voucher.discountAmount} generated!`,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof Error && (err.message.includes("Insufficient") || err.message.includes("Minimum"))) {
      return apiError(err.message, 400);
    }
    return handleApiError(err);
  }
}
