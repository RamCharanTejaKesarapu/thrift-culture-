import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { bannerAdminSchema } from "@/lib/validation";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    await requireAdmin();
    const banners = await prisma.siteBanner.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });
    return NextResponse.json({ banners });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    await requireAdmin();
    const body = await request.json();
    const parsed = bannerAdminSchema.parse(body);

    const banner = await prisma.siteBanner.create({
      data: {
        title: parsed.title,
        subtitle: parsed.subtitle || null,
        badgeText: parsed.badgeText || null,
        ctaText: parsed.ctaText || null,
        ctaLink: parsed.ctaLink || null,
        imageUrl: parsed.imageUrl || null,
        placement: parsed.placement,
        theme: parsed.theme,
        sortOrder: parsed.sortOrder,
        isActive: parsed.isActive,
      },
    });
    return NextResponse.json({ banner }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    await requireAdmin();
    const body = await request.json();
    const { id, ...rest } = body;
    if (!id) return apiError("Banner ID required", 400);

    const banner = await prisma.siteBanner.update({
      where: { id },
      data: {
        ...(rest.title !== undefined ? { title: String(rest.title) } : {}),
        ...(rest.subtitle !== undefined ? { subtitle: rest.subtitle || null } : {}),
        ...(rest.badgeText !== undefined ? { badgeText: rest.badgeText || null } : {}),
        ...(rest.ctaText !== undefined ? { ctaText: rest.ctaText || null } : {}),
        ...(rest.ctaLink !== undefined ? { ctaLink: rest.ctaLink || null } : {}),
        ...(rest.imageUrl !== undefined ? { imageUrl: rest.imageUrl || null } : {}),
        ...(rest.theme !== undefined ? { theme: rest.theme } : {}),
        ...(rest.sortOrder !== undefined ? { sortOrder: Number(rest.sortOrder) } : {}),
        ...(rest.isActive !== undefined ? { isActive: Boolean(rest.isActive) } : {}),
      },
    });
    return NextResponse.json({ banner });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return apiError("Banner ID required", 400);

    await prisma.siteBanner.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
