import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getOrCreateLoyaltyAccount } from "@/lib/loyalty";
import { getLoyaltyConfig } from "@/lib/settings";
import { handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireUser();
    const [account, referrals, vouchers, userRecord, config] = await Promise.all([
      getOrCreateLoyaltyAccount(user.id),
      prisma.referral.findMany({
        where: { referrerId: user.id },
        orderBy: { createdAt: "desc" },
        include: {
          referee: { select: { name: true, createdAt: true } },
        },
      }),
      prisma.rewardVoucher.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      }),
      prisma.user.findUnique({
        where: { id: user.id },
        select: { birthMonthDay: true },
      }),
      getLoyaltyConfig(),
    ]);

    return NextResponse.json({
      account,
      config,
      tierConfig: config.tiers,
      vouchers,
      referrals,
      birthMonthDay: userRecord?.birthMonthDay || null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
