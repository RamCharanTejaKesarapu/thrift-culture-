import crypto from "crypto";
import nodemailer from "nodemailer";
import { prisma } from "./prisma";
import { formatPrice } from "./currency";

export type EmailEventType =
  | "WELCOME"
  | "VERIFICATION"
  | "PASSWORD_RESET"
  | "ORDER_CONFIRMATION"
  | "PAYMENT_CONFIRMATION"
  | "SHIPPING_UPDATE"
  | "DELIVERY_CONFIRMATION"
  | "ORDER_CANCELLATION"
  | "REFUND_UPDATE"
  | "PROMOTIONAL_CAMPAIGN"
  | "BACK_IN_STOCK"
  | "PRICE_DROP"
  | "ABANDONED_CART"
  | "GIFT_CARD"
  | "DAILY_REPORT";

interface SendEmailInput {
  to: string;
  userId?: string | null;
  type: EmailEventType;
  subject: string;
  html: string;
}

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
const FROM_EMAIL =
  process.env.EMAIL_FROM || "Thrift Culture <support@thriftculture.in>";
const UNSUB_SECRET = process.env.JWT_SECRET || "thrift-culture-unsub-fallback";

export function createUnsubscribeToken(email: string): string {
  const clean = email.trim().toLowerCase();
  const payload = Buffer.from(clean, "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", UNSUB_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyUnsubscribeToken(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac("sha256", UNSUB_SECRET).update(payload).digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    return Buffer.from(payload, "base64url").toString("utf8");
  } catch {
    return null;
  }
}

function wrapBrandTemplate(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background:#F5F0E6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0A0A0A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #E5E0D5;">
          <tr>
            <td style="background:#0A0A0A;padding:28px 32px;text-align:center;">
              <div style="color:#F5F0E6;font-size:22px;letter-spacing:0.24em;font-weight:700;">THRIFT CULTURE</div>
              <div style="color:#A3A3A3;font-size:10px;letter-spacing:0.35em;margin-top:6px;">BUY • WEAR • REPEAT</div>
            </td>
          </tr>
          <tr>
            <td style="padding:36px 32px;">
              <h1 style="margin:0 0 16px;font-size:20px;font-weight:600;letter-spacing:0.04em;color:#0A0A0A;">${title}</h1>
              <div style="font-size:14px;line-height:1.65;color:#262626;">${bodyHtml}</div>
            </td>
          </tr>
          <tr>
            <td style="background:#0A0A0A;padding:22px 32px;text-align:center;color:#A3A3A3;font-size:11px;line-height:1.6;">
              <div style="color:#F5F0E6;margin-bottom:4px;">Thrift Culture India · <a href="${APP_URL}" style="color:#F5F0E6;text-decoration:underline;">thriftculture.in</a></div>
              <div>Need help? Reply to <a href="mailto:support@thriftculture.in" style="color:#F5F0E6;">support@thriftculture.in</a></div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function dispatchEmail({
  to,
  userId,
  type,
  subject,
  html,
}: SendEmailInput) {
  let status: "SENT" | "SANDBOX_LOGGED" | "FAILED" = "SANDBOX_LOGGED";
  let provider = "SANDBOX";
  let providerMessageId: string | null = null;
  let errorMessage: string | null = null;

  try {
    if (process.env.RESEND_API_KEY) {
      provider = "RESEND";
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: FROM_EMAIL,
          to: [to],
          subject,
          html,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.message || "Resend API error");
      }
      status = "SENT";
      providerMessageId = data.id || null;
    } else if (
      process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
    ) {
      provider = "SMTP";
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT || 587) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
      const info = await transporter.sendMail({
        from: FROM_EMAIL,
        to,
        subject,
        html,
      });
      status = "SENT";
      providerMessageId = info.messageId || null;
    }
  } catch (err) {
    status = "FAILED";
    errorMessage = err instanceof Error ? err.message : "Email dispatch failed";
  }

  return prisma.emailNotification.create({
    data: {
      userId: userId ?? null,
      toEmail: to,
      type,
      subject,
      htmlBody: html,
      status,
      provider,
      providerMessageId,
      errorMessage,
      sentAt: status === "FAILED" ? null : new Date(),
    },
  });
}

