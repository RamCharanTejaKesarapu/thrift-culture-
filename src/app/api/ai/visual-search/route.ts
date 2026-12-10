import { NextResponse } from "next/server";
import { runVisualSearch } from "@/lib/ai";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { apiError, handleApiError } from "@/lib/api-utils";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`ai-visual:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return apiError("Too many visual searches. Please wait briefly.", 429);
    }

    const contentType = request.headers.get("content-type") || "";
    let dominantHex: string | undefined;
    let keywords: string | undefined;
    let imageBase64: string | undefined;
    let mimeType: string | undefined;

    if (contentType.includes("multipart/form-data")) {
      const fd = await request.formData();
      dominantHex = String(fd.get("dominantHex") || "").trim() || undefined;
      keywords = String(fd.get("keywords") || "").trim() || undefined;
      const file = fd.get("file");
      if (file instanceof File && file.size > 0) {
        if (file.size > 5 * 1024 * 1024) {
          return apiError("Image must be under 5 MB", 400);
        }
        mimeType = file.type;
        const buf = Buffer.from(await file.arrayBuffer());
        imageBase64 = buf.toString("base64");
        keywords = `${keywords || ""} ${file.name.replace(/[-_.]/g, " ")}`.trim();
      }
    } else {
      const body = await request.json();
      dominantHex = body.dominantHex;
      keywords = body.keywords;
      imageBase64 = body.imageBase64;
      mimeType = body.mimeType;
    }

    const result = await runVisualSearch({
      dominantHex,
      keywords,
      imageBase64,
      mimeType,
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
