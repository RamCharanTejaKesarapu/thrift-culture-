"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { ProductCard, type ProductCardData } from "@/components/ProductCard";

export default function WishlistPage() {
  const { user, loadingAuth, wishlistIds } = useStore();
  const [products, setProducts] = useState<ProductCardData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetch("/api/wishlist", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const mapped = (d.items || []).map(
          (w: { product: ProductCardData }) => w.product
        );
        setProducts(mapped);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, wishlistIds.length]);

  if (!loadingAuth && !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Heart className="mx-auto h-10 w-10 text-neutral-300" />
        <h1 className="mt-4 text-2xl font-bold uppercase">Your Wishlist</h1>
        <p className="mt-2 text-xs text-neutral-500">
          Sign in to sync and view your saved Thrift Culture favorites.
        </p>
        <Link
          href="/login?next=/wishlist"
          className="mt-6 inline-block bg-[#0A0A0A] px-6 py-3 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-[0.08em] uppercase">
        Favourites ({products.length})
      </h1>

      {loading ? (
        <p className="mt-8 text-xs text-neutral-500">Loading saved items...</p>
      ) : products.length === 0 ? (
        <div className="mt-10 border border-neutral-200 py-16 text-center">
          <Heart className="mx-auto h-10 w-10 text-neutral-300" />
          <p className="mt-3 text-sm font-bold uppercase">No saved pieces yet</p>
          <Link
            href="/shop"
            className="mt-5 inline-block bg-[#0A0A0A] px-6 py-3 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase"
          >
            Browse Catalog
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
