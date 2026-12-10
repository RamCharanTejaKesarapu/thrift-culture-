"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Send,
  Sparkles,
  Upload,
} from "lucide-react";
import { ProductCard, type ProductCardData } from "@/components/ProductCard";
import { useStore } from "@/context/StoreContext";

const OCCASION_PRESETS = [
  { label: "College Under ₹2,500", query: "Casual college streetwear under ₹2500", budget: "2500", occasion: "college" },
  { label: "Workwear Linen Edit", query: "Tailored women workwear blazer outfit under ₹4500", budget: "4500", occasion: "workwear" },
  { label: "Evening Minimalist", query: "Clean monochrome evening look in black or charcoal", budget: "5000", occasion: "evening" },
  { label: "Weekend Comfort", query: "Relaxed denim and knitwear weekend capsule", budget: "4000", occasion: "weekend" },
];

const VISUAL_SWATCHES = [
  { label: "Obsidian Black", hex: "#141414" },
  { label: "Warm Ivory", hex: "#F5F0E6" },
  { label: "Burgundy Wine", hex: "#5C1B28" },
  { label: "Charcoal", hex: "#38383A" },
  { label: "Vintage Indigo", hex: "#3C5A78" },
];

export default function StylistPage() {
  const { showToast, trackEvent } = useStore();
  const [tab, setTab] = useState<"CHAT" | "VISUAL">("CHAT");

  // Stylist chat state
  const [message, setMessage] = useState("");
  const [occasion, setOccasion] = useState("");
  const [budget, setBudget] = useState("");
  const [gender, setGender] = useState("");
  const [loading, setLoading] = useState(false);
  const [provider, setProvider] = useState<string>("");
  const [reply, setReply] = useState<string>(
    "Tell me the occasion, vibe, preferred colors, or maximum budget in ₹. Every recommendation below is pulled live from in-stock Thrift Culture inventory."
  );
  const [recommendations, setRecommendations] = useState<ProductCardData[]>([]);

  // Visual search state
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dominantHex, setDominantHex] = useState("#141414");
  const [visualSummary, setVisualSummary] = useState("");
  const [visualMatches, setVisualMatches] = useState<ProductCardData[]>([]);
  const [visualLoading, setVisualLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function runStylist(q: string, occ = occasion, bud = budget, gen = gender) {
    if (!q.trim()) return;
    setLoading(true);
    trackEvent("SEARCH_QUERY", { query: q, metadata: { source: "stylist_page", occasion: occ } });
    try {
      const res = await fetch("/api/ai/stylist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: q.trim(),
          occasion: occ || undefined,
          budget: bud ? Number(bud) : undefined,
          gender: gen || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Stylist request failed", "error");
        return;
      }
      setProvider(data.provider || "DETERMINISTIC_CATALOG");
      setReply(data.reply || "");
      setRecommendations(data.recommendations || []);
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
    try {
      let res: Response;
      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("dominantHex", hex);
        res = await fetch("/api/ai/visual-search", { method: "POST", body: fd });
      } else {
        res = await fetch("/api/ai/visual-search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dominantHex: hex }),
        });
      }
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Visual search failed", "error");
        return;
      }
      setVisualSummary(data.summary || "");
      setVisualMatches(data.matches || []);
      setProvider(data.provider || "CATALOG_COLOR_ENGINE");
    } finally {
      setVisualLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      {/* Editorial Header */}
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
            Natural-language outfit planning, occasion matching, budget filtering, and visual color similarity grounded strictly in live warehouse stock.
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
                      runStylist(p.query, p.occasion, p.budget, gender);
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
                Custom Brief
              </label>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="e.g. Need a relaxed linen blazer for an office brunch under ₹4,000"
                className="w-full border border-neutral-300 bg-white p-3 text-xs outline-none focus:border-[#0A0A0A]"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="border border-neutral-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="">Any Department</option>
                  <option value="WOMEN">Women</option>
                  <option value="MEN">Men</option>
                  <option value="KIDS">Kids</option>
                </select>
                <input
                  type="number"
                  min={500}
                  step={100}
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  placeholder="Max ₹ Budget"
                  className="border border-neutral-300 bg-white px-2.5 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 bg-[#0A0A0A] py-3.5 text-xs font-bold tracking-[0.16em] text-[#F5F0E6] uppercase hover:bg-neutral-800 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {loading ? "Styling Look..." : "Generate Outfit Edit"}
              </button>
            </form>
          </aside>

          <div className="lg:col-span-8 space-y-6">
            <div className="border border-[#0A0A0A] bg-[#F5F0E6]/50 p-5">
              <div className="flex items-center justify-between text-[10px] font-bold tracking-[0.2em] text-neutral-500 uppercase">
                <span>Stylist Notes</span>
                <span>
                  {provider === "GEMINI" ? "Gemini 2.5 Flash Live" : "Catalog Stylist Engine"}
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#0A0A0A]">{reply}</p>
            </div>

            {recommendations.length > 0 ? (
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-sm font-bold tracking-[0.14em] uppercase">
                    Matched Pieces ({recommendations.length})
                  </h2>
                  <Link href="/outfit-builder" className="text-xs font-bold underline">
                    Build Complete Outfit →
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
                Upload Garment Photo or Select Shade
              </h2>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleVisualFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 border-2 border-dashed border-neutral-400 bg-white p-8 text-center hover:border-[#0A0A0A]"
            >
              <Upload className="h-6 w-6 text-neutral-600" />
              <span className="text-xs font-bold uppercase">
                Upload Outfit Reference Photo
              </span>
              <span className="text-[11px] text-neutral-500">
                Extracts dominant palette &amp; matches closest catalog garments
              </span>
            </button>

            {previewUrl && (
              <div className="flex items-center gap-3 border border-neutral-200 bg-white p-3">
                <img
                  src={previewUrl}
                  alt="Uploaded visual reference"
                  className="h-16 w-16 object-cover"
                />
                <div className="text-xs">
                  <p className="font-bold uppercase">Detected Dominant Color</p>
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
                  <ProductCard key={m.id} product={m} />
                ))}
              </div>
            ) : (
              <div className="border border-dashed border-neutral-300 p-12 text-center text-xs text-neutral-500">
                Upload a photo or tap an archive color swatch to see visually aligned catalog pieces.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
