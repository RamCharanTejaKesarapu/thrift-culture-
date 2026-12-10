"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useStore } from "@/context/StoreContext";

function RegisterForm() {
  const { refreshStore, showToast } = useStore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/account";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState(searchParams.get("ref") || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed");
        return;
      }
      if (referralCode.trim()) {
        await fetch("/api/loyalty/referral", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: referralCode.trim() }),
        }).catch(() => {});
      }
      await refreshStore();
      showToast("Welcome to Thrift Culture! Verification email sent.", "success");
      router.push(nextUrl);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="border border-neutral-200 p-8">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold tracking-[0.12em] uppercase">
            Become A Member
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            Create your Thrift Culture account & unlock 10% off with THRIFT10.
          </p>
        </div>

        {error && (
          <div className="mb-4 border border-red-200 bg-red-50 p-3 text-xs text-[#E50010]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider">
              Full Name *
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider">
              Email Address *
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
            <label className="text-[11px] font-bold uppercase tracking-wider">
              Mobile Number (optional)
            </label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="mt-1 w-full border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider">
              Referral Code (optional — earn 100 bonus pts)
            </label>
            <input
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value)}
              placeholder="e.g. AANYA250"
              className="mt-1 w-full border border-neutral-300 px-3 py-2.5 text-xs uppercase outline-none focus:border-[#0A0A0A]"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider">
              Password * (min 8 chars, 1 uppercase, 1 number)
            </label>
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
            {loading ? "Creating Account..." : "Create Account"}
          </button>
        </form>

        <div className="mt-6 border-t border-neutral-200 pt-5 text-center text-xs">
          Already have an account?{" "}
          <Link href="/login" className="font-bold underline">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-xs">Loading...</div>}>
      <RegisterForm />
    </Suspense>
  );
}
