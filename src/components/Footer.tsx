"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useStore } from "@/context/StoreContext";

export function Footer() {
  const { showToast } = useStore();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubscribe(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not subscribe", "error");
      } else {
        showToast(data.message || "Subscribed!", "success");
        setEmail("");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <footer className="mt-auto bg-[#0A0A0A] text-[#F5F0E6]">
      <div className="mx-auto max-w-[1440px] px-4 pt-14 pb-24 sm:px-6 md:pb-14 lg:px-8">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {/* Column 1: Shop */}
          <div>
            <h3 className="text-xs font-bold tracking-[0.2em] text-white uppercase">
              Shop
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs tracking-wider text-neutral-400">
              <li>
                <Link href="/collections/women" className="hover:text-[#F5F0E6]">
                  WOMEN
                </Link>
              </li>
              <li>
                <Link href="/collections/men" className="hover:text-[#F5F0E6]">
                  MEN
                </Link>
              </li>
              <li>
                <Link href="/collections/kids" className="hover:text-[#F5F0E6]">
                  KIDS
                </Link>
              </li>
              <li>
                <Link href="/collections/new-arrivals" className="hover:text-[#F5F0E6]">
                  NEW ARRIVALS
                </Link>
              </li>
              <li>
                <Link href="/collections/trending" className="hover:text-[#F5F0E6]">
                  TRENDING NOW
                </Link>
              </li>
              <li>
                <Link href="/collections/sale" className="text-[#E50010] hover:text-red-400">
                  SALE
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Corporate Info */}
          <div>
            <h3 className="text-xs font-bold tracking-[0.2em] text-white uppercase">
              Brand & Philosophy
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs tracking-wider text-neutral-400">
              <li>
                <Link href="/looks" className="hover:text-[#F5F0E6]">
                  EDITORIAL LOOKBOOKS
                </Link>
              </li>
              <li>
                <Link href="/outfit-builder" className="hover:text-[#F5F0E6]">
                  OUTFIT BUILDER
                </Link>
              </li>
              <li>
                <Link href="/stylist" className="hover:text-[#F5F0E6]">
                  AI FASHION STYLIST
                </Link>
              </li>
              <li>
                <Link href="/stores" className="hover:text-[#F5F0E6]">
                  STORE LOCATOR
                </Link>
              </li>
              <li>
                <Link href="/gift-cards" className="hover:text-[#F5F0E6]">
                  GIFT CARDS
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="hover:text-[#F5F0E6]">
                  PRIVACY POLICY
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#F5F0E6]">
                  TERMS & CONDITIONS
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Help */}
          <div>
            <h3 className="text-xs font-bold tracking-[0.2em] text-white uppercase">
              Customer Service
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs tracking-wider text-neutral-400">
              <li>
                <Link href="/track-order" className="hover:text-[#F5F0E6]">
                  TRACK YOUR ORDER
                </Link>
              </li>
              <li>
                <Link href="/account" className="hover:text-[#F5F0E6]">
                  MY ACCOUNT & RETURNS
                </Link>
              </li>
              <li>
                <Link href="/support" className="hover:text-[#F5F0E6]">
                  SUPPORT TICKETS
                </Link>
              </li>
              <li>
                <Link href="/membership" className="hover:text-[#F5F0E6]">
                  LOYALTY &amp; REWARDS
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#F5F0E6]">
                  CONTACT SUPPORT
                </Link>
              </li>
              <li>
                <a
                  href="mailto:support@thriftculture.in"
                  className="hover:text-[#F5F0E6]"
                >
                  SUPPORT@THRIFTCULTURE.IN
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Become a Member */}
          <div>
            <h3 className="text-xs font-bold tracking-[0.2em] text-white uppercase">
              Become a Member
            </h3>
            <p className="mt-4 text-xs leading-relaxed text-neutral-400">
              Join Thrift Culture Insiders and get <strong className="text-[#F5F0E6]">10% off</strong> your first purchase with code{" "}
              <span className="font-mono text-[#F5F0E6]">THRIFT10</span> plus early archive drop alerts.
            </p>
            <form onSubmit={handleSubscribe} className="mt-4 flex">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2.5 text-xs text-white outline-none focus:border-[#F5F0E6]"
              />
              <button
                type="submit"
                disabled={submitting}
                className="bg-[#F5F0E6] px-4 py-2.5 text-[11px] font-bold tracking-wider text-[#0A0A0A] uppercase hover:bg-white disabled:opacity-60"
              >
                {submitting ? "…" : "JOIN"}
              </button>
            </form>
          </div>
        </div>

        {/* Bottom Branding Strip */}
        <div className="mt-14 flex flex-col items-start justify-between gap-6 border-t border-neutral-800 pt-8 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <img
              src="/brand/tc-logo.jpg"
              alt="Thrift Culture — Buy Wear Repeat"
              className="h-14 w-auto object-contain"
            />
          </div>
          <div className="text-xs text-neutral-400 sm:text-right">
            <p className="text-[#F5F0E6] font-medium">
              INDIA (INR ₹) · THRIFTCULTURE.IN
            </p>
            <p className="mt-1">
              © {new Date().getFullYear()} Thrift Culture. All rights reserved. Buy • Wear • Repeat.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
