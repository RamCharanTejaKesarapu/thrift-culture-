import { prisma } from "./prisma";

export const TRACKABLE_EVENTS = [
  "PRODUCT_IMPRESSION",
  "PRODUCT_CLICK",
  "SEARCH_QUERY",
  "FILTER_USAGE",
  "WISHLIST_ADD",
  "ADD_TO_CART",
  "CHECKOUT_START",
  "CHECKOUT_ABANDON",
  "PURCHASE_COMPLETE",
  "COUPON_USE",
  "RETURN_REQUEST",
  "PRODUCT_REVIEW",
  "AI_STYLIST_QUERY",
  "AI_REC_CLICK",
  "AI_ASSISTED_PURCHASE",
  "VISUAL_SEARCH_QUERY",
  "VISUAL_SEARCH_CONVERSION",
  "FEED_ENGAGEMENT",
  "WISHLIST_NOTIF_CONVERSION",
] as const;

export type TrackableEventType = (typeof TRACKABLE_EVENTS)[number];

export async function recordAnalyticsEvent(params: {
  eventType: string;
  userId?: string | null;
  sessionId?: string | null;
  productId?: string | null;
  orderId?: string | null;
  query?: string | null;
  metadata?: Record<string, unknown>;
}) {
  return prisma.analyticsEvent.create({
    data: {
      eventType: params.eventType,
      userId: params.userId ?? null,
      sessionId: params.sessionId ?? null,
      productId: params.productId ?? null,
      orderId: params.orderId ?? null,
      query: params.query ?? null,
      metadataJson: params.metadata ? JSON.stringify(params.metadata) : null,
    },
  });
}

