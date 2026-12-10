"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  Heart,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";
import { ProductCard, type ProductCardData } from "./ProductCard";

interface VariantData {
  id: string;
  sku: string;
  priceOverride: number | null;
  size: { id: string; name: string; code: string; sortOrder: number };
  color: { id: string; name: string; hexCode: string };
  inventory: { quantity: number; reserved: number } | null;
}

interface ReviewData {
  id: string;
  rating: number;
  title: string | null;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
  user: { id: string; name: string };
}

interface ProductDetailProps {
  product: {
    id: string;
    title: string;
    slug: string;
    skuPrefix: string;
    description: string;
    fabricCare: string | null;
    fitNote: string | null;
    basePrice: number;
    compareAtPrice: number | null;
    discountPercent: number;
    gender: string;
    collectionTag: string | null;
    ratingAvg: number;
    reviewCount: number;
    category: { name: string; slug: string };
    images: { id: string; url: string; altText: string | null; isPrimary: boolean }[];
    variants: VariantData[];
    reviews: ReviewData[];
  };
  related: ProductCardData[];
}

export function ProductDetailClient({ product, related }: ProductDetailProps) {
  const { user, wishlistIds, toggleWishlist, addToCart, showToast } = useStore();
  const isWishlisted = wishlistIds.includes(product.id);

  const uniqueColors = useMemo(
    () =>
      Array.from(
        new Map(product.variants.map((v) => [v.color.id, v.color])).values()
      ),
    [product.variants]
  );

  const uniqueSizes = useMemo(
    () =>
      Array.from(
        new Map(product.variants.map((v) => [v.size.id, v.size])).values()
      ).sort((a, b) => a.sortOrder - b.sortOrder),
    [product.variants]
  );

  const [activeImage, setActiveImage] = useState(
    product.images.find((i) => i.isPrimary)?.url ||
      product.images[0]?.url ||
      "/images/prod-burgundy-sweatshirt.jpg"
  );
  const [selectedColorId, setSelectedColorId] = useState(
    uniqueColors[0]?.id || ""
  );
  const [selectedSizeId, setSelectedSizeId] = useState(() => {
    const firstInStock = product.variants.find(
      (v) =>
        v.color.id === uniqueColors[0]?.id &&
        (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0) > 0
    );
    return firstInStock?.size.id || uniqueSizes[0]?.id || "";
  });
  const [adding, setAdding] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<"desc" | "care" | "ship">("desc");

  // Review state
  const [reviews, setReviews] = useState<ReviewData[]>(product.reviews);
  const [rating, setRating] = useState(5);
  const [revTitle, setRevTitle] = useState("");
  const [revComment, setRevComment] = useState("");
  const [submittingRev, setSubmittingRev] = useState(false);

  const selectedVariant = product.variants.find(
    (v) => v.color.id === selectedColorId && v.size.id === selectedSizeId
  );

  const stock = selectedVariant
    ? Math.max(
        0,
        (selectedVariant.inventory?.quantity ?? 0) -
          (selectedVariant.inventory?.reserved ?? 0)
      )
    : 0;

  const displayPrice = selectedVariant?.priceOverride ?? product.basePrice;

  async function handleAdd() {
    if (!selectedVariant) {
      showToast("Please select an available color and size", "error");
      return;
    }
    if (stock <= 0) {
      showToast("Selected size is out of stock", "error");
      return;
    }
    setAdding(true);
    await addToCart(selectedVariant.id, 1);
    setAdding(false);
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      showToast("Please sign in to submit a review", "info");
      return;
    }
    setSubmittingRev(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          rating,
          title: revTitle,
          comment: revComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not submit review", "error");
      } else {
        setReviews((prev) => [
          data.review,
          ...prev.filter((r) => r.user.id !== data.review.user.id),
        ]);
        setRevTitle("");
        setRevComment("");
        showToast("Thank you! Your review has been published.", "success");
      }
    } finally {
      setSubmittingRev(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav className="mb-6 flex items-center gap-2 text-[11px] font-medium tracking-wider text-neutral-500 uppercase">
        <Link href="/" className="hover:text-[#0A0A0A]">
          Home
        </Link>
        <span>/</span>
        <Link
          href={`/collections/${product.category.slug}`}
          className="hover:text-[#0A0A0A]"
        >
          {product.category.name}
        </Link>
        <span>/</span>
        <span className="text-[#0A0A0A] line-clamp-1">{product.title}</span>
      </nav>

      {/* Main Split View */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left: Image Gallery */}
        <div className="lg:col-span-7">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            {product.images.length > 1 && (
              <div className="order-2 flex gap-3 sm:order-1 sm:col-span-2 sm:flex-col">
                {product.images.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActiveImage(img.url)}
                    className={`aspect-[3/4] w-16 overflow-hidden border bg-[#F7F7F5] sm:w-full ${
                      activeImage === img.url
                        ? "border-[#0A0A0A] ring-1 ring-[#0A0A0A]"
                        : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={img.altText || product.title}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            <div
              className={`order-1 relative aspect-[3/4] overflow-hidden bg-[#F7F7F5] sm:order-2 ${
                product.images.length > 1 ? "sm:col-span-10" : "sm:col-span-12"
              }`}
            >
              <img
                src={activeImage}
                alt={product.title}
                className="h-full w-full object-cover"
              />
              {product.discountPercent > 0 && (
                <span className="absolute top-4 left-4 bg-[#E50010] px-3 py-1 text-xs font-bold tracking-wider text-white uppercase">
                  SAVE {product.discountPercent}%
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Product Info & Purchase Controls */}
        <div className="lg:col-span-5">
          <div className="sticky top-28">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-[0.22em] text-neutral-500 uppercase">
                {product.collectionTag || product.category.name}
              </span>
              <div className="flex items-center gap-1 text-xs font-medium">
                <Star className="h-3.5 w-3.5 fill-[#0A0A0A] text-[#0A0A0A]" />
                <span>{product.ratingAvg.toFixed(1)}</span>
                <span className="text-neutral-400">({reviews.length})</span>
              </div>
            </div>

            <h1 className="mt-2 text-2xl font-bold tracking-[0.04em] text-[#0A0A0A] uppercase sm:text-3xl">
              {product.title}
            </h1>

            <div className="mt-4 flex items-baseline gap-3">
              <span
                className={`text-2xl font-bold ${
                  product.discountPercent > 0 ? "text-[#E50010]" : "text-[#0A0A0A]"
                }`}
              >
                {formatPrice(displayPrice)}
              </span>
              {product.compareAtPrice && product.compareAtPrice > displayPrice && (
                <span className="text-sm text-neutral-400 line-through">
                  {formatPrice(product.compareAtPrice)}
                </span>
              )}
              <span className="text-[11px] text-neutral-500">
                MRP incl. of all taxes
              </span>
            </div>

            {/* Color Selector */}
            <div className="mt-6">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold tracking-wider uppercase">
                  Color:{" "}
                  <span className="font-normal text-neutral-600">
                    {uniqueColors.find((c) => c.id === selectedColorId)?.name}
                  </span>
                </span>
              </div>
              <div className="mt-2.5 flex items-center gap-2.5">
                {uniqueColors.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedColorId(c.id)}
                    aria-label={c.name}
                    title={c.name}
                    className={`h-8 w-8 rounded-full border p-0.5 transition ${
                      selectedColorId === c.id
                        ? "border-[#0A0A0A] ring-2 ring-[#0A0A0A] ring-offset-2"
                        : "border-neutral-300"
                    }`}
                    style={{ backgroundColor: c.hexCode }}
                  />
                ))}
              </div>
            </div>

            {/* Size Selector */}
            <div className="mt-6">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold tracking-wider uppercase">
                  Select Size
                </span>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1 text-neutral-600 underline hover:text-[#0A0A0A]"
                >
                  <Ruler className="h-3.5 w-3.5" />
                  Size Guide
                </button>
              </div>
              <div className="mt-2.5 grid grid-cols-4 gap-2">
                {uniqueSizes.map((s) => {
                  const variantForSize = product.variants.find(
                    (v) => v.color.id === selectedColorId && v.size.id === s.id
                  );
                  const qty = variantForSize
                    ? Math.max(
                        0,
                        (variantForSize.inventory?.quantity ?? 0) -
                          (variantForSize.inventory?.reserved ?? 0)
                      )
                    : 0;
                  const isSelected = selectedSizeId === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={qty <= 0}
                      onClick={() => setSelectedSizeId(s.id)}
                      className={`border py-2.5 text-xs font-semibold transition ${
                        qty <= 0
                          ? "cursor-not-allowed border-neutral-200 bg-neutral-50 text-neutral-300 line-through"
                          : isSelected
                            ? "border-[#0A0A0A] bg-[#0A0A0A] text-[#F5F0E6]"
                            : "border-neutral-300 bg-white text-[#0A0A0A] hover:border-[#0A0A0A]"
                      }`}
                    >
                      {s.code}
                    </button>
                  );
                })}
              </div>

              {/* Availability Status */}
              <div className="mt-2.5 text-xs">
                {stock > 5 ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                    <Check className="h-3.5 w-3.5" /> In stock & ready to ship ({stock} available)
                  </span>
                ) : stock > 0 ? (
                  <span className="text-[#E50010] font-semibold">
                    Low stock — only {stock} left in this size!
                  </span>
                ) : (
                  <span className="text-neutral-500">
                    Out of stock in selected combination
                  </span>
                )}
              </div>
            </div>

            {/* Primary Actions */}
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                disabled={adding || stock <= 0}
                onClick={handleAdd}
                className="flex flex-1 items-center justify-center gap-2 bg-[#0A0A0A] py-4 text-xs font-bold tracking-[0.2em] text-[#F5F0E6] uppercase transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-300"
              >
                <ShoppingBag className="h-4 w-4" />
                {adding ? "ADDING..." : stock <= 0 ? "OUT OF STOCK" : "ADD TO BAG"}
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label="Toggle wishlist"
                className="flex w-14 items-center justify-center border border-[#0A0A0A] hover:bg-neutral-50"
              >
                <Heart
                  className={`h-5 w-5 ${
                    isWishlisted ? "fill-[#E50010] text-[#E50010]" : "text-[#0A0A0A]"
                  }`}
                />
              </button>
            </div>

            {/* Trust notes */}
            <div className="mt-5 grid grid-cols-2 gap-3 border-y border-neutral-200 py-3.5 text-[11px] text-neutral-600">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-[#0A0A0A]" />
                <span>Free delivery over ₹1,999</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#0A0A0A]" />
                <span>14-day easy returns</span>
              </div>
            </div>

            {/* Accordions */}
            <div className="divide-y divide-neutral-200 border-b border-neutral-200">
              <div>
                <button
                  type="button"
                  onClick={() => setOpenAccordion("desc")}
                  className="flex w-full items-center justify-between py-4 text-xs font-bold tracking-wider uppercase"
                >
                  <span>Description & Fit</span>
                  <ChevronDown
                    className={`h-4 w-4 transition ${
                      openAccordion === "desc" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openAccordion === "desc" && (
                  <div className="pb-4 text-xs leading-relaxed text-neutral-600 space-y-2">
                    <p>{product.description}</p>
                    {product.fitNote && (
                      <p className="font-medium text-[#0A0A0A]">
                        Fit: {product.fitNote}
                      </p>
                    )}
                    {selectedVariant && (
                      <p className="font-mono text-[11px] text-neutral-400">
                        SKU: {selectedVariant.sku}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setOpenAccordion("care")}
                  className="flex w-full items-center justify-between py-4 text-xs font-bold tracking-wider uppercase"
                >
                  <span>Materials & Care</span>
                  <ChevronDown
                    className={`h-4 w-4 transition ${
                      openAccordion === "care" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openAccordion === "care" && (
                  <div className="pb-4 text-xs leading-relaxed text-neutral-600">
                    {product.fabricCare ||
                      "Crafted with curated heavyweight cotton and recycled fibers. Cold wash inside out."}
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setOpenAccordion("ship")}
                  className="flex w-full items-center justify-between py-4 text-xs font-bold tracking-wider uppercase"
                >
                  <span>Shipping & Returns</span>
                  <ChevronDown
                    className={`h-4 w-4 transition ${
                      openAccordion === "ship" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openAccordion === "ship" && (
                  <div className="pb-4 text-xs leading-relaxed text-neutral-600">
                    Dispatched within 24 hours from Mumbai. Delivery in 2–5 business days across India. Returns & exchanges accepted within 14 days of delivery.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <section className="mt-16 border-t border-neutral-200 pt-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="text-lg font-bold tracking-[0.14em] uppercase">
              Customer Reviews ({reviews.length})
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              Verified sizing & fabric feedback from Thrift Culture shoppers.
            </p>

            <form
              onSubmit={handleReviewSubmit}
              className="mt-6 space-y-3 border border-neutral-200 bg-[#F7F7F5] p-5"
            >
              <h3 className="text-xs font-bold tracking-wider uppercase">
                Write a Review
              </h3>
              <div>
                <label className="text-[11px] font-medium uppercase">Rating</label>
                <div className="mt-1 flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      className="p-0.5"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          n <= rating
                            ? "fill-[#0A0A0A] text-[#0A0A0A]"
                            : "text-neutral-300"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                value={revTitle}
                onChange={(e) => setRevTitle(e.target.value)}
                placeholder="Review headline (optional)"
                className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs outline-none focus:border-[#0A0A0A]"
              />
              <textarea
                required
                rows={3}
                value={revComment}
                onChange={(e) => setRevComment(e.target.value)}
                placeholder="Share how the fabric, fit, and sizing worked for you..."
                className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs outline-none focus:border-[#0A0A0A]"
              />
              <button
                type="submit"
                disabled={submittingRev}
                className="bg-[#0A0A0A] px-5 py-2.5 text-xs font-semibold tracking-wider text-[#F5F0E6] uppercase hover:bg-neutral-800 disabled:opacity-50"
              >
                {submittingRev ? "Posting..." : "Submit Review"}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {reviews.length === 0 ? (
              <p className="text-xs text-neutral-500">
                No reviews yet. Be the first to review this piece!
              </p>
            ) : (
              reviews.map((rev) => (
                <div key={rev.id} className="border-b border-neutral-200 pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-3.5 w-3.5 ${
                            i < rev.rating
                              ? "fill-[#0A0A0A] text-[#0A0A0A]"
                              : "text-neutral-300"
                          }`}
                        />
                      ))}
                      {rev.isVerifiedPurchase && (
                        <span className="ml-2 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 uppercase">
                          Verified Buyer
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-neutral-400">
                      {new Date(rev.createdAt).toLocaleDateString("en-IN")}
                    </span>
                  </div>
                  {rev.title && (
                    <h4 className="mt-2 text-xs font-bold">{rev.title}</h4>
                  )}
                  <p className="mt-1 text-xs leading-relaxed text-neutral-600">
                    {rev.comment}
                  </p>
                  <p className="mt-1.5 text-[11px] font-medium text-neutral-400">
                    — {rev.user.name}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-16 border-t border-neutral-200 pt-12">
          <h2 className="mb-6 text-lg font-bold tracking-[0.14em] uppercase">
            You Might Also Like
          </h2>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Size Guide Modal */}
      {sizeGuideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-sm font-bold tracking-wider uppercase">
                Thrift Culture Size Guide (Inches)
              </h3>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(false)}
                className="text-xs font-bold uppercase"
              >
                Close
              </button>
            </div>
            <table className="mt-4 w-full text-left text-xs">
              <thead>
                <tr className="border-b bg-neutral-50">
                  <th className="p-2">Size</th>
                  <th className="p-2">Chest</th>
                  <th className="p-2">Waist</th>
                  <th className="p-2">Length</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                <tr><td className="p-2 font-semibold">XS</td><td className="p-2">36&quot;</td><td className="p-2">28&quot;</td><td className="p-2">26.5&quot;</td></tr>
                <tr><td className="p-2 font-semibold">S</td><td className="p-2">38&quot;</td><td className="p-2">30&quot;</td><td className="p-2">27.5&quot;</td></tr>
                <tr><td className="p-2 font-semibold">M</td><td className="p-2">40&quot;</td><td className="p-2">32&quot;</td><td className="p-2">28.5&quot;</td></tr>
                <tr><td className="p-2 font-semibold">L</td><td className="p-2">42&quot;</td><td className="p-2">34&quot;</td><td className="p-2">29.5&quot;</td></tr>
                <tr><td className="p-2 font-semibold">XL</td><td className="p-2">44&quot;</td><td className="p-2">36&quot;</td><td className="p-2">30.5&quot;</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
