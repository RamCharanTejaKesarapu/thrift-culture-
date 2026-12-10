"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [status, setStatus] = useState<"loading" | "ok" | "error">(
    token ? "loading" : "error"
  );
  const [message, setMessage] = useState(
    token ? "Verifying your email..." : "Verification token is missing."
  );

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (r) => {
        const d = await r.json();
        if (!active) return;
        if (!r.ok) {
          setStatus("error");
          setMessage(d.error || "Verification failed");
        } else {
          setStatus("ok");
          setMessage(d.message || "Email verified!");
        }
      })
      .catch(() => {
        if (active) {
          setStatus("error");
          setMessage("Network error verifying email");
        }
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <div className="border border-neutral-200 p-8">
        {status === "ok" && (
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
        )}
        {status === "error" && (
          <XCircle className="mx-auto h-10 w-10 text-[#E50010]" />
        )}
        <h1 className="mt-4 text-xl font-bold uppercase">Email Verification</h1>
        <p className="mt-2 text-xs text-neutral-600">{message}</p>
        <Link
          href="/account"
          className="mt-6 inline-block bg-[#0A0A0A] px-6 py-3 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase"
        >
          Go To Account
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-xs">Verifying...</div>}>
      <VerifyEmailInner />
    </Suspense>
  );
}
