"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Clock, MapPin, MessageSquare, Phone } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";

interface StoreDetail {
  id: string;
  name: string;
  slug: string;
  city: string;
  state: string;
  address: string;
  postalCode: string;
  phone: string;
  email: string;
  openingHours: string;
  features: string;
  inventory: Array<{
    id: string;
    quantity: number;
    variant: {
      id: string;
      sku: string;
      size: { code: string };
      color: { name: string };
      product: {
        id: string;
        title: string;
        slug: string;
        basePrice: number;
        images: { url: string }[];
      };
    };
  }>;
}

export default function StoreDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, addToCart, showToast } = useStore();
  const [store, setStore] = useState<StoreDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const [assistNote, setAssistNote] = useState("");
  const [assistEmail, setAssistEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/stores/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : { store: null }))
      .then((d) => {
        if (!active) return;
        setStore(d.store || null);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  async function handleRequestAssistance(e: React.FormEvent) {
    e.preventDefault();
    if (!store || !assistNote.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: "IN_STORE",
          subject: `In-Store Request at ${store.name}`,
          message: assistNote.trim(),
          storeId: store.id,
          email: assistEmail || user?.email || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not submit assistance request", "error");
      } else {
        setAssistNote("");
        showToast(
          `Request ${data.ticket.ticketNumber} sent to ${store.name} concierge!`,
          "success"
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-16 text-center text-xs text-neutral-500">
        Loading store details...
      </div>
    );
  }

  if (!store) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-16 text-center space-y-4">
        <p className="text-sm font-bold uppercase">Store Not Found</p>
        <Link href="/stores" className="text-xs underline">
          Back to All Stores
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/stores"
        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-neutral-500 hover:text-[#0A0A0A]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All Stores
      </Link>

      <div className="mt-4 grid grid-cols-1 gap-8 border-b border-neutral-200 pb-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <span className="text-[11px] font-bold tracking-[0.2em] text-neutral-500 uppercase">
            {store.city}, {store.state}
          </span>
          <h1 className="mt-1 text-3xl font-bold tracking-[0.06em] uppercase">
            {store.name}
          </h1>
          <div className="mt-4 space-y-2 text-xs text-neutral-600">
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#0A0A0A]" />
              {store.address}, {store.postalCode}
            </p>
            <p className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#0A0A0A]" />
              {store.openingHours}
            </p>
            <p className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-[#0A0A0A]" />
              {store.phone} &bull; {store.email}
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {store.features
              .split(",")
              .map((f) => f.trim())
              .filter(Boolean)
              .map((f) => (
                <span
                  key={f}
                  className="bg-[#F5F0E6] px-3 py-1 text-[10px] font-bold uppercase"
                >
                  {f}
                </span>
              ))}
          </div>
        </div>

        <form
          onSubmit={handleRequestAssistance}
          className="lg:col-span-5 border border-neutral-200 bg-[#F7F7F5] p-5 space-y-3"
        >
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            <h2 className="text-xs font-bold tracking-wider uppercase">
              In-Store Order Assistance / Fitting Hold
            </h2>
          </div>
          {!user && (
            <input
              type="email"
              required
              value={assistEmail}
              onChange={(e) => setAssistEmail(e.target.value)}
              placeholder="Your contact email"
              className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs outline-none focus:border-[#0A0A0A]"
            />
          )}
          <textarea
            required
            rows={3}
            value={assistNote}
            onChange={(e) => setAssistNote(e.target.value)}
            placeholder="Request size reservation, styling consultation, or Click & Collect pickup help..."
            className="w-full border border-neutral-300 bg-white p-3 text-xs outline-none focus:border-[#0A0A0A]"
          />
          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#0A0A0A] py-2.5 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase hover:bg-neutral-800"
          >
            {submitting ? "Sending..." : "Message Store Desk"}
          </button>
        </form>
      </div>

      {/* Store Stock Ledger */}
      <section className="mt-10">
        <h2 className="text-lg font-bold tracking-[0.14em] uppercase">
          Available In This Store ({store.inventory.length} Variants)
        </h2>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {store.inventory.map((inv) => (
            <div
              key={inv.id}
              className="flex gap-3 border border-neutral-200 bg-white p-3.5"
            >
              <Link
                href={`/product/${inv.variant.product.slug}`}
                className="h-24 w-20 shrink-0 bg-[#F7F7F5] overflow-hidden"
              >
                <img
                  src={
                    inv.variant.product.images[0]?.url ||
                    "/images/prod-ivory-blazer.jpg"
                  }
                  alt={inv.variant.product.title}
                  className="h-full w-full object-cover"
                />
              </Link>
              <div className="flex flex-1 flex-col justify-between text-xs">
                <div>
                  <Link
                    href={`/product/${inv.variant.product.slug}`}
                    className="font-bold uppercase hover:underline line-clamp-1"
                  >
                    {inv.variant.product.title}
                  </Link>
                  <p className="mt-0.5 text-neutral-500">
                    {inv.variant.color.name} / Size {inv.variant.size.code}
                  </p>
                  <p className="mt-1 font-semibold">
                    {formatPrice(inv.variant.product.basePrice)}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <span className="text-[11px] font-bold text-emerald-700">
                    {inv.quantity} Ready
                  </span>
                  <button
                    type="button"
                    onClick={() => addToCart(inv.variant.id, 1)}
                    className="bg-[#0A0A0A] px-3 py-1 text-[10px] font-bold tracking-wider text-[#F5F0E6] uppercase"
                  >
                    Add &amp; Pickup
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
