"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";

interface QuickHit {
  id: string;
  title: string;
  slug: string;
  basePrice: number;
  images: { url: string }[];
}

export function SearchModal() {
  const { isSearchOpen, setIsSearchOpen } = useStore();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<QuickHit[]>([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!isSearchOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/products?q=${encodeURIComponent(trimmed)}&limit=6`
        );
        if (res.ok) {
          const data = await res.json();
          setHits(data.products || []);
        }
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query, isSearchOpen]);

  if (!isSearchOpen) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    setIsSearchOpen(false);
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/shop");
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs">
      <div className="bg-white px-4 py-6 sm:px-8 shadow-xl">
        <div className="mx-auto max-w-4xl">
          <form onSubmit={handleSubmit} className="flex items-center gap-3 border-b-2 border-[#0A0A0A] pb-3">
            <Search className="h-5 w-5 text-neutral-500" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => {
                const v = e.target.value;
                setQuery(v);
                if (!v.trim()) setHits([]);
              }}
              placeholder="Search hoodies, linen blazers, denim, kids..."
              className="w-full bg-transparent text-base font-medium outline-none placeholder:text-neutral-400"
            />
            <button
              type="submit"
              className="bg-[#0A0A0A] px-4 py-1.5 text-xs font-semibold tracking-wider text-[#F5F0E6] uppercase"
            >
              Search
            </button>
            <button
              type="button"
              onClick={() => setIsSearchOpen(false)}
              aria-label="Close search"
              className="p-1 text-neutral-500 hover:text-black"
            >
              <X className="h-5 w-5" />
            </button>
          </form>

          {/* Quick trending links */}
          {!query.trim() && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-neutral-400 uppercase tracking-wider">
                Popular:
              </span>
              {["Blazer", "Sweatshirt", "Denim", "Wool Jacket", "Midi Dress", "Kids"].map(
                (term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="border border-neutral-200 px-3 py-1 hover:border-[#0A0A0A]"
                  >
                    {term}
                  </button>
                )
              )}
            </div>
          )}

          {/* Live Results */}
          {query.trim() && (
            <div className="mt-5">
              {loading ? (
                <p className="text-xs text-neutral-500">Searching catalog...</p>
              ) : hits.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  No matching pieces found for &ldquo;{query}&rdquo;.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
                  {hits.map((item) => (
                    <Link
                      key={item.id}
                      href={`/product/${item.slug}`}
                      onClick={() => setIsSearchOpen(false)}
                      className="group"
                    >
                      <div className="aspect-[3/4] overflow-hidden bg-[#F7F7F5]">
                        <img
                          src={item.images[0]?.url || "/images/prod-burgundy-sweatshirt.jpg"}
                          alt={item.title}
                          className="h-full w-full object-cover group-hover:scale-105 transition"
                        />
                      </div>
                      <p className="mt-1.5 text-xs font-medium line-clamp-1">
                        {item.title}
                      </p>
                      <p className="text-xs font-bold">
                        {formatPrice(item.basePrice)}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
