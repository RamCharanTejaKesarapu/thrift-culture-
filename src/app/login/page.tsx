"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useStore } from "@/context/StoreContext";

function LoginForm() {
  const { refreshStore, showToast } = useStore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/account";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed");
        return;
      }
      await refreshStore();
      showToast(`Welcome back, ${data.user.name}`, "success");
      if (
        (data.user.role === "ADMIN" || data.user.role === "SUPER_ADMIN") &&
        nextUrl === "/account"
      ) {
        router.push("/admin");
      } else {
        router.push(nextUrl);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="border border-neutral-200 p-8">
        <div className="mb-6 text-center">
          <img
            src="/brand/tc-mark.jpg"
            alt="Thrift Culture"
            className="mx-auto h-12 w-12 object-contain"
          />
          <h1 className="mt-3 text-2xl font-bold tracking-[0.12em] uppercase">
            Sign In
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            Access your orders, wishlist, and Thrift Culture member perks.
          </p>
        </div>

        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 p-3 text-xs text-[#E50010]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-[11px] text-neutral-500 underline hover:text-[#0A0A0A]"
              >
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#0A0A0A] py-3.5 text-xs font-bold tracking-[0.18em] text-[#F5F0E6] uppercase hover:bg-neutral-800 disabled:opacity-50"
          >
            {loading ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <div className="mt-6 border-t border-neutral-200 pt-5 text-center text-xs">
          New to Thrift Culture?{" "}
          <Link href="/register" className="font-bold underline">
            Create an account
          </Link>
        </div>

        {/* Convenient Demo Credentials Helper */}
        <div className="mt-5 bg-[#F5F0E6] p-3.5 text-[11px]">
          <p className="font-bold uppercase tracking-wider">
            Quick Demo Accounts
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setEmail("aanya@thriftculture.in");
                setPassword("Customer@2026");
              }}
              className="border border-[#0A0A0A] bg-white px-2.5 py-1 font-medium hover:bg-[#0A0A0A] hover:text-white"
            >
              Fill Customer
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail("admin@thriftculture.in");
                setPassword("Admin@Thrift2026");
              }}
              className="border border-[#0A0A0A] bg-white px-2.5 py-1 font-medium hover:bg-[#0A0A0A] hover:text-white"
            >
              Fill Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-xs">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
