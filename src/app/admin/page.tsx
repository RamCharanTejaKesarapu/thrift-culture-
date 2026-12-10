"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BarChart3,
  Box,
  Cpu,
  FolderTree,
  Image as ImageIcon,
  Mail,
  Package,
  RefreshCw,
  Tag,
  TrendingUp,
  Users,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";
import {
  AdminProductsTab,
  type AdminCategory,
  type AdminColor,
  type AdminProduct,
  type AdminSize,
} from "@/components/admin/AdminProductsTab";
import {
  AdminBannersTab,
  AdminCouponsTab,
  AdminEmailsTab,
  type AdminBanner,
  type AdminCoupon,
  type AdminEmailLog,
} from "@/components/admin/AdminMarketingTab";
import { AdminAdvancedAnalyticsTab } from "@/components/admin/AdminAdvancedAnalyticsTab";
import { AdminStoresLoyaltyTab } from "@/components/admin/AdminStoresLoyaltyTab";
import { AdminOperationsTab } from "@/components/admin/AdminOperationsTab";
import { AdminAiVisualTab } from "@/components/admin/AdminAiVisualTab";

type TabKey =
  | "overview"
  | "analytics"
  | "ai_visual"
  | "products"
  | "categories"
  | "orders"
  | "returns"
  | "stores_loyalty"
  | "operations"
  | "coupons"
  | "customers"
  | "banners"
  | "emails";

interface AdminOverview {
  kpis: {
    totalRevenue: number;
    paidRevenue: number;
    totalOrders: number;
    customersCount: number;
    productsCount: number;
    lowStockCount: number;
    pendingReturns: number;
    openMessages: number;
  };
  salesSeries: { date: string; revenue: number; orders: number }[];
  lowStockVariants: {
    id: string;
    quantity: number;
    variant: {
      sku: string;
      product: { title: string; slug: string };
      size: { code: string };
      color: { name: string };
    };
  }[];
  recentOrders: {
    id: string;
    orderNumber: string;
    totalAmount: number;
    status: string;
    paymentStatus: string;
    user: { name: string; email: string };
  }[];
  integrations: {
    database: string;
    payment: string;
    email: string;
    storage: string;
  };
}

interface AdminOrder {
  id: string;
  orderNumber: string;
  email: string;
  totalAmount: number;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  trackingNumber: string | null;
  courierName: string | null;
  createdAt: string;
  user: { name: string; email: string };
  items: { id: string; title: string; quantity: number }[];
}

interface AdminReturn {
  id: string;
  type: string;
  reason: string;
  status: string;
  refundAmount: number;
  createdAt: string;
  user: { name: string; email: string };
  order: { id: string; orderNumber: string; totalAmount: number; paymentStatus: string };
}

interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  role: string;
  emailVerified: boolean;
  totalSpent: number;
  createdAt: string;
  _count: { orders: number; wishlist: number; reviews: number };
}

