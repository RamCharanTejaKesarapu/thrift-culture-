import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, verifySameOrigin } from "@/lib/auth";
import { fitProfileSchema } from "@/lib/validation";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireUser();
    const record = await prisma.user.findUnique({
      where: { id: user.id },
      select: { fitProfileJson: true, fitConsentAt: true },
    });

    return NextResponse.json({
      profile: record?.fitProfileJson ? JSON.parse(record.fitProfileJson) : null,
      consentAt: record?.fitConsentAt || null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();
    const body = await request.json();
    const parsed = fitProfileSchema.parse(body);

    const payload = {
      heightCm: parsed.heightCm,
      weightKg: parsed.weightKg,
      chestInches: parsed.chestInches,
      waistInches: parsed.waistInches,
      fitPreference: parsed.fitPreference,
    };

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        fitProfileJson: JSON.stringify(payload),
        fitConsentAt: new Date(),
      },
      select: { fitProfileJson: true, fitConsentAt: true },
    });

    return NextResponse.json({
      profile: payload,
      consentAt: updated.fitConsentAt,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();
    await prisma.user.update({
      where: { id: user.id },
      data: { fitProfileJson: null, fitConsentAt: null },
    });
    return NextResponse.json({
      success: true,
      message: "Your saved body measurement profile has been permanently deleted.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
