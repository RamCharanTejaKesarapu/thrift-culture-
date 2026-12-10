"use client";

import React, { useState } from "react";
import { Edit3, Plus, Trash2, Upload } from "lucide-react";
import { formatPrice } from "@/lib/currency";
import { useStore } from "@/context/StoreContext";

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  isFeatured: boolean;
  isActive: boolean;
  _count?: { products: number };
}

export interface AdminSize {
  id: string;
  name: string;
  code: string;
}

export interface AdminColor {
  id: string;
  name: string;
  hexCode: string;
}

export interface AdminProduct {
  id: string;
  title: string;
  slug: string;
  skuPrefix: string;
  description: string;
  basePrice: number;
  compareAtPrice: number | null;
  discountPercent: number;
  categoryId: string;
  gender: string;
  collectionTag: string | null;
  isFeatured: boolean;
  isTrending: boolean;
  isNewArrival: boolean;
  isActive: boolean;
  category: { id: string; name: string };
  images: { id: string; url: string; isPrimary: boolean }[];
  variants: {
    id: string;
    sku: string;
    size: AdminSize;
    color: AdminColor;
    inventory: { quantity: number; reserved: number } | null;
  }[];
}

export function AdminProductsTab({
  products,
  categories,
  sizes,
  colors,
  onReload,
}: {
  products: AdminProduct[];
  categories: AdminCategory[];
  sizes: AdminSize[];
  colors: AdminColor[];
  onReload: () => Promise<void>;
}) {
  const { showToast } = useStore();
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [uploading, setUploading] = useState(false);

  // Create form state
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [skuPrefix, setSkuPrefix] = useState("TC-NEW");
  const [description, setDescription] = useState("");
  const [basePrice, setBasePrice] = useState("1999");
  const [compareAtPrice, setCompareAtPrice] = useState("2499");
  const [discountPercent, setDiscountPercent] = useState("20");
  const [categoryId, setCategoryId] = useState(categories[0]?.id || "");
  const [gender, setGender] = useState<"WOMEN" | "MEN" | "KIDS" | "UNISEX">("UNISEX");
  const [imageUrls, setImageUrls] = useState<string[]>([
    "/images/prod-burgundy-sweatshirt.jpg",
  ]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>(
    sizes.slice(0, 3).map((s) => s.id)
  );
  const [selectedColorId, setSelectedColorId] = useState(colors[0]?.id || "");
  const [initialStock, setInitialStock] = useState("15");
  const [isNewArrival, setIsNewArrival] = useState(true);
  const [isTrending, setIsTrending] = useState(false);

  // Edit stock/price map
  const [editPrice, setEditPrice] = useState("");
  const [editDiscount, setEditDiscount] = useState("");
  const [editStocks, setEditStocks] = useState<Record<string, number>>({});

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Upload failed", "error");
        return;
      }
      setImageUrls((prev) => [data.url, ...prev]);
      showToast(`Image uploaded (${data.provider})`, "success");
    } finally {
      setUploading(false);
    }
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    const variants = selectedSizes.map((sId) => ({
      sizeId: sId,
      colorId: selectedColorId || colors[0]?.id,
      quantity: Number(initialStock || 10),
    }));

    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        slug:
          slug.trim() ||
          title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, ""),
        skuPrefix,
        description,
        basePrice: Number(basePrice),
        compareAtPrice: compareAtPrice ? Number(compareAtPrice) : null,
        discountPercent: Number(discountPercent || 0),
        categoryId: categoryId || categories[0]?.id,
        gender,
        isFeatured: true,
        isTrending,
        isNewArrival,
        isActive: true,
        images: imageUrls.map((url, i) => ({ url, isPrimary: i === 0 })),
        variants,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Could not create product", "error");
      return;
    }
    showToast("Product published to storefront!", "success");
    setShowCreate(false);
    setTitle("");
    setSlug("");
    setDescription("");
    await onReload();
  }

  function startEdit(p: AdminProduct) {
    setEditing(p);
    setEditPrice(String(p.basePrice));
    setEditDiscount(String(p.discountPercent));
    const map: Record<string, number> = {};
    for (const v of p.variants) {
      map[v.id] = v.inventory?.quantity ?? 0;
    }
    setEditStocks(map);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const stockUpdates = Object.entries(editStocks).map(([variantId, quantity]) => ({
      variantId,
      quantity,
    }));
    const res = await fetch(`/api/admin/products/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        basePrice: Number(editPrice),
        discountPercent: Number(editDiscount),
        stockUpdates,
      }),
    });
    if (res.ok) {
      showToast("Product & inventory updated live", "success");
      setEditing(null);
      await onReload();
    } else {
      const d = await res.json();
      showToast(d.error || "Update failed", "error");
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    const d = await res.json();
    if (res.ok) {
      showToast(d.message || "Product deleted", "info");
      await onReload();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold uppercase tracking-wider">
            Products & Inventory ({products.length})
          </h2>
          <p className="text-xs text-neutral-500">
            Changes sync immediately to the live Thrift Culture storefront.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 bg-[#0A0A0A] px-4 py-2.5 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase"
        >
          <Plus className="h-4 w-4" /> Add Product
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreateProduct}
          className="border border-[#0A0A0A] bg-[#F7F7F5] p-6 space-y-4"
        >
          <h3 className="text-sm font-bold uppercase tracking-wider">
            Create New Product
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <input
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!slug) {
                  setSlug(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/(^-|-$)/g, "")
                  );
                }
              }}
              placeholder="Product Title *"
              className="border border-neutral-300 bg-white px-3 py-2 text-xs"
            />
            <input
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="URL Slug (e.g. heavyweight-tee) *"
              className="border border-neutral-300 bg-white px-3 py-2 text-xs"
            />
            <input
              required
              value={skuPrefix}
              onChange={(e) => setSkuPrefix(e.target.value.toUpperCase())}
              placeholder="SKU Prefix (e.g. TC-TEE)"
              className="border border-neutral-300 bg-white px-3 py-2 text-xs"
            />
            <input
              required
              type="number"
              value={basePrice}
              onChange={(e) => setBasePrice(e.target.value)}
              placeholder="Sale Price (INR) *"
              className="border border-neutral-300 bg-white px-3 py-2 text-xs"
            />
            <input
              type="number"
              value={compareAtPrice}
              onChange={(e) => setCompareAtPrice(e.target.value)}
              placeholder="MRP / Compare Price"
              className="border border-neutral-300 bg-white px-3 py-2 text-xs"
            />
            <input
              type="number"
              value={discountPercent}
              onChange={(e) => setDiscountPercent(e.target.value)}
              placeholder="Discount %"
              className="border border-neutral-300 bg-white px-3 py-2 text-xs"
            />
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="border border-neutral-300 bg-white px-3 py-2 text-xs"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as typeof gender)}
              className="border border-neutral-300 bg-white px-3 py-2 text-xs"
            >
              <option value="WOMEN">WOMEN</option>
              <option value="MEN">MEN</option>
              <option value="KIDS">KIDS</option>
              <option value="UNISEX">UNISEX</option>
            </select>
            <input
              type="number"
              value={initialStock}
              onChange={(e) => setInitialStock(e.target.value)}
              placeholder="Stock per size *"
              className="border border-neutral-300 bg-white px-3 py-2 text-xs"
            />
          </div>

          <textarea
            required
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Product description & fabric details *"
            className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
          />

          {/* Image Upload */}
          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase">
              Product Images (Cloudinary / Local Upload)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 border border-[#0A0A0A] bg-white px-3 py-2 text-xs font-semibold">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? "Uploading..." : "Upload Image"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              {imageUrls.map((url, idx) => (
                <div key={idx} className="relative h-14 w-12 border bg-white">
                  <img src={url} alt="" className="h-full w-full object-cover" />
                </div>
              ))}
            </div>
          </div>

          {/* Color & Sizes */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-[11px] font-bold uppercase">Primary Color</label>
              <select
                value={selectedColorId}
                onChange={(e) => setSelectedColorId(e.target.value)}
                className="mt-1 w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
              >
                {colors.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase">
                Sizes to Generate
              </label>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {sizes.slice(0, 8).map((s) => {
                  const active = selectedSizes.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        setSelectedSizes((prev) =>
                          active ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                        )
                      }
                      className={`border px-2 py-1 text-xs ${
                        active ? "bg-[#0A0A0A] text-white" : "bg-white"
                      }`}
                    >
                      {s.code}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-6 text-xs">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={isNewArrival}
                onChange={(e) => setIsNewArrival(e.target.checked)}
              />
              Mark as New Arrival
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={isTrending}
                onChange={(e) => setIsTrending(e.target.checked)}
              />
              Mark as Trending
            </label>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              className="bg-[#0A0A0A] px-6 py-2.5 text-xs font-bold text-[#F5F0E6] uppercase"
            >
              Publish Product
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="border border-neutral-300 bg-white px-4 py-2.5 text-xs font-semibold uppercase"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto bg-white p-6 space-y-4"
          >
            <h3 className="text-sm font-bold uppercase">
              Edit: {editing.title}
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold">Price (INR)</label>
                <input
                  type="number"
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="mt-1 w-full border border-neutral-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold">Discount %</label>
                <input
                  type="number"
                  value={editDiscount}
                  onChange={(e) => setEditDiscount(e.target.value)}
                  className="mt-1 w-full border border-neutral-300 px-3 py-2"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-bold uppercase">
                Variant Stock Levels
              </label>
              <div className="mt-2 max-h-56 space-y-2 overflow-y-auto border p-3">
                {editing.variants.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between text-xs"
                  >
                    <span>
                      {v.color.name} / Size {v.size.code} ({v.sku})
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={editStocks[v.id] ?? 0}
                      onChange={(e) =>
                        setEditStocks((prev) => ({
                          ...prev,
                          [v.id]: Number(e.target.value),
                        }))
                      }
                      className="w-20 border border-neutral-300 px-2 py-1 text-right"
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="border px-4 py-2 text-xs uppercase"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-[#0A0A0A] px-5 py-2 text-xs font-bold text-[#F5F0E6] uppercase"
              >
                Save Updates
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Products Table */}
      <div className="overflow-x-auto border border-neutral-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-neutral-50 text-[11px] font-bold uppercase text-neutral-600">
            <tr>
              <th className="p-3">Product</th>
              <th className="p-3">Department</th>
              <th className="p-3">Price</th>
              <th className="p-3">Total Stock</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {products.map((p) => {
              const totalStock = p.variants.reduce(
                (s, v) => s + (v.inventory?.quantity ?? 0),
                0
              );
              return (
                <tr key={p.id}>
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={p.images[0]?.url || "/images/prod-burgundy-sweatshirt.jpg"}
                        alt={p.title}
                        className="h-12 w-10 object-cover bg-neutral-100"
                      />
                      <div>
                        <p className="font-semibold">{p.title}</p>
                        <p className="font-mono text-[10px] text-neutral-400">
                          {p.skuPrefix} · {p.variants.length} variants
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3">
                    {p.category.name} ({p.gender})
                  </td>
                  <td className="p-3 font-semibold">
                    {formatPrice(p.basePrice)}
                    {p.discountPercent > 0 && (
                      <span className="ml-1.5 text-[10px] text-[#E50010]">
                        -{p.discountPercent}%
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    <span
                      className={`font-bold ${
                        totalStock <= 10 ? "text-[#E50010]" : "text-emerald-700"
                      }`}
                    >
                      {totalStock} units
                    </span>
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                        p.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-neutral-100 text-neutral-500"
                      }`}
                    >
                      {p.isActive ? "ACTIVE" : "ARCHIVED"}
                    </span>
                  </td>
                  <td className="p-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => startEdit(p)}
                      className="inline-flex items-center gap-1 border border-neutral-300 px-2.5 py-1 hover:border-[#0A0A0A]"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      className="inline-flex items-center gap-1 border border-red-200 px-2.5 py-1 text-[#E50010] hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
