import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { logAdminAudit } from "@/lib/audit";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    await requireAdmin();
    const experiments = await prisma.experiment.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ experiments });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const admin = await requireAdmin();
    const body = await request.json();

    const key = String(body.key || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_");
    const name = String(body.name || "").trim();
    if (!key || !name) return apiError("Key and name are required", 400);

    const exp = await prisma.experiment.create({
      data: {
        key,
        name,
        description: body.description ? String(body.description) : null,
        variantsJson: JSON.stringify(
          Array.isArray(body.variants) && body.variants.length >= 2
            ? body.variants
            : ["control", "variant_b"]
        ),
        trafficSplit: Number(body.trafficSplit || 50),
        isActive: true,
      },
    });

    await logAdminAudit({
      adminId: admin.id,
      action: "CREATE_EXPERIMENT",
      entityType: "Experiment",
      entityId: exp.id,
      details: { key },
    });

    return NextResponse.json({ experiment: exp }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const admin = await requireAdmin();
    const { id, isActive, winnerVariant } = await request.json();
    if (!id) return apiError("Experiment ID required", 400);

    const exp = await prisma.experiment.update({
      where: { id },
      data: {
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
        ...(winnerVariant !== undefined
          ? { winnerVariant: winnerVariant || null }
          : {}),
      },
    });

    await logAdminAudit({
      adminId: admin.id,
      action: "UPDATE_EXPERIMENT",
      entityType: "Experiment",
      entityId: id,
      details: { isActive, winnerVariant },
    });

    return NextResponse.json({ experiment: exp });
  } catch (err) {
    return handleApiError(err);
  }
}
