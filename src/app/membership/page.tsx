"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Award, Copy, Gift, Share2, Sparkles, Ticket, Users } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";
import { shareOrCopy } from "@/lib/share";

interface TierRule {
  name: "BRONZE" | "SILVER" | "GOLD" | "OBSIDIAN";
  minLifetime: number;
  multiplier: number;
  perks: string[];
}

interface LoyaltyAccountData {
  id: string;
  tier: "BRONZE" | "SILVER" | "GOLD" | "OBSIDIAN";
  pointsBalance: number;
  lifetimePoints: number;
  referralCode: string;
  lastBirthdayRewardYear: number | null;
  transactions: Array<{
    id: string;
    type: string;
    points: number;
    description: string;
    expiresAt?: string | null;
    createdAt: string;
  }>;
}

interface VoucherItem {
  id: string;
  code: string;
  pointsCost: number;
  discountAmount: number;
  minOrderAmount: number;
  isUsed: boolean;
  expiresAt: string | null;
}

export default function MembershipPage() {
  const { user, showToast } = useStore();
  const [account, setAccount] = useState<LoyaltyAccountData | null>(null);
  const [tiers, setTiers] = useState<TierRule[]>([]);
  const [rupeePerPoint, setRupeePerPoint] = useState(1);
  const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
  const [referrals, setReferrals] = useState<
    Array<{ id: string; status: string; rewardPoints: number; createdAt: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [refCodeInput, setRefCodeInput] = useState("");
  const [birthMonthDay, setBirthMonthDay] = useState("08-15");
  const [submitting, setSubmitting] = useState(false);

  async function refreshLoyalty() {
    const res = await fetch("/api/loyalty");
    if (res.ok) {
      const data = await res.json();
      setAccount(data.account || null);
      setTiers(Array.isArray(data.tierConfig) ? data.tierConfig : []);
      if (data.config?.rupeePerPoint) setRupeePerPoint(data.config.rupeePerPoint);
      setVouchers(data.vouchers || []);
      setReferrals(data.referrals || []);
      if (data.birthMonthDay) setBirthMonthDay(data.birthMonthDay);
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/loyalty")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (data) {
          setAccount(data.account || null);
          setTiers(Array.isArray(data.tierConfig) ? data.tierConfig : []);
          if (data.config?.rupeePerPoint) setRupeePerPoint(data.config.rupeePerPoint);
          setVouchers(data.vouchers || []);
          setReferrals(data.referrals || []);
          if (data.birthMonthDay) setBirthMonthDay(data.birthMonthDay);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  async function handleApplyReferral(e: React.FormEvent) {
    e.preventDefault();
    if (!refCodeInput.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/loyalty/referral", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: refCodeInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not apply referral code", "error");
      } else {
        showToast(data.message || "Referral applied!", "success");
        setRefCodeInput("");
        await refreshLoyalty();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleClaimBirthday(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/loyalty/birthday", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ birthMonthDay }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not process birthday reward", "error");
      } else {
        showToast(data.message || "Birthday reward updated!", "success");
        await refreshLoyalty();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRedeemVoucher(pointsCost: number) {
    setSubmitting(true);
    try {
      const res = await fetch("/api/loyalty/vouchers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pointsCost }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not generate voucher", "error");
      } else {
        showToast(data.message || "Voucher ready!", "success");
        await refreshLoyalty();
      }
    } finally {
      setSubmitting(false);
    }
  }

  const orderedTiers =
    tiers.length > 0
      ? [...tiers].sort((a, b) => a.minLifetime - b.minLifetime)
      : [
          { name: "BRONZE" as const, minLifetime: 0, multiplier: 1, perks: ["Earn 1 pt per ₹20"] },
          { name: "SILVER" as const, minLifetime: 500, multiplier: 1.25, perks: ["1.25× points", "Free gift wrap"] },
          { name: "GOLD" as const, minLifetime: 1500, multiplier: 1.5, perks: ["1.5× points", "Priority returns"] },
          { name: "OBSIDIAN" as const, minLifetime: 3500, multiplier: 2, perks: ["2× points", "Express shipping"] },
        ];

  const nextTier = account
    ? orderedTiers.find((t) => t.minLifetime > account.lifetimePoints) || null
    : null;
  const progressPercent = account
    ? nextTier
      ? Math.min(100, Math.round((account.lifetimePoints / Math.max(1, nextTier.minLifetime)) * 100))
      : 100
    : 0;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="bg-[#0A0A0A] p-8 text-[#F5F0E6] sm:p-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.22em] text-neutral-400 uppercase">
              <Sparkles className="h-3.5 w-3.5 text-[#F5F0E6]" />
              Thrift Culture Circle
            </span>
            <h1 className="mt-2 text-3xl font-bold tracking-[0.08em] uppercase sm:text-4xl">
              Loyalty &amp; Membership
            </h1>
            <p className="mt-2 max-w-xl text-sm text-neutral-300">
              Earn tiered points on verified purchases, redeem at checkout (1 pt = ₹{rupeePerPoint}), convert points into checkout vouchers, and unlock birthday &amp; referral drops.
            </p>
          </div>
          {account && (
            <div className="w-full border border-neutral-700 bg-neutral-900 p-5 md:w-auto md:min-w-[280px]">
              <span className="text-[10px] font-bold tracking-[0.2em] text-neutral-400 uppercase">
                Current Tier
              </span>
              <p className="mt-1 text-2xl font-bold tracking-wider uppercase text-[#F5F0E6]">
                {account.tier}
              </p>
              <div className="mt-3 flex items-baseline justify-between border-t border-neutral-800 pt-3">
                <span className="text-xs text-neutral-400">Available Points</span>
                <span className="text-xl font-bold">{account.pointsBalance} pts</span>
              </div>
              <div className="mt-2 h-1.5 w-full bg-neutral-800">
                <div
                  className="h-1.5 bg-[#F5F0E6] transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              {nextTier ? (
                <p className="mt-1.5 text-[11px] text-neutral-400">
                  {Math.max(0, nextTier.minLifetime - account.lifetimePoints)} lifetime pts to{" "}
                  {nextTier.name} ({progressPercent}%)
                </p>
              ) : (
                <p className="mt-1.5 text-[11px] text-emerald-400">Top Obsidian Tier Reached</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Configurable Tier Matrix */}
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {orderedTiers.map((t) => (
          <div
            key={t.name}
            className={`border p-5 ${
              account?.tier === t.name
                ? "border-[#0A0A0A] bg-[#F5F0E6]/45"
                : "border-neutral-200 bg-white"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold tracking-wider uppercase">{t.name}</span>
              <Award className="h-4 w-4 text-[#0A0A0A]" />
            </div>
            <p className="mt-1 text-xs font-semibold text-neutral-500">
              {t.minLifetime}+ Lifetime Pts &bull; {t.multiplier}× Earn
            </p>
            <ul className="mt-3 space-y-1 text-xs text-neutral-700">
              {t.perks.map((perk) => (
                <li key={perk}>&bull; {perk}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {!user && !loading ? (
        <div className="mt-10 border border-neutral-200 bg-[#F7F7F5] p-8 text-center space-y-4">
          <p className="text-sm font-bold uppercase">
            Sign in to access your Loyalty Points, Reward Vouchers, Referral Link &amp; Birthday Rewards
          </p>
          <p className="text-xs text-neutral-600 max-w-md mx-auto">
            Demo Shopper Account: <code className="font-mono">aanya@thriftculture.in</code> /{" "}
            <code className="font-mono">Customer@2026</code>
          </p>
          <Link
            href="/account"
            className="inline-block bg-[#0A0A0A] px-6 py-3 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase"
          >
            Sign In / Join Circle
          </Link>
        </div>
      ) : account ? (
        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Vouchers, Referrals & Birthday */}
          <div className="lg:col-span-5 space-y-6">
            {/* Reward Vouchers Exchange */}
            <div className="border border-neutral-200 bg-white p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Ticket className="h-4 w-4" />
                <h2 className="text-xs font-bold tracking-[0.16em] uppercase">
                  Redeem Points For Checkout Vouchers
                </h2>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[250, 500, 1000].map((cost) => (
                  <button
                    key={cost}
                    type="button"
                    disabled={submitting || account.pointsBalance < cost}
                    onClick={() => handleRedeemVoucher(cost)}
                    className="border border-[#0A0A0A] p-2.5 text-center text-xs hover:bg-[#0A0A0A] hover:text-[#F5F0E6] disabled:opacity-40 transition"
                  >
                    <span className="block font-bold">{cost} pts</span>
                    <span className="text-[10px]">
                      {formatPrice(Math.round(cost * rupeePerPoint))} Off
                    </span>
                  </button>
                ))}
              </div>
              {vouchers.length > 0 && (
                <div className="divide-y divide-neutral-200 border-t pt-2 text-xs">
                  {vouchers.slice(0, 4).map((v) => (
                    <div key={v.id} className="flex items-center justify-between py-2">
                      <div>
                        <span className="font-mono font-bold">{v.code}</span>
                        <p className="text-[10px] text-neutral-500">
                          {formatPrice(v.discountAmount)} off (Min{" "}
                          {formatPrice(v.minOrderAmount)})
                        </p>
                      </div>
                      {v.isUsed ? (
                        <span className="text-[10px] font-semibold text-neutral-400 uppercase">
                          Used
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(v.code);
                            showToast(`Copied voucher ${v.code} for checkout`, "success");
                          }}
                          className="text-[10px] font-bold underline uppercase"
                        >
                          Copy Code
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Referral Program */}
            <div className="border border-neutral-200 bg-white p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                <h2 className="text-xs font-bold tracking-[0.16em] uppercase">
                  Referral Program (Earn 250 Pts)
                </h2>
              </div>
              <p className="text-xs text-neutral-600">
                Share your code or referral link with friends. Once their first order payment is verified, you earn 250 bonus points!
              </p>
              <div className="flex items-center justify-between border border-dashed border-[#0A0A0A] bg-[#F5F0E6]/40 px-4 py-3">
                <span className="font-mono text-sm font-bold">{account.referralCode}</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(account.referralCode);
                      showToast("Referral code copied!", "success");
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold uppercase hover:underline"
                  >
                    <Copy className="h-3.5 w-3.5" /> Code
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const shareUrl = `${window.location.origin}/register?ref=${account.referralCode}`;
                      const outcome = await shareOrCopy({
                        title: "Join Thrift Culture Circle",
                        text: `Sign up with my Thrift Culture referral code ${account.referralCode} for bonus rewards!`,
                        url: shareUrl,
                      });
                      if (outcome === "copied") {
                        showToast("Shareable referral link copied!", "success");
                      } else if (outcome === "shared") {
                        showToast("Shared invite link!", "success");
                      }
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 text-xs font-bold uppercase hover:underline"
                  >
                    <Share2 className="h-3.5 w-3.5" /> Share Link
                  </button>
                </div>
              </div>

              <form onSubmit={handleApplyReferral} className="pt-2 border-t border-neutral-200 space-y-2">
                <label className="block text-[11px] font-bold uppercase text-neutral-600">
                  Have a Friend&apos;s Referral Code?
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={refCodeInput}
                    onChange={(e) => setRefCodeInput(e.target.value)}
                    placeholder="Enter referral code (e.g. FOUNDER500)"
                    className="flex-1 border border-neutral-300 px-3 py-2 text-xs uppercase outline-none focus:border-[#0A0A0A]"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="bg-[#0A0A0A] px-4 py-2 text-xs font-bold text-[#F5F0E6] uppercase"
                  >
                    Apply
                  </button>
                </div>
              </form>
              {referrals.length > 0 && (
                <p className="text-[11px] text-neutral-500">
                  Successful / Pending Referrals: <strong>{referrals.length}</strong>
                </p>
              )}
            </div>

            {/* Birthday Bonus */}
            <form
              onSubmit={handleClaimBirthday}
              className="border border-neutral-200 bg-white p-6 space-y-3"
            >
              <div className="flex items-center gap-2">
                <Gift className="h-4 w-4" />
                <h2 className="text-xs font-bold tracking-[0.16em] uppercase">
                  Annual Birthday Bonus
                </h2>
              </div>
              <p className="text-xs text-neutral-600">
                Save your birth month &amp; day (`MM-DD`) to claim your annual birthday reward drop.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  pattern="\d{2}-\d{2}"
                  required
                  value={birthMonthDay}
                  onChange={(e) => setBirthMonthDay(e.target.value)}
                  placeholder="MM-DD"
                  className="flex-1 border border-neutral-300 px-3 py-2 text-xs outline-none focus:border-[#0A0A0A]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-[#0A0A0A] px-4 py-2 text-xs font-bold text-[#F5F0E6] uppercase"
                >
                  Save &amp; Claim
                </button>
              </div>
            </form>
          </div>

          {/* Right: Points Ledger */}
          <div className="lg:col-span-7 border border-neutral-200 bg-white p-6">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
              <div className="flex items-center gap-2">
                <Ticket className="h-4 w-4" />
                <h2 className="text-xs font-bold tracking-[0.16em] uppercase">
                  Points Activity Ledger
                </h2>
              </div>
              <span className="text-xs text-neutral-500">
                Lifetime Earned: {account.lifetimePoints} pts
              </span>
            </div>

            {account.transactions.length === 0 ? (
              <p className="py-10 text-center text-xs text-neutral-500">
                No loyalty transactions recorded yet. Place an order or redeem a code!
              </p>
            ) : (
              <div className="divide-y divide-neutral-200">
                {account.transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between py-3.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#0A0A0A]">{tx.description}</p>
                      <p className="text-[11px] text-neutral-400">
                        {tx.type} &bull; {new Date(tx.createdAt).toLocaleDateString("en-IN")}
                        {tx.expiresAt
                          ? ` • Expires ${new Date(tx.expiresAt).toLocaleDateString("en-IN")}`
                          : ""}
                      </p>
                    </div>
                    <span
                      className={`font-bold ${
                        tx.points >= 0 ? "text-emerald-700" : "text-[#E50010]"
                      }`}
                    >
                      {tx.points >= 0 ? `+${tx.points}` : tx.points} pts
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
