"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { CartDrawer } from "./CartDrawer";
import { SearchModal } from "./SearchModal";
import { useStore } from "@/context/StoreContext";

export function StoreShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { toast } = useStore();
  const isAdminRoute = pathname.startsWith("/admin");

  return (
    <>
      {!isAdminRoute && <Navbar />}
      <main className="flex-1">{children}</main>
      {!isAdminRoute && <Footer />}
      <CartDrawer />
      <SearchModal />

      {toast && (
        <div className="fixed bottom-5 left-5 z-50 max-w-sm animate-in fade-in slide-in-from-bottom-2">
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
