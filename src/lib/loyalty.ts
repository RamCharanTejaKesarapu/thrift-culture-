import crypto from "crypto";
import { LoyaltyTier, Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { DEFAULT_TIER_RULES, getLoyaltyConfig, type TierRule } from "./settings";

export const TIER_CONFIG: Record<
  LoyaltyTier,
  { minLifetime: number; multiplier: number; perks: string[] }
> = {
  BRONZE: DEFAULT_TIER_RULES[0],
  SILVER: DEFAULT_TIER_RULES[1],
  GOLD: DEFAULT_TIER_RULES[2],
  OBSIDIAN: DEFAULT_TIER_RULES[3],
};

export function resolveTierFromLifetime(
  lifetimePoints: number,
  tiers: TierRule[] = DEFAULT_TIER_RULES
): LoyaltyTier {
  const sorted = [...tiers].sort((a, b) => b.minLifetime - a.minLifetime);
  for (const t of sorted) {
    if (lifetimePoints >= t.minLifetime) {
      return t.name;
    }
  }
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

  const config = await getLoyaltyConfig();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  const expiresAt = new Date(Date.now() + config.pointsExpiryDays * 86_400_000);
  const welcomePts = config.welcomeBonusPoints;

  return prisma.loyaltyAccount.create({
    data: {
      userId,
      tier: resolveTierFromLifetime(welcomePts, config.tiers),
      pointsBalance: welcomePts,
      lifetimePoints: welcomePts,
      referralCode: `TC-${suffix}`,
      transactions: {
        create: {
          type: "WELCOME_BONUS",
          points: welcomePts,
          description: "Welcome to Thrift Culture Membership",
          referenceId: `WELCOME_${userId}`,
          expiresAt,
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

  const configRow = await tx.loyaltyConfig.findUnique({ where: { key: "default" } });
  let tiers = DEFAULT_TIER_RULES;
  if (configRow?.tiersJson) {
    try {
      const parsed = JSON.parse(configRow.tiersJson);
      if (Array.isArray(parsed) && parsed.length > 0) tiers = parsed;
    } catch {}
  }
  const divisor = Math.max(1, configRow?.pointsPerRupeeDivisor ?? 20);
  const expiryDays = Math.max(30, configRow?.pointsExpiryDays ?? 365);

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

  const tierRule = tiers.find((t) => t.name === account!.tier) || TIER_CONFIG[account.tier];
  const multiplier = tierRule.multiplier;
  const earned = Math.max(1, Math.round((params.paidAmount / divisor) * multiplier));
  const nextLifetime = account.lifetimePoints + earned;
  const nextTier = resolveTierFromLifetime(nextLifetime, tiers);
  const expiresAt = new Date(Date.now() + expiryDays * 86_400_000);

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
      expiresAt,
    },
  });

  await tx.order.update({
    where: { id: params.orderId },
    data: { loyaltyPointsEarned: earned },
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
        const rewardPts = configRow?.referralRewardPoints ?? pendingReferral.rewardPoints;
        const nextRefLife = referrerAcc.lifetimePoints + rewardPts;
        await tx.loyaltyAccount.update({
          where: { id: referrerAcc.id },
          data: {
            pointsBalance: { increment: rewardPts },
            lifetimePoints: nextRefLife,
            tier: resolveTierFromLifetime(nextRefLife, tiers),
          },
        });
        await tx.loyaltyTransaction.create({
          data: {
            accountId: referrerAcc.id,
            type: "REFERRAL_BONUS",
            points: rewardPts,
            description: `Referral bonus credited for order ${params.orderNumber}`,
            referenceId: refBonusKey,
            expiresAt,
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

export async function reverseOrderLoyaltyTx(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    orderId: string;
    orderNumber: string;
    reason: string;
  }
): Promise<{ reversedEarned: number; restoredRedeemed: number }> {
  const account = await tx.loyaltyAccount.findUnique({
    where: { userId: params.userId },
  });
  if (!account) return { reversedEarned: 0, restoredRedeemed: 0 };

  const configRow = await tx.loyaltyConfig.findUnique({ where: { key: "default" } });
  let tiers = DEFAULT_TIER_RULES;
  if (configRow?.tiersJson) {
    try {
      const parsed = JSON.parse(configRow.tiersJson);
      if (Array.isArray(parsed) && parsed.length > 0) tiers = parsed;
    } catch {}
  }

  let reversedEarned = 0;
  let restoredRedeemed = 0;
  let currentBalance = account.pointsBalance;
  let currentLifetime = account.lifetimePoints;

  // 1. Reverse purchase points earned on this order (idempotent)
  const earnTx = await tx.loyaltyTransaction.findUnique({
    where: { referenceId: `ORDER_EARN_${params.orderId}` },
  });
  const alreadyReversed = await tx.loyaltyTransaction.findUnique({
    where: { referenceId: `ORDER_REVERSE_EARN_${params.orderId}` },
  });
  if (earnTx && earnTx.points > 0 && !alreadyReversed) {
    const deduct = earnTx.points;
    currentBalance = Math.max(0, currentBalance - deduct);
    currentLifetime = Math.max(0, currentLifetime - deduct);
    reversedEarned = deduct;
    await tx.loyaltyTransaction.create({
      data: {
        accountId: account.id,
        type: "REFUND_REVERSAL",
        points: -deduct,
        description: `Reversed ${deduct} earned points on ${params.orderNumber} (${params.reason})`,
        referenceId: `ORDER_REVERSE_EARN_${params.orderId}`,
      },
    });
  }

  // 2. Restore redeemed points if the order was refunded/cancelled (idempotent)
  const redeemTx = await tx.loyaltyTransaction.findUnique({
    where: { referenceId: `ORDER_REDEEM_${params.orderId}` },
  });
  const alreadyRestored = await tx.loyaltyTransaction.findUnique({
    where: { referenceId: `ORDER_RESTORE_REDEEM_${params.orderId}` },
  });
  if (redeemTx && redeemTx.points < 0 && !alreadyRestored) {
    const restore = Math.abs(redeemTx.points);
    currentBalance += restore;
    restoredRedeemed = restore;
    await tx.loyaltyTransaction.create({
      data: {
        accountId: account.id,
        type: "REDEEM_RESTORE",
        points: restore,
        description: `Restored ${restore} redeemed points on ${params.orderNumber} (${params.reason})`,
        referenceId: `ORDER_RESTORE_REDEEM_${params.orderId}`,
      },
    });
  }

  if (reversedEarned > 0 || restoredRedeemed > 0) {
    await tx.loyaltyAccount.update({
      where: { id: account.id },
      data: {
        pointsBalance: currentBalance,
        lifetimePoints: currentLifetime,
        tier: resolveTierFromLifetime(currentLifetime, tiers),
      },
    });
  }

  return { reversedEarned, restoredRedeemed };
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
  if (params.pointsRequested <= 0 || params.maxAllowedDiscount <= 0) {
    return { pointsUsed: 0, discountAmount: 0 };
  }
  const account = await tx.loyaltyAccount.findUnique({
    where: { userId: params.userId },
  });
  if (!account || account.pointsBalance <= 0) {
    return { pointsUsed: 0, discountAmount: 0 };
  }

  const configRow = await tx.loyaltyConfig.findUnique({ where: { key: "default" } });
  const rupeePerPoint = configRow?.rupeePerPoint ?? 1.0;

  const usable = Math.min(
    params.pointsRequested,
    account.pointsBalance,
    Math.floor(params.maxAllowedDiscount / Math.max(0.1, rupeePerPoint))
  );
  if (usable <= 0) return { pointsUsed: 0, discountAmount: 0 };

  const discountAmount = Math.round(usable * rupeePerPoint);
  await tx.loyaltyAccount.update({
    where: { id: account.id },
    data: { pointsBalance: { decrement: usable } },
  });
  await tx.loyaltyTransaction.create({
    data: {
      accountId: account.id,
      type: "REDEEM_ORDER",
      points: -usable,
      description: `Redeemed ${usable} points (₹${discountAmount}) on order ${params.orderNumber}`,
      referenceId: `ORDER_REDEEM_${params.orderId}`,
    },
  });

  return { pointsUsed: usable, discountAmount };
}

export async function redeemPointsTx(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    orderId: string;
    orderNumber: string;
    pointsToUse: number;
  }
): Promise<{ pointsUsed: number; discountInr: number }> {
  if (params.pointsToUse <= 0) return { pointsUsed: 0, discountInr: 0 };
  const account = await tx.loyaltyAccount.findUnique({
    where: { userId: params.userId },
  });
  if (!account || account.pointsBalance <= 0) {
    return { pointsUsed: 0, discountInr: 0 };
  }

  const configRow = await tx.loyaltyConfig.findUnique({ where: { key: "default" } });
  const rupeePerPoint = configRow?.rupeePerPoint ?? 1.0;

  const usable = Math.min(params.pointsToUse, account.pointsBalance);
  const discountInr = Math.round(usable * rupeePerPoint);
  await tx.loyaltyAccount.update({
    where: { id: account.id },
    data: { pointsBalance: { decrement: usable } },
  });
  await tx.loyaltyTransaction.create({
    data: {
      accountId: account.id,
      type: "REDEEM_ORDER",
      points: -usable,
      description: `Redeemed ${usable} points (₹${discountInr}) on order ${params.orderNumber}`,
      referenceId: `ORDER_REDEEM_${params.orderId}`,
    },
  });

  return { pointsUsed: usable, discountInr };
}

export async function issueRewardVoucher(userId: string, pointsCost: number) {
  if (pointsCost < 100) {
    throw new Error("Minimum 100 points required to generate a voucher.");
  }

  const config = await getLoyaltyConfig();
  const discountAmount = Math.round(pointsCost * config.rupeePerPoint);
  const code = `TC-VOUCH-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const expiresAt = new Date(Date.now() + 90 * 86_400_000);

  return prisma.$transaction(async (tx) => {
    const account = await tx.loyaltyAccount.findUnique({ where: { userId } });
    if (!account || account.pointsBalance < pointsCost) {
      throw new Error("Insufficient points balance for this reward voucher.");
    }

    await tx.loyaltyAccount.update({
      where: { id: account.id },
      data: { pointsBalance: { decrement: pointsCost } },
    });

    await tx.loyaltyTransaction.create({
      data: {
        accountId: account.id,
        type: "REDEEM_VOUCHER",
        points: -pointsCost,
        description: `Exchanged ${pointsCost} points for ₹${discountAmount} voucher (${code})`,
        referenceId: `VOUCHER_${code}`,
      },
    });

    return tx.rewardVoucher.create({
      data: {
        userId,
        code,
        pointsCost,
        discountAmount,
        minOrderAmount: discountAmount * 2,
        expiresAt,
      },
    });
  });
}

export async function expireOverdueLoyaltyPoints() {
  const now = new Date();
  const expiredCandidates = await prisma.loyaltyTransaction.findMany({
    where: {
      points: { gt: 0 },
      expiresAt: { lte: now },
    },
    include: { account: true },
    take: 50,
  });

  let expiredAccounts = 0;
  let totalPointsExpired = 0;

  for (const txRow of expiredCandidates) {
    const expireRef = `EXPIRE_${txRow.id}`;
    const already = await prisma.loyaltyTransaction.findUnique({
      where: { referenceId: expireRef },
    });
    if (already || txRow.account.pointsBalance <= 0) continue;

    const toDeduct = Math.min(txRow.points, txRow.account.pointsBalance);
    if (toDeduct <= 0) continue;

    await prisma.$transaction(async (tx) => {
      const freshAcc = await tx.loyaltyAccount.findUnique({
        where: { id: txRow.accountId },
      });
      if (!freshAcc || freshAcc.pointsBalance <= 0) return;
      const finalDeduct = Math.min(toDeduct, freshAcc.pointsBalance);

      await tx.loyaltyAccount.update({
        where: { id: freshAcc.id },
        data: { pointsBalance: { decrement: finalDeduct } },
      });
      await tx.loyaltyTransaction.create({
        data: {
          accountId: freshAcc.id,
          type: "EXPIRE_POINTS",
          points: -finalDeduct,
          description: `Expired ${finalDeduct} points earned prior to ${now.toLocaleDateString("en-IN")}`,
          referenceId: expireRef,
        },
      });
      expiredAccounts += 1;
      totalPointsExpired += finalDeduct;
    });
  }

  return { expiredAccounts, totalPointsExpired };
}
