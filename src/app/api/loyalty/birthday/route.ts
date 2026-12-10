import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, verifySameOrigin } from "@/lib/auth";
import { getOrCreateLoyaltyAccount, resolveTierFromLifetime } from "@/lib/loyalty";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();
    const { birthMonthDay } = await request.json();
    const clean = String(birthMonthDay || "").trim();

    if (clean && !/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(clean)) {
      return apiError("Use MM-DD format (e.g. 08-24)", 400);
    }

    const userRow = await prisma.user.update({
      where: { id: user.id },
      data: clean ? { birthMonthDay: clean } : {},
      select: { birthMonthDay: true },
    });

    if (!userRow.birthMonthDay) {
      return apiError("Please enter your birthday (MM-DD) first", 400);
    }

    const account = await getOrCreateLoyaltyAccount(user.id);
    const currentYear = new Date().getFullYear();

    if (account.lastBirthdayRewardYear === currentYear) {
      return NextResponse.json({
        claimed: false,
        message: `Birthday updated! Your ${currentYear} birthday reward was already claimed.`,
      });
    }

    const bonus = 200;
    const refId = `BIRTHDAY_${user.id}_${currentYear}`;
    const updated = await prisma.$transaction(async (tx) => {
      const nextLife = account.lifetimePoints + bonus;
      const acc = await tx.loyaltyAccount.update({
        where: { id: account.id },
        data: {
          pointsBalance: { increment: bonus },
          lifetimePoints: nextLife,
          tier: resolveTierFromLifetime(nextLife),
          lastBirthdayRewardYear: currentYear,
        },
      });
      await tx.loyaltyTransaction.create({
        data: {
          accountId: account.id,
          type: "BIRTHDAY_REWARD",
          points: bonus,
          description: `${currentYear} Birthday Reward (+200 points)`,
          referenceId: refId,
        },
      });
      return acc;
    });

    return NextResponse.json({
      claimed: true,
      pointsAwarded: bonus,
      account: updated,
      message: `Happy Birthday! Credited +${bonus} points to your Thrift Culture membership.`,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
