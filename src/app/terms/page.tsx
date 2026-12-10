import React from "react";

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 space-y-6">
      <h1 className="text-3xl font-bold tracking-[0.08em] uppercase">
        Terms & Conditions
      </h1>
      <p className="text-xs text-neutral-500">Effective: December 2026 · Thrift Culture India</p>
      <div className="space-y-4 text-xs leading-relaxed text-neutral-700">
        <h2 className="text-sm font-bold text-[#0A0A0A] uppercase pt-2">
          1. Pricing & Currency
        </h2>
        <p>
          All prices on thriftculture.in are listed in Indian Rupees (INR ₹) inclusive of applicable GST. Free express shipping applies on orders of ₹1,999 and above; orders below ₹1,999 carry a flat ₹99 delivery fee.
        </p>
        <h2 className="text-sm font-bold text-[#0A0A0A] uppercase pt-2">
          2. Orders & Cancellations
        </h2>
        <p>
          Orders may be cancelled prior to shipment directly from your Account → Orders page. Pre-paid cancelled orders are refunded automatically to the original payment source within 5–7 business days.
        </p>
        <h2 className="text-sm font-bold text-[#0A0A0A] uppercase pt-2">
          3. 14-Day Returns & Exchanges
        </h2>
        <p>
          Unworn items with original tags intact can be returned or exchanged within 14 days of delivery through your Order Tracking page.
        </p>
      </div>
    </div>
  );
}
