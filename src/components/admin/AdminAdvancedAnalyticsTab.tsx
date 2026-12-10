"use client";

import React, { useEffect, useState } from "react";
import { Beaker, Play, TrendingUp } from "lucide-react";
import { formatPrice } from "@/lib/currency";
import { useStore } from "@/context/StoreContext";

interface AnalyticsPayload {
  funnel: {
    impressions: number;
    clicks: number;
    addToCarts: number;
    checkoutStarts: number;
    purchases: number;
    clickThroughRate: number;
    cartRate: number;
    checkoutConversionRate: number;
  };
  clv: {
    avgClv: number;
    totalClv: number;
    segments: { VIP: number; REPEAT: number; NEW: number; AT_RISK: number };
    topCustomers: Array<{
      id: string;
      name: string;
      email: string;
      ordersCount: number;
      lifetimeValue: number;
      tier: string;
    }>;
  };
  productPerformance: Array<{
    id: string;
    title: string;
    unitsSold: number;
    revenue: number;
    totalStock: number;
    daysRemaining: number;
    reorderRecommended: boolean;
  }>;
  demandForecast: Array<{
    id: string;
    title: string;
    totalStock: number;
    daysRemaining: number;
  }>;
  returnAnalytics: {
    totalReturns: number;
    reasons: Array<{ reason: string; count: number }>;
  };
  abandonedCarts: Array<{
    cartId: string;
    userEmail: string;
    userName: string;
    itemCount: number;
    estimatedValue: number;
    updatedAt: string;
  }>;
  topSearches: Array<{ query: string; count: number }>;
  biMetrics?: {
    aiStylistUsage: number;
    aiRecClicks: number;
    aiAssistedPurchases: number;
    visualSearchRequests: number;
    visualSearchConversions: number;
    avgAiLatencyMs: number;
    aiErrorCount: number;
    loyaltyPointsEarned: number;
    loyaltyPointsRedeemed: number;
    tierDistribution: Record<string, number>;
    referralsTotal: number;
    referralsCredited: number;
    referralConversionRate: number;
    feedEngagement: number;
    wishlistNotifConversions: number;
  };
}

interface ExperimentItem {
  id: string;
  key: string;
  name: string;
  description: string | null;
  variantsJson: string;
  trafficSplit: number;
  isActive: boolean;
  winnerVariant: string | null;
}

