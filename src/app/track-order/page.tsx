"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { PackageSearch } from "lucide-react";

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [email, setEmail] = useState("");
  const router = useRouter();

  function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    if (!orderNumber.trim()) return;
    const qs = email.trim() ? `?email=${encodeURIComponent(email.trim())}` : "";
    router.push(`/orders/${encodeURIComponent(orderNumber.trim().toUpperCase())}${qs}`);
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <div className="border border-neutral-200 p-8">
        <PackageSearch className="h-8 w-8 text-[#0A0A0A]" />
        <h1 className="mt-4 text-2xl font-bold tracking-[0.08em] uppercase">
          Track Your Order
        </h1>
        <p className="mt-2 text-xs text-neutral-600">
          Enter your Thrift Culture order number and the email used at checkout.
        </p>

        <form onSubmit={handleLookup} className="mt-6 space-y-4">
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider">
              Order Number *
            </label>
            <input
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. TC-2026-1001"
              className="mt-1 w-full border border-neutral-300 px-3 py-2.5 text-xs uppercase outline-none focus:border-[#0A0A0A]"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider">
              Order Email (optional if signed in)
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="aanya@thriftculture.in"
              className="mt-1 w-full border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
            />
          </div>
          <button
            type="submit"
            className="w-full bg-[#0A0A0A] py-3.5 text-xs font-bold tracking-[0.18em] text-[#F5F0E6] uppercase hover:bg-neutral-800"
          >
            Track Status
          </button>
        </form>
      </div>
    </div>
  );
}
