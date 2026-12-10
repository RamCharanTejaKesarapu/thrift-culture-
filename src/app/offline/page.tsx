"use client";

import React from "react";
import Link from "next/link";
import { RefreshCw, WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center px-6 py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center bg-[#0A0A0A] text-[#F5F0E6]">
        <WifiOff className="h-7 w-7" />
      </div>
      <h1 className="mt-6 text-xl font-bold tracking-[0.14em] uppercase">
        You&apos;re Offline
      </h1>
      <p className="mt-2 text-xs leading-relaxed text-neutral-600">
        Thrift Culture requires an active mobile or Wi-Fi connection to verify live stock, AI Stylist picks, and bag sync.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex min-h-[44px] items-center gap-2 bg-[#0A0A0A] px-5 py-2.5 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Retry Connection
        </button>
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center border border-neutral-300 px-5 py-2.5 text-xs font-bold tracking-wider uppercase"
        >
          Go Home
        </Link>
      </div>
    </div>
  );
}
