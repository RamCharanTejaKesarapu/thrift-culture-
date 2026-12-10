# Thrift Culture — Loyalty, Membership, Vouchers & Referrals

## 1. Architecture Overview
- **Schema Models:** `LoyaltyAccount`, `LoyaltyTransaction`, `Referral`, `LoyaltyConfig`, `RewardVoucher` (`prisma/schema.prisma` & `prisma/schema.postgresql.prisma`)
- **Core Service:** `src/lib/loyalty.ts` & `src/lib/settings.ts`
- **Customer APIs:** `/api/loyalty`, `/api/loyalty/vouchers`, `/api/loyalty/referral`, `/api/loyalty/birthday`, `/api/checkout`
- **Admin APIs:** `/api/admin/loyalty`, `/api/admin/loyalty/config`, `/api/admin/returns/[id]`, `/api/admin/orders/[id]`, `/api/webhooks/razorpay`
- **UI:** `src/app/membership/page.tsx`, `src/app/account/page.tsx`, `src/app/checkout/page.tsx`, `src/app/register/page.tsx`, `src/components/admin/AdminStoresLoyaltyTab.tsx`

---

## 2. Configurable Membership Business Rules (`LoyaltyConfig`)
Business rules are stored in PostgreSQL / SQLite (`LoyaltyConfig` table) and editable via `/admin` → *Stores, Loyalty & Desk*:
- `pointsPerRupeeDivisor` (default `20` → 1 base pt per ₹20 spent)
- `rupeePerPoint` (default `₹1.0` per point at redemption / voucher generation)
- `pointsExpiryDays` (default `365` days applied to positive point awards via `LoyaltyTransaction.expiresAt`)
- `welcomeBonusPoints` (default `100` pts on account initialization)
- `referralRewardPoints` (default `250` pts credited to referrer on verified first paid order)
- `tiersJson`: Configurable tier array (`BRONZE` 0+ 1×, `SILVER` 500+ 1.25× + free gift wrap, `GOLD` 1500+ 1.5×, `OBSIDIAN` 3500+ 2×)

---

## 3. Transaction Integrity, Reversals & Fraud Prevention
1. **Verified Earning & Idempotency:**
   - `awardPurchasePointsTx()` executes atomically inside `prisma.$transaction()` on `/api/payments/verify`, `/api/payments/sandbox-complete`, and `/api/webhooks/razorpay` (`payment.captured`).
   - Uses unique idempotency keys (`ORDER_EARN_<orderId>`, `WELCOME_<userId>`, `BIRTHDAY_<userId>_<year>`, `REFERRAL_CREDIT_<referralId>`) so network retries or webhook replays cannot double-credit points.
2. **Refund & Cancellation Reversals (`reverseOrderLoyaltyTx`):**
   - Invoked inside transactions on `/api/admin/returns/[id]` (`REFUNDED`), `/api/admin/orders/[id]` (`CANCELLED` / `REFUNDED`), and `/api/webhooks/razorpay` (`refund.processed`).
   - Deducts earned purchase points (`REFUND_REVERSAL`), restores any points spent on the refunded order (`REDEEM_RESTORE`), clamps balance `>= 0`, and recalculates membership tier.
3. **Reward Vouchers (`RewardVoucher`):**
   - Customers exchange points via `POST /api/loyalty/vouchers` for single-use `TC-VOUCH-*` codes redeemable directly during `/api/checkout`.
4. **Points Expiration (`expireOverdueLoyaltyPoints`):**
   - Triggered cleanly via Admin automation job `EXPIRE_LOYALTY_POINTS` or `/api/jobs/run` to expire positive transactions past `expiresAt` idempotently.
5. **Referral Fraud Guards:**
   - Enforces `@unique` constraint on `Referral.refereeId` (one referral per new user), blocks self-referrals (`referrerId === userId` → HTTP `400`), and releases the referrer bonus only after the referee's first **paid** order completes.
