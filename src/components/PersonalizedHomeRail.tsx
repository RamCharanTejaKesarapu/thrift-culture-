"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Heart, Sparkles, Tag } from "lucide-react";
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

interface FeedSections {
  recommendedForYou?: ProductCardData[];
  basedOnBrowsing?: ProductCardData[];
  similarToWishlist?: ProductCardData[];
  trendingInCategory?: ProductCardData[];
  newArrivalsMatchingPrefs?: ProductCardData[];
  personalizedDeals?: ProductCardData[];
  continueShopping?: ProductCardData[];
}

export function PersonalizedHomeRail() {
  const [personalized, setPersonalized] = useState(true);
  const [sections, setSections] = useState<FeedSections>({});
  const [recommended, setRecommended] = useState<ProductCardData[]>([]);
  const [recent, setRecent] = useState<ProductCardData[]>([]);
  const [lookbooks, setLookbooks] = useState<LookbookSummary[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/ai/recommendations?limit=6").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/recently-viewed").then((r) => (r.ok ? r.json() : { products: [] })),
      fetch("/api/looks").then((r) => (r.ok ? r.json() : { lookbooks: [] })),
    ])
      .then(([recData, recentData, lookData]) => {
        if (!active) return;
        if (recData) {
          setPersonalized(recData.personalized !== false);
          setRecommended(recData.products || []);
          setSections(recData.sections || {});
        }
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

  const wishlistSim = sections.similarToWishlist || [];
  const deals = sections.personalizedDeals || [];

  return (
    <div className="space-y-14">
      {/* 1. Primary Personalized Recommendation Feed */}
      {recommended.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-4 pt-12 sm:px-6 lg:px-8">
          <div className="mb-7 flex items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.2em] text-neutral-500 uppercase">
                <Sparkles className="h-3.5 w-3.5 text-[#0A0A0A]" />
                {personalized ? "Curated From Your Signals" : "Popular Archive Picks"}
              </span>
              <h2 className="mt-1 text-xl font-bold tracking-[0.12em] uppercase sm:text-2xl">
                {personalized ? "Picked For You" : "Recommended Essentials"}
              </h2>
            </div>
            <div className="flex items-center gap-4">
              <Link
                href="/account"
                className="hidden text-xs font-semibold text-neutral-500 underline hover:text-[#0A0A0A] sm:inline-flex"
              >
                Tune Preferences
              </Link>
              <Link
                href="/stylist"
                className="inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.14em] uppercase hover:underline"
              >
                Ask AI Stylist <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
            {recommended.slice(0, 6).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* 2. Similar to Your Wishlist & Personalized Sale Drops */}
      {(wishlistSim.length > 0 || deals.length > 0) && (
        <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
            {wishlistSim.length > 0 && (
              <div>
                <div className="mb-5 flex items-center justify-between">
                  <h3 className="inline-flex items-center gap-2 text-sm font-bold tracking-[0.14em] uppercase">
                    <Heart className="h-4 w-4 text-[#E50010]" /> Similar to Your Wishlist
                  </h3>
                  <Link href="/wishlist" className="text-xs font-bold underline">
                    View Saved
                  </Link>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {wishlistSim.slice(0, 2).map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              </div>
            )}

            {deals.length > 0 && (
              <div>
                <div className="mb-5 flex items-center justify-between">
                  <h3 className="inline-flex items-center gap-2 text-sm font-bold tracking-[0.14em] uppercase">
                    <Tag className="h-4 w-4 text-[#E50010]" /> Personalized Archive Offers
                  </h3>
                  <Link href="/collections/sale" className="text-xs font-bold underline">
                    All Sale
                  </Link>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {deals.slice(0, 2).map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 3. Editorial Lookbooks Spotlight */}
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
                  Mix &amp; Match Studio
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

      {/* 4. Recently Viewed / Continue Shopping */}
      {recent.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-4 pb-6 sm:px-6 lg:px-8">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.2em] text-neutral-500 uppercase">
                <Clock className="h-3.5 w-3.5 text-[#0A0A0A]" />
                Continue Shopping
              </span>
              <h2 className="mt-1 text-xl font-bold tracking-[0.12em] uppercase">
                Recently Viewed
              </h2>
            </div>
            <Link
              href="/shop"
              className="text-xs font-bold tracking-[0.14em] uppercase hover:underline"
            >
              Browse Catalog →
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
