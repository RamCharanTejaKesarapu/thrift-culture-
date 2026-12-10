# Thrift Culture — Full-Stack Fashion E-Commerce Platform

**Brand:** Thrift Culture (`TC`) — *Buy • Wear • Repeat*  
**Live Preview / Netlify:** `https://thrift-culture.netlify.app`  
**GitHub Repository:** `https://github.com/RamCharanTejaKesarapu/thrift-culture-`  
**Support:** `support@thriftculture.in` · **Currency:** India (`INR ₹`)

A complete, production-ready fashion e-commerce storefront, REST API backend, relational Prisma database, checkout & webhook pipeline, automated email notification system, and full-featured Admin Dashboard inspired by the H&M India shopping experience.

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/RamCharanTejaKesarapu/thrift-culture-)

---

## Tech Stack

- **Frontend & Backend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS
- **Database & ORM:** Prisma ORM (`SQLite` locally for zero-config startup; `prisma/schema.postgresql.prisma` + `docker-compose.yml` included for production PostgreSQL on Neon/Supabase/AWS RDS)
- **Authentication & Security:** `bcryptjs` password hashing, `jose` HTTP-only JWT session cookies, RBAC (`CUSTOMER`, `ADMIN`, `SUPER_ADMIN`), Zod input validation, sliding-window rate limiting, CSRF origin checks, magic-byte upload validation
- **Payments:** Razorpay Orders API + HMAC-SHA256 Signature & Webhook Verification (`/api/webhooks/razorpay`) + Cash on Delivery + verified Local Test Sandbox Gateway
- **Emails:** Resend API & Nodemailer SMTP/Gmail adapters with full HTML templates (`WELCOME`, `VERIFICATION`, `PASSWORD_RESET`, `ORDER_CONFIRMATION`, `PAYMENT_CONFIRMATION`, `SHIPPING_UPDATE`, `DELIVERY_CONFIRMATION`, `ORDER_CANCELLATION`, `REFUND_UPDATE`, `PROMOTIONAL_CAMPAIGN`, `BACK_IN_STOCK`, `PRICE_DROP`, `ABANDONED_CART`, `GIFT_CARD`, `DAILY_REPORT`) + Local DB Outbox logging
- **Image Uploads:** Cloudinary signed uploads + safe local `/public/uploads/` fallback

---

## Advanced Omnichannel, AI & Loyalty Capabilities

1. **AI Fashion Stylist & Visual Discovery (`/stylist`, AI Drawer, Search Modal Tabs):**
   - Natural-language conversational shopping assistant with occasion & budget extraction grounded strictly in active in-stock inventory (`/api/ai/stylist`, `/api/ai/recommendations`, Complete The Look).
   - Visual Image Search (`/api/ai/visual-search`) with client-side dominant palette extraction + swatch similarity matching.
   - Uses Gemini 2.5 Flash REST API when `GEMINI_API_KEY` is configured and falls back transparently to a deterministic catalog/color/occasion scoring engine otherwise.
2. **Smart Size & Fit (`/product/[slug]`, `/account`):**
   - Interactive Smart Size Recommender (`/api/fit/recommend`) supporting XS–XXL apparel, numeric waist denim (`28`–`34`), and youth/kids scales.
   - Consent-gated `FitProfile` storage with explicit opt-in & instant deletion (`/api/fit/profile`).
   - Dynamic product-specific measurement matrices (`measurementJson`), model stats (`modelInfo`), and customer fit consensus (`RUNS_SMALL` / `TRUE_TO_SIZE` / `RUNS_LARGE`) on reviews.
3. **Thrift Culture Circle Loyalty & Membership (`/membership`):**
   - Tiers (`ARCHIVE`, `SILVER`, `OBSIDIAN`), atomic points accrual on verified payment, checkout points redemption (`1 pt = ₹1`), duplicate-proof referral rewards (`/api/loyalty/referral`), and annual birthday bonus claims (`/api/loyalty/birthday`).
4. **Advanced Discovery, Lookbooks & Comparison (`/looks`, `/outfit-builder`, `/compare`):**
   - Editorial Lookbooks with 1-click *Add Full Look to Bag*, interactive Mix-and-Match Outfit Builder (`/outfit-builder`), Side-by-Side Comparison (`/compare`), Recently Viewed strip, Popular Search Autocomplete (`/api/search/suggest`), and Barcode/SKU lookup (`/api/products/barcode/[code]`).
5. **Omnichannel Stores & Click & Collect (`/stores`, `/stores/[slug]`, `/checkout`):**
   - 4 Indian flagship studios (Mumbai, New Delhi, Bengaluru, Hyderabad) with live `StoreInventory` by variant/size, pickup code generation on Click & Collect checkout, and `STORE_ERP_WEBHOOK_URL` provider abstraction reporting (`EXTERNAL_ERP` vs `INTERNAL_POS_LEDGER`).
