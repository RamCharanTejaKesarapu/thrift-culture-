import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getOrCreateLoyaltyAccount, TIER_CONFIG } from "@/lib/loyalty";
import { handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireUser();
    const [account, referrals, userRecord] = await Promise.all([
      getOrCreateLoyaltyAccount(user.id),
      prisma.referral.findMany({
        where: { referrerId: user.id },
        orderBy: { createdAt: "desc" },
        include: {
          referee: { select: { name: true, createdAt: true } },
        },
      }),
      prisma.user.findUnique({
        where: { id: user.id },
        select: { birthMonthDay: true },
      }),
    ]);

    return NextResponse.json({
      account,
      tierConfig: TIER_CONFIG,
      referrals,
      birthMonthDay: userRecord?.birthMonthDay || null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
