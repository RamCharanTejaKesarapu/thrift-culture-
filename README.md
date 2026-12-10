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
- **Emails:** Resend API & Nodemailer SMTP/Gmail adapters with full HTML templates (`WELCOME`, `VERIFICATION`, `PASSWORD_RESET`, `ORDER_CONFIRMATION`, `PAYMENT_CONFIRMATION`, `SHIPPING_UPDATE`, `DELIVERY_CONFIRMATION`, `ORDER_CANCELLATION`, `REFUND_UPDATE`, `PROMOTIONAL_CAMPAIGN`) + Local DB Outbox logging
- **Image Uploads:** Cloudinary signed uploads + safe local `/public/uploads/` fallback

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

### Default Seeded Accounts
- **Admin Dashboard (`/admin`):** `admin@thriftculture.in` / `Admin@Thrift2026` (change `ADMIN_SEED_PASSWORD` in `.env` before deploying!)
- **Demo Customer (`/account`):** `aanya@thriftculture.in` / `Customer@2026`

---

## Switching to Production External Services

Update `.env` (or Vercel Project Environment Variables) whenever you are ready to connect external accounts:

1. **PostgreSQL (Neon / Supabase / Railway):**
   - Copy `prisma/schema.postgresql.prisma` over `prisma/schema.prisma`
   - Set `DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/thrift_culture?sslmode=require"`
   - Run `npx prisma migrate deploy && npx tsx prisma/seed.ts`
2. **Razorpay Payments:**
   - Create an account at https://dashboard.razorpay.com/
   - Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, and `RAZORPAY_WEBHOOK_SECRET`
   - Point Razorpay Webhooks to `https://thriftculture.in/api/webhooks/razorpay`
3. **Email Provider (Resend or Gmail SMTP):**
   - **Resend:** Set `RESEND_API_KEY` and `EMAIL_FROM`
   - **Gmail / SMTP:** Set `SMTP_HOST="smtp.gmail.com"`, `SMTP_PORT="587"`, `SMTP_USER`, and a Google App Password in `SMTP_PASS`
4. **Cloudinary Image Storage:**
   - Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`
5. **Deploy to Vercel:**
   - Push to GitHub and import into Vercel (`vercel.json` is preconfigured)
   - Add all `.env` variables in Vercel Project Settings -> Environment Variables
   - Attach your custom domain (`thriftculture.in`) with automatic SSL.
