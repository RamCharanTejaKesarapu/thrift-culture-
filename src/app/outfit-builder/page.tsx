"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BookmarkPlus, Check, ShoppingBag, Sparkles } from "lucide-react";
import { formatPrice } from "@/lib/currency";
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

export default function OutfitBuilderPage() {
  const { user, addToCart, showToast } = useStore();
  const [products, setProducts] = useState<BuilderProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [topId, setTopId] = useState<string>("");
  const [bottomId, setBottomId] = useState<string>("");
  const [layerId, setLayerId] = useState<string>("");
  const [variantChoice, setVariantChoice] = useState<Record<string, string>>({});
  const [addingAll, setAddingAll] = useState(false);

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

        if (list[0]) setTopId(list[0].id);
        if (list[2]) setBottomId(list[2].id);
        if (list[1]) setLayerId(list[1].id);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const selectedSlots = [
    { role: "Base Top / Knit", product: products.find((p) => p.id === topId), setter: setTopId },
    { role: "Bottom / Dress", product: products.find((p) => p.id === bottomId), setter: setBottomId },
    { role: "Outerwear / Layer", product: products.find((p) => p.id === layerId), setter: setLayerId },
  ];

  const totalOutfitPrice = selectedSlots.reduce((sum, s) => {
    if (!s.product) return sum;
    const chosenVar = s.product.variants.find((v) => v.id === variantChoice[s.product!.id]);
    return sum + (chosenVar?.priceOverride ?? s.product.basePrice);
  }, 0);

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
        name: `Custom Outfit (${new Date().toLocaleDateString("en-IN")})`,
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

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-neutral-200 pb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.22em] text-neutral-500 uppercase">
            <Sparkles className="h-3.5 w-3.5 text-[#0A0A0A]" />
            Interactive Wardrobe Studio
          </span>
          <h1 className="mt-2 text-3xl font-bold tracking-[0.08em] uppercase sm:text-4xl">
            Outfit Builder
          </h1>
          <p className="mt-2 max-w-xl text-sm text-neutral-600">
            Pair layers, trousers, knitwear, and essentials side-by-side with live stock &amp; size selection.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="block text-[10px] font-bold tracking-wider text-neutral-500 uppercase">
              Bundle Total
            </span>
            <span className="text-xl font-bold">{formatPrice(totalOutfitPrice)}</span>
          </div>
          <button
            type="button"
            disabled={addingAll}
            onClick={handleAddOutfitToBag}
            className="inline-flex items-center gap-2 bg-[#0A0A0A] px-6 py-3.5 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase hover:bg-neutral-800"
          >
            <ShoppingBag className="h-4 w-4" />
            {addingAll ? "Adding..." : "Add Outfit to Bag"}
          </button>
          <button
            type="button"
            onClick={handleSaveOutfitAsList}
            className="inline-flex items-center gap-1.5 border border-[#0A0A0A] px-4 py-3.5 text-xs font-bold uppercase hover:bg-neutral-50"
          >
            <BookmarkPlus className="h-4 w-4" />
            Save List
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-xs text-neutral-500">
          Loading catalog items...
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {selectedSlots.map((slot) => (
            <div
              key={slot.role}
              className="border border-neutral-200 bg-white p-5 flex flex-col justify-between"
            >
              <div>
                <span className="text-[10px] font-bold tracking-[0.2em] text-neutral-500 uppercase">
                  {slot.role}
                </span>
                <select
                  value={slot.product?.id || ""}
                  onChange={(e) => slot.setter(e.target.value)}
                  className="mt-2 w-full border border-neutral-300 bg-[#F7F7F5] px-3 py-2 text-xs font-semibold outline-none focus:border-[#0A0A0A]"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} — {formatPrice(p.basePrice)} ({p.gender})
                    </option>
                  ))}
                </select>

                {slot.product && (
                  <div className="mt-4">
                    <Link
                      href={`/product/${slot.product.slug}`}
                      className="block aspect-[3/4] overflow-hidden bg-[#F7F7F5]"
                    >
                      <img
                        src={
                          slot.product.images[0]?.url ||
                          "/images/prod-ivory-blazer.jpg"
                        }
                        alt={slot.product.title}
                        className="h-full w-full object-cover"
                      />
                    </Link>

                    <div className="mt-4">
                      <Link
                        href={`/product/${slot.product.slug}`}
                        className="text-sm font-bold uppercase hover:underline"
                      >
                        {slot.product.title}
                      </Link>
                      <p className="mt-1 text-xs font-semibold text-neutral-700">
                        {formatPrice(slot.product.basePrice)}
                      </p>

                      <label className="mt-3 block text-[10px] font-bold uppercase text-neutral-500">
                        Select Variant (Color / Size)
                      </label>
                      <select
                        value={variantChoice[slot.product.id] || ""}
                        onChange={(e) =>
                          setVariantChoice((prev) => ({
                            ...prev,
                            [slot.product!.id]: e.target.value,
                          }))
                        }
                        className="mt-1 w-full border border-neutral-300 px-2.5 py-2 text-xs"
                      >
                        {slot.product.variants.map((v) => {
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

              {slot.product && variantChoice[slot.product.id] && (
                <div className="mt-4 flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                  <Check className="h-3.5 w-3.5" /> Ready for bundle checkout
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
