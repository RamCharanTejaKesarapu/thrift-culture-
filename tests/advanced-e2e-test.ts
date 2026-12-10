import assert from "node:assert/strict";

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3100";

class CookieJar {
  private cookies = new Map<string, string>();

  capture(res: Response) {
    const setCookies = res.headers.getSetCookie?.() || [];
    for (const sc of setCookies) {
      const [pair] = sc.split(";");
      const idx = pair.indexOf("=");
      if (idx > 0) {
        const k = pair.slice(0, idx).trim();
        const v = pair.slice(idx + 1).trim();
        if (v) this.cookies.set(k, v);
        else this.cookies.delete(k);
      }
    }
  }

  header(): string {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }

  async req(path: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    const cookieStr = this.header();
    if (cookieStr) headers.set("cookie", cookieStr);
    if (init.body && !headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }
    const res = await fetch(`${BASE}${path}`, { ...init, headers });
    this.capture(res);
    const text = await res.text();
    let json: Record<string, unknown> = {};
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
    return { status: res.status, ok: res.ok, json, raw: text };
  }
}

async function run() {
  console.log(`Running Advanced E2E verification against ${BASE}...`);
  const customerJar = new CookieJar();
  const adminJar = new CookieJar();
  const guestJar = new CookieJar();

  // 1. AI Stylist, Visual Search & Recommendations
  const stylistRes = await customerJar.req("/api/ai/stylist", {
    method: "POST",
    body: JSON.stringify({
      message: "Casual college streetwear under ₹2500",
      budget: 2500,
      occasion: "college",
    }),
  });
  assert.equal(stylistRes.status, 200);
  assert.ok(typeof stylistRes.json.reply === "string" && stylistRes.json.reply.length > 10);
  const recs = stylistRes.json.recommendations as Array<{ id: string; basePrice: number }>;
  assert.ok(recs.length >= 1, "Expected grounded recommendations from AI stylist");

  const visualRes = await customerJar.req("/api/ai/visual-search", {
    method: "POST",
    body: JSON.stringify({ dominantHex: "#5C1B28" }),
  });
  assert.equal(visualRes.status, 200);
  assert.ok((visualRes.json.matches as unknown[]).length >= 1);

  const feedRes = await customerJar.req("/api/ai/recommendations?limit=4");
  assert.equal(feedRes.status, 200);
  assert.ok((feedRes.json.products as unknown[]).length >= 1);
  console.log("✔ 1. AI Stylist, Visual Search, and Personalized Feed verified");

  // 2. Search Suggest, Barcode Lookup & Lookbooks
  const suggestRes = await customerJar.req("/api/search/suggest?q=blazer");
  assert.equal(suggestRes.status, 200);
  assert.ok((suggestRes.json.suggestions as unknown[]).length >= 1);
  assert.ok(Array.isArray(suggestRes.json.popularSearches));
  assert.ok(Array.isArray(suggestRes.json.trending));

  const barcodeRes = await customerJar.req("/api/products/barcode/890100010004");
  assert.equal(barcodeRes.status, 200);
  const barcodeProd = barcodeRes.json.product as {
    id: string;
    slug: string;
    variants: Array<{ id: string; inventory: { quantity: number; reserved: number } | null }>;
  };
  assert.equal(barcodeProd.slug, "ivory-tailored-oversized-linen-blazer");

  const looksRes = await customerJar.req("/api/looks");
  assert.equal(looksRes.status, 200);
  assert.ok((looksRes.json.lookbooks as unknown[]).length >= 3);
  console.log("✔ 2. Autocomplete, Barcode Lookup, and Editorial Lookbooks verified");

  // 3. Omnichannel Stores
  const storesRes = await customerJar.req("/api/stores");
  assert.equal(storesRes.status, 200);
  const stores = storesRes.json.stores as Array<{ id: string; slug: string }>;
  assert.ok(stores.length >= 4, "Expected 4 seeded flagship Indian stores");

  const storeDetailRes = await customerJar.req(`/api/stores/${stores[0].slug}`);
  assert.equal(storeDetailRes.status, 200);
  console.log("✔ 3. Store Locator and Flagship Store Inventory verified");

  // 4. Register Fresh Customer & Test Privacy-Gated Fit Profile + Recommender
  const uniqueEmail = `adv_e2e_${Date.now()}@thriftculture.in`;
  const reg = await customerJar.req("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Advanced E2E Shopper",
      email: uniqueEmail,
      password: "Password@123",
    }),
  });
  assert.equal(reg.status, 201);

  const fitCalc = await customerJar.req("/api/fit/recommend", {
    method: "POST",
    body: JSON.stringify({
      productId: barcodeProd.id,
      heightCm: 173,
      weightKg: 66,
      fitPreference: "REGULAR",
    }),
  });
  assert.equal(fitCalc.status, 200);
  assert.ok(typeof fitCalc.json.recommendedSize === "string");

  const fitNoConsent = await customerJar.req("/api/fit/profile", {
    method: "POST",
    body: JSON.stringify({ heightCm: 173, weightKg: 66, consentGiven: false }),
  });
  assert.equal(fitNoConsent.status, 400);

  const fitWithConsent = await customerJar.req("/api/fit/profile", {
    method: "POST",
    body: JSON.stringify({
      heightCm: 173,
      weightKg: 66,
      fitPreference: "SLIM",
      consentGiven: true,
    }),
  });
  assert.equal(fitWithConsent.status, 200);

  const fitGet = await customerJar.req("/api/fit/profile");
  assert.equal(fitGet.status, 200);
  assert.ok(fitGet.json.profile !== null);

  const fitDel = await customerJar.req("/api/fit/profile", { method: "DELETE" });
  assert.equal(fitDel.status, 200);
  const fitAfterDel = await customerJar.req("/api/fit/profile");
  assert.equal(fitAfterDel.json.profile, null);
  console.log("✔ 4. Smart Size Engine and Consent-Gated Fit Profile Deletion verified");

  // 5. Loyalty Points, Self-Referral Guard, Valid Referral & Birthday Bonus
  const loyInit = await customerJar.req("/api/loyalty");
  assert.equal(loyInit.status, 200);
  const ownRefCode = (loyInit.json.account as { referralCode: string }).referralCode;

  const selfRef = await customerJar.req("/api/loyalty/referral", {
    method: "POST",
    body: JSON.stringify({ code: ownRefCode }),
  });
  assert.equal(selfRef.status, 400, "Must block self-referrals");

  const validRef = await customerJar.req("/api/loyalty/referral", {
    method: "POST",
    body: JSON.stringify({ code: "AANYA250" }),
  });
  assert.equal(validRef.status, 200);

  const dupRef = await customerJar.req("/api/loyalty/referral", {
    method: "POST",
    body: JSON.stringify({ code: "FOUNDER500" }),
  });
  assert.equal(dupRef.status, 400, "Must prevent duplicate referral credits");

  const bday1 = await customerJar.req("/api/loyalty/birthday", {
    method: "POST",
    body: JSON.stringify({ birthMonthDay: "09-15" }),
  });
  assert.equal(bday1.status, 200);
  assert.equal(bday1.json.claimed, true);
  assert.equal(bday1.json.pointsAwarded, 200);

  const bday2 = await customerJar.req("/api/loyalty/birthday", {
    method: "POST",
    body: JSON.stringify({ birthMonthDay: "09-15" }),
  });
  assert.equal(bday2.status, 200);
  assert.equal(bday2.json.claimed, false, "Must prevent duplicate annual birthday credits");
  console.log("✔ 5. Loyalty Account, Referral Fraud Guard & Birthday Bonus verified");

  // 6. Gift Cards + Click & Collect + Gift Wrap + Loyalty Checkout
  const seededCardCheck = await customerJar.req("/api/gift-cards?code=TC-GIFT-2026-1000");
  assert.equal(seededCardCheck.status, 200);
  assert.equal((seededCardCheck.json.giftCard as { currentBalance: number }).currentBalance, 1500);

  const issueCard = await customerJar.req("/api/gift-cards", {
    method: "POST",
    body: JSON.stringify({
      amount: 1000,
      recipientEmail: "gift_friend@thriftculture.in",
      recipientName: "Gift Friend",
      senderName: "Adv Tester",
      message: "Archive treats!",
    }),
  });
  assert.equal(issueCard.status, 201);
  const newCardCode = (issueCard.json.giftCard as { code: string }).code;

  // Pick in-stock variant that is also stocked at one of the pickup stores
  const catalogRes = await customerJar.req("/api/products?limit=40");
  const catalog = catalogRes.json.products as Array<{
    id: string;
    variants: Array<{ id: string; inventory: { quantity: number; reserved: number } | null }>;
  }>;
  const onlineStockByVariant = new Map<string, number>();
  for (const p of catalog) {
    for (const v of p.variants) {
      onlineStockByVariant.set(
        v.id,
        Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0))
      );
    }
  }

  let selectedStoreId = stores[0].id;
  let varId = "";
  for (const st of stores as Array<{
    id: string;
    inventory?: Array<{ quantity: number; variant?: { id: string } }>;
  }>) {
    const matchInv = (st.inventory || []).find(
      (inv) => inv.quantity >= 1 && (onlineStockByVariant.get(inv.variant?.id || "") || 0) >= 1
    );
    if (matchInv?.variant?.id) {
      selectedStoreId = st.id;
      varId = matchInv.variant.id;
      break;
    }
  }
  assert.ok(varId, "Expected a variant in stock online and in at least one flagship store");

  const cartAdd = await customerJar.req("/api/cart", {
    method: "POST",
    body: JSON.stringify({ variantId: varId, quantity: 1 }),
  });
  assert.equal(cartAdd.status, 201);

  const checkout = await customerJar.req("/api/checkout", {
    method: "POST",
    body: JSON.stringify({
      fulfillmentType: "CLICK_AND_COLLECT",
      pickupStoreId: selectedStoreId,
      isGift: true,
      giftWrap: true,
      giftMessage: "Happy Birthday!",
      giftCardCode: newCardCode,
      loyaltyPointsToUse: 100,
      paymentMethod: "SANDBOX_UPI",
    }),
  });
  assert.equal(checkout.status, 200, `Unexpected checkout response: ${JSON.stringify(checkout.json)}`);
  const createdOrder = checkout.json.order as {
    id: string;
    orderNumber: string;
    fulfillmentType: string;
    pickupCode: string | null;
    giftWrap: boolean;
    giftCardAmount: number;
    loyaltyPointsUsed: number;
  };
  assert.equal(createdOrder.fulfillmentType, "CLICK_AND_COLLECT");
  assert.ok(createdOrder.pickupCode);
  assert.equal(createdOrder.giftWrap, true);
  assert.ok(createdOrder.giftCardAmount > 0);
  assert.equal(createdOrder.loyaltyPointsUsed, 100);

  if (checkout.json.requiresPaymentStep) {
    const gateway = checkout.json.gateway as { providerOrderId: string };
    const completePay = await customerJar.req("/api/payments/sandbox-complete", {
      method: "POST",
      body: JSON.stringify({
        orderId: createdOrder.id,
        providerOrderId: gateway.providerOrderId,
        outcome: "SUCCESS",
        methodLabel: "Sandbox UPI",
      }),
    });
    assert.equal(completePay.status, 200);
  }

  const cardAfterRedeem = await customerJar.req(`/api/gift-cards?code=${encodeURIComponent(newCardCode)}`);
  assert.equal(cardAfterRedeem.status, 200);
  assert.equal(
    (cardAfterRedeem.json.giftCard as { currentBalance: number }).currentBalance,
    Math.max(0, 1000 - createdOrder.giftCardAmount)
  );
  console.log("✔ 6. Gift Cards, Click & Collect, Gift Wrap, and Loyalty Redemption verified");

  // 7. Alerts, Notifications, Saved Lists, Support Tickets & Privacy Analytics
  const alertRes = await customerJar.req("/api/alerts", {
    method: "POST",
    body: JSON.stringify({
      productId: barcodeProd.id,
      alertType: "PRICE_DROP",
      targetPrice: 3000,
      channel: "BOTH",
    }),
  });
  assert.equal(alertRes.status, 201);
  const alertId = (alertRes.json.alert as { id: string }).id;
  const alertDel = await customerJar.req(`/api/alerts?id=${encodeURIComponent(alertId)}`, {
    method: "DELETE",
  });
  assert.equal(alertDel.status, 200);

  const prefRes = await customerJar.req("/api/notifications", {
    method: "PATCH",
    body: JSON.stringify({ emailMarketing: false }),
  });
  assert.equal(prefRes.status, 200);

  const listCreate = await customerJar.req("/api/lists", {
    method: "POST",
    body: JSON.stringify({ name: "Archive Shortlist", productId: barcodeProd.id }),
  });
  assert.equal(listCreate.status, 201);
  const listId = (listCreate.json.list as { id: string }).id;
  const listDel = await customerJar.req(`/api/lists?listId=${encodeURIComponent(listId)}`, {
    method: "DELETE",
  });
  assert.equal(listDel.status, 200);

  const ticketCreate = await customerJar.req("/api/tickets", {
    method: "POST",
    body: JSON.stringify({
      category: "ORDER_ISSUE",
      subject: "Verify Pickup Readiness",
      orderNumber: createdOrder.orderNumber,
      message: "Please confirm gift bag is included.",
    }),
  });
  assert.equal(ticketCreate.status, 201);
  const ticketId = (ticketCreate.json.ticket as { id: string }).id;

  const trackNoConsent = await guestJar.req("/api/analytics/track", {
    method: "POST",
    body: JSON.stringify({ eventType: "PRODUCT_CLICK", productId: barcodeProd.id, consent: false }),
  });
  assert.equal(trackNoConsent.json.tracked, false);

  const trackWithConsent = await guestJar.req("/api/analytics/track", {
    method: "POST",
    body: JSON.stringify({ eventType: "PRODUCT_CLICK", productId: barcodeProd.id, consent: true }),
  });
  assert.equal(trackWithConsent.status, 201);
  assert.equal(trackWithConsent.json.tracked, true);
  console.log("✔ 7. Alerts, Lists, Support Tickets, and Consent-Aware Analytics verified");

  // 8. Admin Analytics, Jobs, Cron Auth Guard, Stores, Tickets, CSV & Audit Trail
  const unauthJobRun = await guestJar.req("/api/jobs/run", { method: "POST" });
  assert.equal(unauthJobRun.status, 403);

  const adminLogin = await adminJar.req("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: process.env.ADMIN_SEED_EMAIL || "admin@thriftculture.in",
      password: process.env.ADMIN_SEED_PASSWORD || "Admin@Thrift2026",
    }),
  });
  assert.equal(adminLogin.status, 200);

  const adminAnalytics = await adminJar.req("/api/admin/analytics");
  assert.equal(adminAnalytics.status, 200);
  assert.ok(adminAnalytics.json.funnel);
  assert.ok(adminAnalytics.json.clv);
  assert.ok(adminAnalytics.json.demandForecast);

  const expKey = `ab_test_${Date.now()}`;
  const expCreate = await adminJar.req("/api/admin/experiments", {
    method: "POST",
    body: JSON.stringify({ key: expKey, name: "E2E Layout Test", trafficSplit: 50 }),
  });
  assert.equal(expCreate.status, 201);

  const runJobs = await adminJar.req("/api/admin/jobs", {
    method: "POST",
    body: JSON.stringify({ action: "RUN_ALL" }),
  });
  assert.equal(runJobs.status, 200);
  assert.ok((runJobs.json.jobs as unknown[]).length >= 1);

  const pickupUpdate = await adminJar.req("/api/admin/stores", {
    method: "PATCH",
    body: JSON.stringify({ orderId: createdOrder.id, pickupStatus: "READY_FOR_PICKUP" }),
  });
  assert.equal(pickupUpdate.status, 200);

  const ticketReply = await adminJar.req("/api/admin/tickets", {
    method: "PATCH",
    body: JSON.stringify({
      ticketId,
      status: "IN_PROGRESS",
      replyBody: "Your Click & Collect linen gift bag is packed and ready.",
    }),
  });
  assert.equal(ticketReply.status, 200);

  const csvExport = await adminJar.req("/api/admin/import-export?type=products");
  assert.equal(csvExport.status, 200);
  assert.ok(csvExport.raw.includes("slug,title,skuPrefix"));

  const auditRes = await adminJar.req("/api/admin/audit-logs");
  assert.equal(auditRes.status, 200);
  assert.ok((auditRes.json.logs as unknown[]).length >= 3);
  console.log("✔ 8. Admin Analytics, Experiments, Jobs, Stores, Tickets, CSV, and Audit Trail verified");

  // 9. Priority 1-9 Upgrades: Stylist Multi-Turn/Stream/Size, Visual Search Magic Bytes & Reindex,
  //    Loyalty Voucher & Refund Reversal, Personalization Opt-Out & Clear History, AI Config & BI Metrics
  const badStylist = await customerJar.req("/api/ai/stylist", {
    method: "POST",
    body: JSON.stringify({ message: "   " }),
  });
  assert.equal(badStylist.status, 400);

  const followUpStylist = await customerJar.req("/api/ai/stylist", {
    method: "POST",
    body: JSON.stringify({
      message: "Suggest formal outfits in size M within 4500",
      history: [{ role: "user", text: "Looking for college presentation wear" }],
      selectedSize: "M",
      selectedProductId: barcodeProd.id,
    }),
  });
  assert.equal(followUpStylist.status, 200);
  assert.ok(followUpStylist.json.outfitBundle);

  // Verify SSE streaming endpoint
  const streamRes = await fetch(`${BASE}/api/ai/stylist?stream=1`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify({ message: "Minimal streetwear", stream: true }),
  });
  assert.equal(streamRes.status, 200);
  const streamText = await streamRes.text();
  assert.ok(streamText.includes('"type":"done"'), "Expected SSE done payload");

  // Invalid MIME upload rejection for visual search
  const badFd = new FormData();
  badFd.append("file", new Blob(["not-an-image"], { type: "text/plain" }), "bad.txt");
  const badVis = await fetch(`${BASE}/api/ai/visual-search`, { method: "POST", body: badFd });
  assert.equal(badVis.status, 400);

  // Corrupted magic bytes PNG rejected cleanly
  const corruptFd = new FormData();
  corruptFd.append("file", new Blob(["fakebytes1234"], { type: "image/png" }), "fake.png");
  const corruptVis = await fetch(`${BASE}/api/ai/visual-search`, { method: "POST", body: corruptFd });
  assert.equal(corruptVis.status, 400);

  // Valid PNG header passes visual search & includes similarityPercent
  const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  const validFd = new FormData();
  validFd.append("file", new Blob([pngHeader], { type: "image/png" }), "blazer-ivory.png");
  validFd.append("dominantHex", "#F5F0E6");
  validFd.append("gender", "WOMEN");
  const validVis = await fetch(`${BASE}/api/ai/visual-search`, { method: "POST", body: validFd });
  assert.equal(validVis.status, 200);
  const validVisJson = await validVis.json();
  assert.ok((validVisJson.matches as Array<{ similarityPercent: number }>)[0]?.similarityPercent >= 45);

  // Loyalty Voucher exchange + Refund Reversal check
  const voucherCreate = await customerJar.req("/api/loyalty/vouchers", {
    method: "POST",
    body: JSON.stringify({ pointsCost: 150 }),
  });
  assert.equal(voucherCreate.status, 201);
  const voucherCode = (voucherCreate.json.voucher as { code: string }).code;
  assert.ok(voucherCode.startsWith("TC-VOUCH-"));

  // Admin cancels the earlier Click & Collect order -> earned/redeemed points must revert idempotently
  const loyBeforeCancel = await customerJar.req("/api/loyalty");
  const ptsBeforeCancel = (loyBeforeCancel.json.account as { pointsBalance: number }).pointsBalance;
  const cancelOrd = await adminJar.req(`/api/admin/orders/${createdOrder.id}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "CANCELLED" }),
  });
  assert.equal(cancelOrd.status, 200);
  const loyAfterCancel = await customerJar.req("/api/loyalty");
  const afterTxs = (loyAfterCancel.json.account as {
    pointsBalance: number;
    transactions: Array<{ type: string }>;
  });
  assert.ok(
    afterTxs.transactions.some((t) => t.type === "REFUND_REVERSAL" || t.type === "REDEEM_RESTORE"),
    `Expected loyalty reversal/restore ledger entry, got balance ${ptsBeforeCancel} -> ${afterTxs.pointsBalance}`
  );

  // Personalization opt-out, preference save, and history clear
  const prefOff = await customerJar.req("/api/account/preferences", {
    method: "PATCH",
    body: JSON.stringify({
      personalizationEnabled: false,
      preferredCategories: ["women"],
      preferredColors: ["Ivory"],
      preferredSizes: ["M"],
    }),
  });
  assert.equal(prefOff.status, 200);
  const recWhenOff = await customerJar.req("/api/ai/recommendations");
  assert.equal(recWhenOff.json.personalized, false);

  await customerJar.req("/api/account/preferences", {
    method: "PATCH",
    body: JSON.stringify({ personalizationEnabled: true, preferredCategories: ["women"] }),
  });
  const recClear = await customerJar.req("/api/account/preferences", { method: "DELETE" });
  assert.equal(recClear.status, 200);

  // Notification unsubscribe flow
  const badUnsub = await customerJar.req("/api/notifications/unsubscribe", {
    method: "POST",
    body: JSON.stringify({ token: "tampered.sig" }),
  });
  assert.equal(badUnsub.status, 400);
  const goodUnsub = await customerJar.req("/api/notifications/unsubscribe", {
    method: "POST",
    body: JSON.stringify({}),
  });
  assert.equal(goodUnsub.status, 200);

  // Admin AI Config, Reindexing, Loyalty Config, Campaigns & BI Metrics
  const reindexRes = await adminJar.req("/api/admin/ai-config", {
    method: "POST",
    body: JSON.stringify({ action: "REINDEX_VISUAL" }),
  });
  assert.equal(reindexRes.status, 200);
  assert.ok((reindexRes.json.indexedCount as number) >= 12);

  // Disable AI -> verify 503 guard -> Re-enable AI
  const disableAi = await adminJar.req("/api/admin/ai-config", {
    method: "PATCH",
    body: JSON.stringify({ aiEnabled: false }),
  });
  assert.equal(disableAi.status, 200);
  const disabledStylist = await customerJar.req("/api/ai/stylist", {
    method: "POST",
    body: JSON.stringify({ message: "Casual hoodie" }),
  });
  assert.equal(disabledStylist.status, 503);
  await adminJar.req("/api/admin/ai-config", {
    method: "PATCH",
    body: JSON.stringify({ aiEnabled: true }),
  });

  const loyCfgPatch = await adminJar.req("/api/admin/loyalty/config", {
    method: "PATCH",
    body: JSON.stringify({ pointsPerRupeeDivisor: 20, referralRewardPoints: 250 }),
  });
  assert.equal(loyCfgPatch.status, 200);

  const campCreate = await adminJar.req("/api/admin/campaigns", {
    method: "POST",
    body: JSON.stringify({
      title: "Studio Campaign Check",
      subject: "Fresh Arrivals Notice",
      bodyHtml: "Explore latest curated staples.",
      targetSegment: "ALL",
      sendNow: true,
    }),
  });
  assert.equal(campCreate.status, 201);

  const adminBi = await adminJar.req("/api/admin/analytics");
  assert.equal(adminBi.status, 200);
  assert.ok(adminBi.json.biMetrics);
  console.log("✔ 9. Stylist Stream/Follow-Up, Visual Magic-Bytes/Reindex, Loyalty Reversal/Vouchers, Prefs, Unsub, AI Config & BI verified");

  console.log("\nALL ADVANCED E2E TESTS PASSED!");
}

run().catch((err) => {
  console.error("Advanced E2E test failed:", err);
  process.exit(1);
});
