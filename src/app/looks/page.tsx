"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ShoppingBag, Sparkles } from "lucide-react";
import { formatPrice } from "@/lib/currency";
import { useStore } from "@/context/StoreContext";

interface LookItem {
  id: string;
  note: string | null;
  product: {
    id: string;
    title: string;
    slug: string;
    basePrice: number;
    images: { url: string; altText: string | null }[];
    variants: Array<{
      id: string;
      priceOverride: number | null;
      size: { code: string };
      color: { name: string };
      inventory: { quantity: number; reserved: number } | null;
    }>;
  };
}

interface Lookbook {
  id: string;
  title: string;
  slug: string;
  subtitle: string | null;
  occasion: string;
  coverImageUrl: string;
  items: LookItem[];
}

export default function LookbooksPage() {
  const { addToCart, showToast } = useStore();
  const [lookbooks, setLookbooks] = useState<Lookbook[]>([]);
  const [loading, setLoading] = useState(true);
  const [addingLookId, setAddingLookId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/looks")
      .then((r) => (r.ok ? r.json() : { lookbooks: [] }))
      .then((d) => {
        if (!active) return;
        setLookbooks(d.lookbooks || []);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleAddFullLook(look: Lookbook) {
    setAddingLookId(look.id);
    let added = 0;
    try {
      for (const item of look.items) {
        const availableVariant = item.product.variants.find(
          (v) => (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0) > 0
        );
        if (availableVariant) {
          await addToCart(availableVariant.id, 1);
          added++;
        }
      }
      if (added > 0) {
        showToast(`Added ${added} curated pieces from "${look.title}"`, "success");
      } else {
        showToast("All items in this look are currently out of stock", "error");
      }
    } finally {
      setAddingLookId(null);
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-neutral-200 pb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.22em] text-neutral-500 uppercase">
            <Sparkles className="h-3.5 w-3.5 text-[#0A0A0A]" />
            Curated Capsules
          </span>
          <h1 className="mt-2 text-3xl font-bold tracking-[0.08em] uppercase sm:text-4xl">
            Editorial Lookbooks
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-600">
            Shop complete styled silhouettes curated by the Thrift Culture studio team. Add individual pieces or bundle the full look straight to your bag.
          </p>
        </div>
        <Link
          href="/outfit-builder"
          className="inline-flex items-center gap-2 bg-[#0A0A0A] px-5 py-3 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase hover:bg-neutral-800"
        >
          Custom Outfit Builder <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {loading ? (
        <div className="py-16 text-center text-xs text-neutral-500">
          Loading editorial lookbooks...
        </div>
      ) : lookbooks.length === 0 ? (
        <div className="py-16 text-center text-xs text-neutral-500">
          No active lookbooks found.
        </div>
      ) : (
        <div className="mt-10 space-y-16">
          {lookbooks.map((look) => {
            const lookTotal = look.items.reduce(
              (sum, it) => sum + it.product.basePrice,
              0
            );
            return (
              <section
                key={look.id}
                id={look.slug}
                className="grid grid-cols-1 gap-8 border-b border-neutral-200 pb-12 lg:grid-cols-12"
              >
                <div className="lg:col-span-5">
                  <div className="aspect-[3/4] overflow-hidden bg-[#F7F7F5]">
                    <img
                      src={look.coverImageUrl}
                      alt={look.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>
                <div className="lg:col-span-7 flex flex-col justify-between">
                  <div>
                    <span className="inline-block bg-[#F5F0E6] px-2.5 py-1 text-[10px] font-bold tracking-[0.2em] uppercase">
                      {look.occasion}
                    </span>
                    <h2 className="mt-3 text-2xl font-bold tracking-wider uppercase sm:text-3xl">
                      {look.title}
                    </h2>
                    {look.subtitle && (
                      <p className="mt-2 text-sm text-neutral-600">
                        {look.subtitle}
                      </p>
                    )}

                    <div className="mt-6 space-y-4">
                      {look.items.map((item) => {
                        const firstInStock = item.product.variants.find(
                          (v) =>
                            (v.inventory?.quantity ?? 0) -
                              (v.inventory?.reserved ?? 0) >
                            0
                        );
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-4 border border-neutral-200 bg-white p-3.5"
                          >
                            <div className="flex items-center gap-4">
                              <Link
                                href={`/product/${item.product.slug}`}
                                className="h-20 w-16 shrink-0 bg-[#F7F7F5] overflow-hidden"
                              >
                                <img
                                  src={
                                    item.product.images[0]?.url ||
                                    "/images/prod-ivory-blazer.jpg"
                                  }
                                  alt={item.product.title}
                                  className="h-full w-full object-cover"
                                />
                              </Link>
                              <div>
                                <Link
                                  href={`/product/${item.product.slug}`}
                                  className="text-xs font-bold uppercase hover:underline"
                                >
                                  {item.product.title}
                                </Link>
                                {item.note && (
                                  <p className="mt-0.5 text-[11px] text-neutral-500">
                                    Stylist note: {item.note}
                                  </p>
                                )}
                                <p className="mt-1 text-xs font-semibold">
                                  {formatPrice(item.product.basePrice)}
                                  {firstInStock && (
                                    <span className="ml-2 text-[11px] font-normal text-neutral-500">
                                      (Default: {firstInStock.color.name} / {firstInStock.size.code})
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>
                            <Link
                              href={`/product/${item.product.slug}`}
                              className="border border-neutral-300 px-3 py-1.5 text-[11px] font-bold uppercase hover:border-[#0A0A0A]"
                            >
                              Inspect
                            </Link>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-neutral-200 pt-6">
                    <div>
                      <span className="text-[11px] font-bold tracking-wider text-neutral-500 uppercase">
                        Complete {look.items.length}-Piece Look
                      </span>
                      <p className="text-xl font-bold">{formatPrice(lookTotal)}</p>
                    </div>
                    <button
                      type="button"
                      disabled={addingLookId === look.id}
                      onClick={() => handleAddFullLook(look)}
                      className="inline-flex items-center gap-2 bg-[#0A0A0A] px-7 py-3.5 text-xs font-bold tracking-[0.16em] text-[#F5F0E6] uppercase hover:bg-neutral-800 disabled:opacity-50"
                    >
                      <ShoppingBag className="h-4 w-4" />
                      {addingLookId === look.id
                        ? "Adding Look..."
                        : "Add Full Look to Bag"}
                    </button>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
