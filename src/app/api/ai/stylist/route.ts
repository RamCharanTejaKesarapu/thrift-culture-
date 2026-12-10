import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { runStylistQuery, type StylistHistoryTurn } from "@/lib/ai";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getSystemSettings } from "@/lib/settings";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function POST(request: Request) {
  try {
    const settings = await getSystemSettings();
    const ip = getClientIp(request);
    const rl = checkRateLimit(
      `ai-stylist:${ip}`,
      Math.max(5, settings.stylistRateLimitPerMin),
      60_000
    );
    if (!rl.allowed) {
      return apiError("Stylist rate limit reached. Please pause briefly.", 429);
    }

    const user = await getCurrentUser();
    const body = await request.json();
    const message = String(body.message || "").trim();
    if (!message) {
      return apiError("Tell the stylist what you're looking for", 400);
    }

    const history: StylistHistoryTurn[] = Array.isArray(body.history)
      ? body.history
          .slice(-6)
          .map((h: { role?: string; text?: string }) => ({
            role: h.role === "assistant" ? "assistant" : "user",
            text: String(h.text || "").slice(0, 500),
          }))
      : [];

    const result = await runStylistQuery({
      message,
      history,
      budget: body.budget ? Number(body.budget) : undefined,
      occasion: body.occasion ? String(body.occasion) : undefined,
      gender: body.gender ? String(body.gender) : undefined,
      selectedSize: body.selectedSize ? String(body.selectedSize) : undefined,
      selectedProductId: body.selectedProductId
        ? String(body.selectedProductId)
        : undefined,
      userId: user?.id ?? null,
    });

    const { searchParams } = new URL(request.url);
    const wantsStream =
      searchParams.get("stream") === "1" ||
      body.stream === true ||
      request.headers.get("accept")?.includes("text/event-stream");

    if (wantsStream) {
      const encoder = new TextEncoder();
      const words = result.reply.split(/(\s+)/);
      const stream = new ReadableStream({
        async start(controller) {
          try {
            for (let i = 0; i < words.length; i += 4) {
              const chunk = words.slice(i, i + 4).join("");
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: "chunk", text: chunk })}\n\n`)
              );
              await new Promise((r) => setTimeout(r, 15));
            }
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: "done", payload: result })}\n\n`)
            );
            controller.close();
          } catch (e) {
            controller.error(e);
          }
        },
      });
      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof Error && err.message.includes("disabled")) {
      return apiError(err.message, 503);
    }
    return handleApiError(err);
  }
}
