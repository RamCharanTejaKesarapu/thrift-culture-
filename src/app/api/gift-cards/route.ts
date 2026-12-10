import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, verifySameOrigin } from "@/lib/auth";
import { checkGiftCardBalance, issueGiftCard } from "@/lib/gift-cards";
import { giftCardPurchaseSchema } from "@/lib/validation";
import { apiError, handleApiError } from "@/lib/api-utils";
import { sendGiftCardEmail } from "@/lib/email";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get("code")?.trim();

    if (code) {
      const gc = await checkGiftCardBalance(code);
      return NextResponse.json({
        giftCard: {
          code: gc.code,
          currentBalance: gc.currentBalance,
          initialBalance: gc.initialBalance,
          currency: gc.currency,
          expiresAt: gc.expiresAt,
          recipientName: gc.recipientName,
        },
      });
    }

    const user = await requireUser();
    const cards = await prisma.giftCard.findMany({
      where: {
        OR: [{ purchasedById: user.id }, { recipientEmail: user.email }],
      },
      orderBy: { createdAt: "desc" },
      include: { transactions: { orderBy: { createdAt: "desc" } } },
    });

    return NextResponse.json({ giftCards: cards });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();
    const body = await request.json();

    if (body.action === "CHECK_BALANCE" && body.code) {
      const gc = await checkGiftCardBalance(String(body.code));
      return NextResponse.json({
        giftCard: {
          code: gc.code,
          currentBalance: gc.currentBalance,
          initialBalance: gc.initialBalance,
          expiresAt: gc.expiresAt,
        },
      });
    }

    const parsed = giftCardPurchaseSchema.parse(body);
    const giftCard = await issueGiftCard({
      amount: parsed.amount,
      recipientEmail: parsed.recipientEmail,
      recipientName: parsed.recipientName,
      senderName: parsed.senderName,
      message: parsed.message,
      purchasedById: user.id,
    });

    await sendGiftCardEmail({
      to: giftCard.recipientEmail,
      recipientName: giftCard.recipientName,
      senderName: giftCard.senderName,
      code: giftCard.code,
      amount: giftCard.initialBalance,
      message: giftCard.message,
    });

    return NextResponse.json({ giftCard }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
