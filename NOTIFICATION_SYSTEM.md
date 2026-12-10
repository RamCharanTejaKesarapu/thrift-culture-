# Thrift Culture — Smart Notifications & Campaign Automation System

## 1. Architecture Overview
- **Email & Unsubscribe Adapter:** `src/lib/email.ts` (`dispatchEmail`, `sendProductAlertEmail`, `sendAbandonedCartEmail`, `sendPromotionalEmail`, `createUnsubscribeToken`, `verifyUnsubscribeToken`, `retryFailedEmails`)
- **Background Worker & Queue:** `src/lib/jobs.ts` (`enqueueJob`, `runPendingJobs`, `triggerAutomationCycle`)
- **Models:** `ProductAlert`, `NotificationPreference`, `InAppNotification`, `EmailNotification`, `ScheduledCampaign`, `BackgroundJob`
- **Customer APIs:** `GET/POST/DELETE /api/alerts`, `GET/PATCH /api/notifications`, `GET/POST /api/notifications/unsubscribe`
- **Admin / Cron APIs:** `GET/POST /api/admin/jobs`, `GET/POST /api/admin/campaigns`, `POST /api/jobs/run` (`x-cron-secret`)

---

## 2. Supported Smart Notifications & Jobs
1. **`BACK_IN_STOCK_SCAN`:** Monitors `BACK_IN_STOCK` and `SIZE_AVAILABLE` subscriptions; notifies via email + in-app inbox once target variant or product inventory exceeds 0.
2. **`PRICE_DROP_SCAN`:** Triggers `PRICE_DROP` alerts when `basePrice <= targetPrice` or discount activates, AND scans `Wishlist.priceAtAdd` to notify customers when saved items drop in price.
3. **`ABANDONED_CART_REMINDERS`:** Reminds logged-in shoppers with non-empty bags idle > 1 hour.
4. **`PROCESS_SCHEDULED_CAMPAIGNS`:** Executes scheduled `ScheduledCampaign` broadcasts segmented by `ALL`, `SILVER_PLUS`, or `VIP` (`GOLD` / `OBSIDIAN`).
5. **`LOW_STOCK_WARNING`, `DAILY_SALES_REPORT`, `EXPIRE_LOYALTY_POINTS`, `RETRY_FAILED_EMAILS`, `CLEANUP_RETENTION`:** Operational maintenance jobs.

---

## 3. Consent, Duplicate Prevention, Unsubscribe & Retries
- **Opt-In / Preference Checks:** Before dispatching alerts, abandoned-cart nudges, or campaigns, `jobs.ts` verifies `NotificationPreference` (`backInStock`, `priceDrops`, `emailMarketing`). Unconsented subscribers are automatically skipped/suppressed.
- **Duplicate Prevention (`dedupeKey`):** `InAppNotification.dedupeKey` enforces a unique daily key (`BIS_<userId>_<productId>_<variantId>_<date>`, `PRICE_DROP_<userId>_<productId>_<date>`, `CAMP_<campaignId>_<userId>`) preventing duplicate alerts.
- **One-Click Unsubscribe:** Alert, cart-recovery, and campaign emails embed an HMAC-SHA256 signed URL (`/api/notifications/unsubscribe?token=...`) verifying with `crypto.timingSafeEqual` and opting out email marketing, product alerts, and newsletter status in one action.
- **Retry Queue:** Failed `BackgroundJob` executions increment `attempts` (up to `maxAttempts: 3`) with backoff `scheduledFor`, while `RETRY_FAILED_EMAILS` re-attempts `EmailNotification` rows in `FAILED` state.
