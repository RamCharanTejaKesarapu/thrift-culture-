import { NextResponse } from "next/server";
import { requireAdmin, verifySameOrigin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { uploadProductImage } from "@/lib/storage";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) return apiError("Invalid origin", 403);
    await requireAdmin();

    const ip = getClientIp(request);
    const rl = checkRateLimit(`upload:${ip}`, 25, 60_000);
    if (!rl.allowed) return apiError("Too many uploads. Wait briefly.", 429);

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return apiError("Image file field 'file' is required", 400);
    }

    const result = await uploadProductImage(file);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
