import crypto from "crypto";
import { LoyaltyTier, Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export const TIER_CONFIG: Record<
  LoyaltyTier,
  { minLifetime: number; multiplier: number; perks: string[] }
> = {
  BRONZE: {
    minLifetime: 0,
    multiplier: 1,
    perks: ["Earn 1 pt per ₹20 spent", "Member exclusive drops"],
  },
  SILVER: {
    minLifetime: 500,
    multiplier: 1.25,
    perks: ["1.25× points multiplier", "Free gift wrapping", "200 birthday bonus pts"],
  },
  GOLD: {
    minLifetime: 1500,
    multiplier: 1.5,
    perks: ["1.5× points multiplier", "Early access to Archive Drops", "Priority returns"],
  },
  OBSIDIAN: {
    minLifetime: 3500,
    multiplier: 2,
    perks: ["2× points multiplier", "Complimentary express shipping", "Dedicated stylist support"],
  },
};

export function resolveTierFromLifetime(lifetimePoints: number): LoyaltyTier {
  if (lifetimePoints >= 3500) return "OBSIDIAN";
  if (lifetimePoints >= 1500) return "GOLD";
  if (lifetimePoints >= 500) return "SILVER";
  return "BRONZE";
}

export async function getOrCreateLoyaltyAccount(userId: string) {
  const existing = await prisma.loyaltyAccount.findUnique({
    where: { userId },
    include: {
      transactions: { orderBy: { createdAt: "desc" }, take: 30 },
    },
  });
  if (existing) return existing;

  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return prisma.loyaltyAccount.create({
    data: {
      userId,
      tier: "BRONZE",
      pointsBalance: 100,
      lifetimePoints: 100,
      referralCode: `TC-${suffix}`,
      transactions: {
        create: {
          type: "WELCOME_BONUS",
          points: 100,
          description: "Welcome to Thrift Culture Membership",
          referenceId: `WELCOME_${userId}`,
        },
      },
    },
    include: {
      transactions: { orderBy: { createdAt: "desc" }, take: 30 },
    },
  });
}

export async function awardPurchasePointsTx(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    orderId: string;
    orderNumber: string;
    paidAmount: number;
  }
): Promise<number> {
  if (params.paidAmount <= 0) return 0;

  const refId = `ORDER_EARN_${params.orderId}`;
  const alreadyCredited = await tx.loyaltyTransaction.findUnique({
    where: { referenceId: refId },
  });
  if (alreadyCredited) return 0;

  let account = await tx.loyaltyAccount.findUnique({
    where: { userId: params.userId },
  });
  if (!account) {
    const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
    account = await tx.loyaltyAccount.create({
      data: {
        userId: params.userId,
        tier: "BRONZE",
        pointsBalance: 0,
        lifetimePoints: 0,
        referralCode: `TC-${suffix}`,
      },
    });
  }

  const multiplier = TIER_CONFIG[account.tier].multiplier;
  const earned = Math.max(1, Math.round((params.paidAmount / 20) * multiplier));
  const nextLifetime = account.lifetimePoints + earned;
  const nextTier = resolveTierFromLifetime(nextLifetime);

  await tx.loyaltyAccount.update({
    where: { id: account.id },
    data: {
      pointsBalance: { increment: earned },
      lifetimePoints: nextLifetime,
      tier: nextTier,
    },
  });

  await tx.loyaltyTransaction.create({
    data: {
      accountId: account.id,
      type: "EARN_PURCHASE",
      points: earned,
      description: `Earned on order ${params.orderNumber} (${multiplier}× ${account.tier})`,
      referenceId: refId,
    },
  });

  // Also credit verified referral if this user was referred and hasn't been credited yet
  const pendingReferral = await tx.referral.findUnique({
    where: { refereeId: params.userId },
  });

  if (
    pendingReferral &&
    pendingReferral.status === "PENDING" &&
    pendingReferral.referrerId !== params.userId
  ) {
    const referrerAcc = await tx.loyaltyAccount.findUnique({
      where: { userId: pendingReferral.referrerId },
    });
    if (referrerAcc) {
      const refBonusKey = `REFERRAL_CREDIT_${pendingReferral.id}`;
      const existingRefTx = await tx.loyaltyTransaction.findUnique({
        where: { referenceId: refBonusKey },
      });
      if (!existingRefTx) {
        const nextRefLife = referrerAcc.lifetimePoints + pendingReferral.rewardPoints;
        await tx.loyaltyAccount.update({
          where: { id: referrerAcc.id },
          data: {
            pointsBalance: { increment: pendingReferral.rewardPoints },
            lifetimePoints: nextRefLife,
            tier: resolveTierFromLifetime(nextRefLife),
          },
        });
        await tx.loyaltyTransaction.create({
          data: {
            accountId: referrerAcc.id,
            type: "REFERRAL_BONUS",
            points: pendingReferral.rewardPoints,
            description: `Referral reward credited for order ${params.orderNumber}`,
            referenceId: refBonusKey,
          },
        });
        await tx.referral.update({
          where: { id: pendingReferral.id },
          data: { status: "CREDITED", creditedAt: new Date() },
        });
      }
    }
  }

  return earned;
}

export async function redeemLoyaltyPointsTx(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    pointsRequested: number;
    maxAllowedDiscount: number;
    orderId: string;
    orderNumber: string;
  }
): Promise<{ pointsUsed: number; discountAmount: number }> {
  if (params.pointsRequested <= 0) {
    return { pointsUsed: 0, discountAmount: 0 };
  }

  const account = await tx.loyaltyAccount.findUnique({
    where: { userId: params.userId },
  });
  if (!account || account.pointsBalance <= 0) {
    throw new Error("Insufficient loyalty points balance");
  }

  const safePoints = Math.min(
    params.pointsRequested,
    account.pointsBalance,
    params.maxAllowedDiscount
  );
  if (safePoints <= 0) {
    return { pointsUsed: 0, discountAmount: 0 };
  }

  const refId = `ORDER_REDEEM_${params.orderId}`;
  await tx.loyaltyAccount.update({
    where: { id: account.id },
    data: {
      pointsBalance: { decrement: safePoints },
    },
  });

  await tx.loyaltyTransaction.create({
    data: {
      accountId: account.id,
      type: "REDEEM_CHECKOUT",
      points: -safePoints,
      description: `Redeemed ₹${safePoints} on order ${params.orderNumber}`,
      referenceId: refId,
    },
  });

  return { pointsUsed: safePoints, discountAmount: safePoints };
}
