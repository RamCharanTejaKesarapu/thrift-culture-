"use client";

import React, { useCallback, useEffect, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { ProductCard, type ProductCardData } from "./ProductCard";

interface SizeOpt {
  id: string;
  name: string;
  code: string;
}

interface ColorOpt {
  id: string;
  name: string;
  hexCode: string;
}

interface CatalogExplorerProps {
  title: string;
  subtitle?: string;
  initialCategory?: string;
  initialQuery?: string;
}

export function CatalogExplorer({
  title,
  subtitle,
  initialCategory = "",
  initialQuery = "",
}: CatalogExplorerProps) {
  const [products, setProducts] = useState<ProductCardData[]>([]);
  const [sizes, setSizes] = useState<SizeOpt[]>([]);
  const [colors, setColors] = useState<ColorOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [category, setCategory] = useState(initialCategory);
  const [query, setQuery] = useState(initialQuery);
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [onSaleOnly, setOnSaleOnly] = useState(initialCategory === "sale");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  useEffect(() => {
    fetch("/api/storefront")
      .then((r) => r.json())
      .then((d) => {
        setSizes(d.sizes || []);
        setColors(d.colors || []);
      })
      .catch(() => {});
  }, []);

  const buildQueryUrl = useCallback(() => {
    const params = new URLSearchParams();
    if (category) params.set("category", category);
    if (query.trim()) params.set("q", query.trim());
    if (selectedSize) params.set("size", selectedSize);
    if (selectedColor) params.set("color", selectedColor);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (inStockOnly) params.set("inStock", "true");
    if (onSaleOnly) params.set("onSale", "true");
    params.set("sort", sort);
    params.set("page", String(page));
    params.set("limit", "12");
    return `/api/products?${params.toString()}`;
  }, [
    category,
    query,
    selectedSize,
    selectedColor,
    maxPrice,
    inStockOnly,
    onSaleOnly,
    sort,
    page,
  ]);

  useEffect(() => {
    let active = true;
    const url = buildQueryUrl();
    fetch(url, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setProducts(data.products || []);
        setTotal(data.pagination?.total || 0);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [buildQueryUrl]);

  function clearAllFilters() {
    setSelectedSize("");
    setSelectedColor("");
    setMaxPrice("");
    setInStockOnly(false);
    setOnSaleOnly(initialCategory === "sale");
    setQuery("");
    setSort("newest");
    setPage(1);
  }

  const filterPanel = (
    <div className="space-y-6">
      <div>
        <h3 className="text-xs font-bold tracking-[0.16em] uppercase">
          Department
        </h3>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {[
            { label: "All", val: "" },
            { label: "Women", val: "women" },
            { label: "Men", val: "men" },
            { label: "Kids", val: "kids" },
            { label: "New In", val: "new-arrivals" },
            { label: "Trending", val: "trending" },
            { label: "Sale", val: "sale" },
          ].map((c) => (
            <button
              key={c.val}
              type="button"
              onClick={() => {
                setCategory(c.val);
                setOnSaleOnly(c.val === "sale");
                setPage(1);
              }}
              className={`border px-2.5 py-1 text-xs font-medium transition ${
                category === c.val
                  ? "border-[#0A0A0A] bg-[#0A0A0A] text-[#F5F0E6]"
                  : "border-neutral-300 hover:border-[#0A0A0A]"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-bold tracking-[0.16em] uppercase">Size</h3>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {sizes.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setSelectedSize(selectedSize === s.code ? "" : s.code);
                setPage(1);
              }}
              className={`min-w-[38px] border px-2 py-1 text-xs font-medium transition ${
                selectedSize === s.code
                  ? "border-[#0A0A0A] bg-[#0A0A0A] text-[#F5F0E6]"
                  : "border-neutral-300 hover:border-[#0A0A0A]"
              }`}
            >
              {s.code}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-bold tracking-[0.16em] uppercase">Color</h3>
        <div className="mt-2.5 space-y-1.5">
          {colors.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setSelectedColor(selectedColor === c.name ? "" : c.name);
                setPage(1);
              }}
              className={`flex w-full items-center gap-2.5 px-2 py-1 text-left text-xs ${
                selectedColor === c.name
                  ? "bg-neutral-100 font-bold"
                  : "hover:bg-neutral-50"
              }`}
            >
              <span
                className="h-3.5 w-3.5 rounded-full border border-neutral-300 shrink-0"
                style={{ backgroundColor: c.hexCode }}
              />
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-bold tracking-[0.16em] uppercase">
          Max Price (INR)
        </h3>
        <select
          value={maxPrice}
          onChange={(e) => {
            setMaxPrice(e.target.value);
            setPage(1);
          }}
          className="mt-2 w-full border border-neutral-300 bg-white px-3 py-2 text-xs outline-none focus:border-[#0A0A0A]"
        >
          <option value="">Any price</option>
          <option value="1500">Under ₹1,500</option>
          <option value="2500">Under ₹2,500</option>
          <option value="3500">Under ₹3,500</option>
          <option value="5000">Under ₹5,000</option>
        </select>
      </div>

      <div className="space-y-2 border-t border-neutral-200 pt-4 text-xs">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => {
              setInStockOnly(e.target.checked);
              setPage(1);
            }}
          />
          <span>In stock only</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={onSaleOnly}
            onChange={(e) => {
              setOnSaleOnly(e.target.checked);
              setPage(1);
            }}
          />
          <span className="text-[#E50010] font-medium">On Sale / Discounted</span>
        </label>
      </div>

      <button
        type="button"
        onClick={clearAllFilters}
        className="w-full border border-neutral-300 py-2 text-xs font-semibold tracking-wider uppercase hover:border-[#0A0A0A]"
      >
        Reset Filters
      </button>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="border-b border-neutral-200 pb-6">
        <h1 className="text-3xl font-bold tracking-[0.08em] uppercase sm:text-4xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2 max-w-2xl text-sm text-neutral-600">{subtitle}</p>
        )}

        {/* Toolbar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="inline-flex items-center gap-2 border border-neutral-300 px-4 py-2 text-xs font-semibold tracking-wider uppercase lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filters
            </button>
            <span className="text-xs font-medium text-neutral-500">
              {total} {total === 1 ? "item" : "items"}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Filter by keyword..."
              className="border border-neutral-300 px-3 py-2 text-xs outline-none focus:border-[#0A0A0A] w-44 sm:w-56"
            />
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="border border-neutral-300 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-[#0A0A0A]"
            >
              <option value="newest">Sort: Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="popular">Most Popular</option>
              <option value="discount">Highest Discount</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="hidden lg:col-span-3 lg:block">{filterPanel}</aside>

        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="aspect-[3/4] bg-neutral-100" />
                  <div className="mt-2 h-3 w-3/4 bg-neutral-100" />
                  <div className="mt-1 h-3 w-1/3 bg-neutral-100" />
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="border border-neutral-200 py-16 text-center">
              <p className="text-sm font-semibold uppercase tracking-wider">
                No matching products found
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                Try removing one or more filters to view all styles.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-5 bg-[#0A0A0A] px-6 py-2.5 text-xs font-semibold tracking-wider text-[#F5F0E6] uppercase"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3">
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>

              {total > 12 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page === 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="border border-neutral-300 px-4 py-2 text-xs font-semibold disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="px-3 text-xs font-medium">
                    Page {page} of {Math.ceil(total / 12)}
                  </span>
                  <button
                    type="button"
                    disabled={page >= Math.ceil(total / 12)}
                    onClick={() => setPage((p) => p + 1)}
                    className="border border-neutral-300 px-4 py-2 text-xs font-semibold disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filters Modal */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative z-10 h-full w-80 max-w-full overflow-y-auto bg-white p-6">
            <div className="mb-5 flex items-center justify-between border-b pb-3">
              <h2 className="text-xs font-bold tracking-[0.16em] uppercase">
                Filter & Refine
              </h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {filterPanel}
          </div>
        </div>
      )}
    </div>
  );
}
