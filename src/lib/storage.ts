import crypto from "crypto";
import fs from "fs/promises";
import path from "path";

const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export async function uploadProductImage(file: File): Promise<{
  url: string;
  provider: "CLOUDINARY" | "LOCAL";
}> {
  const ext = ALLOWED_MIME_TYPES[file.type];
  if (!ext) {
    throw new Error("Only JPG, PNG, WebP, and AVIF images are allowed");
  }

  if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("Image file size must be between 1 byte and 5 MB");
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Basic magic byte validation for JPEG / PNG / RIFF (WebP)
  if (!hasValidImageSignature(buffer, ext)) {
    throw new Error("Invalid or corrupted image file signature");
  }

  if (isCloudinaryConfigured()) {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME!;
    const apiKey = process.env.CLOUDINARY_API_KEY!;
    const apiSecret = process.env.CLOUDINARY_API_SECRET!;
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = "thrift-culture/products";

    const signaturePayload = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto
      .createHash("sha1")
      .update(signaturePayload)
      .digest("hex");

    const formData = new FormData();
    formData.append(
      "file",
      new Blob([buffer], { type: file.type }),
      `upload.${ext}`
    );
    formData.append("api_key", apiKey);
    formData.append("timestamp", String(timestamp));
    formData.append("folder", folder);
    formData.append("signature", signature);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      {
        method: "POST",
        body: formData,
      }
    );
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || "Cloudinary upload failed");
    }

    return {
      url: data.secure_url,
      provider: "CLOUDINARY",
    };
  }

  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadsDir, { recursive: true });
  const filename = `tc_${Date.now()}_${crypto.randomBytes(6).toString("hex")}.${ext}`;
  const fullPath = path.join(uploadsDir, filename);
  await fs.writeFile(fullPath, buffer);

  return {
    url: `/uploads/${filename}`,
    provider: "LOCAL",
  };
}

function hasValidImageSignature(buf: Buffer, ext: string): boolean {
  if (buf.length < 12) return false;
  if (ext === "jpg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === "png") {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (ext === "webp") {
    return (
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (ext === "avif") {
    return buf.subarray(4, 8).toString("ascii") === "ftyp";
  }
  return false;
}
