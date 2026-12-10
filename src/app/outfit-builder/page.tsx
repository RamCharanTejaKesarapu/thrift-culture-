"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  Share2,
  ShoppingBag,
  Sparkles,
  Wand2,
} from "lucide-react";
import { formatPrice } from "@/lib/currency";
import { shareOrCopy } from "@/lib/share";
import { useStore } from "@/context/StoreContext";

interface BuilderVariant {
  id: string;
  priceOverride: number | null;
  size: { code: string };
  color: { name: string };
  inventory: { quantity: number; reserved: number } | null;
}

interface BuilderProduct {
  id: string;
  title: string;
  slug: string;
  basePrice: number;
  gender: string;
  category: { name: string; slug: string };
  images: { url: string }[];
  variants: BuilderVariant[];
}

function slotStock(p: BuilderProduct | undefined): number {
  if (!p) return 0;
  return p.variants.reduce(
    (s, v) => s + Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0)),
    0
  );
}

function classifyBottom(p: BuilderProduct): boolean {
  return /\b(jean|jeans|denim|trouser|pant|skirt|dress)\b/i.test(
    `${p.title} ${p.category.name}`
  );
}

function classifyOuter(p: BuilderProduct): boolean {
  return /\b(blazer|jacket|coat|hoodie|cardigan)\b/i.test(`${p.title} ${p.category.name}`);
}

