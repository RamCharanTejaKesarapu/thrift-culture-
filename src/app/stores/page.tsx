"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Barcode, Clock, MapPin, Phone, Search } from "lucide-react";
import { formatPrice } from "@/lib/currency";

interface StoreItem {
  id: string;
  name: string;
  slug: string;
  city: string;
  state: string;
  address: string;
  postalCode: string;
  phone: string;
  email: string;
  openingHours: string;
  features: string;
  inventory: Array<{
    quantity: number;
    variant: {
      sku: string;
      size: { code: string };
      color: { name: string };
      product: { title: string; slug: string };
    };
  }>;
}

interface BarcodeProduct {
  id: string;
  title: string;
  slug: string;
  barcode: string | null;
  basePrice: number;
  images: { url: string }[];
  variants: Array<{
    id: string;
    sku: string;
    size: { code: string };
    color: { name: string };
    storeInventory: Array<{
      quantity: number;
      store: { name: string; slug: string; city: string };
    }>;
  }>;
}

export default function StoresPage() {
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [provider, setProvider] = useState("INTERNAL_POS_LEDGER");
  const [cityFilter, setCityFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [barcodeInput, setBarcodeInput] = useState("");
  const [barcodeResult, setBarcodeResult] = useState<BarcodeProduct | null>(null);
  const [barcodeError, setBarcodeError] = useState("");
  const [barcodeLoading, setBarcodeLoading] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/stores")
      .then((r) => (r.ok ? r.json() : { stores: [] }))
      .then((d) => {
        if (!active) return;
        setStores(d.stores || []);
        setProvider(d.provider || "INTERNAL_POS_LEDGER");
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleBarcodeLookup(e: React.FormEvent) {
    e.preventDefault();
    const code = barcodeInput.trim();
    if (!code) return;
    setBarcodeLoading(true);
    setBarcodeError("");
    setBarcodeResult(null);
    try {
      const res = await fetch(`/api/products/barcode/${encodeURIComponent(code)}`);
      const data = await res.json();
      if (!res.ok) {
        setBarcodeError(data.error || "No product matches that barcode or SKU.");
      } else {
        setBarcodeResult(data.product);
      }
    } finally {
      setBarcodeLoading(false);
    }
  }

  const cities = Array.from(new Set(stores.map((s) => s.city)));
  const visibleStores = cityFilter
    ? stores.filter((s) => s.city === cityFilter)
    : stores;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-neutral-200 pb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.22em] text-neutral-500 uppercase">
            <MapPin className="h-3.5 w-3.5 text-[#0A0A0A]" />
            Omnichannel Flagships &bull; Click &amp; Collect
          </span>
          <h1 className="mt-2 text-3xl font-bold tracking-[0.08em] uppercase sm:text-4xl">
            Store Locator &amp; Live Stock
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-600">
            Check real-time garment availability across Thrift Culture Indian flagship studios, reserve sizes for Click &amp; Collect, or scan hangtag barcodes.
          </p>
        </div>
        <div className="text-right">
          <span className="inline-block border border-neutral-300 bg-[#F7F7F5] px-3 py-1.5 text-[10px] font-bold tracking-wider uppercase">
            Inventory Source:{" "}
            {provider === "EXTERNAL_ERP"
              ? "Live External Store ERP"
              : "Seeded Flagship POS Ledger"}
          </span>
          {provider !== "EXTERNAL_ERP" && (
            <p className="mt-1 text-[10px] text-neutral-500">
              Set <code className="font-mono">STORE_ERP_WEBHOOK_URL</code> for external POS sync.
            </p>
          )}
        </div>
      </div>

      {/* Barcode / SKU Scanner Bar */}
      <section className="mt-8 border border-[#0A0A0A] bg-[#F5F0E6]/45 p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Barcode className="h-4 w-4" />
              <h2 className="text-xs font-bold tracking-[0.16em] uppercase">
                In-Store Barcode / SKU Lookup
              </h2>
            </div>
            <p className="mt-1 text-xs text-neutral-600">
              Enter a hangtag barcode (try <span className="font-mono font-semibold">890100010004</span>) or variant SKU to check studio stock across cities.
            </p>
          </div>
          <form onSubmit={handleBarcodeLookup} className="flex w-full max-w-md gap-2">
            <input
              type="text"
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              placeholder="Enter barcode or SKU..."
              className="flex-1 border border-neutral-300 bg-white px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
            />
            <button
              type="submit"
              disabled={barcodeLoading}
              className="inline-flex items-center gap-1.5 bg-[#0A0A0A] px-5 py-2.5 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase"
            >
              <Search className="h-3.5 w-3.5" />
              {barcodeLoading ? "Checking..." : "Lookup"}
            </button>
          </form>
        </div>

        {barcodeError && (
          <p className="mt-3 text-xs font-semibold text-[#E50010]">{barcodeError}</p>
        )}

        {barcodeResult && (
          <div className="mt-5 border-t border-neutral-300 pt-5 grid grid-cols-1 gap-6 md:grid-cols-12 bg-white p-4">
            <div className="md:col-span-2">
              <img
                src={barcodeResult.images[0]?.url || "/images/prod-ivory-blazer.jpg"}
                alt={barcodeResult.title}
                className="aspect-[3/4] w-full object-cover bg-[#F7F7F5]"
              />
            </div>
            <div className="md:col-span-10">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link
                    href={`/product/${barcodeResult.slug}`}
                    className="text-sm font-bold uppercase hover:underline"
                  >
                    {barcodeResult.title}
                  </Link>
                  <p className="mt-1 text-xs font-semibold">
                    {formatPrice(barcodeResult.basePrice)}{" "}
                    {barcodeResult.barcode && (
                      <span className="ml-2 font-mono text-[11px] font-normal text-neutral-500">
                        Barcode: {barcodeResult.barcode}
                      </span>
                    )}
                  </p>
                </div>
                <Link
                  href={`/product/${barcodeResult.slug}`}
                  className="bg-[#0A0A0A] px-4 py-2 text-[11px] font-bold tracking-wider text-[#F5F0E6] uppercase"
                >
                  View Garment
                </Link>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {barcodeResult.variants.map((v) => {
                  const totalInStores = v.storeInventory.reduce(
                    (sum, s) => sum + s.quantity,
                    0
                  );
                  return (
                    <div
                      key={v.id}
                      className="border border-neutral-200 p-2.5 text-xs"
                    >
                      <p className="font-bold">
                        {v.color.name} / {v.size.code}
                      </p>
                      <p className="text-[11px] text-neutral-500 font-mono">{v.sku}</p>
                      <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                        {totalInStores > 0
                          ? v.storeInventory
                              .filter((s) => s.quantity > 0)
                              .map((s) => `${s.store.city}: ${s.quantity}`)
                              .join(" • ")
                          : "Online Exclusive"}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* City Filter */}
      <div className="mt-8 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCityFilter("")}
          className={`px-4 py-2 text-xs font-bold uppercase ${
            cityFilter === ""
              ? "bg-[#0A0A0A] text-[#F5F0E6]"
              : "border border-neutral-300 bg-white text-[#0A0A0A]"
          }`}
        >
          All Cities ({stores.length})
        </button>
        {cities.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCityFilter(c)}
            className={`px-4 py-2 text-xs font-bold uppercase ${
              cityFilter === c
                ? "bg-[#0A0A0A] text-[#F5F0E6]"
                : "border border-neutral-300 bg-white text-[#0A0A0A]"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Store Grid */}
      {loading ? (
        <div className="py-12 text-center text-xs text-neutral-500">
          Loading flagship stores...
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          {visibleStores.map((st) => {
            const totalUnits = st.inventory.reduce((sum, i) => sum + i.quantity, 0);
            const featureList = st.features
              .split(",")
              .map((f) => f.trim())
              .filter(Boolean);
            return (
              <div
                key={st.id}
                className="border border-neutral-200 bg-white p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-bold tracking-[0.2em] text-neutral-500 uppercase">
                        {st.city}, {st.state}
                      </span>
                      <h2 className="mt-1 text-lg font-bold tracking-wide uppercase">
                        {st.name}
                      </h2>
                    </div>
                    <span className="bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 uppercase">
                      {totalUnits} Units Available
                    </span>
                  </div>

                  <p className="mt-3 text-xs text-neutral-600">
                    {st.address}, {st.postalCode}
                  </p>
                  <div className="mt-3 space-y-1.5 text-xs text-neutral-600">
                    <p className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-[#0A0A0A]" />
                      {st.openingHours}
                    </p>
                    <p className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-[#0A0A0A]" />
                      {st.phone} &bull; {st.email}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {featureList.map((f) => (
                      <span
                        key={f}
                        className="bg-[#F5F0E6] px-2.5 py-1 text-[10px] font-semibold uppercase"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-neutral-200 pt-4">
                  <Link
                    href={`/support?store=${st.id}`}
                    className="text-xs font-semibold text-neutral-600 underline hover:text-[#0A0A0A]"
                  >
                    Request In-Store Assistance
                  </Link>
                  <Link
                    href={`/stores/${st.slug}`}
                    className="inline-flex items-center gap-1.5 bg-[#0A0A0A] px-4 py-2 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase hover:bg-neutral-800"
                  >
                    Inspect Store Stock <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
