"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Send, ShoppingBag, Sparkles, X } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";

interface RecommendedProduct {
  id: string;
  title: string;
  slug: string;
  basePrice: number;
  images: { url: string }[];
  variants: { id: string; size: { code: string } }[];
}

interface StylistMessage {
  role: "user" | "assistant";
  text: string;
  products?: RecommendedProduct[];
  provider?: string;
}

const QUICK_PROMPTS = [
  "Casual college outfit under ₹2500",
  "Minimalist workwear blazer look for women",
  "Winter streetwear layering under ₹4500",
  "Kids organic cotton weekend essentials",
];

export function AiStylistDrawer() {
  const { isStylistOpen, setIsStylistOpen, addToCart } = useStore();
  const [input, setInput] = useState("");
  const [occasion, setOccasion] = useState("");
  const [budget, setBudget] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<StylistMessage[]>([
    {
      role: "assistant",
      text: "Welcome to Thrift Culture AI Stylist. Tell me an occasion, vibe, or budget (e.g. 'Office blazer look under ₹4500') and I'll curate real in-stock pieces.",
    },
  ]);

  useEffect(() => {
    if (!isStylistOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsStylistOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isStylistOpen, setIsStylistOpen]);

  if (!isStylistOpen) return null;

  async function sendPrompt(promptText: string) {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/ai/stylist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          occasion: occasion || undefined,
          budget: budget ? Number(budget) : undefined,
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: data.reply || data.error || "Here are curated matches for you.",
          products: data.recommendations || [],
          provider: data.provider,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="AI Fashion Stylist"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
        onClick={() => setIsStylistOpen(false)}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-[#0A0A0A] px-5 py-4 text-[#F5F0E6]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#E50010]" />
            <div>
              <h2 className="text-xs font-bold tracking-[0.18em] uppercase">
                TC AI Fashion Stylist
              </h2>
              <p className="text-[10px] text-neutral-400">
                Real-time catalog & outfit pairing
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsStylistOpen(false)}
            aria-label="Close AI Stylist"
            className="p-1 text-neutral-300 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Filter Context Pills */}
        <div className="flex gap-2 border-b border-neutral-200 bg-[#F7F7F5] px-4 py-2.5 text-xs">
          <select
            aria-label="Filter by occasion"
            value={occasion}
            onChange={(e) => setOccasion(e.target.value)}
            className="flex-1 border border-neutral-300 bg-white px-2 py-1.5 text-[11px]"
          >
            <option value="">Any Occasion</option>
            <option value="workwear">Workwear / Formal</option>
            <option value="casual">Casual / College</option>
            <option value="streetwear">Streetwear</option>
            <option value="evening">Evening / Party</option>
            <option value="winter">Winter Layering</option>
          </select>
          <select
            aria-label="Filter by budget"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            className="flex-1 border border-neutral-300 bg-white px-2 py-1.5 text-[11px]"
          >
            <option value="">Any Budget</option>
            <option value="2000">Under ₹2,000</option>
            <option value="3000">Under ₹3,000</option>
            <option value="4500">Under ₹4,500</option>
          </select>
        </div>

        {/* Chat Stream */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${
                m.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[90%] px-3.5 py-2.5 text-xs leading-relaxed ${
                  m.role === "user"
                    ? "bg-[#0A0A0A] text-[#F5F0E6]"
                    : "bg-[#F5F0E6] text-[#0A0A0A]"
                }`}
              >
                {m.text}
              </div>

              {m.products && m.products.length > 0 && (
                <div className="mt-2.5 grid w-full grid-cols-2 gap-2.5">
                  {m.products.map((p) => (
                    <div
                      key={p.id}
                      className="border border-neutral-200 bg-white p-2 text-[11px]"
                    >
                      <Link
                        href={`/product/${p.slug}`}
                        onClick={() => setIsStylistOpen(false)}
                        className="block aspect-[3/4] overflow-hidden bg-[#F7F7F5]"
                      >
                        <img
                          src={p.images[0]?.url || "/images/prod-burgundy-sweatshirt.jpg"}
                          alt={p.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </Link>
                      <Link
                        href={`/product/${p.slug}`}
                        onClick={() => setIsStylistOpen(false)}
                        className="mt-1.5 block font-semibold line-clamp-1 hover:underline"
                      >
                        {p.title}
                      </Link>
                      <div className="mt-1 flex items-center justify-between">
                        <span className="font-bold">{formatPrice(p.basePrice)}</span>
                        {p.variants[0] && (
                          <button
                            type="button"
                            onClick={() => addToCart(p.variants[0].id, 1)}
                            className="inline-flex items-center gap-1 bg-[#0A0A0A] px-2 py-1 text-[10px] font-bold text-[#F5F0E6] uppercase"
                          >
                            <ShoppingBag className="h-3 w-3" /> Add
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
          {loading && (
            <p className="text-xs text-neutral-500 italic">
              Stylist is curating in-stock combinations...
            </p>
          )}
        </div>

        {/* Quick Prompts */}
        <div className="flex gap-1.5 overflow-x-auto border-t border-neutral-200 px-4 py-2">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendPrompt(q)}
              className="shrink-0 border border-neutral-300 px-2.5 py-1 text-[10px] font-medium hover:border-[#0A0A0A]"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(input);
          }}
          className="flex items-center gap-2 border-t border-neutral-200 p-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask for outfits, sizes, or budget..."
            className="flex-1 border border-neutral-300 px-3 py-2 text-xs outline-none focus:border-[#0A0A0A]"
          />
          <button
            type="submit"
            disabled={loading}
            aria-label="Send message to AI Stylist"
            className="bg-[#0A0A0A] p-2.5 text-[#F5F0E6] hover:bg-neutral-800 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </aside>
    </div>
  );
}
