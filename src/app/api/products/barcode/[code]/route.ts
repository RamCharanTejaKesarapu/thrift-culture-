import { NextResponse } from "next/server";
import { lookupProductByBarcodeOrSku } from "@/lib/stores";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const product = await lookupProductByBarcodeOrSku(code);
    if (!product) {
      return apiError(`No product matched barcode or SKU "${code}"`, 404);
    }
    return NextResponse.json({ product });
  } catch (err) {
    return handleApiError(err);
  }
}
