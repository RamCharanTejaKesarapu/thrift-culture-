# Thrift Culture — Deployment & External Integration Guide

## 1. Deployment Architecture
- **Frontend & Serverless API Hosting:** Netlify (`@netlify/plugin-nextjs`, `netlify.toml`, Next.js Runtime v5)
- **Live Site URL:** `https://thrift-culture.netlify.app`
- **Admin Console:** `https://thrift-culture.netlify.app/admin`
- **Production Database:** PostgreSQL provisioned via `@netlify/database` (`NETLIFY_DB_URL`), built from `prisma/schema.postgresql.prisma` inside `scripts/netlify-build.mjs`.
- **SQL Migrations Directory (`netlify/database/migrations/`):**
  1. `20261210100000_init.sql` (Core commerce schema)
  2. `20261210100100_seed.sql` (Categories, colors, sizes, products, banners, users)
  3. `20261210110000_advanced_features.sql` (Loyalty, stores, alerts, lookbooks, gift cards, tickets, analytics, jobs)
  4. `20261210110100_seed_advanced.sql` (Stores, store stock, barcodes, lookbooks, gift card, initial loyalty accounts)
  5. `20261210120000_ai_loyalty_upgrade.sql` (User preferences/opt-out, `Product.visualAttributesJson`, `SystemSetting`, `LoyaltyConfig`, `RewardVoucher`, `AiUsageLog`, `ScheduledCampaign`, `InAppNotification.dedupeKey`, `LoyaltyTransaction.expiresAt`)

---

## 2. Environment Variables & Provider Readiness Status

| Feature / Provider | Environment Variable(s) | Live Production Status | Notes / Fallback Behavior |
|---|---|---|---|
| **PostgreSQL Database** | `DATABASE_URL` / `NETLIFY_DB_URL` | **Operational (Live on Netlify)** | Auto-migrated on every Netlify deploy; local dev defaults to SQLite `file:./dev.db`. |
| **Auth / Security** | `JWT_SECRET`, `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD` | **Operational (Live on Netlify)** | `JWT_SECRET` signs auth cookies, unsubscribe tokens, and sandbox payment proofs. |
| **Gemini AI Stylist & Vision** | `GEMINI_API_KEY` | **Operational on Netlify (`GEMINI_API`)** | When set, uses `SystemSetting.aiModel` (default `gemini-2.5-flash`). Falls back transparently to `CATALOG_ENGINE` / `CATALOG_INDEX_VECTOR` if unset. |
| **Payment Gateway (Razorpay)** | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_WEBHOOK_SECRET` | **Sandbox Fallback** | Runs verified HMAC-SHA256 Test Sandbox Checkout (`SANDBOX`) until Razorpay keys are set. |
| **Transactional Email** | `RESEND_API_KEY` or `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS`, `EMAIL_FROM` | **DB Outbox Fallback** | Logs every generated HTML email cleanly to `EmailNotification` (`SANDBOX_LOGGED`) until Resend/SMTP credentials are added. |
| **Image Uploads** | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | **Local Uploads Fallback** | Uses local storage fallback until Cloudinary credentials are added. Visual Search processes customer images in memory only (no storage write). |
| **External Store POS / ERP** | `STORE_ERP_WEBHOOK_URL` | **Internal Ledger Fallback** | Uses Prisma `StoreInventory` (`INTERNAL_POS_LEDGER`) across 4 seeded flagship Indian studios until an external ERP webhook is configured. |
| **External Job Scheduler** | `CRON_SECRET` | **Manual Admin Trigger Active** | Admins run automation cycles via `/admin` → *Jobs, CSV & Audit*; set `CRON_SECRET` and point an external cron to `POST /api/jobs/run` with header `x-cron-secret: <CRON_SECRET>`. |

---

## 3. Deploying Updates cleanly
```bash
git add -A
git commit -m "..."
git push origin main
npx netlify-cli deploy --prod --build
npx prisma generate   # restores local SQLite client after Netlify PG build
```
