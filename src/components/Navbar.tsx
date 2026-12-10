"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  Gift,
  Heart,
  MapPin,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";

const NAV_LINKS = [
  { label: "WOMEN", href: "/collections/women" },
  { label: "MEN", href: "/collections/men" },
  { label: "KIDS", href: "/collections/kids" },
  { label: "NEW ARRIVALS", href: "/collections/new-arrivals" },
  { label: "LOOKS", href: "/looks" },
  { label: "SALE", href: "/collections/sale", highlight: true },
];

export function Navbar({
  announcementText = "FLAT 20% OFF ARCHIVE ESSENTIALS | USE CODE ARCHIVE20",
  announcementLink = "/collections/sale",
}: {
  announcementText?: string;
  announcementLink?: string;
}) {
  const {
    user,
    cart,
    wishlistIds,
    setIsCartOpen,
    setIsSearchOpen,
    setIsStylistOpen,
  } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [canInstallApp, setCanInstallApp] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState({
    text: announcementText,
    link: announcementLink,
  });

  useEffect(() => {
    const onInstallReady = () => setCanInstallApp(true);
    window.addEventListener("tc:pwa-install-available", onInstallReady);
    return () => window.removeEventListener("tc:pwa-install-available", onInstallReady);
  }, []);

  useEffect(() => {
    fetch("/api/storefront", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const ann = (d.banners || []).find(
          (b: { placement: string }) => b.placement === "ANNOUNCEMENT"
        );
        if (ann?.title) {
          setLiveAnnouncement({
            text: ann.title,
            link: ann.ctaLink || "/collections/sale",
          });
        }
      })
      .catch(() => {});
  }, []);

  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";

  return (
    <header className="sticky top-0 z-40 w-full pt-safe bg-[#0A0A0A]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:px-3 focus:py-1.5 focus:text-xs focus:font-bold focus:text-black"
      >
        Skip to main content
      </a>

      {/* Top Promo Bar + Omnichannel Quick Strip */}
      <div className="bg-[#0A0A0A] border-b border-neutral-800 px-4 py-1.5">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between text-[11px]">
          <Link
            href={liveAnnouncement.link}
            className="font-semibold tracking-[0.14em] text-[#E50010] hover:underline uppercase truncate"
          >
            {liveAnnouncement.text}
          </Link>
          <div className="hidden md:flex items-center gap-4 text-[10px] font-semibold tracking-wider text-neutral-400 uppercase shrink-0">
            <Link href="/stores" className="hover:text-[#F5F0E6] inline-flex items-center gap-1">
              <MapPin className="h-3 w-3" /> Stores
            </Link>
            <Link href="/membership" className="hover:text-[#F5F0E6] inline-flex items-center gap-1">
              <Award className="h-3 w-3" /> Membership
            </Link>
            <Link href="/gift-cards" className="hover:text-[#F5F0E6] inline-flex items-center gap-1">
              <Gift className="h-3 w-3" /> Gift Cards
            </Link>
          </div>
        </div>
      </div>

      {/* Main Obsidian Navigation */}
      <div className="bg-[#0A0A0A] text-[#F5F0E6]">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex items-center justify-center p-1.5 text-[#F5F0E6] lg:hidden"
              aria-label="Toggle Menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link href="/" className="flex items-center gap-2.5 shrink-0">
              <img
                src="/brand/tc-mark.jpg"
                alt="Thrift Culture TC Monogram"
                className="h-9 w-9 object-contain"
              />
              <div className="hidden sm:flex flex-col leading-none">
                <span className="text-sm font-bold tracking-[0.22em] text-[#F5F0E6]">
                  THRIFT CULTURE
                </span>
                <span className="mt-0.5 text-[9px] tracking-[0.28em] text-neutral-400">
                  BUY • WEAR • REPEAT
                </span>
              </div>
            </Link>

            <nav aria-label="Primary categories" className="hidden lg:flex items-center gap-4 ml-3">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-[12px] font-semibold tracking-[0.14em] transition-colors ${
                    item.highlight
                      ? "text-[#E50010] hover:text-red-400"
                      : "text-[#F5F0E6]/85 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href="/outfit-builder"
                className="text-[12px] font-semibold tracking-[0.14em] text-[#F5F0E6]/85 hover:text-white"
              >
                OUTFITS
              </Link>
            </nav>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => setIsStylistOpen(true)}
              aria-label="Open AI Fashion Stylist"
              className="inline-flex items-center gap-1.5 border border-[#F5F0E6]/35 px-2.5 py-1 text-[11px] font-semibold tracking-wider text-[#F5F0E6] hover:bg-[#F5F0E6] hover:text-[#0A0A0A] transition"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#E50010]" />
              <span className="hidden sm:inline">AI STYLIST</span>
            </button>

            {isAdmin && (
              <Link
                href="/admin"
                className="hidden md:inline-flex items-center gap-1.5 border border-[#F5F0E6]/40 px-2.5 py-1 text-[11px] font-semibold tracking-wider text-[#F5F0E6] hover:bg-[#F5F0E6] hover:text-[#0A0A0A] transition"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                ADMIN
              </Link>
            )}

            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="Search, Visual Search & Barcode"
              className="flex items-center gap-1.5 text-[#F5F0E6] hover:text-white transition"
            >
              <Search className="h-5 w-5 stroke-[1.75]" />
              <span className="hidden xl:inline text-xs tracking-wider uppercase">
                Search
              </span>
            </button>

            <Link
              href={user ? "/account" : "/login"}
              aria-label={user ? "My Account" : "Sign In"}
              className="flex items-center gap-1.5 text-[#F5F0E6] hover:text-white transition"
            >
              <User className="h-5 w-5 stroke-[1.75]" />
              <span className="hidden xl:inline text-xs tracking-wider uppercase max-w-[90px] truncate">
                {user ? user.name.split(" ")[0] : "Sign in"}
              </span>
            </Link>

            <Link
              href="/wishlist"
              aria-label="Wishlist"
              className="hidden md:inline-flex relative text-[#F5F0E6] hover:text-white transition"
            >
              <Heart className="h-5 w-5 stroke-[1.75]" />
              {wishlistIds.length > 0 && (
                <span className="absolute -top-1.5 -right-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E50010] px-1 text-[10px] font-bold text-white">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label="Shopping Bag"
              className="relative flex items-center gap-1.5 text-[#F5F0E6] hover:text-white transition"
            >
              <ShoppingBag className="h-5 w-5 stroke-[1.75]" />
              {cart.itemCount > 0 && (
                <span className="absolute -top-1.5 -right-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F5F0E6] px-1 text-[10px] font-bold text-[#0A0A0A]">
                  {cart.itemCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-neutral-800 bg-[#0A0A0A] px-4 py-4 lg:hidden"
          >
            <div className="flex flex-col gap-3">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`py-1.5 text-sm font-semibold tracking-[0.15em] ${
                    item.highlight ? "text-[#E50010]" : "text-[#F5F0E6]"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href="/outfit-builder"
                onClick={() => setMobileOpen(false)}
                className="py-1.5 text-sm font-semibold tracking-[0.15em] text-[#F5F0E6]"
              >
                OUTFIT BUILDER
              </Link>
              <hr className="border-neutral-800 my-1" />
              <Link
                href="/stylist"
                onClick={() => setMobileOpen(false)}
                className="py-1 text-xs tracking-wider text-neutral-300"
              >
                AI FASHION STYLIST
              </Link>
              <Link
                href="/stores"
                onClick={() => setMobileOpen(false)}
                className="py-1 text-xs tracking-wider text-neutral-300"
              >
                STORE LOCATOR & PICKUP
              </Link>
              <Link
                href="/membership"
                onClick={() => setMobileOpen(false)}
                className="py-1 text-xs tracking-wider text-neutral-300"
              >
                LOYALTY MEMBERSHIP
              </Link>
              <Link
                href="/gift-cards"
                onClick={() => setMobileOpen(false)}
                className="py-1 text-xs tracking-wider text-neutral-300"
              >
                DIGITAL GIFT CARDS
              </Link>
              <Link
                href="/support"
                onClick={() => setMobileOpen(false)}
                className="py-1 text-xs tracking-wider text-neutral-300"
              >
                SUPPORT TICKETS
              </Link>
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="py-1 text-xs font-semibold tracking-wider text-[#F5F0E6]"
                >
                  ADMIN DASHBOARD
                </Link>
              )}
              {canInstallApp && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    window.dispatchEvent(new CustomEvent("tc:trigger-pwa-install"));
                  }}
                  className="mt-1 inline-flex min-h-[42px] items-center justify-center gap-2 border border-[#F5F0E6]/40 bg-neutral-900 px-3 py-2 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase"
                >
                  <Smartphone className="h-3.5 w-3.5 text-[#E50010]" />
                  Install Android App
                </button>
              )}
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