export async function sendWelcomeAndVerificationEmail(params: {
  userId: string;
  to: string;
  name: string;
  verificationToken: string;
}) {
  const verifyUrl = `${APP_URL}/verify-email?token=${encodeURIComponent(params.verificationToken)}`;
  await dispatchEmail({
    to: params.to,
    userId: params.userId,
    type: "WELCOME",
    subject: "Welcome to Thrift Culture — Buy • Wear • Repeat",
    html: wrapBrandTemplate(
      `Welcome, ${params.name}`,
      `<p>Thank you for joining <strong>Thrift Culture</strong>. Explore curated archival drops, minimalist wardrobe staples, and circular fashion crafted for everyday wear.</p>
       <p>Use code <strong>THRIFT10</strong> at checkout for 10% off your first order above ₹1,499.</p>
       <p style="margin-top:24px;"><a href="${APP_URL}/shop" style="display:inline-block;background:#0A0A0A;color:#F5F0E6;padding:12px 24px;text-decoration:none;font-size:12px;letter-spacing:0.15em;font-weight:600;">SHOP NEW ARRIVALS</a></p>`
    ),
  });

  return dispatchEmail({
    to: params.to,
    userId: params.userId,
    type: "VERIFICATION",
    subject: "Verify your Thrift Culture email address",
    html: wrapBrandTemplate(
      "Verify Your Email Address",
      `<p>Hi ${params.name}, please verify your email address to activate full order tracking, wishlist sync, and instant returns.</p>
       <p style="margin:24px 0;"><a href="${verifyUrl}" style="display:inline-block;background:#0A0A0A;color:#F5F0E6;padding:12px 24px;text-decoration:none;font-size:12px;letter-spacing:0.15em;font-weight:600;">VERIFY EMAIL</a></p>
       <p style="font-size:12px;color:#666;">Or copy this link: ${verifyUrl}</p>`
    ),
  });
}

export async function sendPasswordResetEmail(params: {
  userId: string;
  to: string;
  name: string;
  resetToken: string;
}) {
  const resetUrl = `${APP_URL}/reset-password?token=${encodeURIComponent(params.resetToken)}`;
  return dispatchEmail({
    to: params.to,
    userId: params.userId,
    type: "PASSWORD_RESET",
    subject: "Reset your Thrift Culture password",
    html: wrapBrandTemplate(
      "Password Reset Request",
      `<p>Hi ${params.name}, we received a request to reset your password. This link expires in 1 hour.</p>
       <p style="margin:24px 0;"><a href="${resetUrl}" style="display:inline-block;background:#0A0A0A;color:#F5F0E6;padding:12px 24px;text-decoration:none;font-size:12px;letter-spacing:0.15em;font-weight:600;">RESET PASSWORD</a></p>
       <p style="font-size:12px;color:#666;">If you did not request this, you can safely ignore this email.</p>`
    ),
  });
}

export async function sendOrderConfirmationEmail(params: {
  userId: string;
  to: string;
  name: string;
  orderNumber: string;
  totalAmount: number;
  items: { title: string; sizeName: string; colorName: string; quantity: number; totalPrice: number }[];
}) {
  const rows = params.items
    .map(
      (i) =>
        `<tr>
          <td style="padding:8px 0;border-bottom:1px solid #eee;">${i.title} (${i.colorName}, ${i.sizeName}) × ${i.quantity}</td>
          <td align="right" style="padding:8px 0;border-bottom:1px solid #eee;">${formatPrice(i.totalPrice)}</td>
        </tr>`
    )
    .join("");

  return dispatchEmail({
    to: params.to,
    userId: params.userId,
    type: "ORDER_CONFIRMATION",
    subject: `Order Confirmed — ${params.orderNumber}`,
    html: wrapBrandTemplate(
      `Order ${params.orderNumber} Confirmed`,
      `<p>Hi ${params.name}, thank you for shopping with Thrift Culture. Your order is confirmed and being prepared for dispatch.</p>
       <table width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;font-size:13px;">${rows}
         <tr>
           <td style="padding:12px 0;font-weight:700;">Total</td>
           <td align="right" style="padding:12px 0;font-weight:700;">${formatPrice(params.totalAmount)}</td>
         </tr>
       </table>
       <p style="margin-top:20px;"><a href="${APP_URL}/orders/${params.orderNumber}" style="display:inline-block;background:#0A0A0A;color:#F5F0E6;padding:12px 24px;text-decoration:none;font-size:12px;letter-spacing:0.15em;font-weight:600;">TRACK ORDER</a></p>`
    ),
  });
}

export async function sendPaymentConfirmationEmail(params: {
  userId: string;
  to: string;
  name: string;
  orderNumber: string;
  paymentId: string;
  amount: number;
  method: string;
}) {
  return dispatchEmail({
    to: params.to,
    userId: params.userId,
    type: "PAYMENT_CONFIRMATION",
    subject: `Payment Receipt — ${params.orderNumber}`,
    html: wrapBrandTemplate(
      "Payment Received",
      `<p>Hi ${params.name}, we received your payment of <strong>${formatPrice(params.amount)}</strong> via <strong>${params.method}</strong>.</p>
       <p>Order Number: <strong>${params.orderNumber}</strong><br/>Transaction Reference: <strong>${params.paymentId}</strong></p>`
    ),
  });
}

