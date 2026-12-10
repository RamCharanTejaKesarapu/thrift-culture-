"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Barcode, Camera, Search, TrendingUp, X } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";

interface QuickHit {
  id: string;
  title: string;
  slug: string;
  basePrice: number;
  similarityPercent?: number;
  images: { url: string }[];
}

export function SearchModal() {
  const { isSearchOpen, setIsSearchOpen, trackEvent } = useStore();
  const [mode, setMode] = useState<"TEXT" | "VISUAL" | "BARCODE">("TEXT");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<QuickHit[]>([]);
  const [popular, setPopular] = useState<string[]>([]);
  const [trending, setTrending] = useState<QuickHit[]>([]);
  const [loading, setLoading] = useState(false);

  // Visual Search
  const [visualSummary, setVisualSummary] = useState("");
  const [dominantHex, setDominantHex] = useState("#0A0A0A");
  const [visualMatches, setVisualMatches] = useState<QuickHit[]>([]);

  // Barcode Search
  const [barcodeInput, setBarcodeInput] = useState("");
  const [barcodeError, setBarcodeError] = useState("");
  const [barcodeProduct, setBarcodeProduct] = useState<QuickHit | null>(null);

  const router = useRouter();

  useEffect(() => {
    if (!isSearchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsSearchOpen(false);
    };
    window.addEventListener("keydown", onKey);
    fetch("/api/search/suggest")
      .then((r) => r.json())
      .then((d) => {
        setPopular(d.popularSearches || []);
        setTrending(d.trending || []);
      })
      .catch(() => {});
    return () => window.removeEventListener("keydown", onKey);
  }, [isSearchOpen, setIsSearchOpen]);

  useEffect(() => {
    if (!isSearchOpen || mode !== "TEXT") return;
    const trimmed = query.trim();
    if (!trimmed) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/search/suggest?q=${encodeURIComponent(trimmed)}`
        );
        if (res.ok) {
          const data = await res.json();
          setHits(data.suggestions || []);
        }
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query, isSearchOpen, mode]);

  if (!isSearchOpen) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (q) trackEvent("SEARCH_QUERY", { query: q });
    setIsSearchOpen(false);
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/shop");
  }

  async function extractAverageHex(file: File): Promise<string> {
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = 24;
          canvas.height = 24;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0, 24, 24);
            const data = ctx.getImageData(0, 0, 24, 24).data;
            let r = 0, g = 0, b = 0, count = 0;
            for (let i = 0; i < data.length; i += 4) {
              // Ignore near-white studio background pixels
              if (data[i] > 235 && data[i + 1] > 235 && data[i + 2] > 235) continue;
              r += data[i];
              g += data[i + 1];
              b += data[i + 2];
              count += 1;
            }
            if (count > 0) {
              const hex =
                "#" +
                [Math.round(r / count), Math.round(g / count), Math.round(b / count)]
                  .map((v) => v.toString(16).padStart(2, "0"))
                  .join("");
              URL.revokeObjectURL(url);
              resolve(hex);
              return;
            }
          }
        } catch {}
        URL.revokeObjectURL(url);
        resolve(dominantHex);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(dominantHex);
      };
      img.src = url;
    });
  }

  async function handleVisualFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const avgHex = await extractAverageHex(file);
      setDominantHex(avgHex);
      const fd = new FormData();
      fd.append("file", file);
      fd.append("dominantHex", avgHex);
      trackEvent("VISUAL_SEARCH_QUERY", { query: avgHex });
      const res = await fetch("/api/ai/visual-search", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      setVisualSummary(data.summary || "");
      setVisualMatches(data.matches || []);
    } finally {
      setLoading(false);
    }
  }

  async function handleColorOnlyVisualSearch(hex: string) {
    setDominantHex(hex);
    setLoading(true);
    trackEvent("VISUAL_SEARCH_QUERY", { query: hex });
    try {
      const res = await fetch("/api/ai/visual-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dominantHex: hex }),
      });
      const data = await res.json();
      setVisualSummary(data.summary || "");
      setVisualMatches(data.matches || []);
    } finally {
      setLoading(false);
    }
  }

  async function handleBarcodeLookup(e: React.FormEvent) {
    e.preventDefault();
    if (!barcodeInput.trim()) return;
    setLoading(true);
    setBarcodeError("");
    setBarcodeProduct(null);
    try {
      const res = await fetch(
        `/api/products/barcode/${encodeURIComponent(barcodeInput.trim())}`
      );
      const data = await res.json();
      if (!res.ok) {
        setBarcodeError(data.error || "Barcode not found");
      } else {
        setBarcodeProduct(data.product);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Product Search, Visual Search, and Barcode Lookup"
    >
      <div className="bg-white px-4 py-6 sm:px-8 shadow-xl max-h-[90dvh] overflow-y-auto pb-safe">
        <div className="mx-auto max-w-4xl">
          {/* Mode Tabs */}
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-neutral-200 pb-3">
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setMode("TEXT")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase ${
                  mode === "TEXT" ? "bg-[#0A0A0A] text-[#F5F0E6]" : "bg-neutral-100"
                }`}
              >
                <Search className="h-3.5 w-3.5" /> Search
              </button>
              <button
                type="button"
                onClick={() => setMode("VISUAL")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase ${
                  mode === "VISUAL" ? "bg-[#0A0A0A] text-[#F5F0E6]" : "bg-neutral-100"
                }`}
              >
                <Camera className="h-3.5 w-3.5" /> Visual Search
              </button>
              <button
                type="button"
                onClick={() => setMode("BARCODE")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase ${
                  mode === "BARCODE" ? "bg-[#0A0A0A] text-[#F5F0E6]" : "bg-neutral-100"
                }`}
              >
                <Barcode className="h-3.5 w-3.5" /> Barcode / SKU
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsSearchOpen(false)}
              aria-label="Close search"
              className="p-1 text-neutral-500 hover:text-black"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {mode === "TEXT" && (
            <>
              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-3 border-b-2 border-[#0A0A0A] pb-3"
              >
                <Search className="h-5 w-5 text-neutral-500" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => {
                    const v = e.target.value;
                    setQuery(v);
                    if (!v.trim()) setHits([]);
                  }}
                  placeholder="Search hoodies, linen blazers, denim, kids, or occasions..."
                  className="w-full bg-transparent text-base font-medium outline-none placeholder:text-neutral-400"
                />
                <button
                  type="submit"
                  className="bg-[#0A0A0A] px-4 py-1.5 text-xs font-semibold tracking-wider text-[#F5F0E6] uppercase"
                >
                  Search
                </button>
              </form>

              {!query.trim() && (
                <div className="mt-5 space-y-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-neutral-400 uppercase tracking-wider">
                      <TrendingUp className="h-3.5 w-3.5" /> Popular:
                    </span>
                    {(popular.length > 0
                      ? popular
                      : ["linen blazer", "sweatshirt", "denim jeans", "wool jacket", "midi dress"]
                    ).map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setQuery(term)}
                        className="border border-neutral-200 px-3 py-1 hover:border-[#0A0A0A]"
                      >
                        {term}
                      </button>
                    ))}
                  </div>

                  {trending.length > 0 && (
                    <div>
                      <p className="mb-2 text-[11px] font-bold tracking-wider text-neutral-400 uppercase">
                        Trending Right Now
                      </p>
                      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                        {trending.map((item) => (
                          <Link
                            key={item.id}
                            href={`/product/${item.slug}`}
                            onClick={() => setIsSearchOpen(false)}
                            className="group"
                          >
                            <div className="aspect-[3/4] overflow-hidden bg-[#F7F7F5]">
                              <img
                                src={item.images[0]?.url || "/images/prod-burgundy-sweatshirt.jpg"}
                                alt={item.title}
                                loading="lazy"
                                className="h-full w-full object-cover group-hover:scale-105 transition"
                              />
                            </div>
                            <p className="mt-1.5 text-xs font-medium line-clamp-1">
                              {item.title}
                            </p>
                            <p className="text-xs font-bold">{formatPrice(item.basePrice)}</p>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {query.trim() && (
                <div className="mt-5">
                  {loading ? (
                    <p className="text-xs text-neutral-500">Searching catalog...</p>
                  ) : hits.length === 0 ? (
                    <p className="text-xs text-neutral-500">
                      No matching pieces found for &ldquo;{query}&rdquo;.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
                      {hits.map((item) => (
                        <Link
                          key={item.id}
                          href={`/product/${item.slug}`}
                          onClick={() => setIsSearchOpen(false)}
                          className="group"
                        >
                          <div className="aspect-[3/4] overflow-hidden bg-[#F7F7F5]">
                            <img
                              src={item.images[0]?.url || "/images/prod-burgundy-sweatshirt.jpg"}
                              alt={item.title}
                              className="h-full w-full object-cover group-hover:scale-105 transition"
                            />
                          </div>
                          <p className="mt-1.5 text-xs font-medium line-clamp-1">
                            {item.title}
                          </p>
                          <p className="text-xs font-bold">
                            {formatPrice(item.basePrice)}
                          </p>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {mode === "VISUAL" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 border border-dashed border-neutral-300 bg-[#F7F7F5] p-4 sm:p-5">
                <label className="min-h-[44px] inline-flex items-center cursor-pointer bg-[#0A0A0A] px-5 py-2.5 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase">
                  Upload Garment Photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleVisualFile}
                    className="hidden"
                  />
                </label>
                <label className="min-h-[44px] inline-flex items-center cursor-pointer border border-[#0A0A0A] bg-white px-4 py-2.5 text-xs font-bold tracking-wider text-[#0A0A0A] uppercase">
                  Use Camera
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleVisualFile}
                    className="hidden"
                  />
                </label>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-neutral-500">Or match color:</span>
                  {["#0A0A0A", "#F5F0E6", "#5B1E28", "#7092B8", "#2E4C3D"].map(
                    (hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => handleColorOnlyVisualSearch(hex)}
                        aria-label={`Visual search color ${hex}`}
                        className="h-6 w-6 rounded-full border border-neutral-300"
                        style={{ backgroundColor: hex }}
                      />
                    )
                  )}
                </div>
              </div>

              {visualSummary && (
                <p className="text-xs font-semibold text-neutral-600">
                  {visualSummary}
                </p>
              )}

              {loading ? (
                <p className="text-xs text-neutral-500">Analyzing visual match...</p>
              ) : (
                visualMatches.length > 0 && (
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
                    {visualMatches.map((item) => (
                      <Link
                        key={item.id}
                        href={`/product/${item.slug}`}
                        onClick={() => setIsSearchOpen(false)}
                        className="group"
                      >
                        <div className="aspect-[3/4] overflow-hidden bg-[#F7F7F5]">
                          <img
                            src={item.images[0]?.url || "/images/prod-burgundy-sweatshirt.jpg"}
                            alt={item.title}
                            className="h-full w-full object-cover group-hover:scale-105 transition"
                          />
                        </div>
                        <p className="mt-1.5 text-xs font-medium line-clamp-1">
                          {item.title}
                        </p>
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span>{formatPrice(item.basePrice)}</span>
                          {item.similarityPercent && (
                            <span className="text-[10px] text-emerald-700">
                              {item.similarityPercent}%
                            </span>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                )
              )}
            </div>
          )}

          {mode === "BARCODE" && (
            <div className="space-y-4">
              <form onSubmit={handleBarcodeLookup} className="flex gap-2">
                <input
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  placeholder="Enter tag barcode (e.g. 890100010001) or SKU (TC-W-BLZ-IVO-M)"
                  className="flex-1 border border-neutral-300 px-3 py-2.5 text-xs uppercase outline-none focus:border-[#0A0A0A]"
                />
                <button
                  type="submit"
                  className="bg-[#0A0A0A] px-5 py-2.5 text-xs font-bold text-[#F5F0E6] uppercase"
                >
                  Lookup
                </button>
              </form>
              {barcodeError && (
                <p className="text-xs text-[#E50010]">{barcodeError}</p>
              )}
              {barcodeProduct && (
                <Link
                  href={`/product/${barcodeProduct.slug}`}
                  onClick={() => setIsSearchOpen(false)}
                  className="flex items-center gap-4 border border-neutral-200 p-3 hover:border-[#0A0A0A]"
                >
                  <img
                    src={barcodeProduct.images[0]?.url || "/images/prod-ivory-blazer.jpg"}
                    alt={barcodeProduct.title}
                    className="h-16 w-12 object-cover"
                  />
                  <div>
                    <p className="text-sm font-bold">{barcodeProduct.title}</p>
                    <p className="text-xs font-semibold">
                      {formatPrice(barcodeProduct.basePrice)}
                    </p>
                  </div>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
