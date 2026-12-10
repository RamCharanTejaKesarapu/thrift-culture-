"use client";

import React, { useState } from "react";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      setSent(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="border border-neutral-200 p-8">
        <h1 className="text-xl font-bold tracking-[0.12em] uppercase">
          Reset Password
        </h1>
        {sent ? (
          <div className="mt-4 space-y-4 text-xs text-neutral-600">
            <p>
              If an account exists for <strong>{email}</strong>, we&apos;ve sent
              password reset instructions. (In local sandbox mode, admins can inspect
              dispatched links under Admin → Emails.)
            </p>
            <Link
              href="/login"
              className="inline-block bg-[#0A0A0A] px-5 py-2.5 text-xs font-bold text-[#F5F0E6] uppercase"
            >
              Back to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <p className="text-xs text-neutral-600">
              Enter your registered email address and we will send a secure reset link.
            </p>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#0A0A0A] py-3 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase"
            >
              {loading ? "Sending..." : "Send Reset Link"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
