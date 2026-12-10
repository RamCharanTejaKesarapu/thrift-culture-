import React from "react";
import Link from "next/link";
import { ArrowRight, RefreshCw, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { ProductCard } from "@/components/ProductCard";
import { PersonalizedHomeRail } from "@/components/PersonalizedHomeRail";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [banners, sections, categories, newArrivals, trendingProducts, saleProducts] =
    await Promise.all([
      prisma.siteBanner.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.homepageSection.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.category.findMany({
        where: { isActive: true, isFeatured: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.product.findMany({
        where: { isActive: true, isNewArrival: true },
        take: 6,
        orderBy: { createdAt: "desc" },
        include: {
          images: { orderBy: { sortOrder: "asc" } },
          variants: {
            where: { isActive: true },
            include: { size: true, color: true, inventory: true },
          },
        },
      }),
      prisma.product.findMany({
        where: { isActive: true, isTrending: true },
        take: 6,
        orderBy: { reviewCount: "desc" },
        include: {
          images: { orderBy: { sortOrder: "asc" } },
          variants: {
            where: { isActive: true },
            include: { size: true, color: true, inventory: true },
          },
        },
      }),
      prisma.product.findMany({
        where: { isActive: true, discountPercent: { gt: 0 } },
        take: 4,
        orderBy: { discountPercent: "desc" },
        include: {
          images: { orderBy: { sortOrder: "asc" } },
          variants: {
            where: { isActive: true },
            include: { size: true, color: true, inventory: true },
          },
        },
      }),
    ]);

  const heroBanners = banners.filter((b) => b.placement === "HERO");
  const primaryHero = heroBanners[0];
  const secondaryHero = heroBanners[1];
  const promoStrip = banners.find((b) => b.placement === "PROMO_STRIP");
  const editorialBanner = banners.find((b) => b.placement === "EDITORIAL");

  const newInSec = sections.find((s) => s.key === "new_arrivals");
  const trendingSec = sections.find((s) => s.key === "trending_now");

  return (
    <div className="bg-white">
      {/* 1. Primary Full-Bleed Dark Editorial Hero (H&M Inspired) */}
      {primaryHero && (
        <section className="relative min-h-[76vh] w-full overflow-hidden bg-[#0A0A0A] text-[#F5F0E6]">
          {primaryHero.imageUrl && (
            <img
              src={primaryHero.imageUrl}
              alt={primaryHero.title}
              className="absolute inset-0 h-full w-full object-cover opacity-75"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/40 to-transparent" />
          <div className="relative mx-auto flex min-h-[76vh] max-w-[1440px] flex-col justify-end px-4 pb-14 sm:px-6 lg:px-8">
            {primaryHero.badgeText && (
              <span className="mb-3 inline-block w-fit bg-[#E50010] px-3 py-1 text-[11px] font-bold tracking-[0.22em] text-white uppercase">
                {primaryHero.badgeText}
              </span>
            )}
            <h1 className="max-w-3xl text-4xl font-bold tracking-[0.06em] uppercase sm:text-6xl lg:text-7xl">
              {primaryHero.title}
            </h1>
            {primaryHero.subtitle && (
              <p className="mt-4 max-w-xl text-sm text-[#F5F0E6]/85 sm:text-base">
                {primaryHero.subtitle}
              </p>
            )}
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href={primaryHero.ctaLink || "/shop"}
                className="inline-flex items-center gap-2 bg-[#F5F0E6] px-7 py-3.5 text-xs font-bold tracking-[0.18em] text-[#0A0A0A] uppercase transition hover:bg-white"
              >
                {primaryHero.ctaText || "SHOP NOW"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/collections/sale"
                className="inline-flex items-center gap-2 border border-[#F5F0E6]/60 px-7 py-3.5 text-xs font-bold tracking-[0.18em] text-[#F5F0E6] uppercase transition hover:bg-[#F5F0E6] hover:text-[#0A0A0A]"
              >
                EXPLORE SALE
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 2. Bold Crimson Promotional Banner (Matches H&M Screenshot #1) */}
      {promoStrip && (
        <section className="bg-[#0A0A0A] border-t border-neutral-800">
          <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6 lg:px-8">
            <div>
              {promoStrip.badgeText && (
                <p className="text-[10px] font-bold tracking-[0.26em] text-neutral-400 uppercase">
                  {promoStrip.badgeText}
                </p>
              )}
              <h2 className="mt-1 text-2xl font-extrabold tracking-wide text-[#E50010] uppercase sm:text-3xl">
                {promoStrip.title}
              </h2>
              {promoStrip.subtitle && (
                <p className="mt-1 text-xs text-neutral-300">{promoStrip.subtitle}</p>
              )}
            </div>
            <Link
              href={promoStrip.ctaLink || "/collections/sale"}
              className="shrink-0 bg-[#E50010] px-6 py-3 text-xs font-bold tracking-[0.18em] text-white uppercase hover:bg-red-700 transition"
            >
              {promoStrip.ctaText || "SHOP NOW"}
            </Link>
          </div>
        </section>
      )}

      {/* 3. Shop By Collection (Women, Men, Kids, New Arrivals) */}
      <section className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.22em] text-neutral-500 uppercase">
              Curated Departments
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-[0.06em] uppercase">
              Shop By Category
            </h2>
          </div>
          <Link
            href="/shop"
            className="inline-flex items-center gap-1 text-xs font-bold tracking-[0.14em] uppercase hover:underline"
          >
            View All <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {categories.slice(0, 4).map((cat) => (
            <Link
              key={cat.id}
              href={`/collections/${cat.slug}`}
              className="group relative aspect-[3/4] overflow-hidden bg-[#F7F7F5]"
            >
              <img
                src={cat.imageUrl || "/images/prod-ivory-blazer.jpg"}
                alt={cat.name}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 text-white">
                <h3 className="text-lg font-bold tracking-[0.14em] uppercase">
                  {cat.name}
                </h3>
                <p className="mt-1 text-xs text-white/80 line-clamp-1">
                  {cat.description}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. NEW IN — Clean Studio Grid (Matches H&M Screenshot #2) */}
      <section className="border-t border-neutral-200 bg-white">
        <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-8">
          <div className="mb-7 flex items-end justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-[0.12em] uppercase sm:text-2xl">
                {newInSec?.title || "NEW IN"}
              </h2>
              <p className="mt-1 text-xs text-neutral-500">
                {newInSec?.subtitle || "Fresh weekly drops across Men, Women, and Kids."}
              </p>
            </div>
            <Link
              href="/collections/new-arrivals"
              className="inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.14em] uppercase hover:underline"
            >
              See All New In <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* 5. Secondary Women's Tailored Editorial Hero */}
      {secondaryHero && (
        <section className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 overflow-hidden bg-[#F5F0E6] lg:grid-cols-2">
            <div className="relative aspect-[4/3] lg:aspect-auto lg:min-h-[460px]">
              <img
                src={secondaryHero.imageUrl || "/images/hero-womens.jpg"}
                alt={secondaryHero.title}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-col justify-center p-8 sm:p-14">
              {secondaryHero.badgeText && (
                <span className="text-[11px] font-bold tracking-[0.24em] text-neutral-600 uppercase">
                  {secondaryHero.badgeText}
                </span>
              )}
              <h2 className="mt-3 text-3xl font-bold tracking-[0.06em] text-[#0A0A0A] uppercase sm:text-4xl">
                {secondaryHero.title}
              </h2>
              {secondaryHero.subtitle && (
                <p className="mt-4 max-w-md text-sm leading-relaxed text-neutral-700">
                  {secondaryHero.subtitle}
                </p>
              )}
              <Link
                href={secondaryHero.ctaLink || "/collections/women"}
                className="mt-8 inline-flex w-fit items-center gap-2 bg-[#0A0A0A] px-7 py-3.5 text-xs font-bold tracking-[0.18em] text-[#F5F0E6] uppercase hover:bg-neutral-800"
              >
                {secondaryHero.ctaText || "EXPLORE WOMEN"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 6. TRENDING NOW */}
      <section className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-7 flex items-end justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-[0.12em] uppercase sm:text-2xl">
              {trendingSec?.title || "TRENDING NOW"}
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              {trendingSec?.subtitle || "Community favorites and top-rated archival silhouettes."}
            </p>
          </div>
          <Link
            href="/collections/trending"
            className="inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.14em] uppercase hover:underline"
          >
            Shop Trending <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
          {trendingProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 7. SALE / ARCHIVE MARKDOWNS */}
      {saleProducts.length > 0 && (
        <section className="bg-[#F7F7F5] py-14">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
            <div className="mb-7 flex items-end justify-between">
              <div>
                <span className="text-[11px] font-bold tracking-[0.2em] text-[#E50010] uppercase">
                  Limited Archive Offers
                </span>
                <h2 className="mt-1 text-xl font-bold tracking-[0.12em] uppercase sm:text-2xl">
                  On Sale Now
                </h2>
              </div>
              <Link
                href="/collections/sale"
                className="inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.14em] text-[#E50010] uppercase hover:underline"
              >
                View All Sale <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {saleProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. Personalized AI Feed, Editorial Lookbooks & Recently Viewed */}
      <PersonalizedHomeRail />

      {/* 9. Brand Philosophy Editorial Banner featuring full Thrift Culture logo */}
      {editorialBanner && (
        <section className="bg-[#0A0A0A] text-[#F5F0E6]">
          <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
            <div className="flex justify-center">
              <img
                src="/brand/tc-logo.jpg"
                alt="Thrift Culture — Buy Wear Repeat"
                className="max-h-72 w-auto object-contain"
              />
            </div>
            <div>
              <p className="text-[11px] font-bold tracking-[0.28em] text-neutral-400 uppercase">
                {editorialBanner.badgeText || "OUR PHILOSOPHY"}
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-[0.12em] uppercase sm:text-4xl">
                {editorialBanner.title}
              </h2>
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-neutral-300">
                {editorialBanner.subtitle}
              </p>
              <Link
                href={editorialBanner.ctaLink || "/about"}
                className="mt-7 inline-flex items-center gap-2 border border-[#F5F0E6] px-6 py-3 text-xs font-bold tracking-[0.16em] text-[#F5F0E6] uppercase hover:bg-[#F5F0E6] hover:text-[#0A0A0A] transition"
              >
                {editorialBanner.ctaText || "READ OUR STORY"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 9. Service Trust Strip */}
      <section className="border-t border-neutral-200 bg-white">
        <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-6 px-4 py-10 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div className="flex items-start gap-3">
            <Truck className="h-5 w-5 shrink-0 text-[#0A0A0A]" />
            <div>
              <h4 className="text-xs font-bold tracking-wider uppercase">
                Free Express Shipping
              </h4>
              <p className="mt-1 text-xs text-neutral-500">
                Complimentary pan-India delivery on orders above ₹1,999.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <RefreshCw className="h-5 w-5 shrink-0 text-[#0A0A0A]" />
            <div>
              <h4 className="text-xs font-bold tracking-wider uppercase">
                14-Day Easy Returns
              </h4>
              <p className="mt-1 text-xs text-neutral-500">
                Self-serve doorstep pickup & instant refund tracking.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Sparkles className="h-5 w-5 shrink-0 text-[#0A0A0A]" />
            <div>
              <h4 className="text-xs font-bold tracking-wider uppercase">
                Circular Quality Grade
              </h4>
              <p className="mt-1 text-xs text-neutral-500">
                Heavyweight organic & recycled textiles inspected in-house.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 shrink-0 text-[#0A0A0A]" />
            <div>
              <h4 className="text-xs font-bold tracking-wider uppercase">
                Verified Secure Checkout
              </h4>
              <p className="mt-1 text-xs text-neutral-500">
                UPI, Cards, NetBanking & Cash on Delivery across India.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
