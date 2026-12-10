"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, CreditCard, Gift, Search } from "lucide-react";
import { formatPrice } from "@/lib/currency";
import { useStore } from "@/context/StoreContext";

interface GiftCardItem {
  id: string;
  code: string;
  initialBalance: number;
  currentBalance: number;
  recipientEmail: string | null;
  recipientName: string | null;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
}

const GIFT_AMOUNTS = [1000, 1500, 2500, 5000, 10000];

export default function GiftCardsPage() {
  const { user, showToast } = useStore();
  const [myCards, setMyCards] = useState<GiftCardItem[]>([]);

  // Balance lookup
  const [checkCode, setCheckCode] = useState("");
  const [checkedCard, setCheckedCard] = useState<{
    code: string;
    currentBalance: number;
    initialBalance: number;
    expiresAt: string | null;
  } | null>(null);
  const [checkError, setCheckError] = useState("");

  // Purchase form
  const [amount, setAmount] = useState(2500);
  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [senderName, setSenderName] = useState("");
  const [message, setMessage] = useState("");
  const [issuing, setIssuing] = useState(false);
  const [issuedCard, setIssuedCard] = useState<GiftCardItem | null>(null);

  async function loadMyCards() {
    const res = await fetch("/api/gift-cards");
    if (res.ok) {
      const data = await res.json();
      setMyCards(data.giftCards || []);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/gift-cards")
      .then((r) => (r.ok ? r.json() : { giftCards: [] }))
      .then((d) => {
        if (active) setMyCards(d.giftCards || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id]);

  async function handleBalanceCheck(e: React.FormEvent) {
    e.preventDefault();
    if (!checkCode.trim()) return;
    setCheckError("");
    setCheckedCard(null);
    const res = await fetch(
      `/api/gift-cards?code=${encodeURIComponent(checkCode.trim())}`
    );
    const data = await res.json();
    if (!res.ok) {
      setCheckError(data.error || "Gift card not found or inactive");
    } else {
      setCheckedCard(data.giftCard);
    }
  }

  async function handleIssueGiftCard(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      showToast("Please sign in to issue a digital gift card", "info");
      return;
    }
    setIssuing(true);
    try {
      const res = await fetch("/api/gift-cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          recipientName: recipientName.trim(),
          recipientEmail: recipientEmail.trim(),
          senderName: senderName.trim() || user.name,
          message: message.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not issue gift card", "error");
      } else {
        setIssuedCard(data.giftCard);
        setRecipientName("");
        setRecipientEmail("");
        setMessage("");
        showToast("Digital Gift Card issued & emailed!", "success");
        await loadMyCards();
      }
    } finally {
      setIssuing(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-neutral-200 pb-8">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.22em] text-neutral-500 uppercase">
          <Gift className="h-3.5 w-3.5 text-[#0A0A0A]" />
          Omnichannel Gifting
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-[0.08em] uppercase sm:text-4xl">
          Digital Gift Cards
        </h1>
        <p className="mt-2 max-w-xl text-sm text-neutral-600">
          Send instant Thrift Culture e-gift cards with personalized notes, inspect live balances (demo code: <code className="font-mono font-bold">TC-GIFT-2026-1000</code>), and redeem atomically at checkout.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Issue Digital Gift Card */}
        <form
          onSubmit={handleIssueGiftCard}
          className="lg:col-span-7 border border-neutral-200 bg-white p-6 space-y-5"
        >
          <h2 className="text-sm font-bold tracking-[0.14em] uppercase">
            Purchase &amp; Send E-Gift Card
          </h2>

          <div>
            <label className="block text-[11px] font-bold uppercase text-neutral-600">
              Select Value (INR)
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {GIFT_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setAmount(amt)}
                  className={`border px-4 py-2 text-xs font-bold transition ${
                    amount === amt
                      ? "border-[#0A0A0A] bg-[#0A0A0A] text-[#F5F0E6]"
                      : "border-neutral-300 bg-white text-[#0A0A0A] hover:border-[#0A0A0A]"
                  }`}
                >
                  {formatPrice(amt)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold uppercase text-neutral-600">
                Recipient Name
              </label>
              <input
                type="text"
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Rhea Nair"
                className="mt-1 w-full border border-neutral-300 px-3 py-2 text-xs outline-none focus:border-[#0A0A0A]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-neutral-600">
                Recipient Email
              </label>
              <input
                type="email"
                required
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="rhea@example.com"
                className="mt-1 w-full border border-neutral-300 px-3 py-2 text-xs outline-none focus:border-[#0A0A0A]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-neutral-600">
              Your Name
            </label>
            <input
              type="text"
              required
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder={user?.name || "From Name"}
              className="mt-1 w-full border border-neutral-300 px-3 py-2 text-xs outline-none focus:border-[#0A0A0A]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-neutral-600">
              Gift Message (Optional)
            </label>
            <textarea
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Happy Birthday — enjoy choosing your next archive staple!"
              className="mt-1 w-full border border-neutral-300 p-3 text-xs outline-none focus:border-[#0A0A0A]"
            />
          </div>

          <button
            type="submit"
            disabled={issuing}
            className="w-full bg-[#0A0A0A] py-3.5 text-xs font-bold tracking-[0.16em] text-[#F5F0E6] uppercase hover:bg-neutral-800 disabled:opacity-50"
          >
            {issuing ? "Issuing Card..." : `Issue ${formatPrice(amount)} E-Gift Card`}
          </button>

          {issuedCard && (
            <div className="border border-emerald-700 bg-emerald-50 p-4 text-xs">
              <div className="flex items-center gap-2 font-bold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" />
                Digital Gift Card Activated!
              </div>
              <p className="mt-1 font-mono text-sm font-bold text-[#0A0A0A]">
                {issuedCard.code}
              </p>
              <p className="mt-0.5 text-neutral-600">
                Balance: {formatPrice(issuedCard.currentBalance)} • Sent to{" "}
                {issuedCard.recipientEmail}
              </p>
            </div>
          )}
        </form>

        {/* Right: Balance Checker & Active Cards */}
        <div className="lg:col-span-5 space-y-6">
          <div className="border border-neutral-200 bg-[#F7F7F5] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4" />
              <h2 className="text-xs font-bold tracking-[0.16em] uppercase">
                Check Gift Card Balance
              </h2>
            </div>
            <form onSubmit={handleBalanceCheck} className="flex gap-2">
              <input
                type="text"
                value={checkCode}
                onChange={(e) => setCheckCode(e.target.value)}
                placeholder="TC-GIFT-2026-1000"
                className="flex-1 border border-neutral-300 bg-white px-3 py-2 text-xs font-mono uppercase outline-none focus:border-[#0A0A0A]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 bg-[#0A0A0A] px-4 py-2 text-xs font-bold text-[#F5F0E6] uppercase"
              >
                <Search className="h-3.5 w-3.5" /> Check
              </button>
            </form>
            {checkError && (
              <p className="text-xs font-semibold text-[#E50010]">{checkError}</p>
            )}
            {checkedCard && (
              <div className="border border-[#0A0A0A] bg-white p-4 text-xs space-y-1">
                <p className="font-mono font-bold text-sm">{checkedCard.code}</p>
                <p className="font-bold text-emerald-700 text-base">
                  Available Balance: {formatPrice(checkedCard.currentBalance)}
                </p>
                <p className="text-neutral-500">
                  Original Load: {formatPrice(checkedCard.initialBalance)}
                </p>
              </div>
            )}
          </div>

          {myCards.length > 0 && (
            <div className="border border-neutral-200 bg-white p-6 space-y-3">
              <h3 className="text-xs font-bold tracking-[0.16em] uppercase">
                Your Issued &amp; Received Gift Cards
              </h3>
              <div className="divide-y divide-neutral-200">
                {myCards.map((c) => (
                  <div key={c.id} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-mono font-bold">{c.code}</p>
                      <p className="text-[11px] text-neutral-500">
                        To: {c.recipientName || c.recipientEmail || "Self"}
                      </p>
                    </div>
                    <span className="font-bold">
                      {formatPrice(c.currentBalance)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
