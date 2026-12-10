import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { resolveTierFromLifetime } from "@/lib/loyalty";
import { logAdminAudit } from "@/lib/audit";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    await requireAdmin();
    const [accounts, referrals, giftCards] = await Promise.all([
      prisma.loyaltyAccount.findMany({
        orderBy: { lifetimePoints: "desc" },
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      }),
      prisma.referral.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          referrer: { select: { name: true, email: true } },
          referee: { select: { name: true, email: true } },
        },
      }),
      prisma.giftCard.findMany({
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({ accounts, referrals, giftCards });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const admin = await requireAdmin();
    const { accountId, pointsDelta, reason } = await request.json();
    const delta = Number(pointsDelta);
    if (!accountId || Number.isNaN(delta) || delta === 0) {
      return apiError("accountId and non-zero pointsDelta are required", 400);
    }

    const acc = await prisma.loyaltyAccount.findUnique({ where: { id: accountId } });
    if (!acc) return apiError("Loyalty account not found", 404);

    const nextBalance = Math.max(0, acc.pointsBalance + delta);
    const nextLife =
      delta > 0 ? acc.lifetimePoints + delta : acc.lifetimePoints;

    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.loyaltyAccount.update({
        where: { id: acc.id },
        data: {
          pointsBalance: nextBalance,
          lifetimePoints: nextLife,
          tier: resolveTierFromLifetime(nextLife),
        },
      });
      await tx.loyaltyTransaction.create({
        data: {
          accountId: acc.id,
          type: "ADMIN_ADJUST",
          points: delta,
          description: String(reason || "Admin loyalty adjustment"),
        },
      });
      return u;
    });

    await logAdminAudit({
      adminId: admin.id,
      action: "ADJUST_LOYALTY_POINTS",
      entityType: "LoyaltyAccount",
      entityId: acc.id,
      details: { pointsDelta: delta, reason },
    });

    return NextResponse.json({ account: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
