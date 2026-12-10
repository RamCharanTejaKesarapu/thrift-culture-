import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { CART_COOKIE, getCurrentUser } from "@/lib/auth";
import { getPersonalizedRecommendations } from "@/lib/ai";
import { handleApiError } from "@/lib/api-utils";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = Math.min(12, Math.max(1, Number(searchParams.get("limit") || 6)));
    const user = await getCurrentUser();
    const cookieStore = await cookies();
    const sessionId = cookieStore.get(CART_COOKIE)?.value || null;

    const result = await getPersonalizedRecommendations({
      userId: user?.id ?? null,
      sessionId,
      limit,
    });

    return NextResponse.json({
      personalized: result.personalized,
      preferences: result.preferences,
      products: result.products,
      sections: result.sections,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
