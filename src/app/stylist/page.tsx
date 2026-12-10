"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Send,
  ShoppingBag,
  Sparkles,
  Upload,
} from "lucide-react";
import { ProductCard, type ProductCardData } from "@/components/ProductCard";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";

interface StylistProduct extends ProductCardData {
  similarityPercent?: number;
  availableStock?: number;
}

interface Turn {
  role: "user" | "assistant";
  text: string;
}

const OCCASION_PRESETS = [
  { label: "Birthday Party Look", query: "Suggest an outfit for a birthday party", budget: "4500", occasion: "evening" },
  { label: "Casual Under ₹2,000", query: "Recommend casual outfits under ₹2000", budget: "2000", occasion: "casual" },
  { label: "College Presentation", query: "Show me formal outfits for college presentations", budget: "4500", occasion: "workwear" },
  { label: "Men Summer Edit", query: "Suggest summer outfits for men", budget: "3500", occasion: "summer" },
  { label: "Minimal Streetwear", query: "Show me minimal streetwear in neutral shades", budget: "4000", occasion: "streetwear" },
];

const VISUAL_SWATCHES = [
  { label: "Obsidian Black", hex: "#141414" },
  { label: "Warm Ivory", hex: "#F5F0E6" },
  { label: "Burgundy Wine", hex: "#5C1B28" },
  { label: "Charcoal", hex: "#38383A" },
  { label: "Vintage Indigo", hex: "#3C5A78" },
];

