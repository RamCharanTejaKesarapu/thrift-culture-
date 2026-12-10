# Thrift Culture — Advanced Features Repository Audit & Gap Analysis

**Date:** December 10, 2026  
**Repository:** `/Users/ramcharanteja/.gemini/antigravity/scratch/thrift-culture`  
**Stack Audited:** Next.js 16.5.1 (App Router), React 19, TypeScript, Tailwind CSS v4, Prisma ORM (SQLite local `prisma/dev.db` + PostgreSQL production `prisma/schema.postgresql.prisma` via `@netlify/database`), JWT (`jose`), `bcryptjs`, Zod, Razorpay SDK / Webhook HMAC-SHA256, Resend / Nodemailer SMTP / DB Email Outbox, Cloudinary / Local `/public/uploads`.

---

## 1. Existing Architecture Inventory

### 1.1 Database & Schema (`prisma/schema.prisma`, `prisma/schema.postgresql.prisma`)
- **Core Commerce Models:** `User`, `AdminProfile`, `Category`, `Size`, `Color`, `Product`, `ProductImage`, `ProductVariant`, `Inventory`, `Cart`, `CartItem`, `Wishlist`, `Address`, `Coupon`, `Order`, `OrderItem`, `Payment`, `ReturnRequest`, `Review`, `EmailNotification`, `SiteBanner`, `HomepageSection`, `NewsletterSubscriber`, `ContactMessage`.
- **Existing Enhancement Models:** `LoyaltyAccount`, `LoyaltyTransaction`, `Referral`, `Store`, `StoreInventory`, `ProductAlert`, `NotificationPreference`, `InAppNotification`, `GiftCard`, `GiftCardTransaction`, `Lookbook`, `LookbookItem`, `RecentlyViewed`, `SearchLog`, `SavedList`, `SavedListItem`, `SupportTicket`, `TicketMessage`, `AnalyticsEvent`, `Experiment`, `AdminAuditLog`, `BackgroundJob`.

### 1.2 Backend Services & APIs
- **AI & Personalization (`src/lib/ai.ts`):** `runStylistQuery`, `runVisualSearch`, `getPersonalizedRecommendations`, `getCompleteTheLook`. Endpoints: `/api/ai/stylist`, `/api/ai/visual-search`, `/api/ai/recommendations`.
- **Loyalty & Referrals (`src/lib/loyalty.ts`):** `getOrCreateLoyaltyAccount`, `awardPurchasePointsTx`, `resolveTierFromLifetime`. Endpoints: `/api/loyalty`, `/api/loyalty/referral`, `/api/loyalty/birthday`, `/api/admin/loyalty`.
- **Notifications & Automation (`src/lib/jobs.ts`, `src/lib/email.ts`):** `enqueueJob`, `runPendingJobs`, `triggerAutomationCycle` (back-in-stock, price drops, wishlist price drops, abandoned carts, low-stock warnings, daily sales digest, guest cart cleanup). Endpoints: `/api/alerts`, `/api/notifications`, `/api/jobs/run`, `/api/admin/jobs`.
- **Payments, Orders & Returns (`src/lib/payment.ts`):** `/api/checkout`, `/api/payments/verify`, `/api/payments/sandbox-complete`, `/api/webhooks/razorpay`, `/api/admin/orders/[id]`, `/api/admin/returns/[id]`.
- **Analytics & Audit (`src/lib/analytics.ts`, `src/lib/audit.ts`):** `recordAnalyticsEvent`, `getAdvancedAdminAnalytics`, `logAdminAudit`. Endpoints: `/api/analytics/track`, `/api/admin/analytics`, `/api/admin/audit-logs`, `/api/admin/experiments`.

### 1.3 Frontend Storefront & Admin UI
- **Storefront Components & Routes:** `AiStylistDrawer.tsx`, `SearchModal.tsx`, `PersonalizedHomeRail.tsx`, `ProductCard.tsx`, `ProductDetailClient.tsx`, `/stylist`, `/looks`, `/outfit-builder`, `/compare`, `/stores`, `/membership`, `/gift-cards`, `/support`, `/account`, `/checkout`.
- **Admin Console (`src/app/admin/page.tsx`):** `AdminAdvancedAnalyticsTab.tsx`, `AdminStoresLoyaltyTab.tsx`, `AdminOperationsTab.tsx`, plus existing `AdminProductsTab.tsx` and `AdminMarketingTab.tsx`.