export default function AdminDashboardPage() {
  const { user, loadingAuth, showToast } = useStore();
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("overview");
  const [loading, setLoading] = useState(true);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [sizes, setSizes] = useState<AdminSize[]>([]);
  const [colors, setColors] = useState<AdminColor[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [returns, setReturns] = useState<AdminReturn[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [banners, setBanners] = useState<AdminBanner[]>([]);
  const [emails, setEmails] = useState<AdminEmailLog[]>([]);
  const [subscriberCount, setSubscriberCount] = useState(0);

  // Category creation state
  const [newCatName, setNewCatName] = useState("");
  const [newCatSlug, setNewCatSlug] = useState("");

  // Order inline tracking edit
  const [orderTracking, setOrderTracking] = useState<Record<string, { courier: string; tracking: string }>>({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, pr, ct, or, rt, cu, cp, bn, em] = await Promise.all([
        fetch("/api/admin/overview", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/admin/products", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/admin/categories", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/admin/orders", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/admin/returns", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/admin/customers", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/admin/coupons", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/admin/banners", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/admin/emails", { cache: "no-store" }).then((r) => r.json()),
      ]);

      setOverview(ov);
      setProducts(pr.products || []);
      setSizes(pr.sizes || []);
      setColors(pr.colors || []);
      setCategories(ct.categories || []);
      setOrders(or.orders || []);
      setReturns(rt.returns || []);
      setCustomers(cu.customers || []);
      setCoupons(cp.coupons || []);
      setBanners(bn.banners || []);
      setEmails(em.emails || []);
      setSubscriberCount(em.subscriberCount || 0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (loadingAuth) return;
    if (!user || (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
      router.push("/login?next=/admin");
      return;
    }
    let active = true;
    Promise.all([
      fetch("/api/admin/overview", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/admin/products", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/admin/categories", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/admin/orders", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/admin/returns", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/admin/customers", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/admin/coupons", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/admin/banners", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/admin/emails", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([ov, pr, ct, or, rt, cu, cp, bn, em]) => {
        if (!active) return;
        setOverview(ov);
        setProducts(pr.products || []);
        setSizes(pr.sizes || []);
        setColors(pr.colors || []);
        setCategories(ct.categories || []);
        setOrders(or.orders || []);
        setReturns(rt.returns || []);
        setCustomers(cu.customers || []);
        setCoupons(cp.coupons || []);
        setBanners(bn.banners || []);
        setEmails(em.emails || []);
        setSubscriberCount(em.subscriberCount || 0);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, loadingAuth, router]);

  async function handleOrderUpdate(
    orderId: string,
    status: string,
    courierName?: string,
    trackingNumber?: string
  ) {
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, courierName, trackingNumber }),
    });
    if (res.ok) {
      showToast(`Order updated to ${status}`, "success");
      await loadAll();
    } else {
      const d = await res.json();
      showToast(d.error || "Update failed", "error");
    }
  }

  async function handleReturnAction(id: string, status: string) {
    const res = await fetch(`/api/admin/returns/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Return request ${status}`, "success");
      await loadAll();
    } else {
      const d = await res.json();
      showToast(d.error || "Action failed", "error");
    }
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newCatName, slug: newCatSlug }),
    });
    if (res.ok) {
      showToast("Category created", "success");
      setNewCatName("");
      setNewCatSlug("");
      await loadAll();
    } else {
      const d = await res.json();
      showToast(d.error || "Could not create category", "error");
    }
  }

  if (!user || (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
    return null;
  }

  const maxBarRev = Math.max(
    1,
    ...(overview?.salesSeries.map((s) => s.revenue) || [1])
  );

  const navItems: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: "overview", label: "Overview & KPIs", icon: BarChart3 },
    { key: "analytics", label: "Forecast & BI Metrics", icon: TrendingUp },
    { key: "ai_visual", label: "AI & Visual Controls", icon: Cpu },
    { key: "products", label: "Products & Stock", icon: Box },
    { key: "categories", label: "Categories", icon: FolderTree },
    { key: "orders", label: "Orders", icon: Package },
    { key: "returns", label: "Returns & Refunds", icon: RefreshCw },
    { key: "stores_loyalty", label: "Stores, Loyalty & Desk", icon: Award },
    { key: "operations", label: "Jobs, CSV & Audit", icon: Cpu },
    { key: "coupons", label: "Coupons", icon: Tag },
    { key: "customers", label: "Customers", icon: Users },
    { key: "banners", label: "Banners & Content", icon: ImageIcon },
    { key: "emails", label: "Emails & Campaigns", icon: Mail },
  ];

  return (
    <div className="min-h-screen bg-[#F7F7F5] flex flex-col lg:flex-row">
      {/* Admin Dark Sidebar */}
      <aside className="w-full lg:w-64 shrink-0 bg-[#0A0A0A] text-[#F5F0E6] flex flex-col">
        <div className="border-b border-neutral-800 p-5 flex items-center justify-between lg:block">
          <div className="flex items-center gap-2.5">
            <img
              src="/brand/tc-mark.jpg"
              alt="TC"
              className="h-8 w-8 object-contain"
            />
            <div>
              <p className="text-xs font-bold tracking-[0.2em] uppercase">
                Thrift Culture
              </p>
              <p className="text-[10px] text-neutral-400">Admin Console</p>
            </div>
          </div>
          <Link
            href="/"
            className="mt-0 lg:mt-4 inline-flex items-center gap-1.5 text-[11px] text-neutral-300 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> View Live Storefront
          </Link>
        </div>

        <nav className="flex overflow-x-auto lg:flex-col lg:overflow-visible p-2 lg:p-3 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`flex shrink-0 items-center gap-2.5 px-3 py-2.5 text-xs font-semibold tracking-wide transition ${
                  tab === item.key
                    ? "bg-[#F5F0E6] text-[#0A0A0A]"
                    : "text-neutral-300 hover:bg-neutral-900 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 p-5 sm:p-8 overflow-y-auto">
        {loading && !overview ? (
          <p className="text-xs text-neutral-500">Loading Admin Dashboard...</p>
        ) : (
          <>
            {tab === "overview" && overview && (
              <div className="space-y-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-bold uppercase tracking-wider">
                      Store Overview
                    </h1>
                    <p className="text-xs text-neutral-500">
                      Signed in as {user.name} ({user.role})
                    </p>
                  </div>
                </div>

                {/* KPI Grid */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <div className="border border-neutral-200 bg-white p-5">
                    <p className="text-[11px] font-bold text-neutral-500 uppercase">
                      Total Revenue
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                      {formatPrice(overview.kpis.totalRevenue)}
                    </p>
                    <p className="mt-1 text-[11px] text-emerald-700">
                      Paid: {formatPrice(overview.kpis.paidRevenue)}
                    </p>
                  </div>
                  <div className="border border-neutral-200 bg-white p-5">
                    <p className="text-[11px] font-bold text-neutral-500 uppercase">
                      Orders
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                      {overview.kpis.totalOrders}
                    </p>
                    <p className="mt-1 text-[11px] text-neutral-500">
                      Pending Returns: {overview.kpis.pendingReturns}
                    </p>
                  </div>
                  <div className="border border-neutral-200 bg-white p-5">
                    <p className="text-[11px] font-bold text-neutral-500 uppercase">
                      Active Products
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                      {overview.kpis.productsCount}
                    </p>
                    <p className="mt-1 text-[11px] text-[#E50010]">
                      Low stock variants: {overview.kpis.lowStockCount}
                    </p>
                  </div>
                  <div className="border border-neutral-200 bg-white p-5">
                    <p className="text-[11px] font-bold text-neutral-500 uppercase">
                      Customers
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                      {overview.kpis.customersCount}
                    </p>
                    <p className="mt-1 text-[11px] text-neutral-500">
                      Open Inbox: {overview.kpis.openMessages}
                    </p>
                  </div>
                </div>

                {/* Chart + System Integration Status */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="lg:col-span-8 border border-neutral-200 bg-white p-6">
                    <h2 className="text-xs font-bold uppercase tracking-wider">
                      7-Day Sales Revenue
                    </h2>
                    <div className="mt-6 flex h-44 items-end gap-3">
                      {overview.salesSeries.map((pt) => {
                        const pct = Math.max(6, Math.round((pt.revenue / maxBarRev) * 100));
                        return (
                          <div
                            key={pt.date}
                            className="flex flex-1 flex-col items-center gap-2"
                          >
                            <span className="text-[10px] font-semibold text-neutral-600">
                              {pt.revenue > 0 ? formatPrice(pt.revenue) : "₹0"}
                            </span>
                            <div className="w-full bg-neutral-100 h-28 flex items-end">
                              <div
                                className="w-full bg-[#0A0A0A] transition-all"
                                style={{ height: `${pct}%` }}
                              />
                            </div>
                            <span className="text-[10px] text-neutral-500">
                              {pt.date}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="lg:col-span-4 border border-neutral-200 bg-white p-6 space-y-3 text-xs">
                    <h2 className="font-bold uppercase tracking-wider">
                      Connected Services Status
                    </h2>
                    <div className="space-y-2 pt-2">
                      <div className="flex justify-between border-b pb-2">
                        <span className="text-neutral-500">Database</span>
                        <span className="font-semibold">{overview.integrations.database}</span>
                      </div>
                      <div className="flex justify-between border-b pb-2">
                        <span className="text-neutral-500">Payments</span>
                        <span className="font-semibold">{overview.integrations.payment}</span>
                      </div>
                      <div className="flex justify-between border-b pb-2">
                        <span className="text-neutral-500">Email</span>
                        <span className="font-semibold">{overview.integrations.email}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-500">Image Storage</span>
                        <span className="font-semibold">{overview.integrations.storage}</span>
                      </div>
                    </div>
                    <p className="text-[11px] text-neutral-500 pt-2">
                      Add Razorpay, Resend, Cloudinary, or PostgreSQL keys in{" "}
                      <code className="font-mono">.env</code> anytime to switch to live cloud providers.
                    </p>
                  </div>
                </div>

                {/* Low Stock Alerts + Recent Orders */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <div className="border border-neutral-200 bg-white p-5">
                    <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                      <AlertTriangle className="h-4 w-4 text-[#E50010]" />
                      Low Stock Variants (≤ 5 units)
                    </h3>
                    <div className="mt-3 divide-y text-xs">
                      {overview.lowStockVariants.map((inv) => (
                        <div
                          key={inv.id}
                          className="flex items-center justify-between py-2"
                        >
                          <div>
                            <p className="font-semibold">{inv.variant.product.title}</p>
                            <p className="text-[11px] text-neutral-500">
                              {inv.variant.color.name} / {inv.variant.size.code} (
                              {inv.variant.sku})
                            </p>
                          </div>
                          <span className="font-bold text-[#E50010]">
                            {inv.quantity} left
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border border-neutral-200 bg-white p-5">
                    <h3 className="text-xs font-bold uppercase tracking-wider">
                      Recent Orders
                    </h3>
                    <div className="mt-3 divide-y text-xs">
                      {overview.recentOrders.map((o) => (
                        <div
                          key={o.id}
                          className="flex items-center justify-between py-2"
                        >
                          <div>
                            <p className="font-mono font-bold">{o.orderNumber}</p>
                            <p className="text-[11px] text-neutral-500">
                              {o.user.name} · {o.status}
                            </p>
                          </div>
                          <span className="font-bold">
                            {formatPrice(o.totalAmount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === "products" && (
              <AdminProductsTab
                products={products}
                categories={categories}
                sizes={sizes}
                colors={colors}
                onReload={loadAll}
              />
            )}

            {tab === "categories" && (
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                <form
                  onSubmit={handleCreateCategory}
                  className="lg:col-span-4 border border-neutral-200 bg-white p-5 space-y-3 h-fit"
                >
                  <h2 className="text-xs font-bold uppercase tracking-wider">
                    Add Category
                  </h2>
                  <input
                    required
                    value={newCatName}
                    onChange={(e) => {
                      setNewCatName(e.target.value);
                      setNewCatSlug(
                        e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-")
                      );
                    }}
                    placeholder="Category Name"
                    className="w-full border px-3 py-2 text-xs"
                  />
                  <input
                    required
                    value={newCatSlug}
                    onChange={(e) => setNewCatSlug(e.target.value)}
                    placeholder="Slug"
                    className="w-full border px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="w-full bg-[#0A0A0A] py-2.5 text-xs font-bold text-[#F5F0E6] uppercase"
                  >
                    Create Category
                  </button>
                </form>
                <div className="lg:col-span-8 border border-neutral-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b bg-neutral-50 text-[11px] font-bold uppercase">
                      <tr>
                        <th className="p-3">Name</th>
                        <th className="p-3">Slug</th>
                        <th className="p-3">Products</th>
                        <th className="p-3">Featured</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {categories.map((c) => (
                        <tr key={c.id}>
                          <td className="p-3 font-semibold">{c.name}</td>
                          <td className="p-3 font-mono">{c.slug}</td>
                          <td className="p-3">{c._count?.products ?? 0}</td>
                          <td className="p-3">{c.isFeatured ? "Yes" : "No"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === "orders" && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold uppercase tracking-wider">
                  Orders & Fulfillment ({orders.length})
                </h2>
                <div className="overflow-x-auto border border-neutral-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b bg-neutral-50 text-[10px] font-bold uppercase">
                      <tr>
                        <th className="p-3">Order</th>
                        <th className="p-3">Customer</th>
                        <th className="p-3">Total</th>
                        <th className="p-3">Payment</th>
                        <th className="p-3">Tracking / Courier</th>
                        <th className="p-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {orders.map((ord) => {
                        const trackState = orderTracking[ord.id] || {
                          courier: ord.courierName || "BlueDart Express",
                          tracking: ord.trackingNumber || "",
                        };
                        return (
                          <tr key={ord.id}>
                            <td className="p-3 font-mono font-bold">
                              <Link
                                href={`/orders/${ord.orderNumber}`}
                                className="underline"
                              >
                                {ord.orderNumber}
                              </Link>
                            </td>
                            <td className="p-3">
                              <p className="font-semibold">{ord.user.name}</p>
                              <p className="text-[10px] text-neutral-500">{ord.email}</p>
                            </td>
                            <td className="p-3 font-bold">
                              {formatPrice(ord.totalAmount)}
                            </td>
                            <td className="p-3">
                              {ord.paymentStatus} ({ord.paymentMethod})
                            </td>
                            <td className="p-3">
                              <div className="flex gap-1">
                                <input
                                  value={trackState.courier}
                                  onChange={(e) =>
                                    setOrderTracking((p) => ({
                                      ...p,
                                      [ord.id]: {
                                        ...trackState,
                                        courier: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="Courier"
                                  className="w-24 border px-2 py-1 text-[11px]"
                                />
                                <input
                                  value={trackState.tracking}
                                  onChange={(e) =>
                                    setOrderTracking((p) => ({
                                      ...p,
                                      [ord.id]: {
                                        ...trackState,
                                        tracking: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="Tracking ID"
                                  className="w-28 border px-2 py-1 text-[11px]"
                                />
                              </div>
                            </td>
                            <td className="p-3">
                              <select
                                value={ord.status}
                                onChange={(e) =>
                                  handleOrderUpdate(
                                    ord.id,
                                    e.target.value,
                                    trackState.courier,
                                    trackState.tracking
                                  )
                                }
                                className="border bg-white px-2 py-1 text-xs font-semibold"
                              >
                                {[
                                  "PENDING",
                                  "CONFIRMED",
                                  "PROCESSING",
                                  "SHIPPED",
                                  "DELIVERED",
                                  "CANCELLED",
                                  "REFUNDED",
                                ].map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === "returns" && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold uppercase tracking-wider">
                  Returns, Cancellations & Refunds ({returns.length})
                </h2>
                <div className="overflow-x-auto border border-neutral-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b bg-neutral-50 text-[10px] font-bold uppercase">
                      <tr>
                        <th className="p-3">Order</th>
                        <th className="p-3">Customer</th>
                        <th className="p-3">Type & Reason</th>
                        <th className="p-3">Refund Amount</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {returns.map((r) => (
                        <tr key={r.id}>
                          <td className="p-3 font-mono font-bold">
                            {r.order.orderNumber}
                          </td>
                          <td className="p-3">{r.user.name}</td>
                          <td className="p-3">
                            <span className="font-bold">{r.type}:</span> {r.reason}
                          </td>
                          <td className="p-3 font-bold">
                            {formatPrice(r.refundAmount)}
                          </td>
                          <td className="p-3 font-semibold">{r.status}</td>
                          <td className="p-3 text-right space-x-2">
                            {r.status !== "REFUNDED" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleReturnAction(r.id, "APPROVED")}
                                  className="border px-2 py-1 text-[11px]"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReturnAction(r.id, "REFUNDED")}
                                  className="bg-[#0A0A0A] px-2.5 py-1 text-[11px] font-bold text-[#F5F0E6]"
                                >
                                  Issue Refund
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === "coupons" && (
              <AdminCouponsTab coupons={coupons} onReload={loadAll} />
            )}

            {tab === "customers" && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold uppercase tracking-wider">
                  Registered Customers ({customers.length})
                </h2>
                <div className="overflow-x-auto border border-neutral-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b bg-neutral-50 text-[10px] font-bold uppercase">
                      <tr>
                        <th className="p-3">Name</th>
                        <th className="p-3">Email</th>
                        <th className="p-3">Role</th>
                        <th className="p-3">Orders</th>
                        <th className="p-3">Total Spent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {customers.map((c) => (
                        <tr key={c.id}>
                          <td className="p-3 font-semibold">{c.name}</td>
                          <td className="p-3">{c.email}</td>
                          <td className="p-3">{c.role}</td>
                          <td className="p-3">{c._count.orders}</td>
                          <td className="p-3 font-bold">
                            {formatPrice(c.totalSpent)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === "banners" && (
              <AdminBannersTab banners={banners} onReload={loadAll} />
            )}

            {tab === "emails" && (
              <AdminEmailsTab
                emails={emails}
                subscriberCount={subscriberCount}
                onReload={loadAll}
              />
            )}

            {tab === "analytics" && <AdminAdvancedAnalyticsTab />}
            {tab === "ai_visual" && <AdminAiVisualTab />}
            {tab === "stores_loyalty" && <AdminStoresLoyaltyTab />}
            {tab === "operations" && <AdminOperationsTab />}
          </>
        )}
      </div>
    </div>
  );
}
