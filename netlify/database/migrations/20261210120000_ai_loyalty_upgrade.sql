-- Incremental upgrade for Thrift Culture PostgreSQL (Netlify DB)

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "preferencesJson" TEXT,
  ADD COLUMN IF NOT EXISTS "personalizationEnabled" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "Product"
  ADD COLUMN IF NOT EXISTS "visualAttributesJson" TEXT,
  ADD COLUMN IF NOT EXISTS "visualIndexedAt" TIMESTAMP(3);

ALTER TABLE "LoyaltyTransaction"
  ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP(3);

ALTER TABLE "InAppNotification"
  ADD COLUMN IF NOT EXISTS "dedupeKey" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "InAppNotification_dedupeKey_key" ON "InAppNotification"("dedupeKey");

CREATE TABLE IF NOT EXISTS "SystemSetting" (
  "key" TEXT NOT NULL DEFAULT 'default',
  "aiEnabled" BOOLEAN NOT NULL DEFAULT true,
  "visualSearchEnabled" BOOLEAN NOT NULL DEFAULT true,
  "personalizationEnabled" BOOLEAN NOT NULL DEFAULT true,
  "aiProvider" TEXT NOT NULL DEFAULT 'GEMINI',
  "aiModel" TEXT NOT NULL DEFAULT 'gemini-2.5-flash',
  "stylistRateLimitPerMin" INTEGER NOT NULL DEFAULT 25,
  "visualRateLimitPerMin" INTEGER NOT NULL DEFAULT 15,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("key")
);

CREATE TABLE IF NOT EXISTS "LoyaltyConfig" (
  "key" TEXT NOT NULL DEFAULT 'default',
  "pointsPerRupeeDivisor" INTEGER NOT NULL DEFAULT 20,
  "rupeePerPoint" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  "pointsExpiryDays" INTEGER NOT NULL DEFAULT 365,
  "welcomeBonusPoints" INTEGER NOT NULL DEFAULT 100,
  "referralRewardPoints" INTEGER NOT NULL DEFAULT 250,
  "tiersJson" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LoyaltyConfig_pkey" PRIMARY KEY ("key")
);

CREATE TABLE IF NOT EXISTS "RewardVoucher" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "pointsCost" INTEGER NOT NULL,
  "discountAmount" INTEGER NOT NULL,
  "minOrderAmount" INTEGER NOT NULL DEFAULT 0,
  "isUsed" BOOLEAN NOT NULL DEFAULT false,
  "usedOrderId" TEXT,
  "expiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RewardVoucher_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "RewardVoucher_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "RewardVoucher_code_key" ON "RewardVoucher"("code");
CREATE INDEX IF NOT EXISTS "RewardVoucher_userId_isUsed_idx" ON "RewardVoucher"("userId", "isUsed");

CREATE TABLE IF NOT EXISTS "AiUsageLog" (
  "id" TEXT NOT NULL,
  "userId" TEXT,
  "feature" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "model" TEXT NOT NULL,
  "latencyMs" INTEGER NOT NULL DEFAULT 0,
  "success" BOOLEAN NOT NULL DEFAULT true,
  "errorMessage" TEXT,
  "resultsCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AiUsageLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AiUsageLog_feature_createdAt_idx" ON "AiUsageLog"("feature", "createdAt");

CREATE TABLE IF NOT EXISTS "ScheduledCampaign" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "bodyHtml" TEXT NOT NULL,
  "targetSegment" TEXT NOT NULL DEFAULT 'ALL',
  "channel" TEXT NOT NULL DEFAULT 'BOTH',
  "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
  "scheduledFor" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "sentAt" TIMESTAMP(3),
  "deliveredCount" INTEGER NOT NULL DEFAULT 0,
  "failedCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ScheduledCampaign_pkey" PRIMARY KEY ("id")
);

INSERT INTO "SystemSetting" ("key", "aiEnabled", "visualSearchEnabled", "personalizationEnabled", "aiProvider", "aiModel", "stylistRateLimitPerMin", "visualRateLimitPerMin", "updatedAt")
VALUES ('default', true, true, true, 'GEMINI', 'gemini-2.5-flash', 25, 15, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "LoyaltyConfig" ("key", "pointsPerRupeeDivisor", "rupeePerPoint", "pointsExpiryDays", "welcomeBonusPoints", "referralRewardPoints", "tiersJson", "updatedAt")
VALUES (
  'default',
  20,
  1.0,
  365,
  100,
  250,
  '[{"name":"BRONZE","minLifetime":0,"multiplier":1,"perks":["Earn 1 pt per ₹20 spent","Member exclusive drops"]},{"name":"SILVER","minLifetime":500,"multiplier":1.25,"perks":["1.25x points multiplier","Free gift wrapping","200 birthday bonus pts"]},{"name":"GOLD","minLifetime":1500,"multiplier":1.5,"perks":["1.5x points multiplier","Early access to Archive Drops","Priority returns"]},{"name":"OBSIDIAN","minLifetime":3500,"multiplier":2,"perks":["2x points multiplier","Complimentary express shipping","Dedicated stylist support"]}]',
  CURRENT_TIMESTAMP
)
ON CONFLICT ("key") DO NOTHING;
