"use client";

import React, { useEffect, useState } from "react";
import { Award, LifeBuoy, MapPin } from "lucide-react";
import { formatPrice } from "@/lib/currency";
import { useStore } from "@/context/StoreContext";

interface StoreRecord {
  id: string;
  name: string;
  city: string;
  inventory: Array<{
    id: string;
    quantity: number;
    variant: {
      id: string;
      sku: string;
      size: { code: string };
      color: { name: string };
      product: { title: string };
    };
  }>;
}

interface PickupOrderRecord {
  id: string;
  orderNumber: string;
  pickupCode: string | null;
  pickupStatus: string | null;
  totalAmount: number;
  pickupStore: { name: string; city: string } | null;
  user: { name: string; email: string };
}

interface LoyaltyRecord {
  id: string;
  tier: string;
  pointsBalance: number;
  lifetimePoints: number;
  referralCode: string;
  user: { name: string; email: string };
}

interface TicketRecord {
  id: string;
  ticketNumber: string;
  category: string;
  status: string;
  subject: string;
  user: { name: string; email: string } | null;
  messages: Array<{ id: string; senderRole: string; body: string }>;
}

export function AdminStoresLoyaltyTab() {
  const { showToast } = useStore();
  const [stores, setStores] = useState<StoreRecord[]>([]);
  const [pickupOrders, setPickupOrders] = useState<PickupOrderRecord[]>([]);
  const [accounts, setAccounts] = useState<LoyaltyRecord[]>([]);
  const [giftCardsCount, setGiftCardsCount] = useState(0);
  const [referralsCount, setReferralsCount] = useState(0);
  const [tickets, setTickets] = useState<TicketRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedStoreId, setSelectedStoreId] = useState("");
  const [ptsDelta, setPtsDelta] = useState<Record<string, string>>({});
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});
  const [loyConfig, setLoyConfig] = useState<{
    pointsPerRupeeDivisor: number;
    rupeePerPoint: number;
    pointsExpiryDays: number;
    welcomeBonusPoints: number;
    referralRewardPoints: number;
  } | null>(null);
  const [vouchers, setVouchers] = useState<
    Array<{ id: string; code: string; discountAmount: number; isUsed: boolean; user: { name: string } }>
  >([]);

  async function reload() {
    const [stRes, loyRes, tkRes, cfgRes] = await Promise.all([
      fetch("/api/admin/stores", { cache: "no-store" }),
      fetch("/api/admin/loyalty", { cache: "no-store" }),
      fetch("/api/admin/tickets", { cache: "no-store" }),
      fetch("/api/admin/loyalty/config", { cache: "no-store" }),
    ]);
    if (stRes.ok) {
      const d = await stRes.json();
      setStores(d.stores || []);
      setPickupOrders(d.pickupOrders || []);
      if (!selectedStoreId && d.stores?.[0]?.id) setSelectedStoreId(d.stores[0].id);
    }
    if (loyRes.ok) {
      const d = await loyRes.json();
      setAccounts(d.accounts || []);
      setGiftCardsCount((d.giftCards || []).length);
      setReferralsCount((d.referrals || []).length);
    }
    if (tkRes.ok) {
      const d = await tkRes.json();
      setTickets(d.tickets || []);
    }
    if (cfgRes.ok) {
      const d = await cfgRes.json();
      if (d.config) setLoyConfig(d.config);
      setVouchers(d.vouchers || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/stores", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/admin/loyalty", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/admin/tickets", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/admin/loyalty/config", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([st, loy, tk, cfg]) => {
        if (!active) return;
        if (st) {
          const stList = st.stores || [];
          setStores(stList);
          setPickupOrders(st.pickupOrders || []);
          if (stList[0]?.id) setSelectedStoreId(stList[0].id);
        }
        if (loy) {
          setAccounts(loy.accounts || []);
          setGiftCardsCount((loy.giftCards || []).length);
          setReferralsCount((loy.referrals || []).length);
        }
        if (tk) {
          setTickets(tk.tickets || []);
        }
        if (cfg) {
          if (cfg.config) setLoyConfig(cfg.config);
          setVouchers(cfg.vouchers || []);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleUpdateStoreQty(storeId: string, variantId: string, quantity: number) {
    const res = await fetch("/api/admin/stores", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storeId, variantId, quantity }),
    });
    if (res.ok) {
      showToast("Store inventory synced", "success");
      await reload();
    }
  }

  async function handleUpdatePickup(orderId: string, pickupStatus: string) {
    const res = await fetch("/api/admin/stores", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, pickupStatus }),
    });
    if (res.ok) {
      showToast(`Pickup status updated to ${pickupStatus}`, "success");
      await reload();
    }
  }

  async function handleAdjustLoyalty(accountId: string) {
    const delta = Number(ptsDelta[accountId] || 0);
    if (!delta) return;
    const res = await fetch("/api/admin/loyalty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accountId,
        pointsDelta: delta,
        reason: "Admin console points adjustment",
      }),
    });
    if (res.ok) {
      setPtsDelta((p) => ({ ...p, [accountId]: "" }));
      showToast("Points updated", "success");
      await reload();
    }
  }

  async function handleSaveLoyaltyConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!loyConfig) return;
    const res = await fetch("/api/admin/loyalty/config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(loyConfig),
    });
    if (res.ok) {
      showToast("Loyalty program rules updated", "success");
      await reload();
    }
  }

  async function handleTicketAction(ticketId: string, status?: string) {
    const replyBody = (ticketReplies[ticketId] || "").trim();
    const res = await fetch("/api/admin/tickets", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketId, status, replyBody: replyBody || undefined }),
    });
    if (res.ok) {
      setTicketReplies((p) => ({ ...p, [ticketId]: "" }));
      showToast("Ticket updated", "success");
      await reload();
    }
  }

  if (loading) {
    return <p className="text-xs text-neutral-500">Loading stores, loyalty, and concierge desk...</p>;
  }

  const activeStore = stores.find((s) => s.id === selectedStoreId) || stores[0];

  return (
    <div className="space-y-8">
      {/* Click & Collect + Store Inventory */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 border border-neutral-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
              <MapPin className="h-4 w-4" /> Store Inventory Manager
            </h3>
            <select
              value={selectedStoreId}
              onChange={(e) => setSelectedStoreId(e.target.value)}
              className="border border-neutral-300 px-2.5 py-1 text-xs"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.city})
                </option>
              ))}
            </select>
          </div>
          {activeStore && (
            <div className="max-h-72 overflow-y-auto divide-y text-xs">
              {activeStore.inventory.slice(0, 12).map((inv) => (
                <div key={inv.id} className="flex items-center justify-between py-2 gap-2">
                  <div>
                    <p className="font-semibold">{inv.variant.product.title}</p>
                    <p className="text-[11px] text-neutral-500">
                      {inv.variant.color.name} / {inv.variant.size.code} ({inv.variant.sku})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{inv.quantity}</span>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateStoreQty(activeStore.id, inv.variant.id, inv.quantity + 5)
                      }
                      className="border border-neutral-300 px-2 py-0.5 text-[10px] font-bold hover:border-[#0A0A0A]"
                    >
                      +5
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 border border-neutral-200 bg-white p-5 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider">
            Click &amp; Collect Pickups ({pickupOrders.length})
          </h3>
          {pickupOrders.length === 0 ? (
            <p className="text-xs text-neutral-500">No Click &amp; Collect orders yet.</p>
          ) : (
            <div className="space-y-3">
              {pickupOrders.map((po) => (
                <div
                  key={po.id}
                  className="flex flex-wrap items-center justify-between gap-2 border border-neutral-200 p-3 text-xs"
                >
                  <div>
                    <p className="font-mono font-bold">
                      {po.orderNumber} &bull; Code: {po.pickupCode}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      {po.user.name} &bull; {po.pickupStore?.name} &bull; {formatPrice(po.totalAmount)}
                    </p>
                  </div>
                  <select
                    value={po.pickupStatus || "PREPARING"}
                    onChange={(e) => handleUpdatePickup(po.id, e.target.value)}
                    className="border border-neutral-300 px-2 py-1 text-[11px] font-bold"
                  >
                    <option value="PREPARING">PREPARING</option>
                    <option value="READY_FOR_PICKUP">READY FOR PICKUP</option>
                    <option value="PICKED_UP">PICKED UP</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Loyalty Accounts */}
      <div className="border border-neutral-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
            <Award className="h-4 w-4" /> Loyalty Circle Members ({accounts.length})
          </h3>
          <span className="text-[11px] text-neutral-500">
            Referrals Tracked: {referralsCount} &bull; Active Gift Cards: {giftCardsCount}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-neutral-50 text-[10px] font-bold uppercase">
              <tr>
                <th className="p-2.5">Member</th>
                <th className="p-2.5">Tier</th>
                <th className="p-2.5">Referral Code</th>
                <th className="p-2.5">Balance</th>
                <th className="p-2.5">Adjust Pts</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {accounts.map((acc) => (
                <tr key={acc.id}>
                  <td className="p-2.5 font-semibold">{acc.user.name}</td>
                  <td className="p-2.5 font-bold">{acc.tier}</td>
                  <td className="p-2.5 font-mono">{acc.referralCode}</td>
                  <td className="p-2.5 font-bold">{acc.pointsBalance} pts</td>
                  <td className="p-2.5">
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        value={ptsDelta[acc.id] || ""}
                        onChange={(e) =>
                          setPtsDelta((p) => ({ ...p, [acc.id]: e.target.value }))
                        }
                        placeholder="+100 / -50"
                        className="w-24 border border-neutral-300 px-2 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleAdjustLoyalty(acc.id)}
                        className="bg-[#0A0A0A] px-2.5 py-1 text-[10px] font-bold text-[#F5F0E6] uppercase"
                      >
                        Apply
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {loyConfig && (
          <form
            onSubmit={handleSaveLoyaltyConfig}
            className="border-t border-neutral-200 pt-4 space-y-3 text-xs"
          >
            <p className="font-bold uppercase tracking-wider">
              Configurable Loyalty Business Rules
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div>
                <label className="block text-[10px] font-bold uppercase text-neutral-500">
                  ₹ Divisor / Pt
                </label>
                <input
                  type="number"
                  min={1}
                  value={loyConfig.pointsPerRupeeDivisor}
                  onChange={(e) =>
                    setLoyConfig({
                      ...loyConfig,
                      pointsPerRupeeDivisor: Number(e.target.value) || 20,
                    })
                  }
                  className="mt-1 w-full border border-neutral-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-neutral-500">
                  ₹ Value / Pt
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0.1}
                  value={loyConfig.rupeePerPoint}
                  onChange={(e) =>
                    setLoyConfig({
                      ...loyConfig,
                      rupeePerPoint: Number(e.target.value) || 1,
                    })
                  }
                  className="mt-1 w-full border border-neutral-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-neutral-500">
                  Expiry (Days)
                </label>
                <input
                  type="number"
                  min={30}
                  value={loyConfig.pointsExpiryDays}
                  onChange={(e) =>
                    setLoyConfig({
                      ...loyConfig,
                      pointsExpiryDays: Number(e.target.value) || 365,
                    })
                  }
                  className="mt-1 w-full border border-neutral-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-neutral-500">
                  Referral Bonus
                </label>
                <input
                  type="number"
                  min={0}
                  value={loyConfig.referralRewardPoints}
                  onChange={(e) =>
                    setLoyConfig({
                      ...loyConfig,
                      referralRewardPoints: Number(e.target.value) || 250,
                    })
                  }
                  className="mt-1 w-full border border-neutral-300 px-2.5 py-1.5"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full bg-[#0A0A0A] py-2 text-[11px] font-bold text-[#F5F0E6] uppercase"
                >
                  Save Rules
                </button>
              </div>
            </div>
            {vouchers.length > 0 && (
              <p className="text-[11px] text-neutral-500">
                Active Customer Vouchers Generated: <strong>{vouchers.length}</strong> (
                {vouchers.filter((v) => v.isUsed).length} redeemed at checkout)
              </p>
            )}
          </form>
        )}
      </div>

      {/* Support Tickets Desk */}
      <div className="border border-neutral-200 bg-white p-5 space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
          <LifeBuoy className="h-4 w-4" /> Support Tickets &amp; In-Store Requests ({tickets.length})
        </h3>
        {tickets.length === 0 ? (
          <p className="text-xs text-neutral-500">No support tickets yet.</p>
        ) : (
          <div className="space-y-3">
            {tickets.map((tk) => (
              <div key={tk.id} className="border border-neutral-200 p-4 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold">{tk.ticketNumber}</span>
                    <span className="ml-2 font-bold">{tk.subject}</span>
                    <span className="ml-2 text-[11px] text-neutral-500">
                      ({tk.category} • {tk.user?.email || "Guest"})
                    </span>
                  </div>
                  <select
                    value={tk.status}
                    onChange={(e) => handleTicketAction(tk.id, e.target.value)}
                    className="border border-neutral-300 px-2 py-1 text-[11px] font-bold"
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="IN_PROGRESS">IN PROGRESS</option>
                    <option value="RESOLVED">RESOLVED</option>
                  </select>
                </div>
                {tk.messages[tk.messages.length - 1] && (
                  <p className="bg-[#F7F7F5] p-2 text-neutral-700">
                    Latest ({tk.messages[tk.messages.length - 1].senderRole}):{" "}
                    {tk.messages[tk.messages.length - 1].body}
                  </p>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={ticketReplies[tk.id] || ""}
                    onChange={(e) =>
                      setTicketReplies((p) => ({ ...p, [tk.id]: e.target.value }))
                    }
                    placeholder="Concierge reply..."
                    className="flex-1 border border-neutral-300 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleTicketAction(tk.id)}
                    className="bg-[#0A0A0A] px-3 py-1.5 text-[10px] font-bold text-[#F5F0E6] uppercase"
                  >
                    Send Reply
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