6. **Gifting & Digital Gift Cards (`/gift-cards`, `/checkout`, `/orders/[orderNumber]`):**
   - Instant e-gift card issuance & public balance verification (`TC-GIFT-2026-1000`), signature linen gift wrap (`+₹99`), gift messages, atomic balance deduction at checkout, and printable price-redacted Gift Receipts (`?gift=1`).
7. **Product Alerts, Notification Center, Saved Lists & Support Desk (`/account`, `/support`):**
   - Restock / Size Available / Price Drop subscriptions (`/api/alerts`), granular notification & analytics privacy toggles (`/api/notifications`), custom shopping lists (`/api/lists`), and threaded support concierge tickets (`/api/tickets`).
8. **Admin Intelligence, Automation & Operations (`/admin`):**
   - Conversion funnel analytics, CLV & RFM customer segmentation, inventory velocity/runway demand forecasting, abandoned cart recovery, A/B experiment toggles (`/api/admin/experiments`), bulk CSV export & price/discount import + bulk secondary image attachment (`/api/admin/import-export`), Click & Collect pickup fulfillment, loyalty manual adjustments, RBAC staff permissions & audit trail (`/api/admin/audit-logs`), and idempotent background job orchestration (`/api/admin/jobs`, `POST /api/jobs/run` protected by `CRON_SECRET`).

---

## Local Quick Start

```bash
npm install
cp .env.example .env
npx prisma migrate deploy
npx tsx prisma/seed.ts
npm run dev
```

Open `http://localhost:3000`.

### Default Seeded Accounts & Demo Codes
- **Admin Dashboard (`/admin`):** `admin@thriftculture.in` / `Admin@Thrift2026` (OBSIDIAN tier, 2500 pts, referral `FOUNDER500`; change `ADMIN_SEED_PASSWORD` in `.env` before deploying!)
- **Demo Customer (`/account`):** `aanya@thriftculture.in` / `Customer@2026` (SILVER tier, 650 pts, referral `AANYA250`)
- **Demo Gift Card (`/gift-cards` / `/checkout`):** `TC-GIFT-2026-1000` (₹1,500 balance)
- **Sample Hangtag Barcodes (`/stores` or Search):** `890100010001` through `890100010012`

---

## Switching to Production External Services

Update `.env` (or Netlify / Vercel Project Environment Variables) whenever you are ready to connect external accounts:

1. **PostgreSQL (Neon / Netlify DB / Supabase / Railway):**
   - For **Netlify**: `@netlify/database` (`NETLIFY_DB_URL`) applies incremental SQL files in `netlify/database/migrations/` automatically on deploy (`20261210100000_init.sql` through `20261210110100_seed_advanced.sql`).
   - For **standalone PostgreSQL**: copy `prisma/schema.postgresql.prisma` over `prisma/schema.prisma`, set `DATABASE_URL`, and run `npx prisma migrate deploy && npx tsx prisma/seed.ts`.
2. **Gemini AI Stylist (Optional):**
   - Set `GEMINI_API_KEY` from Google AI Studio to route `/api/ai/stylist` and `/api/ai/visual-search` responses through Gemini 2.5 Flash while keeping catalog grounding intact.
3. **External Store POS / ERP (Optional):**
   - Set `STORE_ERP_WEBHOOK_URL` when connecting a live retail POS feed; otherwise `/api/stores` uses the database `StoreInventory` ledger and reports `provider: "INTERNAL_POS_LEDGER"`.
4. **Scheduled Automation Cron (Optional):**
   - Set `CRON_SECRET` and point a scheduler (e.g. GitHub Actions / Netlify Scheduled Function) to `POST https://thrift-culture.netlify.app/api/jobs/run` with header `Authorization: Bearer <CRON_SECRET>`.
5. **Razorpay Payments:**
   - Create an account at https://dashboard.razorpay.com/
   - Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, and `RAZORPAY_WEBHOOK_SECRET`
   - Point Razorpay Webhooks to `https://thrift-culture.netlify.app/api/webhooks/razorpay`
6. **Email Provider (Resend or Gmail SMTP):**
   - **Resend:** Set `RESEND_API_KEY` and `EMAIL_FROM`
   - **Gmail / SMTP:** Set `SMTP_HOST="smtp.gmail.com"`, `SMTP_PORT="587"`, `SMTP_USER`, and a Google App Password in `SMTP_PASS`
7. **Cloudinary Image Storage:**
   - Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`
