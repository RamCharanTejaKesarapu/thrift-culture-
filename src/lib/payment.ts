import crypto from "crypto";

export function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  );
}

function getSandboxSecret(): string {
  return (
    process.env.JWT_SECRET ||
    "thrift-culture-dev-fallback-secret-change-in-production-32chars"
  );
}

export interface GatewayOrderResult {
  provider: "RAZORPAY" | "SANDBOX";
  providerOrderId: string;
  amount: number; // in rupees
  amountPaise: number;
  currency: string;
  keyId: string | null;
  sandboxSignatureSeed?: string;
}

export async function createGatewayOrder(params: {
  amountInr: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<GatewayOrderResult> {
  const amountPaise = Math.round(params.amountInr * 100);

  if (isRazorpayConfigured()) {
    const auth = Buffer.from(
      `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
    ).toString("base64");

    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: params.receipt,
        notes: params.notes || {},
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.error?.description || "Failed to create Razorpay order");
    }

    return {
      provider: "RAZORPAY",
      providerOrderId: data.id,
      amount: params.amountInr,
      amountPaise: data.amount,
      currency: data.currency || "INR",
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID || null,
    };
  }

  // Explicit Local Sandbox Gateway (cryptographically signed with HMAC so verification still enforces integrity)
  const providerOrderId = `order_tc_sbx_${crypto.randomBytes(8).toString("hex")}`;
  return {
    provider: "SANDBOX",
    providerOrderId,
    amount: params.amountInr,
    amountPaise,
    currency: "INR",
    keyId: null,
  };
}

export function generateSandboxSignature(
  providerOrderId: string,
  providerPaymentId: string
): string {
  return crypto
    .createHmac("sha256", getSandboxSecret())
    .update(`${providerOrderId}|${providerPaymentId}`)
    .digest("hex");
}

export function verifyGatewaySignature(params: {
  provider: string;
  providerOrderId: string;
  providerPaymentId: string;
  signature: string;
}): boolean {
  if (params.provider === "RAZORPAY" && process.env.RAZORPAY_KEY_SECRET) {
    const expected = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${params.providerOrderId}|${params.providerPaymentId}`)
      .digest("hex");
    return timingSafeEqualHex(expected, params.signature);
  }

  if (params.provider === "SANDBOX") {
    const expected = generateSandboxSignature(
      params.providerOrderId,
      params.providerPaymentId
    );
    return timingSafeEqualHex(expected, params.signature);
  }

  return false;
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string
): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET || getSandboxSecret();
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  return timingSafeEqualHex(expected, signature);
}

export async function initiateGatewayRefund(params: {
  provider: string;
  providerPaymentId: string;
  amountInr: number;
  notes?: Record<string, string>;
}): Promise<{ refundId: string; status: string }> {
  if (params.provider === "RAZORPAY" && isRazorpayConfigured()) {
    const auth = Buffer.from(
      `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
    ).toString("base64");

    const response = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(params.providerPaymentId)}/refund`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: Math.round(params.amountInr * 100),
          notes: params.notes || {},
        }),
      }
    );

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.error?.description || "Razorpay refund failed");
    }

    return {
      refundId: data.id,
      status: data.status || "processed",
    };
  }

  return {
    refundId: `rfnd_tc_sbx_${crypto.randomBytes(7).toString("hex")}`,
    status: "processed",
  };
}

function timingSafeEqualHex(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, "utf8");
    const bufB = Buffer.from(b, "utf8");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}
