"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  Bell,
  Bookmark,
  LifeBuoy,
  LogOut,
  MapPin,
  Package,
  Ruler,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";

interface AddressItem {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  isDefault: boolean;
}

interface OrderSummary {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  createdAt: string;
  items: { id: string; title: string; quantity: number }[];
}

export default function AccountPage() {
  const {
    user,
    loadingAuth,
    refreshStore,
    logout,
    showToast,
    analyticsConsent,
    setAnalyticsConsent,
  } = useStore();
  const router = useRouter();
  const [tab, setTab] = useState<
    "orders" | "profile" | "addresses" | "lists" | "alerts" | "support"
  >("orders");

  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [loyaltySummary, setLoyaltySummary] = useState<{
    tier: string;
    pointsBalance: number;
    referralCode: string;
  } | null>(null);
  const [savedLists, setSavedLists] = useState<
    Array<{
      id: string;
      name: string;
      items: Array<{
        id: string;
        product: { id: string; title: string; slug: string; basePrice: number; images: { url: string }[] };
      }>;
    }>
  >([]);
  const [alerts, setAlerts] = useState<
    Array<{ id: string; alertType: string; targetPrice: number | null; product: { title: string; slug: string } }>
  >([]);
  const [notifications, setNotifications] = useState<
    Array<{ id: string; title: string; message?: string; body?: string; isRead: boolean; createdAt: string }>
  >([]);
  const [notifPrefs, setNotifPrefs] = useState({
    emailMarketing: true,
    backInStock: true,
    priceDrops: true,
    orderUpdates: true,
    pushEnabled: true,
  });
  const [personalizationEnabled, setPersonalizationEnabled] = useState(true);
  const [prefCategoriesInput, setPrefCategoriesInput] = useState("");
  const [prefColorsInput, setPrefColorsInput] = useState("");
  const [prefSizesInput, setPrefSizesInput] = useState("");
  const [fitProfile, setFitProfile] = useState<{
    heightCm: number | null;
    weightKg: number | null;
    fitPreference: string | null;
    consentAt: string | null;
  } | null>(null);
  const [tickets, setTickets] = useState<
    Array<{ id: string; ticketNumber: string; subject: string; status: string; category: string }>
  >([]);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // New Address state
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrFullName, setAddrFullName] = useState("");
  const [addrPhone, setAddrPhone] = useState("");
  const [addrLine1, setAddrLine1] = useState("");
  const [addrCity, setAddrCity] = useState("");
  const [addrState, setAddrState] = useState("");
  const [addrPin, setAddrPin] = useState("");

  useEffect(() => {
    if (!loadingAuth && !user) {
      router.push("/login?next=/account");
      return;
    }
    if (!user) return;
    let active = true;
    Promise.all([
      fetch("/api/account/profile", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/orders", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/account/addresses", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/loyalty", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/lists", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { lists: [] })),
      fetch("/api/alerts", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { alerts: [] })),
      fetch("/api/notifications", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/fit/profile", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/tickets", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { tickets: [] })),
      fetch("/api/account/preferences", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([profData, ordData, addrData, loyData, listData, alertData, notifData, fitData, ticketData, prefsData]) => {
        if (!active) return;
        if (profData.user) {
          setName(profData.user.name || "");
          setPhone(profData.user.phone || "");
        }
        setOrders(ordData.orders || []);
        setAddresses(addrData.addresses || []);
        if (loyData?.account) setLoyaltySummary(loyData.account);
        setSavedLists(listData?.lists || []);
        setAlerts(alertData?.alerts || []);
        if (notifData) {
          setNotifications(notifData.notifications || []);
          if (notifData.preferences) setNotifPrefs(notifData.preferences);
        }
        if (fitData?.profile) {
          setFitProfile({
            ...fitData.profile,
            consentAt: fitData.consentAt || null,
          });
        }
        setTickets(ticketData?.tickets || []);
        if (prefsData) {
          setPersonalizationEnabled(prefsData.personalizationEnabled !== false);
          setPrefCategoriesInput((prefsData.preferences?.preferredCategories || []).join(", "));
          setPrefColorsInput((prefsData.preferences?.preferredColors || []).join(", "));
          setPrefSizesInput((prefsData.preferences?.preferredSizes || []).join(", "));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, loadingAuth, router]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone }),
      });
      if (res.ok) {
        await refreshStore();
        showToast("Profile updated", "success");
      } else {
        const d = await res.json();
        showToast(d.error || "Update failed", "error");
      }
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/account/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: addrLabel,
        fullName: addrFullName,
        phone: addrPhone,
        line1: addrLine1,
        city: addrCity,
        state: addrState,
        postalCode: addrPin,
        country: "India",
        isDefault: addresses.length === 0,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error || "Could not save address", "error");
      return;
    }
    setAddresses((prev) => [d.address, ...prev]);
    setAddrFullName("");
    setAddrPhone("");
    setAddrLine1("");
    setAddrCity("");
    setAddrState("");
    setAddrPin("");
    showToast("Address saved", "success");
  }

  async function handleDeleteAddress(id: string) {
    const res = await fetch(`/api/account/addresses/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      showToast("Address removed", "info");
    }
  }

  async function handleDeleteList(id: string) {
    const res = await fetch(`/api/lists?listId=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setSavedLists((prev) => prev.filter((l) => l.id !== id));
      showToast("Shopping list removed", "info");
    }
  }

  async function handleDeleteAlert(id: string) {
    const res = await fetch(`/api/alerts?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setAlerts((prev) => prev.filter((a) => a.id !== id));
      showToast("Alert removed", "info");
    }
  }

  async function handleTogglePref(key: keyof typeof notifPrefs) {
    const next = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(next);
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    if (res.ok) showToast("Preferences updated", "success");
  }

  async function handleDeleteFitProfile() {
    const res = await fetch("/api/fit/profile", { method: "DELETE" });
    if (res.ok) {
      setFitProfile(null);
      showToast("Saved body measurements deleted", "info");
    }
  }

  async function handleSaveShoppingPrefs(e: React.FormEvent) {
    e.preventDefault();
    const splitCsv = (s: string) =>
      s.split(",").map((x) => x.trim()).filter(Boolean);
    const res = await fetch("/api/account/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        personalizationEnabled,
        preferredCategories: splitCsv(prefCategoriesInput),
        preferredColors: splitCsv(prefColorsInput),
        preferredSizes: splitCsv(prefSizesInput),
      }),
    });
    if (res.ok) showToast("Shopping personalization preferences updated", "success");
  }

  async function handleClearRecHistory() {
    const res = await fetch("/api/account/preferences", { method: "DELETE" });
    if (res.ok) showToast("Browsing & search recommendation history cleared", "info");
  }

  async function handleMarkAllRead() {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    if (res.ok) {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      showToast("All notifications marked read", "info");
    }
  }

  if (!user) return null;
  const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-6">
        <div>
          <p className="text-[11px] font-bold tracking-[0.2em] text-neutral-500 uppercase">
            My Thrift Culture Account
          </p>
          <h1 className="mt-1 text-2xl font-bold uppercase sm:text-3xl">
            Hello, {user.name}
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            {user.email} ·{" "}
            {user.emailVerified ? (
              <span className="text-emerald-700 font-medium">Verified Email</span>
            ) : (
              <span className="text-amber-700 font-medium">
                Email verification pending
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {isAdmin && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 bg-[#0A0A0A] px-4 py-2.5 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase"
            >
              <ShieldCheck className="h-4 w-4" /> Admin Panel
            </Link>
          )}
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.push("/");
            }}
            className="inline-flex items-center gap-1.5 border border-neutral-300 px-4 py-2.5 text-xs font-semibold uppercase hover:border-[#0A0A0A]"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </div>

      {/* Loyalty Banner */}
      {loyaltySummary && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border border-[#0A0A0A] bg-[#F5F0E6]/50 p-4 text-xs">
          <div className="flex items-center gap-3">
            <Award className="h-5 w-5 text-[#0A0A0A]" />
            <div>
              <p className="font-bold uppercase tracking-wider">
                {loyaltySummary.tier} Tier &bull; {loyaltySummary.pointsBalance} Circle Points
              </p>
              <p className="text-neutral-600">
                Referral Code: <span className="font-mono font-bold">{loyaltySummary.referralCode}</span>
              </p>
            </div>
          </div>
          <Link
            href="/membership"
            className="bg-[#0A0A0A] px-4 py-2 text-[11px] font-bold tracking-wider text-[#F5F0E6] uppercase"
          >
            Membership Dashboard
          </Link>
        </div>
      )}

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-4 border-b border-neutral-200">
        {[
          { key: "orders", label: "Orders & Returns", icon: Package },
          { key: "lists", label: `Shopping Lists (${savedLists.length})`, icon: Bookmark },
          { key: "alerts", label: "Alerts & Privacy", icon: Bell },
          { key: "support", label: `Support (${tickets.length})`, icon: LifeBuoy },
          { key: "profile", label: "Profile Details", icon: UserIcon },
          { key: "addresses", label: "Saved Addresses", icon: MapPin },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key as typeof tab)}
              className={`inline-flex items-center gap-2 border-b-2 pb-3 text-xs font-bold tracking-wider uppercase transition ${
                tab === t.key
                  ? "border-[#0A0A0A] text-[#0A0A0A]"
                  : "border-transparent text-neutral-400 hover:text-[#0A0A0A]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="mt-8">
        {tab === "orders" && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="border border-neutral-200 py-14 text-center">
                <p className="text-sm font-bold uppercase">No orders yet</p>
                <Link
                  href="/shop"
                  className="mt-4 inline-block bg-[#0A0A0A] px-6 py-2.5 text-xs font-bold text-[#F5F0E6] uppercase"
                >
                  Start Shopping
                </Link>
              </div>
            ) : (
              orders.map((ord) => (
                <div
                  key={ord.id}
                  className="flex flex-wrap items-center justify-between gap-4 border border-neutral-200 p-5"
                >
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-bold">
                        {ord.orderNumber}
                      </span>
                      <span className="bg-[#0A0A0A] px-2.5 py-0.5 text-[10px] font-bold text-[#F5F0E6] uppercase">
                        {ord.status}
                      </span>
                      <span className="border border-neutral-300 px-2 py-0.5 text-[10px] font-semibold uppercase">
                        {ord.paymentStatus}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-neutral-500">
                      {new Date(ord.createdAt).toLocaleDateString("en-IN")} ·{" "}
                      {ord.items.length} item(s) ·{" "}
                      <strong>{formatPrice(ord.totalAmount)}</strong>
                    </p>
                  </div>
                  <Link
                    href={`/orders/${ord.orderNumber}`}
                    className="border border-[#0A0A0A] px-4 py-2 text-xs font-bold tracking-wider uppercase hover:bg-[#0A0A0A] hover:text-[#F5F0E6]"
                  >
                    Track / Manage
                  </Link>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "profile" && (
          <form
            onSubmit={handleSaveProfile}
            className="max-w-md space-y-4 border border-neutral-200 p-6"
          >
            <h2 className="text-sm font-bold uppercase tracking-wider">
              Update Personal Details
            </h2>
            <div>
              <label className="text-[11px] font-bold uppercase">Full Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase">Email</label>
              <input
                disabled
                value={user.email}
                className="mt-1 w-full border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-xs text-neutral-500"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase">Mobile</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="mt-1 w-full border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="bg-[#0A0A0A] px-6 py-3 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase"
            >
              {savingProfile ? "Saving..." : "Save Changes"}
            </button>
          </form>
        )}

        {tab === "addresses" && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {addresses.map((a) => (
                <div key={a.id} className="border border-neutral-200 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase">{a.label}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(a.id)}
                      className="text-neutral-400 hover:text-[#E50010]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-2 font-semibold">{a.fullName}</p>
                  <p className="text-neutral-600">{a.line1}</p>
                  <p className="text-neutral-600">
                    {a.city}, {a.state} — {a.postalCode}
                  </p>
                  <p className="mt-1 text-neutral-500">{a.phone}</p>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddAddress}
              className="lg:col-span-5 space-y-3 border border-neutral-200 bg-[#F7F7F5] p-5"
            >
              <h3 className="text-xs font-bold uppercase tracking-wider">
                Add New Delivery Address
              </h3>
              <input
                required
                value={addrLabel}
                onChange={(e) => setAddrLabel(e.target.value)}
                placeholder="Label (Home / Work)"
                className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
              />
              <input
                required
                value={addrFullName}
                onChange={(e) => setAddrFullName(e.target.value)}
                placeholder="Full Name *"
                className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
              />
              <input
                required
                value={addrPhone}
                onChange={(e) => setAddrPhone(e.target.value)}
                placeholder="Mobile Number *"
                className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
              />
              <input
                required
                value={addrLine1}
                onChange={(e) => setAddrLine1(e.target.value)}
                placeholder="Street Address *"
                className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={addrCity}
                  onChange={(e) => setAddrCity(e.target.value)}
                  placeholder="City *"
                  className="border border-neutral-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  required
                  value={addrState}
                  onChange={(e) => setAddrState(e.target.value)}
                  placeholder="State *"
                  className="border border-neutral-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <input
                required
                value={addrPin}
                onChange={(e) => setAddrPin(e.target.value)}
                placeholder="6-Digit PIN Code *"
                className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="w-full bg-[#0A0A0A] py-2.5 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase"
              >
                Save Address
              </button>
            </form>
          </div>
        )}

        {tab === "lists" && (
          <div className="space-y-6">
            {savedLists.length === 0 ? (
              <div className="border border-neutral-200 p-10 text-center text-xs text-neutral-500">
                No custom shopping lists yet. Save garments from any product page or the{" "}
                <Link href="/outfit-builder" className="font-bold underline text-[#0A0A0A]">
                  Outfit Builder
                </Link>
                .
              </div>
            ) : (
              savedLists.map((lst) => (
                <div key={lst.id} className="border border-neutral-200 bg-white p-5">
                  <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                    <h3 className="text-sm font-bold uppercase tracking-wider">
                      {lst.name} ({lst.items.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleDeleteList(lst.id)}
                      className="text-xs font-semibold text-neutral-400 hover:text-[#E50010]"
                    >
                      Delete List
                    </button>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                    {lst.items.map((it) => (
                      <Link
                        key={it.id}
                        href={`/product/${it.product.slug}`}
                        className="border border-neutral-100 p-2 text-xs hover:border-[#0A0A0A]"
                      >
                        <img
                          src={it.product.images[0]?.url || "/images/prod-ivory-blazer.jpg"}
                          alt={it.product.title}
                          className="aspect-[3/4] w-full object-cover bg-[#F7F7F5]"
                        />
                        <p className="mt-2 font-bold uppercase line-clamp-1">
                          {it.product.title}
                        </p>
                        <p className="text-neutral-600">
                          {formatPrice(it.product.basePrice)}
                        </p>
                      </Link>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "alerts" && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6">
              <div className="border border-neutral-200 bg-white p-5 space-y-3">
                <h3 className="text-xs font-bold tracking-wider uppercase">
                  Notification Preferences &amp; Consent
                </h3>
                {(
                  [
                    { k: "emailMarketing", l: "Promotional Drops & Member Emails" },
                    { k: "backInStock", l: "Back-in-Stock & Size Availability Alerts" },
                    { k: "priceDrops", l: "Wishlist Price Drop Alerts" },
                    { k: "orderUpdates", l: "Order, Shipping & Pickup Updates" },
                    { k: "pushEnabled", l: "In-App Notification Alerts" },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.k}
                    className="flex items-center justify-between text-xs cursor-pointer"
                  >
                    <span>{item.l}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(notifPrefs[item.k])}
                      onChange={() => handleTogglePref(item.k)}
                      className="accent-[#0A0A0A]"
                    />
                  </label>
                ))}
                <label className="flex items-center justify-between border-t border-neutral-200 pt-3 text-xs cursor-pointer">
                  <span>Personalized Browsing &amp; Fit Telemetry Consent</span>
                  <input
                    type="checkbox"
                    checked={analyticsConsent !== false}
                    onChange={(e) => setAnalyticsConsent(e.target.checked)}
                    className="accent-[#0A0A0A]"
                  />
                </label>
              </div>

              {/* Shopping Personalization Preferences */}
              <form
                onSubmit={handleSaveShoppingPrefs}
                className="border border-neutral-200 bg-white p-5 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-bold tracking-wider uppercase">
                    Personalized Shopping Feed Settings
                  </h3>
                  <button
                    type="button"
                    onClick={handleClearRecHistory}
                    className="text-[11px] font-semibold text-neutral-500 underline hover:text-[#E50010]"
                  >
                    Clear History
                  </button>
                </div>
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Enable Personalized Homepage &amp; Discovery</span>
                  <input
                    type="checkbox"
                    checked={personalizationEnabled}
                    onChange={(e) => setPersonalizationEnabled(e.target.checked)}
                    className="accent-[#0A0A0A]"
                  />
                </label>
                <input
                  value={prefCategoriesInput}
                  onChange={(e) => setPrefCategoriesInput(e.target.value)}
                  placeholder="Preferred categories (e.g. women, men, outerwear)"
                  className="w-full border border-neutral-300 px-3 py-2 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={prefColorsInput}
                    onChange={(e) => setPrefColorsInput(e.target.value)}
                    placeholder="Colors (e.g. Black, Ivory)"
                    className="border border-neutral-300 px-3 py-2 text-xs"
                  />
                  <input
                    value={prefSizesInput}
                    onChange={(e) => setPrefSizesInput(e.target.value)}
                    placeholder="Sizes (e.g. M, 32)"
                    className="border border-neutral-300 px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-[#0A0A0A] px-4 py-2 text-[11px] font-bold text-[#F5F0E6] uppercase"
                >
                  Save Style Preferences
                </button>
              </form>

              <div className="border border-neutral-200 bg-[#F7F7F5] p-5 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Ruler className="h-3.5 w-3.5" /> Saved Fit Profile Data
                  </span>
                  {fitProfile && (
                    <button
                      type="button"
                      onClick={handleDeleteFitProfile}
                      className="text-[11px] font-bold text-[#E50010] underline"
                    >
                      Delete Measurements
                    </button>
                  )}
                </div>
                {fitProfile && (fitProfile.heightCm || fitProfile.weightKg) ? (
                  <p className="text-neutral-600">
                    Height: {fitProfile.heightCm} cm &bull; Weight: {fitProfile.weightKg} kg
                    &bull; Pref: {fitProfile.fitPreference || "REGULAR"}
                    {fitProfile.consentAt &&
                      ` (Consented ${new Date(fitProfile.consentAt).toLocaleDateString("en-IN")})`}
                  </p>
                ) : (
                  <p className="text-neutral-500">
                    No body measurements stored. Use the Find My Size tool on any product page with consent checked to save.
                  </p>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-6">
              <div className="border border-neutral-200 bg-white p-5 space-y-3">
                <h3 className="text-xs font-bold tracking-wider uppercase">
                  Active Product Alerts ({alerts.length})
                </h3>
                {alerts.length === 0 ? (
                  <p className="text-xs text-neutral-500">
                    No active restock or price drop alerts.
                  </p>
                ) : (
                  alerts.map((al) => (
                    <div
                      key={al.id}
                      className="flex items-center justify-between border-b border-neutral-100 pb-2 text-xs"
                    >
                      <div>
                        <Link
                          href={`/product/${al.product.slug}`}
                          className="font-bold hover:underline"
                        >
                          {al.product.title}
                        </Link>
                        <p className="text-[11px] text-neutral-500">
                          {al.alertType.replaceAll("_", " ")}
                          {al.targetPrice ? ` (Target ${formatPrice(al.targetPrice)})` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAlert(al.id)}
                        className="text-neutral-400 hover:text-[#E50010]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {notifications.length > 0 && (
                <div className="border border-neutral-200 bg-white p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold tracking-wider uppercase">
                      Recent Inbox Updates
                    </h3>
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[11px] font-bold underline"
                    >
                      Mark All Read
                    </button>
                  </div>
                  {notifications.slice(0, 6).map((n) => (
                    <div
                      key={n.id}
                      className={`border-b border-neutral-100 pb-2 text-xs ${
                        n.isRead ? "opacity-65" : ""
                      }`}
                    >
                      <p className="font-semibold">{n.title}</p>
                      <p className="text-neutral-600">{n.message || n.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "support" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-neutral-600">
                Track existing inquiries or open a new support/return ticket.
              </p>
              <Link
                href="/support"
                className="bg-[#0A0A0A] px-4 py-2 text-xs font-bold text-[#F5F0E6] uppercase"
              >
                Open Support Center
              </Link>
            </div>
            {tickets.length === 0 ? (
              <p className="border border-neutral-200 p-8 text-center text-xs text-neutral-500">
                No support tickets yet.
              </p>
            ) : (
              tickets.map((tk) => (
                <div
                  key={tk.id}
                  className="flex items-center justify-between border border-neutral-200 p-4 text-xs"
                >
                  <div>
                    <span className="font-mono font-bold">{tk.ticketNumber}</span>
                    <span className="ml-2 text-neutral-500">{tk.category}</span>
                    <p className="font-semibold">{tk.subject}</p>
                  </div>
                  <Link href="/support" className="font-bold underline uppercase">
                    {tk.status} →
                  </Link>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
