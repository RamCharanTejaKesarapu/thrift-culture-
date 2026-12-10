import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getAdvancedAdminAnalytics } from "@/lib/analytics";
import { handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    await requireAdmin();
    const analytics = await getAdvancedAdminAnalytics();
    return NextResponse.json(analytics);
  } catch (err) {
    return handleApiError(err);
  }
}
