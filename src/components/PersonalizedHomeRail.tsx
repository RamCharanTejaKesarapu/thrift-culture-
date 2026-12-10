"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Sparkles } from "lucide-react";
import { ProductCard, type ProductCardData } from "./ProductCard";

interface LookbookSummary {
  id: string;
  title: string;
  slug: string;
  subtitle: string | null;
  occasion: string;
  coverImageUrl: string;
  items: Array<{ id: string }>;
}

export function PersonalizedHomeRail() {
  const [recommended, setRecommended] = useState<ProductCardData[]>([]);
  const [recent, setRecent] = useState<ProductCardData[]>([]);
  const [lookbooks, setLookbooks] = useState<LookbookSummary[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/ai/recommendations?limit=6").then((r) => (r.ok ? r.json() : { products: [] })),
      fetch("/api/recently-viewed").then((r) => (r.ok ? r.json() : { products: [] })),
      fetch("/api/looks").then((r) => (r.ok ? r.json() : { lookbooks: [] })),
    ])
      .then(([recData, recentData, lookData]) => {
        if (!active) return;
        setRecommended(recData.products || []);
        setRecent(recentData.products || []);
        setLookbooks(lookData.lookbooks || []);
        setLoaded(true);
      })
      .catch(() => {
        if (active) setLoaded(true);
      });

    return () => {
      active = false;
    };
  }, []);

  if (!loaded || (recommended.length === 0 && recent.length === 0 && lookbooks.length === 0)) {
    return null;
  }

  return (
    <div className="space-y-14">
      {/* Personalized Feed */}
      {recommended.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-4 pt-12 sm:px-6 lg:px-8">
          <div className="mb-7 flex items-end justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.2em] text-neutral-500 uppercase">
                <Sparkles className="h-3.5 w-3.5 text-[#0A0A0A]" />
                Curated For Your Style
              </span>
              <h2 className="mt-1 text-xl font-bold tracking-[0.12em] uppercase sm:text-2xl">
                Picked For You
              </h2>
            </div>
            <Link
              href="/stylist"
              className="inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.14em] uppercase hover:underline"
            >
              Ask AI Stylist <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
            {recommended.slice(0, 6).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Editorial Lookbooks Spotlight */}
      {lookbooks.length > 0 && (
        <section className="bg-[#F5F0E6]/45 py-14">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
            <div className="mb-7 flex items-end justify-between">
              <div>
                <span className="text-[11px] font-bold tracking-[0.2em] text-neutral-500 uppercase">
                  Shop The Look &bull; Outfit Builder
                </span>
                <h2 className="mt-1 text-xl font-bold tracking-[0.12em] uppercase sm:text-2xl">
                  Editorial Lookbooks
                </h2>
              </div>
              <div className="flex items-center gap-4">
                <Link
                  href="/outfit-builder"
                  className="hidden text-xs font-bold tracking-[0.12em] uppercase hover:underline sm:inline-flex"
                >
                  Mix & Match Studio
                </Link>
                <Link
                  href="/looks"
                  className="inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.14em] uppercase hover:underline"
                >
                  All Lookbooks <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {lookbooks.slice(0, 3).map((lb) => (
                <Link
                  key={lb.id}
                  href={`/looks#${lb.slug}`}
                  className="group relative overflow-hidden border border-neutral-200 bg-white"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-[#F7F7F5]">
                    <img
                      src={lb.coverImageUrl}
                      alt={lb.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-5">
                    <span className="text-[10px] font-bold tracking-[0.2em] text-neutral-500 uppercase">
                      {lb.occasion} &bull; {lb.items.length} Pieces
                    </span>
                    <h3 className="mt-1 text-base font-bold tracking-wide uppercase">
                      {lb.title}
                    </h3>
                    {lb.subtitle && (
                      <p className="mt-1 text-xs text-neutral-600 line-clamp-2">
                        {lb.subtitle}
                      </p>
                    )}
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold uppercase group-hover:underline">
                      Shop The Look <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Recently Viewed */}
      {recent.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-4 pb-6 sm:px-6 lg:px-8">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.2em] text-neutral-500 uppercase">
                <Clock className="h-3.5 w-3.5 text-[#0A0A0A]" />
                Jump Back In
              </span>
              <h2 className="mt-1 text-xl font-bold tracking-[0.12em] uppercase">
                Recently Viewed
              </h2>
            </div>
            <Link
              href="/shop"
              className="text-xs font-bold tracking-[0.14em] uppercase hover:underline"
            >
              Continue Browsing →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {recent.slice(0, 6).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
