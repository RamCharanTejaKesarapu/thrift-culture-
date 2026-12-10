import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, verifySameOrigin } from "@/lib/auth";
import { getOrCreateLoyaltyAccount, resolveTierFromLifetime } from "@/lib/loyalty";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();
    const { code } = await request.json();
    const cleanCode = String(code || "").trim().toUpperCase();
    if (!cleanCode) return apiError("Referral code is required", 400);

    await getOrCreateLoyaltyAccount(user.id);

    const existingRef = await prisma.referral.findUnique({
      where: { refereeId: user.id },
    });
    if (existingRef) {
      return apiError("You have already redeemed a referral code", 400);
    }

    const referrerAccount = await prisma.loyaltyAccount.findUnique({
      where: { referralCode: cleanCode },
    });
    if (!referrerAccount) {
      return apiError("Referral code not found", 404);
    }
    if (referrerAccount.userId === user.id) {
      return apiError("You cannot use your own referral code", 400);
    }

    // Immediate 100-pt welcome bonus to referee; referrer earns 250 pts once referee completes first PAID order
    const result = await prisma.$transaction(async (tx) => {
      const ref = await tx.referral.create({
        data: {
          referrerId: referrerAccount.userId,
          refereeId: user.id,
          codeUsed: cleanCode,
          status: "PENDING",
          rewardPoints: 250,
        },
      });

      const refereeAcc = await tx.loyaltyAccount.findUnique({
        where: { userId: user.id },
      });
      if (refereeAcc) {
        const nextLife = refereeAcc.lifetimePoints + 100;
        await tx.loyaltyAccount.update({
          where: { id: refereeAcc.id },
          data: {
            pointsBalance: { increment: 100 },
            lifetimePoints: nextLife,
            tier: resolveTierFromLifetime(nextLife),
          },
        });
        await tx.loyaltyTransaction.create({
          data: {
            accountId: refereeAcc.id,
            type: "REFERRAL_BONUS",
            points: 100,
            description: `Applied referral code ${cleanCode} (+100 welcome points)`,
            referenceId: `REFEREE_WELCOME_${user.id}`,
          },
        });
      }

      return ref;
    });

    return NextResponse.json({
      referral: result,
      message:
        "Referral applied! You received 100 bonus points immediately, and your referrer earns 250 points after your first paid order.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
