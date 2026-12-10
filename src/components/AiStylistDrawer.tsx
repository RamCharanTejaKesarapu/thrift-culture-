"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, Send, ShoppingBag, Sparkles, X } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";

interface RecommendedProduct {
  id: string;
  title: string;
  slug: string;
  basePrice: number;
  availableStock?: number;
  inStockSizeCodes?: string[];
  colors?: Array<{ id: string; name: string; hexCode: string }>;
  images: { url: string }[];
  variants: Array<{
    id: string;
    size: { code: string };
    color: { name: string };
    inventory: { quantity: number; reserved: number } | null;
  }>;
}

interface StylistMessage {
  role: "user" | "assistant";
  text: string;
  products?: RecommendedProduct[];
  outfitBundle?: { items: RecommendedProduct[]; totalPrice: number } | null;
  provider?: string;
}

const QUICK_PROMPTS = [
  "Suggest an outfit for a birthday party",
  "Recommend casual outfits under ₹2,000",
  "Formal outfits for college presentations",
  "Summer outfits for men",
  "Show me minimal streetwear",
];

export function AiStylistDrawer() {
  const {
    isStylistOpen,
    setIsStylistOpen,
    addToCart,
    wishlistIds,
    toggleWishlist,
    trackEvent,
  } = useStore();
  const [input, setInput] = useState("");
  const [occasion, setOccasion] = useState("");
  const [budget, setBudget] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [loading, setLoading] = useState(false);
  const [variantPick, setVariantPick] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<StylistMessage[]>([
    {
      role: "assistant",
      text: "Welcome to Thrift Culture AI Stylist. Ask for outfits by occasion, size, color, or budget in ₹—or follow up to refine sizing, colors, or matching pieces.",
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
    const historySnapshot = messages.slice(-6).map((m) => ({ role: m.role, text: m.text }));
    const assistantIndex = messages.length + 1;

    setMessages((prev) => [
      ...prev,
      { role: "user", text: trimmed },
      { role: "assistant", text: "" },
    ]);
    setInput("");
    setLoading(true);
    trackEvent("AI_STYLIST_QUERY", { query: trimmed, metadata: { occasion, budget, selectedSize } });

    try {
      const res = await fetch("/api/ai/stylist?stream=1", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({
          message: trimmed,
          history: historySnapshot,
          occasion: occasion || undefined,
          budget: budget ? Number(budget) : undefined,
          selectedSize: selectedSize || undefined,
          stream: true,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setMessages((prev) =>
          prev.map((m, i) =>
            i === assistantIndex
              ? { ...m, text: errData.error || "Stylist temporarily unavailable." }
              : m
          )
        );
        return;
      }

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("text/event-stream") && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n\n");
          buffer = lines.pop() || "";

          for (const frame of lines) {
            const dataLine = frame.replace(/^data:\s*/, "").trim();
            if (!dataLine) continue;
            try {
              const evt = JSON.parse(dataLine);
              if (evt.type === "chunk" && evt.text) {
                setMessages((prev) =>
                  prev.map((m, i) =>
                    i === assistantIndex ? { ...m, text: m.text + evt.text } : m
                  )
                );
              } else if (evt.type === "done" && evt.payload) {
                setMessages((prev) =>
                  prev.map((m, i) =>
                    i === assistantIndex
                      ? {
                          role: "assistant",
                          text: evt.payload.reply,
                          products: evt.payload.recommendations || [],
                          outfitBundle: evt.payload.outfitBundle || null,
                          provider: evt.payload.provider,
                        }
                      : m
                  )
                );
              }
            } catch {}
          }
        }
      } else {
        const data = await res.json();
        setMessages((prev) =>
          prev.map((m, i) =>
            i === assistantIndex
              ? {
                  role: "assistant",
                  text: data.reply || data.error || "Here are curated matches for you.",
                  products: data.recommendations || [],
                  outfitBundle: data.outfitBundle || null,
                  provider: data.provider,
                }
              : m
          )
        );
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleAddProduct(p: RecommendedProduct) {
    const pickedId = variantPick[p.id];
    const targetVar =
      p.variants.find((v) => v.id === pickedId) ||
      p.variants.find((v) => (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0) > 0) ||
      p.variants[0];
    if (targetVar) {
      await addToCart(targetVar.id, 1);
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
      <aside className="relative z-10 flex h-dvh max-h-dvh w-full max-w-md flex-col bg-white shadow-2xl pb-safe">
        <div className="flex items-center justify-between bg-[#0A0A0A] px-5 py-4 text-[#F5F0E6]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#E50010]" />
            <div>
              <h2 className="text-xs font-bold tracking-[0.18em] uppercase">
                TC AI Fashion Stylist
              </h2>
              <p className="text-[10px] text-neutral-400">
                Multi-turn catalog &amp; outfit curation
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
        <div className="grid grid-cols-3 gap-1.5 border-b border-neutral-200 bg-[#F7F7F5] px-4 py-2.5 text-xs">
          <select
            aria-label="Filter by occasion"
            value={occasion}
            onChange={(e) => setOccasion(e.target.value)}
            className="border border-neutral-300 bg-white px-2 py-1.5 text-[11px]"
          >
            <option value="">Occasion</option>
            <option value="workwear">Work / Presentation</option>
            <option value="casual">Casual / College</option>
            <option value="streetwear">Streetwear</option>
            <option value="evening">Birthday / Party</option>
            <option value="wedding">Wedding</option>
            <option value="summer">Summer</option>
          </select>
          <select
            aria-label="Filter by budget"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            className="border border-neutral-300 bg-white px-2 py-1.5 text-[11px]"
          >
            <option value="">Budget</option>
            <option value="2000">Under ₹2,000</option>
            <option value="3000">Under ₹3,000</option>
            <option value="4500">Under ₹4,500</option>
          </select>
          <select
            aria-label="Filter by size"
            value={selectedSize}
            onChange={(e) => setSelectedSize(e.target.value)}
            className="border border-neutral-300 bg-white px-2 py-1.5 text-[11px]"
          >
            <option value="">Any Size</option>
            {["XS", "S", "M", "L", "XL", "30", "32"].map((sz) => (
              <option key={sz} value={sz}>
                Size {sz}
              </option>
            ))}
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
                className={`max-w-[92%] px-3.5 py-2.5 text-xs leading-relaxed ${
                  m.role === "user"
                    ? "bg-[#0A0A0A] text-[#F5F0E6]"
                    : "bg-[#F5F0E6] text-[#0A0A0A]"
                }`}
              >
                {m.text || (loading && m.role === "assistant" ? "..." : "")}
              </div>

              {m.products && m.products.length > 0 && (
                <div className="mt-2.5 grid w-full grid-cols-2 gap-2.5">
                  {m.products.map((p) => {
                    const inStockVars = p.variants.filter(
                      (v) => (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0) > 0
                    );
                    const wishlisted = wishlistIds.includes(p.id);
                    return (
                      <div
                        key={p.id}
                        className="border border-neutral-200 bg-white p-2 text-[11px] space-y-1.5"
                      >
                        <div className="relative">
                          <Link
                            href={`/product/${p.slug}`}
                            onClick={() => {
                              trackEvent("AI_REC_CLICK", { productId: p.id, metadata: { source: "drawer" } });
                              setIsStylistOpen(false);
                            }}
                            className="block aspect-[3/4] overflow-hidden bg-[#F7F7F5]"
                          >
                            <img
                              src={p.images[0]?.url || "/images/prod-burgundy-sweatshirt.jpg"}
                              alt={p.title}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          </Link>
                          <button
                            type="button"
                            aria-label="Toggle wishlist"
                            onClick={() => toggleWishlist(p.id)}
                            className="absolute top-1.5 right-1.5 bg-white/90 p-1"
                          >
                            <Heart
                              className={`h-3.5 w-3.5 ${
                                wishlisted ? "fill-[#E50010] text-[#E50010]" : "text-[#0A0A0A]"
                              }`}
                            />
                          </button>
                        </div>
                        <Link
                          href={`/product/${p.slug}`}
                          onClick={() => setIsStylistOpen(false)}
                          className="block font-semibold line-clamp-1 hover:underline"
                        >
                          {p.title}
                        </Link>
                        <div className="flex items-center justify-between text-[10px] text-neutral-500">
                          <span className="font-bold text-[#0A0A0A]">
                            {formatPrice(p.basePrice)}
                          </span>
                          <span>
                            {p.availableStock && p.availableStock > 0 ? "In stock" : "Available"}
                          </span>
                        </div>
                        {inStockVars.length > 0 && (
                          <select
                            aria-label={`Select size for ${p.title}`}
                            value={variantPick[p.id] || inStockVars[0].id}
                            onChange={(e) =>
                              setVariantPick((prev) => ({ ...prev, [p.id]: e.target.value }))
                            }
                            className="w-full border border-neutral-300 px-1.5 py-1 text-[10px]"
                          >
                            {inStockVars.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.color.name} / {v.size.code}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => handleAddProduct(p)}
                          className="flex w-full items-center justify-center gap-1 bg-[#0A0A0A] py-1.5 text-[10px] font-bold text-[#F5F0E6] uppercase"
                        >
                          <ShoppingBag className="h-3 w-3" /> Add to Bag
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {m.outfitBundle && m.outfitBundle.items.length >= 2 && (
                <div className="mt-2 w-full border border-[#0A0A0A] bg-[#F7F7F5] p-2.5 text-[11px] flex items-center justify-between">
                  <div>
                    <p className="font-bold uppercase">
                      Complete {m.outfitBundle.items.length}-Piece Look
                    </p>
                    <p className="text-neutral-600">
                      Bundle Total: {formatPrice(m.outfitBundle.totalPrice)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      for (const item of m.outfitBundle!.items) {
                        await handleAddProduct(item);
                      }
                    }}
                    className="bg-[#0A0A0A] px-2.5 py-1.5 text-[10px] font-bold text-[#F5F0E6] uppercase"
                  >
                    Add Look
                  </button>
                </div>
              )}
            </div>
          ))}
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
            placeholder="Ask follow-ups, sizes, matching trousers..."
            className="min-h-[44px] flex-1 border border-neutral-300 px-3 py-2 text-sm sm:text-xs outline-none focus:border-[#0A0A0A]"
          />
          <button
            type="submit"
            disabled={loading}
            aria-label="Send message to AI Stylist"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-[#0A0A0A] p-2.5 text-[#F5F0E6] hover:bg-neutral-800 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </aside>
    </div>
  );
}
