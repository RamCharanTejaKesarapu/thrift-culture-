import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { getLoyaltyConfig } from "@/lib/settings";
import { logAdminAudit } from "@/lib/audit";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    await requireAdmin();
    const [config, vouchers] = await Promise.all([
      getLoyaltyConfig(),
      prisma.rewardVoucher.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
        include: { user: { select: { name: true, email: true } } },
      }),
    ]);
    return NextResponse.json({ config, vouchers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const admin = await requireAdmin();
    const body = await request.json();

    await getLoyaltyConfig();

    const updated = await prisma.loyaltyConfig.update({
      where: { key: "default" },
      data: {
        ...(body.pointsPerRupeeDivisor !== undefined
          ? { pointsPerRupeeDivisor: Math.max(1, Number(body.pointsPerRupeeDivisor)) }
          : {}),
        ...(body.rupeePerPoint !== undefined
          ? { rupeePerPoint: Math.max(0.1, Number(body.rupeePerPoint)) }
          : {}),
        ...(body.pointsExpiryDays !== undefined
          ? { pointsExpiryDays: Math.max(30, Number(body.pointsExpiryDays)) }
          : {}),
        ...(body.welcomeBonusPoints !== undefined
          ? { welcomeBonusPoints: Math.max(0, Number(body.welcomeBonusPoints)) }
          : {}),
        ...(body.referralRewardPoints !== undefined
          ? { referralRewardPoints: Math.max(0, Number(body.referralRewardPoints)) }
          : {}),
        ...(Array.isArray(body.tiers) ? { tiersJson: JSON.stringify(body.tiers) } : {}),
      },
    });

    await logAdminAudit({
      adminId: admin.id,
      action: "UPDATE_LOYALTY_CONFIG",
      entityType: "LoyaltyConfig",
      entityId: "default",
      details: body,
    });

    return NextResponse.json({ config: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
