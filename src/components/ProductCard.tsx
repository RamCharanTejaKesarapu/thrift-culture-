"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Heart, Scale, ShoppingBag } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";

export interface ProductCardData {
  id: string;
  title: string;
  slug: string;
  basePrice: number;
  compareAtPrice: number | null;
  discountPercent: number;
  collectionTag?: string | null;
  isNewArrival?: boolean;
  images: { url: string; altText?: string | null; isPrimary: boolean }[];
  variants: {
    id: string;
    size: { id: string; name: string; code: string; sortOrder: number };
    color: { id: string; name: string; hexCode: string };
    inventory: { quantity: number; reserved: number } | null;
  }[];
}

export function ProductCard({ product }: { product: ProductCardData }) {
  const { wishlistIds, toggleWishlist, compareIds, toggleCompare, addToCart, trackEvent } =
    useStore();
  const [addingVariant, setAddingVariant] = useState<string | null>(null);
  const isWishlisted = wishlistIds.includes(product.id);
  const isCompared = compareIds.includes(product.id);

  const primaryImg =
    product.images.find((i) => i.isPrimary)?.url?.trim() ||
    product.images[0]?.url?.trim() ||
    "/images/prod-burgundy-sweatshirt.jpg";
  const secondaryImg = product.images[1]?.url?.trim() || primaryImg;

  const uniqueColors = Array.from(
    new Map(product.variants.map((v) => [v.color.id, v.color])).values()
  );

  const availableVariants = product.variants
    .filter((v) => (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0) > 0)
    .sort((a, b) => a.size.sortOrder - b.size.sortOrder);

  const quickSizes = Array.from(
    new Map(availableVariants.map((v) => [v.size.code, v])).values()
  ).slice(0, 5);

  const totalAvailable = product.variants.reduce(
    (s, v) =>
      s + Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0)),
    0
  );

  async function handleQuickAdd(variantId: string) {
    setAddingVariant(variantId);
    await addToCart(variantId, 1);
    setAddingVariant(null);
  }

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F7F7F5]">
        <Link
          href={`/product/${product.slug}`}
          onClick={() => trackEvent("PRODUCT_CLICK", { productId: product.id })}
          className="block h-full w-full"
        >
          <img
            src={primaryImg}
            alt={product.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          {secondaryImg !== primaryImg && (
            <img
              src={secondaryImg}
              alt={`${product.title} alternate view`}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
            />
          )}
        </Link>

        {/* Badges */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-col gap-1">
          {product.discountPercent > 0 && (
            <span className="bg-[#E50010] px-2 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase">
              -{product.discountPercent}%
            </span>
          )}
          {product.isNewArrival && (
            <span className="bg-[#0A0A0A] px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#F5F0E6] uppercase">
              NEW IN
            </span>
          )}
          {totalAvailable === 0 && (
            <span className="bg-neutral-800 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-white uppercase">
              SOLD OUT
            </span>
          )}
        </div>

        {/* Wishlist & Compare Controls */}
        <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label={isWishlisted ? "Remove from wishlist" : "Save to wishlist"}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#0A0A0A] shadow-sm transition hover:bg-white focus-visible:outline-2 focus-visible:outline-[#0A0A0A]"
          >
            <Heart
              className={`h-4 w-4 ${
                isWishlisted ? "fill-[#E50010] text-[#E50010]" : "text-[#0A0A0A]"
              }`}
            />
          </button>
          <button
            type="button"
            onClick={() => toggleCompare(product.id)}
            aria-label={isCompared ? "Remove from comparison" : "Compare product"}
            title="Compare"
            className={`flex h-8 w-8 items-center justify-center rounded-full shadow-sm transition focus-visible:outline-2 focus-visible:outline-[#0A0A0A] ${
              isCompared
                ? "bg-[#0A0A0A] text-[#F5F0E6]"
                : "bg-white/90 text-[#0A0A0A] hover:bg-white"
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Quick-Add Size Bar */}
        {quickSizes.length > 0 && (
          <div className="absolute inset-x-0 bottom-0 translate-y-full bg-white/95 p-2 backdrop-blur-sm transition-transform duration-200 group-hover:translate-y-0 group-focus-within:translate-y-0">
            <div className="mb-1 flex items-center justify-between text-[10px] font-semibold tracking-wider text-neutral-500 uppercase">
              <span className="flex items-center gap-1">
                <ShoppingBag className="h-3 w-3" /> Quick Add
              </span>
              <span>Select Size</span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {quickSizes.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  disabled={addingVariant === v.id}
                  onClick={() => handleQuickAdd(v.id)}
                  className="border border-neutral-300 py-1 text-[11px] font-medium text-[#0A0A0A] transition hover:border-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#F5F0E6] disabled:opacity-50"
                >
                  {addingVariant === v.id ? "…" : v.size.code}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-2.5 flex flex-col gap-1">
        <Link
          href={`/product/${product.slug}`}
          onClick={() => trackEvent("PRODUCT_CLICK", { productId: product.id })}
          className="line-clamp-1 text-[13px] font-medium text-[#0A0A0A] hover:underline"
        >
          {product.title}
        </Link>

        <div className="flex items-center gap-2 text-[13px]">
          <span
            className={`font-semibold ${
              product.discountPercent > 0 ? "text-[#E50010]" : "text-[#0A0A0A]"
            }`}
          >
            {formatPrice(product.basePrice)}
          </span>
          {product.compareAtPrice && product.compareAtPrice > product.basePrice && (
            <span className="text-xs text-neutral-400 line-through">
              {formatPrice(product.compareAtPrice)}
            </span>
          )}
        </div>

        {uniqueColors.length > 0 && (
          <div className="mt-0.5 flex items-center gap-1.5">
            {uniqueColors.map((c) => (
              <span
                key={c.id}
                title={c.name}
                className="h-3 w-3 rounded-full border border-neutral-300"
                style={{ backgroundColor: c.hexCode }}
              />
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
