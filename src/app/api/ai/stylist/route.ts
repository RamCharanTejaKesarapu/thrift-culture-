import { NextResponse } from "next/server";
import { runStylistQuery } from "@/lib/ai";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`ai-stylist:${ip}`, 25, 60_000);
    if (!rl.allowed) {
      return apiError("Stylist rate limit reached. Please pause briefly.", 429);
    }

    const body = await request.json();
    const message = String(body.message || "").trim();
    if (!message) {
      return apiError("Tell the stylist what you're looking for", 400);
    }

    const result = await runStylistQuery({
      message,
      budget: body.budget ? Number(body.budget) : undefined,
      occasion: body.occasion ? String(body.occasion) : undefined,
      gender: body.gender ? String(body.gender) : undefined,
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
