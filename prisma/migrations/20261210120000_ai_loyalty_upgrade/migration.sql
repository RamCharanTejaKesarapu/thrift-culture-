-- AlterTable
ALTER TABLE "InAppNotification" ADD COLUMN "dedupeKey" TEXT;

-- AlterTable
ALTER TABLE "LoyaltyTransaction" ADD COLUMN "expiresAt" DATETIME;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN "visualAttributesJson" TEXT;
ALTER TABLE "Product" ADD COLUMN "visualIndexedAt" DATETIME;

-- CreateTable
CREATE TABLE "SystemSetting" (
    "key" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "aiEnabled" BOOLEAN NOT NULL DEFAULT true,
    "visualSearchEnabled" BOOLEAN NOT NULL DEFAULT true,
    "personalizationEnabled" BOOLEAN NOT NULL DEFAULT true,
    "aiProvider" TEXT NOT NULL DEFAULT 'GEMINI',
    "aiModel" TEXT NOT NULL DEFAULT 'gemini-2.5-flash',
    "stylistRateLimitPerMin" INTEGER NOT NULL DEFAULT 25,
    "visualRateLimitPerMin" INTEGER NOT NULL DEFAULT 15,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "LoyaltyConfig" (
    "key" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "pointsPerRupeeDivisor" INTEGER NOT NULL DEFAULT 20,
    "rupeePerPoint" REAL NOT NULL DEFAULT 1.0,
    "pointsExpiryDays" INTEGER NOT NULL DEFAULT 365,
    "welcomeBonusPoints" INTEGER NOT NULL DEFAULT 100,
    "referralRewardPoints" INTEGER NOT NULL DEFAULT 250,
    "tiersJson" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "RewardVoucher" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "pointsCost" INTEGER NOT NULL,
    "discountAmount" INTEGER NOT NULL,
    "minOrderAmount" INTEGER NOT NULL DEFAULT 0,
    "isUsed" BOOLEAN NOT NULL DEFAULT false,
    "usedOrderId" TEXT,
    "expiresAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RewardVoucher_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AiUsageLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "feature" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "latencyMs" INTEGER NOT NULL DEFAULT 0,
    "success" BOOLEAN NOT NULL DEFAULT true,
    "errorMessage" TEXT,
    "resultsCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "ScheduledCampaign" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "bodyHtml" TEXT NOT NULL,
    "targetSegment" TEXT NOT NULL DEFAULT 'ALL',
    "channel" TEXT NOT NULL DEFAULT 'BOTH',
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "scheduledFor" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" DATETIME,
    "deliveredCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'CUSTOMER',
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "verificationToken" TEXT,
    "verificationExpires" DATETIME,
    "resetToken" TEXT,
    "resetExpires" DATETIME,
    "birthMonthDay" TEXT,
    "fitProfileJson" TEXT,
    "fitConsentAt" DATETIME,
    "preferencesJson" TEXT,
    "personalizationEnabled" BOOLEAN NOT NULL DEFAULT true,
    "analyticsConsent" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_User" ("analyticsConsent", "birthMonthDay", "createdAt", "email", "emailVerified", "fitConsentAt", "fitProfileJson", "id", "isActive", "name", "passwordHash", "phone", "resetExpires", "resetToken", "role", "updatedAt", "verificationExpires", "verificationToken") SELECT "analyticsConsent", "birthMonthDay", "createdAt", "email", "emailVerified", "fitConsentAt", "fitProfileJson", "id", "isActive", "name", "passwordHash", "phone", "resetExpires", "resetToken", "role", "updatedAt", "verificationExpires", "verificationToken" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_verificationToken_key" ON "User"("verificationToken");
CREATE UNIQUE INDEX "User_resetToken_key" ON "User"("resetToken");
CREATE INDEX "User_email_idx" ON "User"("email");
CREATE INDEX "User_role_idx" ON "User"("role");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "RewardVoucher_code_key" ON "RewardVoucher"("code");

-- CreateIndex
CREATE INDEX "RewardVoucher_userId_isUsed_idx" ON "RewardVoucher"("userId", "isUsed");

-- CreateIndex
CREATE INDEX "AiUsageLog_feature_createdAt_idx" ON "AiUsageLog"("feature", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "InAppNotification_dedupeKey_key" ON "InAppNotification"("dedupeKey");

