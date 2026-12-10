import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export function generateGiftCardCode(): string {
  const partA = crypto.randomBytes(2).toString("hex").toUpperCase();
  const partB = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `TC-GIFT-${partA}-${partB}`;
}

export async function issueGiftCard(params: {
  amount: number;
  recipientEmail: string;
  recipientName: string;
  senderName: string;
  message?: string;
  purchasedById?: string | null;
}) {
  const code = generateGiftCardCode();
  const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

  return prisma.giftCard.create({
    data: {
      code,
      initialBalance: params.amount,
      currentBalance: params.amount,
      currency: "INR",
      recipientEmail: params.recipientEmail.toLowerCase(),
      recipientName: params.recipientName,
      senderName: params.senderName,
      message: params.message || null,
      purchasedById: params.purchasedById ?? null,
      isActive: true,
      expiresAt,
      transactions: {
        create: {
          type: "ISSUE",
          amount: params.amount,
          balanceAfter: params.amount,
        },
      },
    },
    include: { transactions: true },
  });
}

export async function checkGiftCardBalance(code: string) {
  const clean = code.trim().toUpperCase();
  const gc = await prisma.giftCard.findUnique({
    where: { code: clean },
    include: { transactions: { orderBy: { createdAt: "desc" }, take: 10 } },
  });
  if (!gc || !gc.isActive) {
    throw new Error("Gift card not found or inactive");
  }
  if (gc.expiresAt && gc.expiresAt < new Date()) {
    throw new Error("Gift card has expired");
  }
  return gc;
}

export async function redeemGiftCardTx(
  tx: Prisma.TransactionClient,
  params: {
    code: string;
    maxApplicableAmount: number;
    orderId: string;
  }
): Promise<{ appliedAmount: number; code: string }> {
  const clean = params.code.trim().toUpperCase();
  const gc = await tx.giftCard.findUnique({ where: { code: clean } });
  if (!gc || !gc.isActive) {
    throw new Error("Invalid or inactive gift card code");
  }
  if (gc.expiresAt && gc.expiresAt < new Date()) {
    throw new Error("Gift card has expired");
  }
  if (gc.currentBalance <= 0) {
    throw new Error("Gift card has zero remaining balance");
  }

  const applied = Math.min(gc.currentBalance, params.maxApplicableAmount);
  if (applied <= 0) return { appliedAmount: 0, code: clean };

  // Conditional atomic update preventing race-condition double spend
  const updated = await tx.giftCard.updateMany({
    where: {
      id: gc.id,
      isActive: true,
      currentBalance: { gte: applied },
    },
    data: {
      currentBalance: { decrement: applied },
    },
  });

  if (updated.count === 0) {
    throw new Error("Gift card balance changed; please try again");
  }

  const balanceAfter = gc.currentBalance - applied;
  await tx.giftCardTransaction.create({
    data: {
      giftCardId: gc.id,
      orderId: params.orderId,
      type: "REDEEM",
      amount: -applied,
      balanceAfter,
    },
  });

  return { appliedAmount: applied, code: clean };
}