function OutfitBuilderInner() {
  const searchParams = useSearchParams();
  const { user, addToCart, showToast } = useStore();
  const [products, setProducts] = useState<BuilderProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [topId, setTopId] = useState<string>("");
  const [bottomId, setBottomId] = useState<string>("");
  const [layerId, setLayerId] = useState<string>("");
  const [outfitName, setOutfitName] = useState("My Studio Capsule Look");
  const [variantChoice, setVariantChoice] = useState<Record<string, string>>({});
  const [addingAll, setAddingAll] = useState(false);
  const [aiMatching, setAiMatching] = useState(false);

  const sharedItemsParam = searchParams.get("items");

  useEffect(() => {
    let active = true;
    fetch("/api/products?limit=40")
      .then((r) => (r.ok ? r.json() : { products: [] }))
      .then((d) => {
        if (!active) return;
        const list: BuilderProduct[] = d.products || [];
        setProducts(list);

        const defaultChoices: Record<string, string> = {};
        for (const p of list) {
          const firstAvail = p.variants.find(
            (v) => (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0) > 0
          );
          if (firstAvail) defaultChoices[p.id] = firstAvail.id;
        }
        setVariantChoice(defaultChoices);

        if (sharedItemsParam) {
          const ids = sharedItemsParam.split(",").filter(Boolean);
          if (ids[0]) setTopId(ids[0]);
          if (ids[1]) setBottomId(ids[1]);
          if (ids[2]) setLayerId(ids[2]);
        } else {
          const tops = list.filter((p) => !classifyBottom(p) && !classifyOuter(p));
          const bottoms = list.filter((p) => classifyBottom(p));
          const outers = list.filter((p) => classifyOuter(p));
          if (tops[0] || list[0]) setTopId((tops[0] || list[0]).id);
          if (bottoms[0] || list[2]) setBottomId((bottoms[0] || list[2]).id);
          if (outers[0] || list[1]) setLayerId((outers[0] || list[1]).id);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [sharedItemsParam]);

  const selectedSlots = [
    { role: "Base Top / Knit", key: "TOP", product: products.find((p) => p.id === topId), setter: setTopId },
    { role: "Bottom / Silhouette", key: "BOTTOM", product: products.find((p) => p.id === bottomId), setter: setBottomId },
    { role: "Outerwear / Layer", key: "OUTER", product: products.find((p) => p.id === layerId), setter: setLayerId },
  ];

  const totalOutfitPrice = selectedSlots.reduce((sum, s) => {
    if (!s.product) return sum;
    const chosenVar = s.product.variants.find((v) => v.id === variantChoice[s.product!.id]);
    return sum + (chosenVar?.priceOverride ?? s.product.basePrice);
  }, 0);

  async function handleAiCompleteFromPrimary() {
    if (!topId) return;
    setAiMatching(true);
    try {
      const primary = products.find((p) => p.id === topId);
      const res = await fetch("/api/ai/stylist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `Build a matching complete outfit around ${primary?.title || "this piece"}`,
          selectedProductId: topId,
          gender: primary?.gender,
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.recommendations)) {
        const recs: BuilderProduct[] = data.recommendations;
        const matchBottom = recs.find((p) => classifyBottom(p)) || recs[0];
        const matchOuter = recs.find((p) => classifyOuter(p) && p.id !== matchBottom?.id) || recs[1] || recs[0];
        if (matchBottom) setBottomId(matchBottom.id);
        if (matchOuter) setLayerId(matchOuter.id);
        showToast("AI paired matching pieces for your primary garment!", "success");
      }
    } finally {
      setAiMatching(false);
    }
  }

  function swapWithInStockAlternative(slotKey: string, setter: (id: string) => void, currentId: string) {
    const candidate = products.find(
      (p) =>
        p.id !== currentId &&
        slotStock(p) > 0 &&
        (slotKey === "BOTTOM" ? classifyBottom(p) : slotKey === "OUTER" ? classifyOuter(p) : !classifyBottom(p))
    ) || products.find((p) => p.id !== currentId && slotStock(p) > 0);
    if (candidate) {
      setter(candidate.id);
      showToast(`Swapped with available alternative: ${candidate.title}`, "info");
    }
  }

  async function handleAddOutfitToBag() {
    setAddingAll(true);
    let count = 0;
    try {
      for (const s of selectedSlots) {
        if (!s.product) continue;
        const vid = variantChoice[s.product.id];
        if (vid) {
          await addToCart(vid, 1);
          count++;
        }
      }
      if (count > 0) {
        showToast(`Added ${count}-piece custom outfit to bag!`, "success");
      }
    } finally {
      setAddingAll(false);
    }
  }

  async function handleSaveOutfitAsList() {
    if (!user) {
      showToast("Sign in to save custom outfits to your Shopping Lists", "info");
      return;
    }
    const items = selectedSlots.filter((s) => s.product).map((s) => s.product!);
    if (items.length === 0) return;

    const firstRes = await fetch("/api/lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `[OUTFIT] ${outfitName.trim() || "Custom Look"}`,
        productId: items[0].id,
        variantId: variantChoice[items[0].id],
      }),
    });
    if (!firstRes.ok) {
      showToast("Could not save outfit list", "error");
      return;
    }
    const firstData = await firstRes.json();
    const listId = firstData.list?.id;
    if (listId) {
      for (const extra of items.slice(1)) {
        await fetch("/api/lists", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            listId,
            productId: extra.id,
            variantId: variantChoice[extra.id],
          }),
        });
      }
    }
    showToast("Saved outfit to Account → Shopping Lists!", "success");
  }

  async function handleShareOutfitUrl() {
    const ids = [topId, bottomId, layerId].filter(Boolean).join(",");
    const shareUrl = `${window.location.origin}/outfit-builder?items=${encodeURIComponent(ids)}`;
    const outcome = await shareOrCopy({
      title: outfitName.trim() || "Thrift Culture Custom Look",
      text: "Check out this outfit look I built on Thrift Culture:",
      url: shareUrl,
    });
    if (outcome === "copied") {
      showToast("Shareable outfit link copied!", "success");
    } else if (outcome === "shared") {
      showToast("Shared outfit look!", "success");
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-neutral-200 pb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.22em] text-neutral-500 uppercase">
            <Sparkles className="h-3.5 w-3.5 text-[#0A0A0A]" />
            Interactive Wardrobe Studio
          </span>
          <h1 className="mt-2 text-3xl font-bold tracking-[0.08em] uppercase sm:text-4xl">
            Outfit Builder
          </h1>
          <p className="mt-2 max-w-xl text-sm text-neutral-600">
            Select a primary garment, let AI pair complementary trousers &amp; outerwear, check real stock &amp; sizes, share look URLs, or add pieces individually/together.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="mr-2 text-right">
            <span className="block text-[10px] font-bold tracking-wider text-neutral-500 uppercase">
              Bundle Total
            </span>
            <span className="text-xl font-bold">{formatPrice(totalOutfitPrice)}</span>
          </div>
          <button
            type="button"
            disabled={aiMatching}
            onClick={handleAiCompleteFromPrimary}
            className="inline-flex items-center gap-1.5 border border-[#0A0A0A] bg-[#F5F0E6] px-4 py-3 text-xs font-bold uppercase hover:bg-[#e8e1d1]"
          >
            <Wand2 className="h-3.5 w-3.5" />
            {aiMatching ? "Matching..." : "AI Auto-Pair Look"}
          </button>
          <button
            type="button"
            disabled={addingAll}
            onClick={handleAddOutfitToBag}
            className="inline-flex items-center gap-2 bg-[#0A0A0A] px-5 py-3 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase hover:bg-neutral-800"
          >
            <ShoppingBag className="h-4 w-4" />
            {addingAll ? "Adding..." : "Add Full Outfit"}
          </button>
          <button
            type="button"
            onClick={handleShareOutfitUrl}
            aria-label="Share Outfit URL"
            className="inline-flex items-center gap-1.5 border border-neutral-300 px-3.5 py-3 text-xs font-bold uppercase hover:border-[#0A0A0A]"
          >
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Save Outfit Bar */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 bg-[#F7F7F5] p-3.5 border border-neutral-200">
        <div className="flex flex-1 items-center gap-2 max-w-md">
          <input
            type="text"
            value={outfitName}
            onChange={(e) => setOutfitName(e.target.value)}
            placeholder="Name this outfit..."
            className="flex-1 border border-neutral-300 bg-white px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={handleSaveOutfitAsList}
            className="inline-flex items-center gap-1.5 bg-[#0A0A0A] px-4 py-2 text-xs font-bold text-[#F5F0E6] uppercase"
          >
            <BookmarkPlus className="h-3.5 w-3.5" /> Save Outfit
          </button>
        </div>
        <Link href="/looks" className="text-xs font-bold underline">
          Explore Editorial Lookbooks →
        </Link>
      </div>

      {loading ? (
        <div className="py-16 text-center text-xs text-neutral-500">
          Loading catalog items...
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {selectedSlots.map((slot) => {
            const p = slot.product;
            const totalStock = slotStock(p);
            const selectedVarId = p ? variantChoice[p.id] : "";
            return (
              <div
                key={slot.role}
                className="border border-neutral-200 bg-white p-5 flex flex-col justify-between"
              >
                <div>
                  <span className="text-[10px] font-bold tracking-[0.2em] text-neutral-500 uppercase">
                    {slot.role}
                  </span>
                  <select
                    value={p?.id || ""}
                    onChange={(e) => slot.setter(e.target.value)}
                    className="mt-2 w-full border border-neutral-300 bg-[#F7F7F5] px-3 py-2 text-xs font-semibold outline-none focus:border-[#0A0A0A]"
                  >
                    {products.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title} — {formatPrice(item.basePrice)} ({item.gender})
                      </option>
                    ))}
                  </select>

                  {p && (
                    <div className="mt-4">
                      <Link
                        href={`/product/${p.slug}`}
                        className="block aspect-[3/4] overflow-hidden bg-[#F7F7F5]"
                      >
                        <img
                          src={p.images[0]?.url || "/images/prod-ivory-blazer.jpg"}
                          alt={p.title}
                          className="h-full w-full object-cover"
                        />
                      </Link>

                      <div className="mt-4">
                        <Link
                          href={`/product/${p.slug}`}
                          className="text-sm font-bold uppercase hover:underline"
                        >
                          {p.title}
                        </Link>
                        <p className="mt-1 text-xs font-semibold text-neutral-700">
                          {formatPrice(p.basePrice)}
                        </p>

                        <label className="mt-3 block text-[10px] font-bold uppercase text-neutral-500">
                          Select Variant (Color / Size)
                        </label>
                        <select
                          value={selectedVarId || ""}
                          onChange={(e) =>
                            setVariantChoice((prev) => ({
                              ...prev,
                              [p.id]: e.target.value,
                            }))
                          }
                          className="mt-1 w-full border border-neutral-300 px-2.5 py-2 text-xs"
                        >
                          {p.variants.map((v) => {
                            const avail =
                              (v.inventory?.quantity ?? 0) -
                              (v.inventory?.reserved ?? 0);
                            return (
                              <option key={v.id} value={v.id} disabled={avail <= 0}>
                                {v.color.name} / {v.size.code} (
                                {avail > 0 ? `${avail} in stock` : "Sold Out"})
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {p && (
                  <div className="mt-4 space-y-2 border-t border-neutral-100 pt-3">
                    {totalStock > 0 && selectedVarId ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                          <Check className="h-3.5 w-3.5" /> In Stock ({totalStock})
                        </span>
                        <button
                          type="button"
                          onClick={() => addToCart(selectedVarId, 1)}
                          className="border border-[#0A0A0A] px-3 py-1.5 text-[10px] font-bold uppercase hover:bg-[#0A0A0A] hover:text-[#F5F0E6]"
                        >
                          Add Piece Only
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-1.5 bg-red-50 p-2.5 text-xs">
                        <p className="flex items-center gap-1 font-semibold text-[#E50010]">
                          <AlertTriangle className="h-3.5 w-3.5" /> Selected item sold out
                        </p>
                        <button
                          type="button"
                          onClick={() => swapWithInStockAlternative(slot.key, slot.setter, p.id)}
                          className="text-[11px] font-bold underline uppercase"
                        >
                          Swap with Available Alternative
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function OutfitBuilderPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs">Loading Outfit Builder...</div>}>
      <OutfitBuilderInner />
    </Suspense>
  );
}