export async function getAdvancedAdminAnalytics() {
  const [events, orders, users, products, returns, carts, searchLogs, loyaltyAccounts, loyaltyTxs, referrals, aiUsageLogs] =
    await Promise.all([
      prisma.analyticsEvent.findMany({
        orderBy: { createdAt: "desc" },
        take: 2000,
      }),
      prisma.order.findMany({
        include: { items: true, coupon: true },
      }),
      prisma.user.findMany({
        where: { role: "CUSTOMER" },
        include: {
          orders: { select: { totalAmount: true, status: true, createdAt: true } },
          loyaltyAccount: true,
        },
      }),
      prisma.product.findMany({
        where: { isActive: true },
        include: {
          variants: { include: { inventory: true, size: true } },
          orderItems: true,
        },
      }),
      prisma.returnRequest.findMany({
        include: {
          order: { include: { items: true } },
        },
      }),
      prisma.cart.findMany({
        where: { items: { some: {} } },
        include: {
          user: { select: { id: true, name: true, email: true } },
          items: {
            include: {
              variant: { include: { product: true } },
            },
          },
        },
      }),
      prisma.searchLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      prisma.loyaltyAccount.findMany(),
      prisma.loyaltyTransaction.findMany(),
      prisma.referral.findMany(),
      prisma.aiUsageLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
    ]);

  // 1. Conversion Funnel
  const eventCounts: Record<string, number> = {};
  for (const e of events) {
    eventCounts[e.eventType] = (eventCounts[e.eventType] || 0) + 1;
  }

  const impressions = Math.max(1, eventCounts.PRODUCT_IMPRESSION || 0);
  const clicks = eventCounts.PRODUCT_CLICK || 0;
  const addToCarts = eventCounts.ADD_TO_CART || 0;
  const checkoutStarts = eventCounts.CHECKOUT_START || 0;
  const purchases = Math.max(
    eventCounts.PURCHASE_COMPLETE || 0,
    orders.filter((o) => o.status !== "CANCELLED").length
  );

  const effectiveCheckouts = Math.max(1, checkoutStarts, purchases);
  const funnel = {
    impressions,
    clicks,
    addToCarts,
    checkoutStarts: Math.max(checkoutStarts, purchases),
    purchases,
    clickThroughRate: Number(Math.min(100, (clicks / impressions) * 100).toFixed(1)),
    cartRate: Number(Math.min(100, (addToCarts / Math.max(1, clicks)) * 100).toFixed(1)),
    checkoutConversionRate: Number(
      Math.min(100, (purchases / effectiveCheckouts) * 100).toFixed(1)
    ),
  };

  // 2. Customer Lifetime Value & RFM Segmentation
  const customerSegments = {
    VIP: 0,
    REPEAT: 0,
    NEW: 0,
    AT_RISK: 0,
  };
  let totalClv = 0;
  const clvTopCustomers = users
    .map((u) => {
      const validOrders = u.orders.filter(
        (o) => o.status !== "CANCELLED" && o.status !== "REFUNDED"
      );
      const spent = validOrders.reduce((s, o) => s + o.totalAmount, 0);
      totalClv += spent;
      if (spent >= 6000 || validOrders.length >= 3) customerSegments.VIP += 1;
      else if (validOrders.length === 2) customerSegments.REPEAT += 1;
      else if (validOrders.length === 1) customerSegments.NEW += 1;
      else customerSegments.AT_RISK += 1;

      return {
        id: u.id,
        name: u.name,
        email: u.email,
        ordersCount: validOrders.length,
        lifetimeValue: spent,
        tier: u.loyaltyAccount?.tier || "BRONZE",
      };
    })
    .sort((a, b) => b.lifetimeValue - a.lifetimeValue)
    .slice(0, 8);

  const avgClv = users.length > 0 ? Math.round(totalClv / users.length) : 0;

  // 3. Product Performance & Demand / Inventory Forecasting
  const productMetrics = products
    .map((p) => {
      const unitsSold = p.orderItems.reduce((s, oi) => s + oi.quantity, 0);
      const revenue = p.orderItems.reduce((s, oi) => s + oi.totalPrice, 0);
      const totalStock = p.variants.reduce(
        (s, v) => s + Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0)),
        0
      );
      // Estimate 30-day velocity & days of stock remaining
      const dailyVelocity = Math.max(0.2, unitsSold / 14);
      const daysRemaining = Math.round(totalStock / dailyVelocity);
      const reorderRecommended = totalStock <= 15 || daysRemaining <= 14;

      return {
        id: p.id,
        title: p.title,
        slug: p.slug,
        unitsSold,
        revenue,
        totalStock,
        daysRemaining,
        reorderRecommended,
        ratingAvg: p.ratingAvg,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  // 4. Size-Related Return Analytics
  const sizeReturnReasons: Record<string, number> = {};
  for (const r of returns) {
    const key = r.reason.trim() || "Unspecified";
    sizeReturnReasons[key] = (sizeReturnReasons[key] || 0) + 1;
  }

  // 5. Abandoned Carts
  const abandonedCarts = carts.map((c) => {
    const estValue = c.items.reduce(
      (s, it) => s + (it.variant.priceOverride ?? it.variant.product.basePrice) * it.quantity,
      0
    );
    return {
      cartId: c.id,
      userEmail: c.user?.email || "Guest session",
      userName: c.user?.name || "Anonymous",
      itemCount: c.items.reduce((s, it) => s + it.quantity, 0),
      estimatedValue: estValue,
      updatedAt: c.updatedAt,
    };
  });

  // 6. Top Search Queries & Coupon Usage
  const queryCounts = new Map<string, number>();
  for (const sl of searchLogs) {
    const k = sl.query.toLowerCase();
    queryCounts.set(k, (queryCounts.get(k) || 0) + 1);
  }
  const topSearches = Array.from(queryCounts.entries())
    .map(([query, count]) => ({ query, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  // 7. AI, Visual Search, Loyalty & Referral BI Metrics
  const tierDistribution: Record<string, number> = {
    BRONZE: 0,
    SILVER: 0,
    GOLD: 0,
    OBSIDIAN: 0,
  };
  for (const acc of loyaltyAccounts) {
    tierDistribution[acc.tier] = (tierDistribution[acc.tier] || 0) + 1;
  }

  let loyaltyPointsEarned = 0;
  let loyaltyPointsRedeemed = 0;
  for (const tx of loyaltyTxs) {
    if (tx.points > 0) loyaltyPointsEarned += tx.points;
    else loyaltyPointsRedeemed += Math.abs(tx.points);
  }

  const totalReferrals = referrals.length;
  const creditedReferrals = referrals.filter((r) => r.status === "CREDITED").length;

  const stylistRequests = aiUsageLogs.filter((l) => l.feature === "STYLIST").length;
  const visualSearchRequests = aiUsageLogs.filter((l) => l.feature === "VISUAL_SEARCH").length;
  const aiErrorCount = aiUsageLogs.filter((l) => !l.success).length;
  const avgAiLatencyMs =
    aiUsageLogs.length > 0
      ? Math.round(aiUsageLogs.reduce((s, l) => s + l.latencyMs, 0) / aiUsageLogs.length)
      : 0;

  return {
    funnel,
    eventCounts,
    clv: {
      avgClv,
      totalClv,
      segments: customerSegments,
      topCustomers: clvTopCustomers,
    },
    productPerformance: productMetrics.slice(0, 12),
    demandForecast: productMetrics
      .filter((p) => p.reorderRecommended)
      .slice(0, 8),
    returnAnalytics: {
      totalReturns: returns.length,
      reasons: Object.entries(sizeReturnReasons).map(([reason, count]) => ({
        reason,
        count,
      })),
    },
    abandonedCarts,
    topSearches,
    biMetrics: {
      aiStylistUsage: stylistRequests + (eventCounts.AI_STYLIST_QUERY || 0),
      aiRecClicks: eventCounts.AI_REC_CLICK || 0,
      aiAssistedPurchases: eventCounts.AI_ASSISTED_PURCHASE || 0,
      visualSearchRequests: visualSearchRequests + (eventCounts.VISUAL_SEARCH_QUERY || 0),
      visualSearchConversions: eventCounts.VISUAL_SEARCH_CONVERSION || 0,
      avgAiLatencyMs,
      aiErrorCount,
      loyaltyPointsEarned,
      loyaltyPointsRedeemed,
      tierDistribution,
      referralsTotal: totalReferrals,
      referralsCredited: creditedReferrals,
      referralConversionRate:
        totalReferrals > 0 ? Number(((creditedReferrals / totalReferrals) * 100).toFixed(1)) : 0,
      feedEngagement: eventCounts.FEED_ENGAGEMENT || 0,
      wishlistNotifConversions: eventCounts.WISHLIST_NOTIF_CONVERSION || 0,
    },
  };
}
