"use client";

import React, { useState } from "react";
import { Mail, Megaphone, Plus, Trash2, Upload } from "lucide-react";
import { useStore } from "@/context/StoreContext";

export interface AdminBanner {
  id: string;
  title: string;
  subtitle: string | null;
  badgeText: string | null;
  ctaText: string | null;
  ctaLink: string | null;
  imageUrl: string | null;
  placement: string;
  theme: string;
  sortOrder: number;
  isActive: boolean;
}

export interface AdminCoupon {
  id: string;
  code: string;
  description: string | null;
  discountType: string;
  discountValue: number;
  minOrderAmount: number;
  usedCount: number;
  isActive: boolean;
}

export interface AdminEmailLog {
  id: string;
  toEmail: string;
  type: string;
  subject: string;
  status: string;
  provider: string;
  createdAt: string;
}

export function AdminCouponsTab({
  coupons,
  onReload,
}: {
  coupons: AdminCoupon[];
  onReload: () => Promise<void>;
}) {
  const { showToast } = useStore();
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENTAGE" | "FIXED">("PERCENTAGE");
  const [discountValue, setDiscountValue] = useState("15");
  const [minOrderAmount, setMinOrderAmount] = useState("999");

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: Number(minOrderAmount),
        isActive: true,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error || "Could not create coupon", "error");
      return;
    }
    showToast(`Coupon ${d.coupon.code} created`, "success");
    setCode("");
    await onReload();
  }

  async function toggleCoupon(id: string, isActive: boolean) {
    await fetch("/api/admin/coupons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive: !isActive }),
    });
    await onReload();
  }

  async function deleteCoupon(id: string) {
    await fetch(`/api/admin/coupons?id=${id}`, { method: "DELETE" });
    await onReload();
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <form
        onSubmit={handleCreate}
        className="lg:col-span-4 border border-neutral-200 bg-white p-5 space-y-3 h-fit"
      >
        <h3 className="text-xs font-bold uppercase tracking-wider">
          Create Promo Code
        </h3>
        <input
          required
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Code (e.g. WINTER15)"
          className="w-full border px-3 py-2 text-xs uppercase"
        />
        <select
          value={discountType}
          onChange={(e) => setDiscountType(e.target.value as "PERCENTAGE" | "FIXED")}
          className="w-full border px-3 py-2 text-xs"
        >
          <option value="PERCENTAGE">Percentage (%)</option>
          <option value="FIXED">Flat Discount (₹)</option>
        </select>
        <input
          required
          type="number"
          value={discountValue}
          onChange={(e) => setDiscountValue(e.target.value)}
          placeholder="Value"
          className="w-full border px-3 py-2 text-xs"
        />
        <input
          required
          type="number"
          value={minOrderAmount}
          onChange={(e) => setMinOrderAmount(e.target.value)}
          placeholder="Min Order (INR)"
          className="w-full border px-3 py-2 text-xs"
        />
        <button
          type="submit"
          className="flex w-full items-center justify-center gap-1.5 bg-[#0A0A0A] py-2.5 text-xs font-bold text-[#F5F0E6] uppercase"
        >
          <Plus className="h-3.5 w-3.5" /> Add Coupon
        </button>
      </form>

      <div className="lg:col-span-8 border border-neutral-200 bg-white overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-neutral-50 text-[11px] font-bold uppercase">
            <tr>
              <th className="p-3">Code</th>
              <th className="p-3">Discount</th>
              <th className="p-3">Min Order</th>
              <th className="p-3">Used</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {coupons.map((c) => (
              <tr key={c.id}>
                <td className="p-3 font-mono font-bold">{c.code}</td>
                <td className="p-3">
                  {c.discountType === "PERCENTAGE"
                    ? `${c.discountValue}%`
                    : `₹${c.discountValue}`}
                </td>
                <td className="p-3">₹{c.minOrderAmount}</td>
                <td className="p-3">{c.usedCount}</td>
                <td className="p-3">
                  <button
                    type="button"
                    onClick={() => toggleCoupon(c.id, c.isActive)}
                    className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                      c.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-neutral-100 text-neutral-500"
                    }`}
                  >
                    {c.isActive ? "ACTIVE" : "PAUSED"}
                  </button>
                </td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    onClick={() => deleteCoupon(c.id)}
                    className="text-[#E50010]"
                  >
                    <Trash2 className="h-4 w-4 inline" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminBannersTab({
  banners,
  onReload,
}: {
  banners: AdminBanner[];
  onReload: () => Promise<void>;
}) {
  const { showToast } = useStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSubtitle, setEditSubtitle] = useState("");
  const [editImage, setEditImage] = useState("");

  async function handleSaveBanner(id: string) {
    const res = await fetch("/api/admin/banners", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        title: editTitle,
        subtitle: editSubtitle,
        imageUrl: editImage,
      }),
    });
    if (res.ok) {
      showToast("Banner updated — live on homepage!", "success");
      setEditingId(null);
      await onReload();
    }
  }

  async function handleUploadBannerImg(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const d = await res.json();
    if (res.ok) {
      setEditImage(d.url);
      showToast("Banner image uploaded", "success");
    }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold uppercase tracking-wider">
        Website Banners & Homepage Content
      </h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {banners.map((b) => (
          <div key={b.id} className="border border-neutral-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="bg-[#0A0A0A] px-2 py-0.5 text-[10px] font-bold text-[#F5F0E6] uppercase">
                {b.placement}
              </span>
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/admin/banners", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ id: b.id, isActive: !b.isActive }),
                  });
                  await onReload();
                }}
                className="text-xs underline"
              >
                {b.isActive ? "Active (Hide)" : "Hidden (Show)"}
              </button>
            </div>

            {editingId === b.id ? (
              <div className="space-y-2 text-xs">
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full border px-3 py-2 font-bold"
                />
                <textarea
                  rows={2}
                  value={editSubtitle}
                  onChange={(e) => setEditSubtitle(e.target.value)}
                  className="w-full border px-3 py-2"
                />
                <div className="flex items-center gap-2">
                  <input
                    value={editImage}
                    onChange={(e) => setEditImage(e.target.value)}
                    placeholder="Image URL"
                    className="flex-1 border px-3 py-2"
                  />
                  <label className="cursor-pointer border px-3 py-2 font-semibold">
                    <Upload className="h-3.5 w-3.5 inline mr-1" /> Upload
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadBannerImg}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveBanner(b.id)}
                    className="bg-[#0A0A0A] px-4 py-1.5 text-xs font-bold text-[#F5F0E6] uppercase"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="border px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                {b.imageUrl && (
                  <img
                    src={b.imageUrl}
                    alt={b.title}
                    className="h-32 w-full object-cover bg-neutral-100"
                  />
                )}
                <h3 className="text-sm font-bold">{b.title}</h3>
                <p className="text-xs text-neutral-600">{b.subtitle}</p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(b.id);
                    setEditTitle(b.title);
                    setEditSubtitle(b.subtitle || "");
                    setEditImage(b.imageUrl || "");
                  }}
                  className="border border-[#0A0A0A] px-3 py-1.5 text-xs font-semibold uppercase"
                >
                  Edit Banner
                </button>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminEmailsTab({
  emails,
  subscriberCount,
  onReload,
}: {
  emails: AdminEmailLog[];
  subscriberCount: number;
  onReload: () => Promise<void>;
}) {
  const { showToast } = useStore();
  const [subject, setSubject] = useState("");
  const [headline, setHeadline] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [sending, setSending] = useState(false);

  async function handleSendCampaign(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/admin/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, headline, bodyText }),
      });
      const d = await res.json();
      if (!res.ok) {
        showToast(d.error || "Failed to send campaign", "error");
        return;
      }
      showToast(d.message, "success");
      setSubject("");
      setHeadline("");
      setBodyText("");
      await onReload();
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <form
        onSubmit={handleSendCampaign}
        className="lg:col-span-5 border border-neutral-200 bg-white p-6 space-y-3 h-fit"
      >
        <div className="flex items-center gap-2">
          <Megaphone className="h-4 w-4" />
          <h3 className="text-xs font-bold uppercase tracking-wider">
            Send Promotional Campaign ({subscriberCount} Subscribers)
          </h3>
        </div>
        <input
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Email Subject *"
          className="w-full border px-3 py-2 text-xs"
        />
        <input
          required
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          placeholder="Campaign Headline *"
          className="w-full border px-3 py-2 text-xs"
        />
        <textarea
          required
          rows={4}
          value={bodyText}
          onChange={(e) => setBodyText(e.target.value)}
          placeholder="Campaign message..."
          className="w-full border px-3 py-2 text-xs"
        />
        <button
          type="submit"
          disabled={sending}
          className="w-full bg-[#E50010] py-2.5 text-xs font-bold tracking-wider text-white uppercase"
        >
          {sending ? "Dispatching..." : "Send Campaign"}
        </button>
      </form>

      <div className="lg:col-span-7 border border-neutral-200 bg-white overflow-x-auto">
        <div className="flex items-center gap-2 border-b p-4">
          <Mail className="h-4 w-4" />
          <h3 className="text-xs font-bold uppercase tracking-wider">
            Automated Email Outbox & Delivery Log ({emails.length})
          </h3>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-neutral-50 text-[10px] font-bold uppercase">
            <tr>
              <th className="p-3">Recipient</th>
              <th className="p-3">Event</th>
              <th className="p-3">Subject</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {emails.map((em) => (
              <tr key={em.id}>
                <td className="p-3 font-medium">{em.toEmail}</td>
                <td className="p-3 font-mono text-[10px]">{em.type}</td>
                <td className="p-3">{em.subject}</td>
                <td className="p-3 whitespace-nowrap">
                  <span className="inline-block bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold">
                    {em.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
