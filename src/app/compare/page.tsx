"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { GitCompareArrows, Trash2 } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";

interface CompareProduct {
  id: string;
  title: string;
  slug: string;
  basePrice: number;
  compareAtPrice: number | null;
  discountPercent: number;
  gender: string;
  fitNote: string | null;
  modelInfo: string | null;
  ratingAvg: number;
  reviewCount: number;
  category: { name: string };
  images: { url: string }[];
  variants: Array<{
    size: { code: string };
    color: { name: string };
    inventory: { quantity: number; reserved: number } | null;
  }>;
}

function CompareInner() {
  const searchParams = useSearchParams();
  const { compareIds, toggleCompare, clearCompare } = useStore();
  const [products, setProducts] = useState<CompareProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const idsParam = searchParams.get("ids");
  const activeIds = idsParam
    ? idsParam.split(",").filter(Boolean)
    : compareIds;

  useEffect(() => {
    let active = true;
    fetch("/api/products?limit=50")
      .then((r) => (r.ok ? r.json() : { products: [] }))
      .then((d) => {
        if (!active) return;
        setProducts(d.products || []);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const compared = products.filter((p) => activeIds.includes(p.id));

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-neutral-200 pb-6 flex items-end justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.2em] text-neutral-500 uppercase">
            <GitCompareArrows className="h-3.5 w-3.5 text-[#0A0A0A]" />
            Side-by-Side Spec Check
          </span>
          <h1 className="mt-2 text-3xl font-bold tracking-[0.08em] uppercase">
            Product Comparison
          </h1>
        </div>
        {compared.length > 0 && (
          <button
            type="button"
            onClick={clearCompare}
            className="text-xs font-bold uppercase text-neutral-600 underline hover:text-[#0A0A0A]"
          >
            Clear Selection
          </button>
        )}
      </div>

      {loading ? (
        <p className="py-12 text-center text-xs text-neutral-500">
          Loading specifications...
        </p>
      ) : compared.length === 0 ? (
        <div className="py-16 text-center space-y-4">
          <p className="text-sm font-semibold uppercase">
            No items selected for comparison
          </p>
          <p className="text-xs text-neutral-500 max-w-md mx-auto">
            Click the Compare icon on any product card or product page to compare prices, fabric specs, fit consensus, and live stock side by side.
          </p>
          <Link
            href="/shop"
            className="inline-block bg-[#0A0A0A] px-6 py-3 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase"
          >
            Explore Catalog
          </Link>
        </div>
      ) : (
        <div className="mt-8 overflow-x-auto border border-neutral-200 bg-white">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-200 bg-[#F7F7F5]">
                <th className="w-44 p-4 font-bold uppercase tracking-wider text-neutral-500">
                  Attribute
                </th>
                {compared.map((p) => (
                  <th key={p.id} className="p-4 align-top">
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => toggleCompare(p.id)}
                        aria-label={`Remove ${p.title}`}
                        className="mb-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase text-neutral-400 hover:text-[#E50010]"
                      >
                        <Trash2 className="h-3 w-3" /> Remove
                      </button>
                      <Link href={`/product/${p.slug}`} className="block">
                        <img
                          src={p.images[0]?.url || "/images/prod-ivory-blazer.jpg"}
                          alt={p.title}
                          className="h-56 w-44 object-cover bg-[#F7F7F5]"
                        />
                        <p className="mt-3 text-xs font-bold uppercase hover:underline">
                          {p.title}
                        </p>
                      </Link>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              <tr>
                <td className="p-4 font-bold uppercase text-neutral-500">Price</td>
                {compared.map((p) => (
                  <td key={p.id} className="p-4 font-bold text-sm">
                    {formatPrice(p.basePrice)}
                    {p.discountPercent > 0 && (
                      <span className="ml-2 text-xs text-[#E50010]">
                        -{p.discountPercent}%
                      </span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-bold uppercase text-neutral-500">Category / Dept</td>
                {compared.map((p) => (
                  <td key={p.id} className="p-4">
                    {p.category.name} &bull; {p.gender}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-bold uppercase text-neutral-500">Fit Profile</td>
                {compared.map((p) => (
                  <td key={p.id} className="p-4 text-neutral-600">
                    {p.fitNote || "True to size"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-bold uppercase text-neutral-500">Model Stats</td>
                {compared.map((p) => (
                  <td key={p.id} className="p-4 text-neutral-600">
                    {p.modelInfo || "Standard studio cut"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-bold uppercase text-neutral-500">Sizes Available</td>
                {compared.map((p) => {
                  const sizes = Array.from(new Set(p.variants.map((v) => v.size.code)));
                  return (
                    <td key={p.id} className="p-4 font-medium">
                      {sizes.join(", ")}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="p-4 font-bold uppercase text-neutral-500">Total Stock</td>
                {compared.map((p) => {
                  const stock = p.variants.reduce(
                    (s, v) =>
                      s + Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0)),
                    0
                  );
                  return (
                    <td key={p.id} className="p-4">
                      <span
                        className={
                          stock > 0 ? "font-semibold text-emerald-700" : "text-neutral-400"
                        }
                      >
                        {stock > 0 ? `${stock} units online` : "Out of Stock"}
                      </span>
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="p-4 font-bold uppercase text-neutral-500">Rating</td>
                {compared.map((p) => (
                  <td key={p.id} className="p-4">
                    {p.ratingAvg.toFixed(1)} / 5 ({p.reviewCount} reviews)
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4" />
                {compared.map((p) => (
                  <td key={p.id} className="p-4">
                    <Link
                      href={`/product/${p.slug}`}
                      className="inline-block bg-[#0A0A0A] px-5 py-2.5 text-[11px] font-bold tracking-wider text-[#F5F0E6] uppercase"
                    >
                      Select Size
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs">Loading comparison...</div>}>
      <CompareInner />
    </Suspense>
  );
}
