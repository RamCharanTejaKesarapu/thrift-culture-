import { prisma } from "./prisma";
import {
  dispatchEmail,
  retryFailedEmails,
  sendAbandonedCartEmail,
  sendProductAlertEmail,
  sendPromotionalEmail,
} from "./email";
import { expireOverdueLoyaltyPoints } from "./loyalty";

export type JobType =
  | "BACK_IN_STOCK_SCAN"
  | "PRICE_DROP_SCAN"
  | "ABANDONED_CART_REMINDERS"
  | "LOW_STOCK_WARNING"
  | "DAILY_SALES_REPORT"
  | "CLEANUP_RETENTION"
  | "EXPIRE_LOYALTY_POINTS"
  | "PROCESS_SCHEDULED_CAMPAIGNS"
  | "RETRY_FAILED_EMAILS";

function todayBucket(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function enqueueJob(params: {
  type: JobType | string;
  idempotencyKey: string;
  payload?: Record<string, unknown>;
  scheduledFor?: Date;
}) {
  return prisma.backgroundJob.upsert({
    where: { idempotencyKey: params.idempotencyKey },
    update: {},
    create: {
      type: params.type,
      status: "PENDING",
      idempotencyKey: params.idempotencyKey,
      payloadJson: params.payload ? JSON.stringify(params.payload) : null,
      scheduledFor: params.scheduledFor || new Date(),
    },
  });
}

async function createDedupedInAppNotif(params: {
  userId: string;
  title: string;
  message: string;
  type: string;
  link?: string;
  dedupeKey: string;
}) {
  const existing = await prisma.inAppNotification.findUnique({
    where: { dedupeKey: params.dedupeKey },
  });
  if (existing) return false;

  await prisma.inAppNotification.create({
    data: {
      userId: params.userId,
      title: params.title,
      message: params.message,
      type: params.type,
      link: params.link ?? null,
      dedupeKey: params.dedupeKey,
    },
  });
  return true;
}

async function processBackInStockAlerts() {
  const activeAlerts = await prisma.productAlert.findMany({
    where: {
      isActive: true,
      alertType: { in: ["BACK_IN_STOCK", "SIZE_AVAILABLE"] },
    },
    include: {
      product: true,
      variant: { include: { inventory: true, size: true, color: true } },
    },
  });

  let triggered = 0;
  let suppressed = 0;
  const bucket = todayBucket();

  for (const alert of activeAlerts) {
    let inStock = false;
    if (alert.variant?.inventory) {
      inStock = alert.variant.inventory.quantity - alert.variant.inventory.reserved > 0;
    } else {
      const anyInv = await prisma.inventory.findFirst({
        where: {
          variant: { productId: alert.productId },
          quantity: { gt: 0 },
        },
      });
      inStock = Boolean(anyInv);
    }

    if (!inStock) continue;

    // Respect user opt-out notification preferences
    if (alert.userId) {
      const pref = await prisma.notificationPreference.findUnique({
        where: { userId: alert.userId },
      });
      if (pref && !pref.backInStock) {
        suppressed += 1;
        await prisma.productAlert.update({
          where: { id: alert.id },
          data: { isActive: false },
        });
        continue;
      }

      const dedupeKey = `BIS_${alert.userId}_${alert.productId}_${alert.variantId || "ALL"}_${bucket}`;
      const created = await createDedupedInAppNotif({
        userId: alert.userId,
        title: "Back in Stock",
        message: `${alert.product.title} is available now.`,
        type: "ALERT",
        link: `/product/${alert.product.slug}`,
        dedupeKey,
      });
      if (!created) {
        suppressed += 1;
        continue;
      }
    }

    await sendProductAlertEmail({
      to: alert.email,
      userId: alert.userId,
      alertType: "BACK_IN_STOCK",
      productTitle: alert.product.title,
      productSlug: alert.product.slug,
      price: alert.product.basePrice,
      note: alert.variant
        ? `Size ${alert.variant.size.code} (${alert.variant.color.name}) is back in stock!`
        : undefined,
    });

    await prisma.productAlert.update({
      where: { id: alert.id },
      data: { isActive: false, triggeredAt: new Date() },
    });
    triggered += 1;
  }

  return { scanned: activeAlerts.length, triggered, suppressed };
}

async function processPriceDropAlerts() {
  const alerts = await prisma.productAlert.findMany({
    where: { isActive: true, alertType: "PRICE_DROP" },
    include: { product: true },
  });

  let triggered = 0;
  let suppressed = 0;
  const bucket = todayBucket();

  for (const a of alerts) {
    const hit =
      (a.targetPrice && a.product.basePrice <= a.targetPrice) ||
      a.product.discountPercent > 0;
    if (!hit) continue;

    if (a.userId) {
      const pref = await prisma.notificationPreference.findUnique({
        where: { userId: a.userId },
      });
      if (pref && !pref.priceDrops) {
        suppressed += 1;
        await prisma.productAlert.update({
          where: { id: a.id },
          data: { isActive: false },
        });
        continue;
      }

      const dedupeKey = `PRICE_DROP_${a.userId}_${a.productId}_${bucket}`;
      const created = await createDedupedInAppNotif({
        userId: a.userId,
        title: "Price Drop Alert",
        message: `${a.product.title} dropped to ₹${a.product.basePrice}.`,
        type: "PROMO",
        link: `/product/${a.product.slug}`,
        dedupeKey,
      });
      if (!created) {
        suppressed += 1;
        continue;
      }
    }

    await sendProductAlertEmail({
      to: a.email,
      userId: a.userId,
      alertType: "PRICE_DROP",
      productTitle: a.product.title,
      productSlug: a.product.slug,
      price: a.product.basePrice,
    });

    await prisma.productAlert.update({
      where: { id: a.id },
      data: { isActive: false, triggeredAt: new Date() },
    });
    triggered += 1;
  }

  // Wishlist price drop scanner
  const wishDrops = await prisma.wishlist.findMany({
    where: { priceAtAdd: { not: null } },
    include: { product: true, user: true },
  });
  let wishlistNotified = 0;
  for (const w of wishDrops) {
    if (w.priceAtAdd && w.product.basePrice < w.priceAtAdd) {
      const pref = await prisma.notificationPreference.findUnique({
        where: { userId: w.userId },
      });
      if (pref && !pref.priceDrops) continue;

      const created = await createDedupedInAppNotif({
        userId: w.userId,
        title: "Wishlist Price Drop",
        message: `${w.product.title} dropped from ₹${w.priceAtAdd} to ₹${w.product.basePrice}!`,
        type: "PROMO",
        link: `/product/${w.product.slug}`,
        dedupeKey: `WISH_DROP_${w.userId}_${w.productId}_${bucket}`,
      });
      if (created) {
        await prisma.wishlist.update({
          where: { id: w.id },
          data: { priceAtAdd: w.product.basePrice },
        });
        wishlistNotified += 1;
      }
    }
  }

  return { triggered, suppressed, wishlistNotified };
}

async function processAbandonedCarts() {
  const cutoff = new Date(Date.now() - 60 * 60 * 1000);
  const carts = await prisma.cart.findMany({
    where: {
      userId: { not: null },
      updatedAt: { lte: cutoff },
      items: { some: {} },
    },
    include: {
      user: true,
      items: { include: { variant: { include: { product: true } } } },
    },
  });

  let sent = 0;
  const bucket = todayBucket();

  for (const c of carts) {
    if (!c.user) continue;
    const pref = await prisma.notificationPreference.findUnique({
      where: { userId: c.user.id },
    });
    if (pref && !pref.emailMarketing) continue;

    const created = await createDedupedInAppNotif({
      userId: c.user.id,
      title: "Saved Bag Waiting",
      message: `Your ${c.items.reduce((s, i) => s + i.quantity, 0)} selected piece(s) are ready for checkout.`,
      type: "ALERT",
      link: "/cart",
      dedupeKey: `ABANDONED_${c.user.id}_${bucket}`,
    });
    if (!created) continue;

    const total = c.items.reduce(
      (s, i) => s + (i.variant.priceOverride ?? i.variant.product.basePrice) * i.quantity,
      0
    );
    await sendAbandonedCartEmail({
      to: c.user.email,
      userId: c.user.id,
      name: c.user.name,
      itemCount: c.items.reduce((s, i) => s + i.quantity, 0),
      cartValue: total,
    });
    sent += 1;
  }
  return { remindersSent: sent };
}

async function processScheduledCampaigns() {
  const due = await prisma.scheduledCampaign.findMany({
    where: {
      status: "SCHEDULED",
      scheduledFor: { lte: new Date() },
    },
    take: 10,
  });

  let processed = 0;
  for (const camp of due) {
    const users = await prisma.user.findMany({
      where: { role: "CUSTOMER", isActive: true },
      include: { notificationPreference: true, loyaltyAccount: true },
      take: 100,
    });

    const eligible = users.filter((u) => {
      if (u.notificationPreference && !u.notificationPreference.emailMarketing) return false;
      if (camp.targetSegment === "SILVER_PLUS") {
        return ["SILVER", "GOLD", "OBSIDIAN"].includes(u.loyaltyAccount?.tier || "");
      }
      if (camp.targetSegment === "VIP") {
        return ["GOLD", "OBSIDIAN"].includes(u.loyaltyAccount?.tier || "");
      }
      return true;
    });

    let deliveredCount = 0;
    let failedCount = 0;

    for (const u of eligible) {
      try {
        if (camp.channel === "IN_APP" || camp.channel === "BOTH") {
          await createDedupedInAppNotif({
            userId: u.id,
            title: camp.title,
            message: camp.subject,
            type: "PROMO",
            link: "/shop",
            dedupeKey: `CAMP_${camp.id}_${u.id}`,
          });
        }
        if (camp.channel === "EMAIL" || camp.channel === "BOTH") {
          const emailRes = await sendPromotionalEmail({
            to: u.email,
            userId: u.id,
            subject: camp.subject,
            headline: camp.title,
            bodyText: camp.bodyHtml,
          });
          if (emailRes.status === "FAILED") failedCount += 1;
          else deliveredCount += 1;
        } else {
          deliveredCount += 1;
        }
      } catch {
        failedCount += 1;
      }
    }

    await prisma.scheduledCampaign.update({
      where: { id: camp.id },
      data: {
        status: failedCount > 0 && deliveredCount === 0 ? "FAILED" : "SENT",
        sentAt: new Date(),
        deliveredCount,
        failedCount,
      },
    });
    processed += 1;
  }

  return { campaignsProcessed: processed };
}

async function processLowStockWarnings() {
  const lowItems = await prisma.inventory.findMany({
    where: { quantity: { lte: 5 } },
    include: {
      variant: { include: { product: true, size: true, color: true } },
    },
  });
  if (lowItems.length === 0) return { lowStockCount: 0 };

  const adminEmail = process.env.ADMIN_SEED_EMAIL || "admin@thriftculture.in";
  const rows = lowItems
    .slice(0, 15)
    .map(
      (i) =>
        `<li>${i.variant.product.title} (${i.variant.color.name}, ${i.variant.size.code}): <strong>${i.quantity} left</strong></li>`
    )
    .join("");

  await dispatchEmail({
    to: adminEmail,
    type: "DAILY_REPORT",
    subject: `[Inventory Alert] ${lowItems.length} low-stock variants`,
    html: `<p>The following variants are at or below threshold (≤5 units):</p><ul>${rows}</ul>`,
  });

  return { lowStockCount: lowItems.length };
}

async function processDailySalesReport() {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recent = await prisma.order.findMany({
    where: { createdAt: { gte: since } },
  });
  const rev = recent
    .filter((o) => o.status !== "CANCELLED")
    .reduce((s, o) => s + o.totalAmount, 0);

  const adminEmail = process.env.ADMIN_SEED_EMAIL || "admin@thriftculture.in";
  await dispatchEmail({
    to: adminEmail,
    type: "DAILY_REPORT",
    subject: `Daily Sales Digest — ${recent.length} orders · ₹${rev.toLocaleString("en-IN")}`,
    html: `<p>24-hour performance summary: <strong>${recent.length}</strong> orders totaling <strong>₹${rev.toLocaleString("en-IN")}</strong>.</p>`,
  });
  return { orders24h: recent.length, revenue24h: rev };
}

async function processCleanupRetention() {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const expiredCarts = await prisma.cart.deleteMany({
    where: { userId: null, updatedAt: { lt: thirtyDaysAgo } },
  });
  return { deletedStaleGuestCarts: expiredCarts.count };
}

export async function runPendingJobs(limit = 15) {
  const dueJobs = await prisma.backgroundJob.findMany({
    where: {
      status: { in: ["PENDING", "FAILED"] },
      scheduledFor: { lte: new Date() },
    },
    orderBy: { createdAt: "asc" },
    take: limit,
  });

  const results = [];
  for (const job of dueJobs) {
    if (job.attempts >= job.maxAttempts) continue;

    await prisma.backgroundJob.update({
      where: { id: job.id },
      data: { status: "RUNNING", attempts: { increment: 1 } },
    });

    try {
      let output: Record<string, unknown> = {};
      if (job.type === "BACK_IN_STOCK_SCAN") output = await processBackInStockAlerts();
      else if (job.type === "PRICE_DROP_SCAN") output = await processPriceDropAlerts();
      else if (job.type === "ABANDONED_CART_REMINDERS") output = await processAbandonedCarts();
      else if (job.type === "LOW_STOCK_WARNING") output = await processLowStockWarnings();
      else if (job.type === "DAILY_SALES_REPORT") output = await processDailySalesReport();
      else if (job.type === "CLEANUP_RETENTION") output = await processCleanupRetention();
      else if (job.type === "EXPIRE_LOYALTY_POINTS") output = await expireOverdueLoyaltyPoints();
      else if (job.type === "PROCESS_SCHEDULED_CAMPAIGNS") output = await processScheduledCampaigns();
      else if (job.type === "RETRY_FAILED_EMAILS") output = await retryFailedEmails();

      const completed = await prisma.backgroundJob.update({
        where: { id: job.id },
        data: {
          status: "COMPLETED",
          resultJson: JSON.stringify(output),
          completedAt: new Date(),
          lastError: null,
        },
      });
      results.push(completed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Job execution failed";
      const nextRetry = new Date(Date.now() + (job.attempts + 1) * 60_000);
      const failed = await prisma.backgroundJob.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          lastError: msg,
          scheduledFor: nextRetry,
        },
      });
      results.push(failed);
    }
  }
  return results;
}

export async function triggerAutomationCycle(tag = Date.now().toString()) {
  const types: JobType[] = [
    "BACK_IN_STOCK_SCAN",
    "PRICE_DROP_SCAN",
    "LOW_STOCK_WARNING",
    "ABANDONED_CART_REMINDERS",
    "PROCESS_SCHEDULED_CAMPAIGNS",
    "EXPIRE_LOYALTY_POINTS",
    "RETRY_FAILED_EMAILS",
    "DAILY_SALES_REPORT",
    "CLEANUP_RETENTION",
  ];
  for (const t of types) {
    await enqueueJob({
      type: t,
      idempotencyKey: `${t}_${tag}`,
    });
  }
  return runPendingJobs(25);
}
