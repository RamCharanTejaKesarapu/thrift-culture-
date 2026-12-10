import React from "react";

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 space-y-6">
      <h1 className="text-3xl font-bold tracking-[0.08em] uppercase">
        Privacy Policy
      </h1>
      <p className="text-xs text-neutral-500">Effective: December 2026 · Thrift Culture India (thriftculture.in)</p>
      <div className="space-y-4 text-xs leading-relaxed text-neutral-700">
        <p>
          Thrift Culture respects your privacy and complies with the Digital Personal Data Protection Act (DPDPA), India. We collect only the information required to fulfill your orders, secure your account, and provide customer support.
        </p>
        <h2 className="text-sm font-bold text-[#0A0A0A] uppercase pt-2">
          1. Information We Collect
        </h2>
        <p>
          Account details (name, email, phone), shipping addresses, order history, and encrypted session cookies. Payment card numbers or UPI PINs are never stored on Thrift Culture servers—all online payments are processed via PCI-DSS compliant payment gateways (Razorpay).
        </p>
        <h2 className="text-sm font-bold text-[#0A0A0A] uppercase pt-2">
          2. How We Use Your Data
        </h2>
        <p>
          To process orders, dispatch tracking updates, verify returns/refunds, prevent fraud, and send promotional updates if you opt in to Thrift Culture Insiders.
        </p>
        <h2 className="text-sm font-bold text-[#0A0A0A] uppercase pt-2">
          3. Contact & Data Requests
        </h2>
        <p>
          To request data deletion or export, email support@thriftculture.in.
        </p>
      </div>
    </div>
  );
}
