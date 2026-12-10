import { prisma } from "./prisma";

export interface TierRule {
  name: "BRONZE" | "SILVER" | "GOLD" | "OBSIDIAN";
  minLifetime: number;
  multiplier: number;
  perks: string[];
}

export const DEFAULT_TIER_RULES: TierRule[] = [
  {
    name: "BRONZE",
    minLifetime: 0,
    multiplier: 1,
    perks: ["Earn 1 pt per ₹20 spent", "Member exclusive drops"],
  },
  {
    name: "SILVER",
    minLifetime: 500,
    multiplier: 1.25,
    perks: ["1.25× points multiplier", "Free gift wrapping", "200 birthday bonus pts"],
  },
  {
    name: "GOLD",
    minLifetime: 1500,
    multiplier: 1.5,
    perks: ["1.5× points multiplier", "Early access to Archive Drops", "Priority returns"],
  },
  {
    name: "OBSIDIAN",
    minLifetime: 3500,
    multiplier: 2,
    perks: ["2× points multiplier", "Complimentary express shipping", "Dedicated stylist support"],
  },
];

export async function getSystemSettings() {
  return prisma.systemSetting.upsert({
    where: { key: "default" },
    update: {},
    create: {
      key: "default",
      aiEnabled: true,
      visualSearchEnabled: true,
      personalizationEnabled: true,
      aiProvider: "GEMINI",
      aiModel: "gemini-2.5-flash",
      stylistRateLimitPerMin: 25,
      visualRateLimitPerMin: 15,
    },
  });
}

export async function getLoyaltyConfig() {
  const row = await prisma.loyaltyConfig.upsert({
    where: { key: "default" },
    update: {},
    create: {
      key: "default",
      pointsPerRupeeDivisor: 20,
      rupeePerPoint: 1.0,
      pointsExpiryDays: 365,
      welcomeBonusPoints: 100,
      referralRewardPoints: 250,
      tiersJson: JSON.stringify(DEFAULT_TIER_RULES),
    },
  });

  let tiers: TierRule[] = DEFAULT_TIER_RULES;
  try {
    const parsed = JSON.parse(row.tiersJson);
    if (Array.isArray(parsed) && parsed.length > 0) {
      tiers = parsed;
    }
  } catch {
    tiers = DEFAULT_TIER_RULES;
  }

  return {
    ...row,
    tiers,
  };
}

export async function logAiUsage(params: {
  userId?: string | null;
  feature: "STYLIST" | "VISUAL_SEARCH" | "RECOMMENDATIONS";
  provider: string;
  model: string;
  latencyMs: number;
  success: boolean;
  errorMessage?: string;
  resultsCount?: number;
}) {
  try {
    await prisma.aiUsageLog.create({
      data: {
        userId: params.userId ?? null,
        feature: params.feature,
        provider: params.provider,
        model: params.model,
        latencyMs: Math.max(0, Math.round(params.latencyMs)),
        success: params.success,
        errorMessage: params.errorMessage?.slice(0, 300) ?? null,
        resultsCount: params.resultsCount ?? 0,
      },
    });
  } catch {
    // Telemetry logging failure must never abort user requests
  }
}
