"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";

export function CartDrawer() {
  const {
    cart,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
  } = useStore();

  useEffect(() => {
    if (!isCartOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsCartOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isCartOpen, setIsCartOpen]);

  if (!isCartOpen) return null;

  const freeShippingTarget = 1999;
  const remainingForFree = Math.max(0, freeShippingTarget - cart.subtotal);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
        aria-hidden="true"
        onClick={() => setIsCartOpen(false)}
      />
      <aside className="relative z-10 flex h-dvh max-h-dvh w-full max-w-md flex-col bg-white shadow-2xl pb-safe">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5" />
            <h2 className="text-sm font-bold tracking-[0.16em] uppercase">
              Shopping Bag ({cart.itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            aria-label="Close shopping bag"
            className="p-1 text-neutral-500 hover:text-[#0A0A0A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Free shipping banner */}
        {cart.items.length > 0 && (
          <div className="bg-[#F5F0E6] px-6 py-2.5 text-xs font-medium text-[#0A0A0A]">
            {remainingForFree === 0
              ? "You've unlocked FREE Pan-India Express Shipping!"
              : `Add ${formatPrice(remainingForFree)} more for FREE Express Shipping`}
          </div>
        )}

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {cart.items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="h-12 w-12 text-neutral-300 mb-3" />
              <p className="text-sm font-semibold tracking-wide uppercase">
                Your shopping bag is empty
              </p>
              <p className="mt-1 text-xs text-neutral-500 max-w-xs">
                Explore our newest archive drops, tailored linen, and heavyweight essentials.
              </p>
              <Link
                href="/shop"
                onClick={() => setIsCartOpen(false)}
                className="mt-6 bg-[#0A0A0A] px-6 py-3 text-xs font-semibold tracking-[0.16em] text-[#F5F0E6] uppercase hover:bg-neutral-800"
              >
                Explore Collection
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-neutral-200">
              {cart.items.map((item) => (
                <div key={item.id} className="flex gap-4 py-4">
                  <Link
                    href={`/product/${item.slug}`}
                    onClick={() => setIsCartOpen(false)}
                    className="h-24 w-20 shrink-0 overflow-hidden bg-[#F7F7F5]"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  </Link>
                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/product/${item.slug}`}
                          onClick={() => setIsCartOpen(false)}
                          className="text-xs font-semibold text-[#0A0A0A] hover:underline line-clamp-2"
                        >
                          {item.title}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          aria-label="Remove item"
                          className="text-neutral-400 hover:text-[#E50010]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-1 text-[11px] text-neutral-500">
                        {item.colorName} · Size {item.sizeName}
                      </p>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center border border-neutral-300">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.id, item.quantity - 1)}
                          className="p-1.5 hover:bg-neutral-100"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-2.5 text-xs font-medium">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.id, item.quantity + 1)}
                          className="p-1.5 hover:bg-neutral-100"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-xs font-bold">
                        {formatPrice(item.lineTotal)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {cart.items.length > 0 && (
          <div className="border-t border-neutral-200 bg-neutral-50 p-6">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span>{formatPrice(cart.subtotal)}</span>
              </div>
              {cart.discountAmount > 0 && (
                <div className="flex justify-between text-[#E50010] font-medium">
                  <span>Discount ({cart.couponCode})</span>
                  <span>-{formatPrice(cart.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-neutral-600">
                <span>Shipping</span>
                <span>
                  {cart.shippingCost === 0
                    ? "FREE"
                    : formatPrice(cart.shippingCost)}
                </span>
              </div>
              <div className="flex justify-between border-t border-neutral-200 pt-2 text-sm font-bold text-[#0A0A0A]">
                <span>Total (incl. GST)</span>
                <span>{formatPrice(cart.totalAmount)}</span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <Link
                href="/cart"
                onClick={() => setIsCartOpen(false)}
                className="border border-[#0A0A0A] py-3 text-center text-xs font-semibold tracking-[0.14em] text-[#0A0A0A] uppercase hover:bg-neutral-100"
              >
                View Bag
              </Link>
              <Link
                href="/checkout"
                onClick={() => setIsCartOpen(false)}
                className="bg-[#0A0A0A] py-3 text-center text-xs font-semibold tracking-[0.14em] text-[#F5F0E6] uppercase hover:bg-neutral-800"
              >
                Checkout
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
