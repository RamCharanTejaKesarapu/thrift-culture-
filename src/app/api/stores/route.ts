import { NextResponse } from "next/server";
import { getStoresWithAvailability } from "@/lib/stores";
import { handleApiError } from "@/lib/api-utils";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const city = searchParams.get("city")?.trim() || undefined;
    const productId = searchParams.get("productId")?.trim() || undefined;
    const variantId = searchParams.get("variantId")?.trim() || undefined;

    const result = await getStoresWithAvailability({
      city,
      productId,
      variantId,
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
