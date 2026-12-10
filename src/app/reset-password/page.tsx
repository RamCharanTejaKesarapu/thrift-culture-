"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Reset failed");
        return;
      }
      setDone(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="border border-neutral-200 p-8">
        <h1 className="text-xl font-bold tracking-[0.12em] uppercase">
          Create New Password
        </h1>
        {done ? (
          <div className="mt-4 space-y-4 text-xs">
            <p className="text-emerald-700 font-medium">
              Your password has been updated!
            </p>
            <Link
              href="/login"
              className="inline-block bg-[#0A0A0A] px-5 py-2.5 text-xs font-bold text-[#F5F0E6] uppercase"
            >
              Sign In Now
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div className="border border-red-200 bg-red-50 p-3 text-xs text-[#E50010]">
                {error}
              </div>
            )}
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New password (8+ chars, uppercase & number)"
              className="w-full border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#0A0A0A] py-3 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase"
            >
              {loading ? "Updating..." : "Update Password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-xs">Loading...</div>}>
      <ResetPasswordForm />
    </Suspense>
  );
}