---

## 2. Identified Implementation Gaps

| Area | Current State | Gaps Identified for Master Enhancement |
|---|---|---|
| **1. AI Fashion Stylist** | Single-turn query parsing budget/gender/occasion/color with Gemini 2.5 Flash prose + deterministic catalog fallback. | Missing conversational `history` context, `selectedSize` in-stock validation, `similarToProductId` / matching-piece pairing mode, response streaming (SSE), quick compare & wishlist/size selectors directly on stylist cards, and DB-configurable provider settings/rate limits/usage monitoring. |
| **2. AI Visual Search** | Hex color distance + optional Gemini Vision keywords (`multipart/form-data` & JSON). | Missing indexed catalog visual attributes/vectors on `Product`, similarity percentage score, device camera capture (`capture="environment"`), strict image MIME magic-byte/type guardrails, interactive refinement filters (category/size/color/price), and Admin visual index status/reindexing controls. |
| **3. Loyalty & Membership** | `LoyaltyAccount`, `LoyaltyTransaction`, `Referral`, purchase earn on `verify`/`sandbox-complete`, and hardcoded `TIER_CONFIG` (`BRONZE`, `SILVER`, `GOLD`, `OBSIDIAN`). | **Critical gaps:** Refund/cancellation points reversal is missing in `/api/admin/returns/[id]`, `/api/admin/orders/[id]`, and `/api/webhooks/razorpay` (and webhook missed `payment.captured` earn); tier/earning/expiry rules are hardcoded instead of DB-configurable; no points expiration enforcement or reward voucher redemption; `/membership` UI labels `ARCHIVE` instead of matching `BRONZE` / `SILVER` / `GOLD` / `OBSIDIAN`. |
| **4. Personalized Shopping Feed** | Single ranking list based only on `RecentlyViewed` + `Wishlist` gender/category. | Missing hybrid multi-rail feed (*Recommended For You*, *Based on Browsing*, *Similar to Wishlist*, *New Arrivals Matching Preferences*, *Trending in Your Category*, *Personalized Sale Deals*), `SearchLog` & purchase history signals, customer preference controls (preferred categories/colors/sizes, opt-out toggle, clear history). |
| **5. Smart Notifications & Referrals** | Alerts (`BACK_IN_STOCK`, `SIZE_AVAILABLE`, `PRICE_DROP`, `COLLECTION_DROP`) + basic job runner + referral signup bonus. | Missing duplicate alert cooldown protection, failure retry tracking, one-click HMAC-signed `/api/notifications/unsubscribe` flow, scheduled campaign creation/delivery reporting, New Collection / Personalized Sale broadcast jobs, referral link share UI (`?ref=`), and campaign conversion rate metrics. |
| **6. Interactive Outfit Builder** | Static 3-product slice (`products[0]`, `[2]`, `[1]`), no AI matching or sharing. | Needs smart wardrobe categorization (`Tops`, `Bottoms & Dresses`, `Outerwear`), "AI Complete Look From Primary Item" matching, unavailable-item alternative suggestion, Save Named Outfit, shareable URL query state (`?items=`), and per-item + bundle add-to-bag controls. |
| **7. Admin Controls & BI** | Basic analytics, jobs, experiments, store/loyalty/ticket desks. | Needs dedicated Admin UI & APIs for AI feature toggles/model selection/usage & error monitoring, Visual Search reindexing & indexing coverage, configurable Loyalty rules & voucher management, Notification campaigns & failed delivery monitoring, and attribution analytics (`AI_STYLIST_QUERY`, `AI_REC_CLICK`, `AI_ASSISTED_PURCHASE`, `VISUAL_SEARCH_*`, tier distribution, referral & wishlist-alert conversions). |
| **8. Technical Documentation** | Single general `README.md`. | All 8 dedicated technical Markdown documents requested in Priority 12 do not yet exist and will be created cleanly after implementation and live verification. |

---

## 3. Preservation Guarantees
- Core auth (`bcryptjs` + `jose`), catalog/filters, cart cookie/merge, Razorpay/Sandbox/COD checkout, email outbox, product CRUD, Cloudinary/local uploads, and existing security guards remain intact and verified via regression tests (`tests/e2e-api-test.ts`).