export async function sendOrderStatusEmail(params: {
  userId: string;
  to: string;
  name: string;
  orderNumber: string;
  status: string;
  trackingNumber?: string | null;
  courierName?: string | null;
}) {
  const typeMap: Record<string, { type: EmailEventType; subject: string; heading: string; message: string }> = {
    SHIPPED: {
      type: "SHIPPING_UPDATE",
      subject: `Your Order ${params.orderNumber} Has Shipped`,
      heading: "Your Order Is On The Way",
      message: `Great news! Order <strong>${params.orderNumber}</strong> has been dispatched${params.courierName ? ` via <strong>${params.courierName}</strong>` : ""}${params.trackingNumber ? ` (Tracking ID: <strong>${params.trackingNumber}</strong>)` : ""}.`,
    },
    DELIVERED: {
      type: "DELIVERY_CONFIRMATION",
      subject: `Order ${params.orderNumber} Delivered`,
      heading: "Delivered — Enjoy Your Pieces",
      message: `Your order <strong>${params.orderNumber}</strong> has been marked as delivered. Thank you for choosing circular fashion with Thrift Culture.`,
    },
    CANCELLED: {
      type: "ORDER_CANCELLATION",
      subject: `Order ${params.orderNumber} Cancelled`,
      heading: "Order Cancelled",
      message: `Your order <strong>${params.orderNumber}</strong> has been cancelled. If you paid online, a refund will be processed within 5–7 business days.`,
    },
    REFUNDED: {
      type: "REFUND_UPDATE",
      subject: `Refund Processed — ${params.orderNumber}`,
      heading: "Refund Initiated",
      message: `A refund for order <strong>${params.orderNumber}</strong> has been initiated to your original payment method.`,
    },
  };

  const config = typeMap[params.status] || {
    type: "SHIPPING_UPDATE" as EmailEventType,
    subject: `Order ${params.orderNumber} Status Update: ${params.status}`,
    heading: `Order Status: ${params.status}`,
    message: `Your order <strong>${params.orderNumber}</strong> has been updated to <strong>${params.status}</strong>.`,
  };

  return dispatchEmail({
    to: params.to,
    userId: params.userId,
    type: config.type,
    subject: config.subject,
    html: wrapBrandTemplate(
      config.heading,
      `<p>Hi ${params.name},</p><p>${config.message}</p>
       <p style="margin-top:20px;"><a href="${APP_URL}/orders/${params.orderNumber}" style="display:inline-block;background:#0A0A0A;color:#F5F0E6;padding:12px 24px;text-decoration:none;font-size:12px;letter-spacing:0.15em;font-weight:600;">VIEW ORDER STATUS</a></p>`
    ),
  });
}

export async function sendPromotionalEmail(params: {
  to: string;
  userId?: string | null;
  subject: string;
  headline: string;
  bodyText: string;
  ctaText?: string;
  ctaPath?: string;
}) {
  const unsubUrl = `${APP_URL}/api/notifications/unsubscribe?token=${encodeURIComponent(
    createUnsubscribeToken(params.to)
  )}`;
  return dispatchEmail({
    to: params.to,
    userId: params.userId ?? null,
    type: "PROMOTIONAL_CAMPAIGN",
    subject: params.subject,
    html: wrapBrandTemplate(
      params.headline,
      `<p>${params.bodyText}</p>
       <p style="margin-top:24px;"><a href="${APP_URL}${params.ctaPath || "/shop"}" style="display:inline-block;background:#E50010;color:#FFFFFF;padding:12px 24px;text-decoration:none;font-size:12px;letter-spacing:0.15em;font-weight:600;">${params.ctaText || "EXPLORE DROP"}</a></p>
       <p style="margin-top:28px;font-size:11px;color:#737373;">Don&apos;t want promotional emails? <a href="${unsubUrl}" style="color:#0A0A0A;text-decoration:underline;">Unsubscribe instantly</a>.</p>`
    ),
  });
}

