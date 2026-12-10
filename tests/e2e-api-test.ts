import assert from "node:assert/strict";
import crypto from "node:crypto";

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
    return { status: res.status, ok: res.ok, json };
  }
}

async function run() {
  console.log(`Running full E2E API verification against ${BASE}...`);
  const customerJar = new CookieJar();
  const adminJar = new CookieJar();

  // 1. Health & Storefront
  const health = await customerJar.req("/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.json.status, "ok");
  assert.equal(health.json.database, "connected");
  console.log("✔ 1. Health & DB connection verified");

  // 2. Catalog, Search & Filters
  const womenList = await customerJar.req("/api/products?category=women&sort=price_asc");
  assert.equal(womenList.status, 200);
  const products = womenList.json.products as Array<{
    id: string;
    slug: string;
    variants: Array<{
      id: string;
      inventory: { quantity: number; reserved: number } | null;
    }>;
  }>;
  assert.ok(products.length >= 2, "Expected seeded women products");

  const searchHit = await customerJar.req("/api/products?q=Blazer");
  assert.equal(searchHit.status, 200);
  assert.ok((searchHit.json.products as unknown[]).length >= 1);

  const detail = await customerJar.req(`/api/products/${products[0].slug}`);
  assert.equal(detail.status, 200);
  console.log("✔ 2. Product search, filters, sorting, and detail verified");

  // 3. Guest Add to Cart -> Register -> Cart Merge
  const inStockProduct = products.find((p) =>
    p.variants.some(
      (v) => (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0) >= 3
    )
  );
  assert.ok(inStockProduct, "Expected an in-stock variant for checkout test");
  const variantId = inStockProduct.variants.find(
    (v) => (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0) >= 3
  )!.id;
  const guestCartAdd = await customerJar.req("/api/cart", {
    method: "POST",
    body: JSON.stringify({ variantId, quantity: 1 }),
  });
  assert.equal(guestCartAdd.status, 201);

  const uniqueEmail = `e2e_${Date.now()}@thriftculture.in`;
  const reg = await customerJar.req("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Rohan Verma",
      email: uniqueEmail,
      phone: "+91 98111 22334",
      password: "Password123",
    }),
  });
  assert.equal(reg.status, 201);

  // Verify cart merged and coupon THRIFT10 applies
  const cartAfterReg = await customerJar.req("/api/cart");
  assert.equal((cartAfterReg.json.cart as { itemCount: number }).itemCount, 1);

  const itemId = ((cartAfterReg.json.cart as { items: Array<{ id: string }> }).items[0]).id;
  const qtyUpd = await customerJar.req("/api/cart", {
    method: "PATCH",
    body: JSON.stringify({ itemId, quantity: 2 }),
  });
  assert.equal(qtyUpd.status, 200);
  assert.equal((qtyUpd.json.cart as { itemCount: number }).itemCount, 2);

  const couponRes = await customerJar.req("/api/coupons/validate", {
    method: "POST",
    body: JSON.stringify({ code: "THRIFT10" }),
  });
  assert.equal(couponRes.status, 200);
  assert.ok((couponRes.json.discount as number) > 0);
  console.log("✔ 3. Registration, guest cart merge, qty update & coupon verified");

  // 4. Wishlist toggle
  const wishToggle = await customerJar.req("/api/wishlist", {
    method: "POST",
    body: JSON.stringify({ productId: products[0].id }),
  });
  assert.equal(wishToggle.status, 201);
  assert.equal(wishToggle.json.wishlisted, true);
  console.log("✔ 4. Wishlist toggle verified");

  // 5. RBAC: Customer must be blocked from Admin endpoints
  const forbiddenAdmin = await customerJar.req("/api/admin/overview");
  assert.equal(forbiddenAdmin.status, 403);
  console.log("✔ 5. RBAC protection on admin APIs verified (403 for customer)");

  // 6. Checkout + Sandbox Signature Verification + Order Tracking
  const checkoutRes = await customerJar.req("/api/checkout", {
    method: "POST",
    body: JSON.stringify({
      paymentMethod: "SANDBOX_UPI",
      couponCode: "THRIFT10",
      shippingAddress: {
        label: "Home",
        fullName: "Rohan Verma",
        phone: "9811122334",
        line1: "22 Indiranagar 100ft Road",
        city: "Bengaluru",
        state: "Karnataka",
        postalCode: "560038",
        country: "India",
      },
    }),
  });
  assert.equal(checkoutRes.status, 200);
  assert.equal(checkoutRes.json.requiresPaymentStep, true);
  const order = checkoutRes.json.order as { id: string; orderNumber: string };
  const gateway = checkoutRes.json.gateway as { providerOrderId: string };

  // Forged signature must fail
  const forgedVerify = await customerJar.req("/api/payments/verify", {
    method: "POST",
    body: JSON.stringify({
      orderId: order.id,
      providerOrderId: gateway.providerOrderId,
      providerPaymentId: "pay_forged",
      signature: "invalid_sig",
    }),
  });
  assert.equal(forgedVerify.status, 400);

  // Legitimate sandbox completion
  const payDone = await customerJar.req("/api/payments/sandbox-complete", {
    method: "POST",
    body: JSON.stringify({
      orderId: order.id,
      providerOrderId: gateway.providerOrderId,
      outcome: "SUCCESS",
      methodLabel: "Sandbox UPI",
    }),
  });
  assert.equal(payDone.status, 200);
  assert.equal(payDone.json.success, true);

  const trackRes = await customerJar.req(`/api/orders/${order.orderNumber}`);
  assert.equal(trackRes.status, 200);
  assert.equal((trackRes.json.order as { status: string }).status, "CONFIRMED");
  assert.equal((trackRes.json.order as { paymentStatus: string }).paymentStatus, "PAID");
  console.log("✔ 6. Checkout, signature verification & order tracking verified");

  // 7. Webhook signature verification check
  const badHook = await customerJar.req("/api/webhooks/razorpay", {
    method: "POST",
    headers: { "x-razorpay-signature": "bad" },
    body: JSON.stringify({ event: "payment.captured" }),
  });
  assert.equal(badHook.status, 401);

  const hookPayload = JSON.stringify({
    event: "payment.captured",
    payload: { payment: { entity: { order_id: gateway.providerOrderId, id: "pay_wh_1" } } },
  });
  const secret = process.env.JWT_SECRET || "tc-local-dev-jwt-secret-key-9f3a8e1c4b2d705a6e8f1c3b";
  const goodSig = crypto.createHmac("sha256", secret).update(hookPayload).digest("hex");
  const goodHook = await customerJar.req("/api/webhooks/razorpay", {
    method: "POST",
    headers: { "x-razorpay-signature": goodSig },
    body: hookPayload,
  });
  assert.equal(goodHook.status, 200);
  console.log("✔ 7. Payment webhook HMAC verification verified");

  // 8. Admin login, analytics, order update, email logs, and contact form
  const adminLogin = await adminJar.req("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: process.env.ADMIN_SEED_EMAIL || "admin@thriftculture.in",
      password: process.env.ADMIN_SEED_PASSWORD || "Admin@Thrift2026",
    }),
  });
  assert.equal(adminLogin.status, 200);

  const ovRes = await adminJar.req("/api/admin/overview");
  assert.equal(ovRes.status, 200);
  assert.ok((ovRes.json.kpis as { totalRevenue: number }).totalRevenue > 0);

  const shipRes = await adminJar.req(`/api/admin/orders/${order.id}`, {
    method: "PATCH",
    body: JSON.stringify({
      status: "SHIPPED",
      courierName: "Delhivery Air",
      trackingNumber: "DLV123456789IN",
    }),
  });
  assert.equal(shipRes.status, 200);
  assert.equal((shipRes.json.order as { status: string }).status, "SHIPPED");

  const emailLogs = await adminJar.req("/api/admin/emails");
  assert.equal(emailLogs.status, 200);
  const emails = emailLogs.json.emails as Array<{ type: string; toEmail: string }>;
  assert.ok(emails.some((e) => e.toEmail === uniqueEmail && e.type === "ORDER_CONFIRMATION"));
  assert.ok(emails.some((e) => e.toEmail === uniqueEmail && e.type === "SHIPPING_UPDATE"));

  const contactRes = await customerJar.req("/api/contact", {
    method: "POST",
    body: JSON.stringify({
      name: "Rohan Verma",
      email: uniqueEmail,
      subject: "Sizing question",
      message: "Checking chest measurements for the linen blazer.",
    }),
  });
  assert.equal(contactRes.status, 201);
  console.log("✔ 8. Admin analytics, shipping status updates, email outbox & contact verified");

  console.log("\nALL E2E VERIFICATION CHECKS PASSED!");
}

run().catch((err) => {
  console.error("E2E TEST FAILED:", err);
  process.exit(1);
});
