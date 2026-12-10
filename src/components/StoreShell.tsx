"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Scale, X } from "lucide-react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { CartDrawer } from "./CartDrawer";
import { SearchModal } from "./SearchModal";
import { AiStylistDrawer } from "./AiStylistDrawer";
import { MobileBottomNav } from "./MobileBottomNav";
import { AndroidPwaBridge } from "./AndroidPwaBridge";
import { useStore } from "@/context/StoreContext";

export function StoreShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    toast,
    compareIds,
    clearCompare,
    analyticsConsent,
    setAnalyticsConsent,
  } = useStore();
  const isAdminRoute = pathname.startsWith("/admin");

  return (
    <>
      {!isAdminRoute && <Navbar />}
      <main id="main-content" className="flex-1">
        {children}
      </main>
      {!isAdminRoute && <Footer />}
      <CartDrawer />
      <SearchModal />
      <AiStylistDrawer />
      {!isAdminRoute && <MobileBottomNav />}
      {!isAdminRoute && (
        <AndroidPwaBridge
          suppressBanner={analyticsConsent === null || compareIds.length > 0}
        />
      )}

      {/* Floating Comparison Bar */}
      {!isAdminRoute && compareIds.length > 0 && (
        <div className="fixed bottom-[68px] right-3 z-40 flex items-center gap-3 bg-[#0A0A0A] px-4 py-2.5 text-xs text-[#F5F0E6] shadow-2xl border border-[#F5F0E6]/20 md:bottom-4 md:right-4">
          <Scale className="h-4 w-4" />
          <span className="font-semibold">
            {compareIds.length} selected to compare
          </span>
          <Link
            href={`/compare?ids=${compareIds.join(",")}`}
            className="bg-[#F5F0E6] px-3 py-1 font-bold text-[#0A0A0A] uppercase hover:bg-white"
          >
            Compare
          </Link>
          <button
            type="button"
            onClick={clearCompare}
            aria-label="Clear comparison selection"
            className="text-neutral-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Privacy & Analytics Consent Banner */}
      {!isAdminRoute && analyticsConsent === null && (
        <div
          role="region"
          aria-label="Privacy and analytics preferences"
          className="fixed bottom-[68px] left-3 right-3 sm:right-auto sm:max-w-sm z-40 border border-neutral-800 bg-[#0A0A0A] p-4 text-xs text-[#F5F0E6] shadow-2xl md:bottom-4 md:left-4"
        >
          <div className="space-y-3">
            <p className="text-[11px] leading-relaxed text-neutral-300">
              Thrift Culture uses privacy-conscious session &amp; recommendation analytics to personalize your shopping experience. You can opt out anytime.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAnalyticsConsent(false)}
                className="min-h-[38px] border border-neutral-600 px-3 py-1.5 text-[11px] font-semibold uppercase hover:border-white"
              >
                Essential Only
              </button>
              <button
                type="button"
                onClick={() => setAnalyticsConsent(true)}
                className="min-h-[38px] bg-[#F5F0E6] px-3.5 py-1.5 text-[11px] font-bold text-[#0A0A0A] uppercase hover:bg-white"
              >
                Accept All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Accessible Live Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[76px] left-3 right-3 z-50 sm:right-auto sm:left-5 sm:max-w-sm md:bottom-16"
        >
          <div
            className={`px-4 py-3 text-xs font-semibold tracking-wide shadow-xl ${
              toast.tone === "error"
                ? "bg-[#E50010] text-white"
                : toast.tone === "info"
                  ? "bg-neutral-800 text-[#F5F0E6]"
                  : "bg-[#0A0A0A] text-[#F5F0E6] border border-[#F5F0E6]/20"
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}
    </>
  );
}