export default function StylistPage() {
  const { showToast, trackEvent, addToCart } = useStore();
  const [tab, setTab] = useState<"CHAT" | "VISUAL">("CHAT");

  // Stylist chat & follow-up state
  const [message, setMessage] = useState("");
  const [occasion, setOccasion] = useState("");
  const [budget, setBudget] = useState("");
  const [gender, setGender] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [anchorOptions, setAnchorOptions] = useState<Array<{ id: string; title: string }>>([]);
  const [history, setHistory] = useState<Turn[]>([]);
  const [loading, setLoading] = useState(false);
  const [provider, setProvider] = useState<string>("");
  const [reply, setReply] = useState<string>(
    "Tell me the occasion, vibe, preferred size, or maximum budget in ₹. Ask follow-ups or anchor any piece from our catalog to build matching looks."
  );
  const [recommendations, setRecommendations] = useState<StylistProduct[]>([]);
  const [outfitBundle, setOutfitBundle] = useState<{
    items: StylistProduct[];
    totalPrice: number;
  } | null>(null);

  // Visual search state
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dominantHex, setDominantHex] = useState("#141414");
  const [visualSummary, setVisualSummary] = useState("");
  const [visualMatches, setVisualMatches] = useState<StylistProduct[]>([]);
  const [visualLoading, setVisualLoading] = useState(false);
  const [visGender, setVisGender] = useState("");
  const [visSize, setVisSize] = useState("");
  const [visMaxPrice, setVisMaxPrice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/products?limit=24")
      .then((r) => (r.ok ? r.json() : { products: [] }))
      .then((d) => {
        if (active) {
          setAnchorOptions(
            (d.products || []).map((p: { id: string; title: string }) => ({
              id: p.id,
              title: p.title,
            }))
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function runStylist(
    q: string,
    occ = occasion,
    bud = budget,
    gen = gender,
    sz = selectedSize,
    anchorId = selectedProductId
  ) {
    if (!q.trim()) return;
    setLoading(true);
    trackEvent("AI_STYLIST_QUERY", { query: q, metadata: { source: "stylist_page", occasion: occ, size: sz } });
    try {
      const res = await fetch("/api/ai/stylist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: q.trim(),
          history: history.slice(-6),
          occasion: occ || undefined,
          budget: bud ? Number(bud) : undefined,
          gender: gen || undefined,
          selectedSize: sz || undefined,
          selectedProductId: anchorId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Stylist request failed", "error");
        return;
      }
      setProvider(data.provider || "CATALOG_ENGINE");
      setReply(data.reply || "");
      setRecommendations(data.recommendations || []);
      setOutfitBundle(data.outfitBundle || null);
      setHistory((prev) => [
        ...prev,
        { role: "user", text: q.trim() },
        { role: "assistant", text: data.reply || "" },
      ]);
      setMessage("");
    } finally {
      setLoading(false);
    }
  }

  async function extractDominantHex(file: File): Promise<string> {
    return new Promise((resolve) => {
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = 24;
          canvas.height = 24;
          const ctx = canvas.getContext("2d");
          if (!ctx) return resolve("#141414");
          ctx.drawImage(img, 0, 0, 24, 24);
          const pixels = ctx.getImageData(0, 0, 24, 24).data;
          let r = 0, g = 0, b = 0, count = 0;
          for (let i = 0; i < pixels.length; i += 4) {
            r += pixels[i];
            g += pixels[i + 1];
            b += pixels[i + 2];
            count++;
          }
          const toHex = (n: number) =>
            Math.round(n / Math.max(1, count)).toString(16).padStart(2, "0");
          resolve(`#${toHex(r)}${toHex(g)}${toHex(b)}`);
        } catch {
          resolve("#141414");
        } finally {
          URL.revokeObjectURL(objUrl);
        }
      };
      img.onerror = () => resolve("#141414");
      img.src = objUrl;
    });
  }

  async function handleVisualFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewUrl(URL.createObjectURL(file));
    const hex = await extractDominantHex(file);
    setDominantHex(hex);
    await executeVisualSearch(hex, file);
  }

  async function executeVisualSearch(hex: string, file?: File) {
    setVisualLoading(true);
    trackEvent("VISUAL_SEARCH_QUERY", { query: hex });
    try {
      let res: Response;
      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("dominantHex", hex);
        if (visGender) fd.append("gender", visGender);
        if (visSize) fd.append("size", visSize);
        if (visMaxPrice) fd.append("maxPrice", visMaxPrice);
        res = await fetch("/api/ai/visual-search", { method: "POST", body: fd });
      } else {
        res = await fetch("/api/ai/visual-search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dominantHex: hex,
            gender: visGender || undefined,
            size: visSize || undefined,
            maxPrice: visMaxPrice ? Number(visMaxPrice) : undefined,
          }),
        });
      }
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Visual search failed", "error");
        return;
      }
      setVisualSummary(data.summary || "");
      setVisualMatches(data.matches || []);
      setProvider(data.provider || "CATALOG_INDEX_VECTOR");
    } finally {
      setVisualLoading(false);
    }
  }

  async function handleAddOutfitBundle() {
    if (!outfitBundle) return;
    let added = 0;
    for (const p of outfitBundle.items) {
      const firstAvail = p.variants.find(
        (v) => (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0) > 0
      );
      if (firstAvail) {
        await addToCart(firstAvail.id, 1);
        added += 1;
      }
    }
    if (added > 0) showToast(`Added ${added} outfit pieces to bag!`, "success");
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-neutral-200 pb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.22em] text-neutral-500 uppercase">
            <Sparkles className="h-3.5 w-3.5 text-[#0A0A0A]" />
            Thrift Culture Studio Intelligence
          </span>
          <h1 className="mt-2 text-3xl font-bold tracking-[0.08em] uppercase sm:text-4xl">
            AI Fashion Stylist &amp; Visual Finder
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-600">
            Multi-turn conversational styling, budget &amp; size filtering, anchor matching, and indexed visual garment similarity grounded in real inventory.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("CHAT")}
            className={`px-5 py-2.5 text-xs font-bold tracking-wider uppercase transition ${
              tab === "CHAT"
                ? "bg-[#0A0A0A] text-[#F5F0E6]"
                : "border border-neutral-300 text-[#0A0A0A] hover:border-[#0A0A0A]"
            }`}
          >
            Conversational Stylist
          </button>
          <button
            type="button"
            onClick={() => setTab("VISUAL")}
            className={`px-5 py-2.5 text-xs font-bold tracking-wider uppercase transition ${
              tab === "VISUAL"
                ? "bg-[#0A0A0A] text-[#F5F0E6]"
                : "border border-neutral-300 text-[#0A0A0A] hover:border-[#0A0A0A]"
            }`}
          >
            Visual Image Match
          </button>
        </div>
      </div>

      {tab === "CHAT" ? (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <aside className="lg:col-span-4 space-y-6 border border-neutral-200 bg-[#F7F7F5] p-6 h-fit">
            <div>
              <h2 className="text-xs font-bold tracking-[0.16em] uppercase">
                Quick Style Briefs
              </h2>
              <div className="mt-3 flex flex-col gap-2">
                {OCCASION_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setMessage(p.query);
                      setBudget(p.budget);
                      setOccasion(p.occasion);
                      runStylist(p.query, p.occasion, p.budget, gender, selectedSize, selectedProductId);
                    }}
                    className="border border-neutral-300 bg-white px-3 py-2.5 text-left text-xs font-medium hover:border-[#0A0A0A] transition"
                  >
                    <span className="font-bold uppercase block">{p.label}</span>
                    <span className="text-[11px] text-neutral-500">{p.query}</span>
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runStylist(message);
              }}
              className="space-y-3 border-t border-neutral-200 pt-5"
            >
              <label className="block text-[11px] font-bold tracking-wider uppercase">
                Custom Brief or Follow-Up
              </label>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="e.g. Find matching trousers for this shirt, or build a look in size M under ₹3,000"
                className="w-full border border-neutral-300 bg-white p-3 text-xs outline-none focus:border-[#0A0A0A]"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  aria-label="Department"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="border border-neutral-300 bg-white px-2 py-2 text-xs"
                >
                  <option value="">Any Dept</option>
                  <option value="WOMEN">Women</option>
                  <option value="MEN">Men</option>
                  <option value="KIDS">Kids</option>
                </select>
                <select
                  aria-label="Size"
                  value={selectedSize}
                  onChange={(e) => setSelectedSize(e.target.value)}
                  className="border border-neutral-300 bg-white px-2 py-2 text-xs"
                >
                  <option value="">Any Size</option>
                  {["XS", "S", "M", "L", "XL", "30", "32"].map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={500}
                  step={100}
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  placeholder="Max ₹"
                  className="border border-neutral-300 bg-white px-2 py-2 text-xs"
                />
              </div>

              {anchorOptions.length > 0 && (
                <div>
                  <label className="block text-[10px] font-bold uppercase text-neutral-500">
                    Anchor Piece (Find Matching / Similar)
                  </label>
                  <select
                    value={selectedProductId}
                    onChange={(e) => setSelectedProductId(e.target.value)}
                    className="mt-1 w-full border border-neutral-300 bg-white px-2.5 py-2 text-xs"
                  >
                    <option value="">None (Free Discovery)</option>
                    {anchorOptions.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex flex-1 items-center justify-center gap-2 bg-[#0A0A0A] py-3.5 text-xs font-bold tracking-[0.16em] text-[#F5F0E6] uppercase hover:bg-neutral-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {loading ? "Styling Look..." : "Generate Outfit Edit"}
                </button>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setHistory([])}
                    className="border border-neutral-300 bg-white px-3 text-[10px] font-bold uppercase"
                  >
                    Reset
                  </button>
                )}
              </div>
            </form>
          </aside>

          <div className="lg:col-span-8 space-y-6">
            <div className="border border-[#0A0A0A] bg-[#F5F0E6]/50 p-5 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-bold tracking-[0.2em] text-neutral-500 uppercase">
                <span>Stylist Notes ({Math.ceil(history.length / 2)} turns)</span>
                <span>
                  {provider === "GEMINI_API" ? "Gemini 2.5 Flash Live" : "Catalog Stylist Engine"}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-[#0A0A0A]">{reply}</p>
            </div>

            {outfitBundle && outfitBundle.items.length >= 2 && (
              <div className="border border-neutral-200 bg-white p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold tracking-wider uppercase text-neutral-500">
                    Generated {outfitBundle.items.length}-Piece Complete Outfit
                  </span>
                  <p className="text-base font-bold">
                    Bundle Total: {formatPrice(outfitBundle.totalPrice)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Link
                    href={`/compare?ids=${outfitBundle.items.map((i) => i.id).join(",")}`}
                    className="border border-[#0A0A0A] px-4 py-2 text-xs font-bold uppercase"
                  >
                    Compare Pieces
                  </Link>
                  <button
                    type="button"
                    onClick={handleAddOutfitBundle}
                    className="inline-flex items-center gap-1.5 bg-[#0A0A0A] px-4 py-2 text-xs font-bold text-[#F5F0E6] uppercase"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" /> Add Outfit to Bag
                  </button>
                </div>
              </div>
            )}

            {recommendations.length > 0 ? (
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-sm font-bold tracking-[0.14em] uppercase">
                    Matched Pieces ({recommendations.length})
                  </h2>
                  <Link href="/outfit-builder" className="text-xs font-bold underline">
                    Open Interactive Outfit Builder →
                  </Link>
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  {recommendations.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              </div>
            ) : (
              <div className="border border-dashed border-neutral-300 p-12 text-center text-xs text-neutral-500">
                Choose a quick style brief on the left or describe your occasion to inspect live matching garments.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4 border border-neutral-200 bg-[#F7F7F5] p-6 space-y-5 h-fit">
            <div className="flex items-center gap-2">
              <Camera className="h-4 w-4" />
              <h2 className="text-xs font-bold tracking-[0.16em] uppercase">
                Upload Photo, Capture, or Select Shade
              </h2>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleVisualFileChange}
              className="hidden"
            />
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleVisualFileChange}
              className="hidden"
            />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex flex-col items-center justify-center gap-1.5 border border-dashed border-neutral-400 bg-white p-4 text-center hover:border-[#0A0A0A]"
              >
                <Upload className="h-5 w-5 text-neutral-600" />
                <span className="text-[11px] font-bold uppercase">Upload Photo</span>
              </button>
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                className="flex flex-col items-center justify-center gap-1.5 border border-dashed border-neutral-400 bg-white p-4 text-center hover:border-[#0A0A0A]"
              >
                <Camera className="h-5 w-5 text-neutral-600" />
                <span className="text-[11px] font-bold uppercase">Use Camera</span>
              </button>
            </div>
            <p className="text-[10px] text-neutral-500">
              Privacy guarantee: uploaded images are analyzed in memory and never retained on disk.
            </p>

            {/* Refinement Filters */}
            <div className="grid grid-cols-3 gap-2 border-t border-neutral-200 pt-4">
              <select
                aria-label="Filter visual results by department"
                value={visGender}
                onChange={(e) => setVisGender(e.target.value)}
                className="border border-neutral-300 bg-white px-2 py-1.5 text-[11px]"
              >
                <option value="">All Dept</option>
                <option value="WOMEN">Women</option>
                <option value="MEN">Men</option>
                <option value="KIDS">Kids</option>
              </select>
              <select
                aria-label="Filter visual results by size"
                value={visSize}
                onChange={(e) => setVisSize(e.target.value)}
                className="border border-neutral-300 bg-white px-2 py-1.5 text-[11px]"
              >
                <option value="">All Size</option>
                {["XS", "S", "M", "L", "XL", "30", "32"].map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={visMaxPrice}
                onChange={(e) => setVisMaxPrice(e.target.value)}
                placeholder="Max ₹"
                className="border border-neutral-300 bg-white px-2 py-1.5 text-[11px]"
              />
            </div>

            {previewUrl && (
              <div className="flex items-center gap-3 border border-neutral-200 bg-white p-3">
                <img
                  src={previewUrl}
                  alt="Uploaded visual reference"
                  className="h-16 w-16 object-cover"
                />
                <div className="text-xs">
                  <p className="font-bold uppercase">Detected Palette</p>
                  <div className="mt-1 flex items-center gap-2">
                    <span
                      className="h-4 w-4 rounded-full border border-neutral-300"
                      style={{ backgroundColor: dominantHex }}
                    />
                    <span className="font-mono text-[11px]">{dominantHex}</span>
                  </div>
                </div>
              </div>
            )}

            <div>
              <p className="text-[11px] font-bold tracking-wider uppercase text-neutral-500">
                Or Match By Archive Color Swatch
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {VISUAL_SWATCHES.map((sw) => (
                  <button
                    key={sw.hex}
                    type="button"
                    onClick={() => {
                      setDominantHex(sw.hex);
                      executeVisualSearch(sw.hex);
                    }}
                    className="inline-flex items-center gap-2 border border-neutral-300 bg-white px-3 py-1.5 text-xs hover:border-[#0A0A0A]"
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-neutral-300"
                      style={{ backgroundColor: sw.hex }}
                    />
                    <span>{sw.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-5">
            {visualSummary && (
              <div className="border border-neutral-200 bg-[#F5F0E6]/40 p-4 text-xs font-medium">
                {visualSummary}
              </div>
            )}
            {visualLoading ? (
              <p className="text-xs text-neutral-500">Analyzing garment palette and texture matches...</p>
            ) : visualMatches.length > 0 ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {visualMatches.map((m) => (
                  <div key={m.id} className="space-y-1">
                    {m.similarityPercent && (
                      <span className="inline-block bg-[#0A0A0A] px-2 py-0.5 text-[10px] font-bold text-[#F5F0E6] uppercase">
                        {m.similarityPercent}% Visual Match
                      </span>
                    )}
                    <ProductCard product={m} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="border border-dashed border-neutral-300 p-12 text-center text-xs text-neutral-500">
                Upload a photo, use your device camera, or tap an archive color swatch to inspect visually ranked catalog pieces.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
