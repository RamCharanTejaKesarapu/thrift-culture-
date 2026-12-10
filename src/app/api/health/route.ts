import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isRazorpayConfigured } from "@/lib/payment";
import { isCloudinaryConfigured } from "@/lib/storage";
import { isGeminiConfigured } from "@/lib/ai";
import { isExternalStoreErpConfigured } from "@/lib/stores";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const emailMode = process.env.RESEND_API_KEY
      ? "RESEND"
      : process.env.SMTP_HOST
        ? "SMTP"
        : "SANDBOX_OUTBOX";

    return NextResponse.json({
      status: "ok",
      database: "connected",
      integrations: {
        paymentGateway: isRazorpayConfigured() ? "RAZORPAY" : "SANDBOX",
        emailProvider: emailMode,
        imageStorage: isCloudinaryConfigured() ? "CLOUDINARY" : "LOCAL_UPLOADS",
        aiProvider: isGeminiConfigured() ? "GEMINI_API" : "CATALOG_ENGINE",
        storeInventory: isExternalStoreErpConfigured()
          ? "EXTERNAL_ERP"
          : "INTERNAL_POS_LEDGER",
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "error",
        database: "disconnected",
        error: err instanceof Error ? err.message : "Health check failed",
      },
      { status: 500 }
    );
  }
}
