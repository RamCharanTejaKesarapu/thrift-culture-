import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, verifySameOrigin } from "@/lib/auth";
import { addressSchema } from "@/lib/validation";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = addressSchema.parse(body);

    const existing = await prisma.address.findFirst({
      where: { id, userId: user.id },
    });
    if (!existing) return apiError("Address not found", 404);

    if (parsed.isDefault) {
      await prisma.address.updateMany({
        where: { userId: user.id },
        data: { isDefault: false },
      });
    }

    const address = await prisma.address.update({
      where: { id },
      data: { ...parsed, line2: parsed.line2 || null },
    });

    return NextResponse.json({ address });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    const user = await requireUser();
    const { id } = await context.params;

    const existing = await prisma.address.findFirst({
      where: { id, userId: user.id },
    });
    if (!existing) return apiError("Address not found", 404);

    await prisma.address.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
