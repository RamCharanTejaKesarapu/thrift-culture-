"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2 } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";

export default function CartPage() {
  const {
    cart,
    updateCartQty,
    removeFromCart,
    applyCoupon,
    removeCoupon,
    showToast,
  } = useStore();
  const [couponInput, setCouponInput] = useState("");
  const [applying, setApplying] = useState(false);

  async function handleApplyCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setApplying(true);
    const res = await applyCoupon(couponInput);
    showToast(res.message, res.ok ? "success" : "error");
    if (res.ok) setCouponInput("");
    setApplying(false);
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-[0.08em] uppercase">
        Shopping Bag ({cart.itemCount})
      </h1>

      {cart.items.length === 0 ? (
        <div className="mt-10 border border-neutral-200 py-16 text-center">
          <ShoppingBag className="mx-auto h-12 w-12 text-neutral-300" />
          <p className="mt-4 text-sm font-bold uppercase tracking-wider">
            Your shopping bag is empty
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            Browse our latest arrivals to add pieces to your bag.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-block bg-[#0A0A0A] px-7 py-3 text-xs font-bold tracking-[0.16em] text-[#F5F0E6] uppercase"
          >
            Continue Shopping
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Items List */}
          <div className="lg:col-span-8 divide-y divide-neutral-200 border-t border-b border-neutral-200">
            {cart.items.map((item) => (
              <div key={item.id} className="flex gap-5 py-6">
                <Link
                  href={`/product/${item.slug}`}
                  className="h-32 w-24 shrink-0 bg-[#F7F7F5]"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-full w-full object-cover"
                  />
                </Link>
                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <Link
                        href={`/product/${item.slug}`}
                        className="text-sm font-bold hover:underline"
                      >
                        {item.title}
                      </Link>
                      <p className="mt-1 text-xs text-neutral-500">
                        Color: {item.colorName} · Size: {item.sizeName} · SKU:{" "}
                        <span className="font-mono">{item.sku}</span>
                      </p>
                      <p className="mt-1 text-xs font-medium">
                        {formatPrice(item.unitPrice)} each
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id)}
                      className="text-neutral-400 hover:text-[#E50010]"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <div className="flex items-center border border-neutral-300">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity - 1)}
                        className="p-2 hover:bg-neutral-100"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="px-4 text-xs font-bold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity + 1)}
                        className="p-2 hover:bg-neutral-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-bold">
                      {formatPrice(item.lineTotal)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Summary Sidebar */}
          <div className="lg:col-span-4">
            <div className="border border-neutral-200 bg-[#F7F7F5] p-6">
              <h2 className="text-sm font-bold tracking-[0.16em] uppercase">
                Order Summary
              </h2>

              {/* Coupon Form */}
              <form onSubmit={handleApplyCoupon} className="mt-4 flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Promo code (e.g. THRIFT10)"
                  className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs uppercase outline-none focus:border-[#0A0A0A]"
                />
                <button
                  type="submit"
                  disabled={applying}
                  className="bg-[#0A0A0A] px-4 py-2 text-xs font-semibold tracking-wider text-[#F5F0E6] uppercase"
                >
                  Apply
                </button>
              </form>

              {cart.couponCode && (
                <div className="mt-2 flex items-center justify-between bg-white px-3 py-2 text-xs border border-neutral-200">
                  <span className="flex items-center gap-1.5 font-medium text-emerald-700">
                    <Tag className="h-3.5 w-3.5" />
                    {cart.couponCode}
                  </span>
                  <button
                    type="button"
                    onClick={removeCoupon}
                    className="text-[11px] text-[#E50010] underline"
                  >
                    Remove
                  </button>
                </div>
              )}

              <div className="mt-5 space-y-2.5 border-t border-neutral-200 pt-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-neutral-600">Order value</span>
                  <span className="font-medium">{formatPrice(cart.subtotal)}</span>
                </div>
                {cart.discountAmount > 0 && (
                  <div className="flex justify-between text-[#E50010] font-semibold">
                    <span>Promo discount</span>
                    <span>-{formatPrice(cart.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-neutral-600">Shipping</span>
                  <span className="font-medium">
                    {cart.shippingCost === 0
                      ? "FREE"
                      : formatPrice(cart.shippingCost)}
                  </span>
                </div>
                <div className="flex justify-between text-neutral-500">
                  <span>Estimated GST (included)</span>
                  <span>{formatPrice(cart.taxAmount)}</span>
                </div>
                <div className="flex justify-between border-t border-neutral-300 pt-3 text-base font-bold">
                  <span>Total</span>
                  <span>{formatPrice(cart.totalAmount)}</span>
                </div>
              </div>

              <Link
                href="/checkout"
                className="mt-6 flex w-full items-center justify-center gap-2 bg-[#0A0A0A] py-3.5 text-xs font-bold tracking-[0.18em] text-[#F5F0E6] uppercase hover:bg-neutral-800"
              >
                Continue to Checkout
                <ArrowRight className="h-4 w-4" />
              </Link>
              <p className="mt-3 text-center text-[11px] text-neutral-500">
                Available codes: <span className="font-mono">THRIFT10</span> ·{" "}
                <span className="font-mono">ARCHIVE20</span> ·{" "}
                <span className="font-mono">FIRST500</span>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
