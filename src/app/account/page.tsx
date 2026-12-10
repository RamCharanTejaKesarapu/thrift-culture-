"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LogOut,
  MapPin,
  Package,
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
  const { user, loadingAuth, refreshStore, logout, showToast } = useStore();
  const router = useRouter();
  const [tab, setTab] = useState<"orders" | "profile" | "addresses">("orders");

  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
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
    ])
      .then(([profData, ordData, addrData]) => {
        if (!active) return;
        if (profData.user) {
          setName(profData.user.name || "");
          setPhone(profData.user.phone || "");
        }
        setOrders(ordData.orders || []);
        setAddresses(addrData.addresses || []);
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

      {/* Tabs */}
      <div className="mt-6 flex gap-4 border-b border-neutral-200">
        {[
          { key: "orders", label: "Orders & Returns", icon: Package },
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
      </div>
    </div>
  );
}
