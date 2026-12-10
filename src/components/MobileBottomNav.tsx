"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Home, LayoutGrid, ShoppingBag, Sparkles } from "lucide-react";
import { useStore } from "@/context/StoreContext";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { cart, wishlistIds, setIsCartOpen } = useStore();

  const isActive = (prefix: string) =>
    prefix === "/" ? pathname === "/" : pathname.startsWith(prefix);

  return (
    <nav
      aria-label="Android Quick Bottom Navigation"
      className="fixed bottom-0 inset-x-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur-md pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.06)] md:hidden"
    >
      <div className="grid grid-cols-5">
        <Link
          href="/"
          aria-current={isActive("/") ? "page" : undefined}
          className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[10px] font-semibold tracking-wider uppercase transition ${
            isActive("/") ? "text-[#0A0A0A]" : "text-neutral-500"
          }`}
        >
          <Home className={`h-5 w-5 ${isActive("/") ? "stroke-[2.2]" : "stroke-[1.7]"}`} />
          <span>Home</span>
        </Link>

        <Link
          href="/shop"
          aria-current={isActive("/shop") || isActive("/collections") ? "page" : undefined}
          className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[10px] font-semibold tracking-wider uppercase transition ${
            isActive("/shop") || isActive("/collections") ? "text-[#0A0A0A]" : "text-neutral-500"
          }`}
        >
          <LayoutGrid
            className={`h-5 w-5 ${
              isActive("/shop") || isActive("/collections") ? "stroke-[2.2]" : "stroke-[1.7]"
            }`}
          />
          <span>Shop</span>
        </Link>

        <Link
          href="/stylist"
          aria-current={isActive("/stylist") ? "page" : undefined}
          className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[10px] font-semibold tracking-wider uppercase transition ${
            isActive("/stylist") ? "text-[#E50010]" : "text-neutral-600"
          }`}
        >
          <Sparkles
            className={`h-5 w-5 ${
              isActive("/stylist") ? "text-[#E50010] stroke-[2.2]" : "text-[#E50010] stroke-[1.7]"
            }`}
          />
          <span>Stylist</span>
        </Link>

        <Link
          href="/wishlist"
          aria-current={isActive("/wishlist") ? "page" : undefined}
          className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[10px] font-semibold tracking-wider uppercase transition ${
            isActive("/wishlist") ? "text-[#0A0A0A]" : "text-neutral-500"
          }`}
        >
          <span className="relative">
            <Heart
              className={`h-5 w-5 ${isActive("/wishlist") ? "stroke-[2.2]" : "stroke-[1.7]"}`}
            />
            {wishlistIds.length > 0 && (
              <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E50010] px-1 text-[9px] font-bold text-white">
                {wishlistIds.length}
              </span>
            )}
          </span>
          <span>Saved</span>
        </Link>

        <button
          type="button"
          onClick={() => setIsCartOpen(true)}
          aria-label={`Open shopping bag (${cart.itemCount} items)`}
          className="relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[10px] font-semibold tracking-wider text-neutral-600 uppercase transition active:bg-neutral-100"
        >
          <span className="relative">
            <ShoppingBag className="h-5 w-5 stroke-[1.75]" />
            {cart.itemCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0A0A0A] px-1 text-[9px] font-bold text-[#F5F0E6]">
                {cart.itemCount}
              </span>
            )}
          </span>
          <span>Bag</span>
        </button>
      </div>
    </nav>
  );
}
