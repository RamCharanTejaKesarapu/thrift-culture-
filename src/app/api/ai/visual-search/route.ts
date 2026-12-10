import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { runVisualSearch } from "@/lib/ai";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getSystemSettings } from "@/lib/settings";
import { apiError, handleApiError } from "@/lib/api-utils";

const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

function hasValidImageMagicBytes(buf: Buffer): boolean {
  if (buf.length < 4) return false;
  // JPEG FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  // GIF 47 49 46
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return true;
  // WEBP RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return true;
  }
  return false;
}

export async function POST(request: Request) {
  try {
    const settings = await getSystemSettings();
    const ip = getClientIp(request);
    const rl = checkRateLimit(
      `ai-visual:${ip}`,
      Math.max(3, settings.visualRateLimitPerMin),
      60_000
    );
    if (!rl.allowed) {
      return apiError("Too many visual searches. Please wait briefly.", 429);
    }

    const user = await getCurrentUser();
    const contentType = request.headers.get("content-type") || "";
    let dominantHex: string | undefined;
    let keywords: string | undefined;
    let imageBase64: string | undefined;
    let mimeType: string | undefined;
    let category: string | undefined;
    let gender: string | undefined;
    let size: string | undefined;
    let maxPrice: number | undefined;
    let inStockOnly = true;

    if (contentType.includes("multipart/form-data")) {
      const fd = await request.formData();
      dominantHex = String(fd.get("dominantHex") || "").trim() || undefined;
      keywords = String(fd.get("keywords") || "").trim() || undefined;
      category = String(fd.get("category") || "").trim() || undefined;
      gender = String(fd.get("gender") || "").trim() || undefined;
      size = String(fd.get("size") || "").trim() || undefined;
      maxPrice = fd.get("maxPrice") ? Number(fd.get("maxPrice")) : undefined;
      inStockOnly = fd.get("inStockOnly") !== "false";

      const file = fd.get("file");
      if (file instanceof File && file.size > 0) {
        if (file.size > 5 * 1024 * 1024) {
          return apiError("Image must be under 5 MB", 400);
        }
        mimeType = file.type;
        if (!ALLOWED_IMAGE_MIME.has(mimeType.toLowerCase())) {
          return apiError("Unsupported image format. Upload JPEG, PNG, WebP, or GIF.", 400);
        }
        // Zero-retention privacy check: inspect header bytes strictly in-memory; never write to disk
        const buf = Buffer.from(await file.arrayBuffer());
        if (!hasValidImageMagicBytes(buf)) {
          return apiError("Invalid or corrupted image file signature.", 400);
        }
        imageBase64 = buf.toString("base64");
        keywords = `${keywords || ""} ${file.name.replace(/[-_.]/g, " ")}`.trim();
      }
    } else {
      const body = await request.json();
      dominantHex = body.dominantHex;
      keywords = body.keywords;
      imageBase64 = body.imageBase64;
      mimeType = body.mimeType;
      category = body.category;
      gender = body.gender;
      size = body.size;
      maxPrice = body.maxPrice ? Number(body.maxPrice) : undefined;
      inStockOnly = body.inStockOnly !== false;
    }

    const result = await runVisualSearch({
      dominantHex,
      keywords,
      imageBase64,
      mimeType,
      category,
      gender,
      size,
      maxPrice,
      inStockOnly,
      userId: user?.id ?? null,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof Error && err.message.includes("disabled")) {
      return apiError(err.message, 503);
    }
    if (err instanceof Error && err.message.includes("Unsupported image")) {
      return apiError(err.message, 400);
    }
    return handleApiError(err);
  }
}
