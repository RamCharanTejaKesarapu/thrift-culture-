import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, verifySameOrigin } from "@/lib/auth";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireUser();
    const row = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        personalizationEnabled: true,
        analyticsConsent: true,
        preferencesJson: true,
      },
    });
    let prefs: {
      preferredCategories?: string[];
      preferredColors?: string[];
      preferredSizes?: string[];
    } = {};
    if (row?.preferencesJson) {
      try {
        prefs = JSON.parse(row.preferencesJson);
      } catch {}
    }

    return NextResponse.json({
      personalizationEnabled: row?.personalizationEnabled ?? true,
      analyticsConsent: row?.analyticsConsent ?? true,
      preferences: {
        preferredCategories: prefs.preferredCategories || [],
        preferredColors: prefs.preferredColors || [],
        preferredSizes: prefs.preferredSizes || [],
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();
    const body = await request.json();

    const cleanArr = (val: unknown) =>
      Array.isArray(val)
        ? val.map((x) => String(x).trim()).filter(Boolean).slice(0, 12)
        : [];

    const prefsPayload = {
      preferredCategories: cleanArr(body.preferredCategories),
      preferredColors: cleanArr(body.preferredColors),
      preferredSizes: cleanArr(body.preferredSizes),
    };

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(body.personalizationEnabled !== undefined
          ? { personalizationEnabled: Boolean(body.personalizationEnabled) }
          : {}),
        ...(body.analyticsConsent !== undefined
          ? { analyticsConsent: Boolean(body.analyticsConsent) }
          : {}),
        preferencesJson: JSON.stringify(prefsPayload),
      },
      select: {
        personalizationEnabled: true,
        analyticsConsent: true,
        preferencesJson: true,
      },
    });

    return NextResponse.json({
      personalizationEnabled: updated.personalizationEnabled,
      analyticsConsent: updated.analyticsConsent,
      preferences: prefsPayload,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();

    await Promise.all([
      prisma.recentlyViewed.deleteMany({ where: { userId: user.id } }),
      prisma.searchLog.deleteMany({ where: { userId: user.id } }),
    ]);

    return NextResponse.json({
      cleared: true,
      message: "Cleared browsing history and search logs used for recommendations.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