export async function sendProductAlertEmail(params: {
  to: string;
  userId?: string | null;
  alertType: "BACK_IN_STOCK" | "PRICE_DROP";
  productTitle: string;
  productSlug: string;
  price: number;
  note?: string;
}) {
  const isPrice = params.alertType === "PRICE_DROP";
  const unsubUrl = `${APP_URL}/api/notifications/unsubscribe?token=${encodeURIComponent(
    createUnsubscribeToken(params.to)
  )}`;
  return dispatchEmail({
    to: params.to,
    userId: params.userId ?? null,
    type: params.alertType,
    subject: isPrice
      ? `Price Drop Alert: ${params.productTitle} is now ${formatPrice(params.price)}`
      : `Back in Stock: ${params.productTitle}`,
    html: wrapBrandTemplate(
      isPrice ? "Your Saved Piece Dropped in Price" : "Your Requested Size Is Back",
      `<p><strong>${params.productTitle}</strong> is currently available at <strong>${formatPrice(params.price)}</strong>.</p>
       ${params.note ? `<p>${params.note}</p>` : ""}
       <p style="margin-top:24px;"><a href="${APP_URL}/product/${params.productSlug}" style="display:inline-block;background:#0A0A0A;color:#F5F0E6;padding:12px 24px;text-decoration:none;font-size:12px;letter-spacing:0.15em;font-weight:600;">SHOP NOW</a></p>
       <p style="margin-top:24px;font-size:11px;color:#737373;"><a href="${unsubUrl}" style="color:#0A0A0A;text-decoration:underline;">Manage alert preferences / Unsubscribe</a></p>`
    ),
  });
}

export async function sendAbandonedCartEmail(params: {
  to: string;
  userId?: string | null;
  name: string;
  itemCount: number;
  cartValue: number;
}) {
  const unsubUrl = `${APP_URL}/api/notifications/unsubscribe?token=${encodeURIComponent(
    createUnsubscribeToken(params.to)
  )}`;
  return dispatchEmail({
    to: params.to,
    userId: params.userId ?? null,
    type: "ABANDONED_CART",
    subject: "You left pieces in your Thrift Culture bag",
    html: wrapBrandTemplate(
      `Still thinking about your ${params.itemCount} item(s)?`,
      `<p>Hi ${params.name}, your curated bag worth <strong>${formatPrice(params.cartValue)}</strong> is reserved for a limited time.</p>
       <p>Complete checkout with code <strong>THRIFT10</strong> for 10% off orders above ₹1,499.</p>
       <p style="margin-top:24px;"><a href="${APP_URL}/cart" style="display:inline-block;background:#0A0A0A;color:#F5F0E6;padding:12px 24px;text-decoration:none;font-size:12px;letter-spacing:0.15em;font-weight:600;">RETURN TO BAG</a></p>
       <p style="margin-top:24px;font-size:11px;color:#737373;"><a href="${unsubUrl}" style="color:#0A0A0A;text-decoration:underline;">Unsubscribe from cart reminders</a></p>`
    ),
  });
}

export async function retryFailedEmails(limit = 10) {
  const failedRows = await prisma.emailNotification.findMany({
    where: { status: "FAILED" },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  let retried = 0;
  let succeeded = 0;
  for (const row of failedRows) {
    retried += 1;
    const res = await dispatchEmail({
      to: row.toEmail,
      userId: row.userId,
      type: row.type as EmailEventType,
      subject: row.subject,
      html: row.htmlBody,
    });
    if (res.status !== "FAILED") {
      await prisma.emailNotification.delete({ where: { id: row.id } }).catch(() => {});
      succeeded += 1;
    }
  }
  return { retried, succeeded };
}

export async function sendGiftCardEmail(params: {
  to: string;
  recipientName: string;
  senderName: string;
  code: string;
  amount: number;
  message?: string | null;
}) {
  return dispatchEmail({
    to: params.to,
    type: "GIFT_CARD",
    subject: `${params.senderName} sent you a ${formatPrice(params.amount)} Thrift Culture Gift Card`,
    html: wrapBrandTemplate(
      `You Received a Digital Gift Card`,
      `<p>Hi ${params.recipientName}, <strong>${params.senderName}</strong> gifted you <strong>${formatPrice(params.amount)}</strong> to shop at Thrift Culture.</p>
       ${params.message ? `<blockquote style="border-left:3px solid #0A0A0A;padding-left:12px;color:#444;">"${params.message}"</blockquote>` : ""}
       <p style="margin:20px 0;padding:14px;background:#F5F0E6;font-family:monospace;font-size:16px;font-weight:700;text-align:center;letter-spacing:0.12em;">${params.code}</p>
       <p><a href="${APP_URL}/shop" style="display:inline-block;background:#0A0A0A;color:#F5F0E6;padding:12px 24px;text-decoration:none;font-size:12px;letter-spacing:0.15em;font-weight:600;">REDEEM AT CHECKOUT</a></p>`
    ),
  });
}