export function AdminAdvancedAnalyticsTab() {
  const { showToast } = useStore();
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [experiments, setExperiments] = useState<ExperimentItem[]>([]);
  const [loading, setLoading] = useState(true);

  // New Experiment form
  const [expKey, setExpKey] = useState("");
  const [expName, setExpName] = useState("");
  const [expSplit, setExpSplit] = useState("50");

  async function reloadData() {
    const [anRes, exRes] = await Promise.all([
      fetch("/api/admin/analytics", { cache: "no-store" }),
      fetch("/api/admin/experiments", { cache: "no-store" }),
    ]);
    if (anRes.ok) setData(await anRes.json());
    if (exRes.ok) {
      const ex = await exRes.json();
      setExperiments(ex.experiments || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/analytics", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/admin/experiments", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : { experiments: [] }
      ),
    ])
      .then(([an, ex]) => {
        if (!active) return;
        setData(an);
        setExperiments(ex.experiments || []);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreateExperiment(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/experiments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key: expKey,
        name: expName,
        trafficSplit: Number(expSplit),
      }),
    });
    if (res.ok) {
      showToast("A/B experiment created", "success");
      setExpKey("");
      setExpName("");
      await reloadData();
    } else {
      const d = await res.json();
      showToast(d.error || "Could not create experiment", "error");
    }
  }

  async function handleToggleExperiment(exp: ExperimentItem) {
    const res = await fetch("/api/admin/experiments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: exp.id, isActive: !exp.isActive }),
    });
    if (res.ok) {
      showToast("Experiment updated", "success");
      await reloadData();
    }
  }

  async function handleTriggerCartRecovery() {
    const res = await fetch("/api/admin/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "RUN_SINGLE",
        type: "ABANDONED_CART_REMINDERS",
      }),
    });
    if (res.ok) {
      showToast("Abandoned cart recovery job executed", "success");
    }
  }

  if (loading || !data) {
    return (
      <p className="text-xs text-neutral-500">
        Computing conversion funnel, CLV segments, and demand forecast...
      </p>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold uppercase tracking-wider">
            Conversion, CLV &amp; Demand Forecast
          </h2>
          <p className="text-xs text-neutral-500">
            Real-time funnel telemetry, RFM customer tiers, inventory velocity predictions, and A/B tests.
          </p>
        </div>
      </div>

      {/* Funnel Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="border border-neutral-200 bg-white p-4">
          <span className="text-[10px] font-bold text-neutral-500 uppercase">Impressions</span>
          <p className="mt-1 text-2xl font-bold">{data.funnel.impressions}</p>
        </div>
        <div className="border border-neutral-200 bg-white p-4">
          <span className="text-[10px] font-bold text-neutral-500 uppercase">Clicks</span>
          <p className="mt-1 text-2xl font-bold">{data.funnel.clicks}</p>
          <p className="text-[11px] text-neutral-500">{data.funnel.clickThroughRate}% CTR</p>
        </div>
        <div className="border border-neutral-200 bg-white p-4">
          <span className="text-[10px] font-bold text-neutral-500 uppercase">Add to Cart</span>
          <p className="mt-1 text-2xl font-bold">{data.funnel.addToCarts}</p>
          <p className="text-[11px] text-neutral-500">{data.funnel.cartRate}% Cart Rate</p>
        </div>
        <div className="border border-neutral-200 bg-white p-4">
          <span className="text-[10px] font-bold text-neutral-500 uppercase">Checkouts</span>
          <p className="mt-1 text-2xl font-bold">{data.funnel.checkoutStarts}</p>
        </div>
        <div className="border border-neutral-200 bg-white p-4">
          <span className="text-[10px] font-bold text-neutral-500 uppercase">Purchases</span>
          <p className="mt-1 text-2xl font-bold">{data.funnel.purchases}</p>
          <p className="text-[11px] text-emerald-700 font-semibold">
            {data.funnel.checkoutConversionRate}% Checkout Conv.
          </p>
        </div>
      </div>

      {/* Priority 9 AI, Visual, Loyalty & Referral Business Intelligence */}
      {data.biMetrics && (
        <div className="border border-neutral-200 bg-white p-5 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider">
            AI Commerce, Loyalty &amp; Visual Search BI Metrics
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
            <div className="bg-[#F7F7F5] p-3">
              <span className="text-[10px] font-bold text-neutral-500 uppercase">AI Stylist Queries</span>
              <p className="mt-1 text-lg font-bold">{data.biMetrics.aiStylistUsage}</p>
              <span className="text-[10px] text-neutral-500">
                Clicks: {data.biMetrics.aiRecClicks} &bull; Purchases: {data.biMetrics.aiAssistedPurchases}
              </span>
            </div>
            <div className="bg-[#F7F7F5] p-3">
              <span className="text-[10px] font-bold text-neutral-500 uppercase">Visual Searches</span>
              <p className="mt-1 text-lg font-bold">{data.biMetrics.visualSearchRequests}</p>
              <span className="text-[10px] text-neutral-500">
                Conv: {data.biMetrics.visualSearchConversions}
              </span>
            </div>
            <div className="bg-[#F7F7F5] p-3">
              <span className="text-[10px] font-bold text-neutral-500 uppercase">AI Latency / Errors</span>
              <p className="mt-1 text-lg font-bold">{data.biMetrics.avgAiLatencyMs} ms</p>
              <span className="text-[10px] text-neutral-500">
                Errors: {data.biMetrics.aiErrorCount}
              </span>
            </div>
            <div className="bg-[#F5F0E6] p-3">
              <span className="text-[10px] font-bold text-neutral-500 uppercase">Loyalty Issued / Used</span>
              <p className="mt-1 text-lg font-bold">
                {data.biMetrics.loyaltyPointsEarned} / {data.biMetrics.loyaltyPointsRedeemed}
              </p>
              <span className="text-[10px] text-neutral-500">Earned vs Redeemed pts</span>
            </div>
            <div className="bg-[#F5F0E6] p-3">
              <span className="text-[10px] font-bold text-neutral-500 uppercase">Referral Conversion</span>
              <p className="mt-1 text-lg font-bold">{data.biMetrics.referralConversionRate}%</p>
              <span className="text-[10px] text-neutral-500">
                {data.biMetrics.referralsCredited}/{data.biMetrics.referralsTotal} Credited
              </span>
            </div>
            <div className="bg-[#F7F7F5] p-3">
              <span className="text-[10px] font-bold text-neutral-500 uppercase">Tier Spread</span>
              <p className="mt-1 text-xs font-bold">
                B:{data.biMetrics.tierDistribution.BRONZE || 0} S:{data.biMetrics.tierDistribution.SILVER || 0} G:{data.biMetrics.tierDistribution.GOLD || 0} O:{data.biMetrics.tierDistribution.OBSIDIAN || 0}
              </p>
              <span className="text-[10px] text-neutral-500">
                Wishlist Notifs: {data.biMetrics.wishlistNotifConversions}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* CLV + Segmentation + Top Searches */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 border border-neutral-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4" /> Customer Lifetime Value &amp; Segments
            </h3>
            <span className="text-xs font-bold">
              Avg CLV: {formatPrice(data.clv.avgClv)}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2 text-center text-xs">
            <div className="bg-[#0A0A0A] text-[#F5F0E6] p-3">
              <p className="text-lg font-bold">{data.clv.segments.VIP}</p>
              <p className="text-[10px] uppercase">VIP</p>
            </div>
            <div className="bg-[#F5F0E6] p-3">
              <p className="text-lg font-bold">{data.clv.segments.REPEAT}</p>
              <p className="text-[10px] uppercase">Repeat</p>
            </div>
            <div className="bg-neutral-100 p-3">
              <p className="text-lg font-bold">{data.clv.segments.NEW}</p>
              <p className="text-[10px] uppercase">New</p>
            </div>
            <div className="bg-red-50 text-[#E50010] p-3">
              <p className="text-lg font-bold">{data.clv.segments.AT_RISK}</p>
              <p className="text-[10px] uppercase">At Risk</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-neutral-50 text-[10px] font-bold uppercase">
                <tr>
                  <th className="p-2">Customer</th>
                  <th className="p-2">Tier</th>
                  <th className="p-2">Orders</th>
                  <th className="p-2">Lifetime Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.clv.topCustomers.map((c) => (
                  <tr key={c.id}>
                    <td className="p-2 font-semibold">{c.name}</td>
                    <td className="p-2">{c.tier}</td>
                    <td className="p-2">{c.ordersCount}</td>
                    <td className="p-2 font-bold">{formatPrice(c.lifetimeValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="border border-neutral-200 bg-white p-5">
            <h3 className="text-xs font-bold uppercase tracking-wider">
              Popular Storefront Searches
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {data.topSearches.map((s) => (
                <span
                  key={s.query}
                  className="bg-[#F7F7F5] border border-neutral-200 px-3 py-1 text-xs"
                >
                  {s.query} <strong className="ml-1">({s.count})</strong>
                </span>
              ))}
            </div>
          </div>

          <div className="border border-neutral-200 bg-white p-5 space-y-2 text-xs">
            <h3 className="font-bold uppercase tracking-wider">
              Return Analytics ({data.returnAnalytics.totalReturns} Requests)
            </h3>
            {data.returnAnalytics.reasons.length === 0 ? (
              <p className="text-neutral-500">No return requests logged.</p>
            ) : (
              data.returnAnalytics.reasons.map((r) => (
                <div key={r.reason} className="flex justify-between border-b pb-1">
                  <span>{r.reason}</span>
                  <span className="font-bold">{r.count}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Product Performance & Demand Forecast */}
      <div className="border border-neutral-200 bg-white p-5">
        <h3 className="text-xs font-bold uppercase tracking-wider mb-3">
          Product Velocity &amp; Inventory Forecast
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-neutral-50 text-[10px] font-bold uppercase">
              <tr>
                <th className="p-2.5">Product</th>
                <th className="p-2.5">Units Sold</th>
                <th className="p-2.5">Revenue</th>
                <th className="p-2.5">On Hand</th>
                <th className="p-2.5">Est. Runway</th>
                <th className="p-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.productPerformance.map((p) => (
                <tr key={p.id}>
                  <td className="p-2.5 font-semibold">{p.title}</td>
                  <td className="p-2.5">{p.unitsSold}</td>
                  <td className="p-2.5 font-bold">{formatPrice(p.revenue)}</td>
                  <td className="p-2.5">{p.totalStock}</td>
                  <td className="p-2.5">~{p.daysRemaining} days</td>
                  <td className="p-2.5">
                    {p.reorderRecommended ? (
                      <span className="bg-red-50 px-2 py-0.5 text-[10px] font-bold text-[#E50010] uppercase">
                        Reorder Soon
                      </span>
                    ) : (
                      <span className="text-emerald-700 font-semibold">Healthy</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Abandoned Carts + Experiments */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 border border-neutral-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider">
              Active / Abandoned Carts ({data.abandonedCarts.length})
            </h3>
            <button
              type="button"
              onClick={handleTriggerCartRecovery}
              className="inline-flex items-center gap-1 bg-[#0A0A0A] px-3 py-1.5 text-[10px] font-bold text-[#F5F0E6] uppercase"
            >
              <Play className="h-3 w-3" /> Send Recovery Reminders
            </button>
          </div>
          {data.abandonedCarts.length === 0 ? (
            <p className="text-xs text-neutral-500">No open unpurchased carts right now.</p>
          ) : (
            <div className="divide-y text-xs">
              {data.abandonedCarts.slice(0, 6).map((c) => (
                <div key={c.cartId} className="flex justify-between py-2">
                  <div>
                    <p className="font-semibold">{c.userName}</p>
                    <p className="text-[11px] text-neutral-500">
                      {c.userEmail} &bull; {c.itemCount} item(s)
                    </p>
                  </div>
                  <span className="font-bold">{formatPrice(c.estimatedValue)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 border border-neutral-200 bg-white p-5 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
            <Beaker className="h-4 w-4" /> A/B Testing Experiments
          </h3>
          <div className="space-y-2">
            {experiments.map((ex) => (
              <div
                key={ex.id}
                className="flex items-center justify-between border border-neutral-200 p-3 text-xs"
              >
                <div>
                  <p className="font-bold">
                    {ex.name} <span className="font-mono text-[10px] text-neutral-500">({ex.key})</span>
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    Split: {ex.trafficSplit}% &bull; Variants: {ex.variantsJson}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleExperiment(ex)}
                  className={`px-3 py-1 text-[10px] font-bold uppercase ${
                    ex.isActive
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-neutral-100 text-neutral-500"
                  }`}
                >
                  {ex.isActive ? "Running" : "Paused"}
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleCreateExperiment} className="flex flex-wrap gap-2 border-t pt-3">
            <input
              required
              value={expKey}
              onChange={(e) => setExpKey(e.target.value)}
              placeholder="key (e.g. pdp_size_cta)"
              className="flex-1 border border-neutral-300 px-2.5 py-1.5 text-xs"
            />
            <input
              required
              value={expName}
              onChange={(e) => setExpName(e.target.value)}
              placeholder="Experiment Name"
              className="flex-1 border border-neutral-300 px-2.5 py-1.5 text-xs"
            />
            <input
              type="number"
              min={10}
              max={90}
              value={expSplit}
              onChange={(e) => setExpSplit(e.target.value)}
              className="w-16 border border-neutral-300 px-2 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="bg-[#0A0A0A] px-3.5 py-1.5 text-[11px] font-bold text-[#F5F0E6] uppercase"
            >
              Add Test
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
